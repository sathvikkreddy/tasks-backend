import { z } from 'zod';
import { getTableColumns, type Column } from 'drizzle-orm';
import type { Table } from 'drizzle-orm';
import {
    FILTER_OPERATORS,
    OPERATORS_BY_CATEGORY,
    type FilterOperator,
    type FilterMap,
    type QuerySchemaConfig,
    type ValidatedQuery,
    type ColumnCategory,
} from '@/core/filters/types.js';

// ─── Column type detection (reused from apply.ts → here for schema) ─

const getColumnCategory = (col: Column): ColumnCategory => {
    if (col.enumValues && col.enumValues.length > 0) return 'enum';
    switch (col.dataType) {
        case 'string':
            if (col.columnType === 'PgUUID') return 'uuid';
            return 'string';
        case 'number':
            return 'number';
        case 'boolean':
            return 'boolean';
        case 'date':
            return 'date';
        default:
            return 'string';
    }
};

// ─── Bracket-key regex ─────────────────────────────────────────────

const BRACKET_REGEX = /^(.+)\[(\w+)]$/;

// ─── UUID regex ────────────────────────────────────────────────────

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ─── Build per-column filter Zod schemas ───────────────────────────

const buildColumnFilterSchema = (col: Column, field: string): z.ZodType | null => {
    const category = getColumnCategory(col);
    const allowed = OPERATORS_BY_CATEGORY[category];

    // Build a schema for each allowed operator
    const shape: Record<string, z.ZodType> = {};

    for (const op of allowed) {
        switch (category) {
            case 'enum': {
                if (op === 'in') {
                    // Comma-separated enum values; validate each part
                    shape[op] = z.string().refine(
                        (val) => {
                            const parts = val.split(',').map((v) => v.trim());
                            return parts.every((v) => col.enumValues!.includes(v));
                        },
                        { message: `Invalid value(s) for '${field}' (allowed: ${col.enumValues!.join(', ')})` },
                    ).optional();
                } else {
                    shape[op] = z.enum(col.enumValues as [string, ...string[]], {
                        error: `Invalid value for '${field}' (allowed: ${col.enumValues!.join(', ')})`,
                    }).optional();
                }
                break;
            }
            case 'uuid': {
                if (op === 'in') {
                    shape[op] = z.string().refine(
                        (val) => val.split(',').map((v) => v.trim()).every((v) => UUID_REGEX.test(v)),
                        { message: `Invalid UUID(s) for '${field}'` },
                    ).optional();
                } else {
                    shape[op] = z.string().regex(UUID_REGEX, `Invalid UUID for '${field}'`).optional();
                }
                break;
            }
            case 'date': {
                shape[op] = z.string().refine(
                    (val) => !isNaN(new Date(val).getTime()),
                    { message: `Invalid date for '${field}'` },
                ).optional();
                break;
            }
            case 'number': {
                if (op === 'in') {
                    shape[op] = z.string().refine(
                        (val) => val.split(',').map((v) => v.trim()).every((v) => !isNaN(Number(v))),
                        { message: `Invalid number(s) for '${field}'` },
                    ).optional();
                } else {
                    shape[op] = z.string().refine(
                        (val) => !isNaN(Number(val)),
                        { message: `Invalid number for '${field}'` },
                    ).optional();
                }
                break;
            }
            case 'boolean': {
                shape[op] = z.enum(['true', 'false'], {
                    error: `Invalid boolean for '${field}' (allowed: true, false)`,
                }).optional();
                break;
            }
            default: {
                // string — any value is fine
                shape[op] = z.string().optional();
                break;
            }
        }
    }

    return z.object(shape).optional();
};

// ─── Main: createQuerySchema ───────────────────────────────────────

/**
 * Creates a unified Zod query schema from a Drizzle table.
 *
 * Handles everything in one pipeline:
 * 1. Preprocess: parse bracket filter keys from flat query params
 * 2. Validate: pagination, sort, search, and per-column filters
 *
 * Usage:
 * ```ts
 * export const listTasksQuerySchema = createQuerySchema(tasks, {
 *   searchColumns: ['title', 'description'],
 *   omit: ['updatedAt'],
 * });
 *
 * // In route:
 * taskRoutes.get('/', zValidator('query', listTasksQuerySchema), async (c) => {
 *   const query = c.req.valid('query');
 *   const result = await taskService.listTasks(query);
 * });
 * ```
 */
export const createQuerySchema = <T extends Table>(
    table: T,
    config: QuerySchemaConfig = {},
) => {
    const { omit = [], maxLimit = 100, searchColumns = [] } = config;
    const columns = getTableColumns(table) as Record<string, Column>;
    const columnNames = Object.keys(columns).filter((name) => !omit.includes(name));
    const omitted = new Set(omit);

    // Build per-column filter schemas
    const filterShape: Record<string, z.ZodType> = {};
    for (const name of columnNames) {
        const col = columns[name]!;
        const schema = buildColumnFilterSchema(col, name);
        if (schema) {
            filterShape[name] = schema;
        }
    }
    const filtersSchema = z.object(filterShape).optional().default({});

    // Build sortBy enum
    const sortBySchema = columnNames.length > 0
        ? z.enum(columnNames as [string, ...string[]]).optional()
        : z.string().optional();

    // Inner validated schema (after preprocessing)
    const validatedSchema = z.object({
        pagination: z.object({
            page: z.coerce.number().int().positive().default(1),
            limit: z.coerce.number().int().positive().max(maxLimit).default(20),
        }),
        sort: z.object({
            sortBy: sortBySchema,
            sortOrder: z.enum(['asc', 'desc']).default('asc'),
        }),
        search: z.string().max(200).optional(),
        searchColumns: z.array(z.string()).optional().default(searchColumns),
        filters: filtersSchema,
    });

    // Preprocess: transform flat query params into structured object
    // Then pipe through a transform to cast to ValidatedQuery for proper typing
    return z.preprocess((rawInput: unknown): unknown => {
        if (typeof rawInput !== 'object' || rawInput === null) {
            return rawInput;
        }

        const raw = rawInput as Record<string, unknown>;
        const filters: FilterMap = {};
        const pagination: Record<string, unknown> = {};
        const sort: Record<string, unknown> = {};
        let search: string | undefined;

        for (const [key, rawValue] of Object.entries(raw)) {
            // Reserved pagination/sort/search params
            if (key === 'page' || key === 'limit') {
                pagination[key] = rawValue;
                continue;
            }
            if (key === 'sortBy' || key === 'sortOrder') {
                sort[key] = rawValue;
                continue;
            }
            if (key === 'search') {
                search = typeof rawValue === 'string' ? rawValue : String(rawValue);
                continue;
            }

            // Try bracket notation: field[op]
            const match = BRACKET_REGEX.exec(key);
            if (!match) continue; // Unknown bare key — skip

            const field = match[1]!;
            const op = match[2]!;

            if (!FILTER_OPERATORS.includes(op as FilterOperator)) continue;

            // Reject filters on omitted columns early
            if (omitted.has(field)) continue;

            const value = typeof rawValue === 'string' ? rawValue : String(rawValue);
            if (!filters[field]) filters[field] = {};
            filters[field]![op as FilterOperator] = value;
        }

        return { pagination, sort, search, searchColumns, filters };
    }, validatedSchema).transform((val): ValidatedQuery => ({
        pagination: val.pagination,
        sort: val.sort,
        search: val.search,
        searchColumns: val.searchColumns,
        filters: val.filters as FilterMap,
    }));
};
