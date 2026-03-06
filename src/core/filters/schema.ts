import { z } from 'zod';
import { getTableColumns, type Column } from 'drizzle-orm';
import type { Table } from 'drizzle-orm';
import {
    FILTER_OPERATORS,
    OPERATORS_BY_CATEGORY,
    type FilterOperator,
    type FilterMap,
    type QuerySchemaConfig,
    type PopulateSchemaConfig,
    type ValidatedQuery,
    type PopulateConfig,
    type ColumnCategory,
} from '@/core/filters/types.js';
import { getRelationNames as getRelationNamesFromTable } from '@/db/utils.js';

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
 * 1. Preprocess: parse bracket filter keys + populate from flat query params
 * 2. Validate: pagination, sort, search, per-column filters, and populate
 *
 * Usage:
 * ```ts
 * export const listTasksQuerySchema = createQuerySchema(tasks, {
 *   searchColumns: ['title', 'description'],
 *   omit: ['updatedAt'],
 *   hidden: ['updatedAt'],
 *   relationNames: ['notes'],
 * });
 * ```
 */
export const createQuerySchema = <T extends Table>(
    table: T,
    config: QuerySchemaConfig = {},
) => {
    const {
        omit = [],
        hidden = [],
        maxLimit = 100,
        searchColumns = [],
    } = config;

    // Auto-derive relation names from the table
    const relationNames = getRelationNamesFromTable(table);

    const columns = getTableColumns(table) as Record<string, Column>;
    const columnNames = Object.keys(columns).filter((name) => !omit.includes(name));
    const omitted = new Set(omit);
    const hiddenSet = new Set(hidden);

    // Populatable columns: all columns except 'id' (always included) and hidden
    const populatableColumns = Object.keys(columns).filter(
        (name) => name !== 'id' && !hiddenSet.has(name),
    );
    // All valid populate values: columns + relations
    const allPopulateValues = [...populatableColumns, ...relationNames];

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

    // Populate schema: validate each item against allowed values
    const populateSchema = z.object({
        columns: z.array(z.string()),
        relations: z.array(z.string()),
    }).optional().default({ columns: populatableColumns, relations: [] });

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
        populate: populateSchema,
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
        let populate: PopulateConfig | undefined;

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

            // Parse populate param
            if (key === 'populate') {
                const populateRaw = typeof rawValue === 'string' ? rawValue : String(rawValue);

                if (populateRaw === '*') {
                    // Wildcard: all non-hidden columns + all relations
                    populate = {
                        columns: populatableColumns,
                        relations: [...relationNames],
                    };
                } else {
                    // Comma-separated list
                    const values = populateRaw.split(',').map((v) => v.trim()).filter(Boolean);
                    const cols: string[] = [];
                    const rels: string[] = [];
                    const invalid: string[] = [];

                    for (const val of values) {
                        if (populatableColumns.includes(val)) {
                            cols.push(val);
                        } else if (relationNames.includes(val)) {
                            rels.push(val);
                        } else {
                            invalid.push(val);
                        }
                    }

                    if (invalid.length > 0) {
                        // Pass through as-is; validation will catch via superRefine
                        populate = { columns: invalid, relations: [] };
                    } else {
                        // If only relations requested (no columns), include all non-hidden columns too
                        const finalCols = cols.length === 0 && rels.length > 0
                            ? populatableColumns
                            : cols;
                        populate = { columns: finalCols, relations: rels };
                    }
                }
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

        return { pagination, sort, search, searchColumns, filters, populate };
    }, validatedSchema).superRefine((val, ctx) => {
        // Validate populate values against allowed set
        if (val.populate) {
            const allCols = val.populate.columns;
            for (const col of allCols) {
                if (!populatableColumns.includes(col) && !relationNames.includes(col)) {
                    ctx.addIssue({
                        code: 'custom',
                        message: `Invalid populate value '${col}' (allowed: ${allPopulateValues.join(', ')})`,
                        path: ['populate'],
                    });
                }
            }
        }
    }).transform((val): ValidatedQuery => ({
        pagination: val.pagination,
        sort: val.sort,
        search: val.search,
        searchColumns: val.searchColumns,
        filters: val.filters as FilterMap,
        populate: val.populate as PopulateConfig,
    }));
};

// ─── Populate-only schema (for get-by-id endpoints) ────────────────

/**
 * Creates a Zod schema that only parses `?populate=...` from query params.
 * Use this for get-by-id endpoints that don't need pagination/sort/filters.
 *
 * ```ts
 * export const populateTasksSchema = createPopulateSchema(tasks, {
 *   hidden: ['updatedAt'],
 * });
 * ```
 */
export const createPopulateSchema = <T extends Table>(
    table: T,
    config: PopulateSchemaConfig = {},
) => {
    const { hidden = [] } = config;
    const columns = getTableColumns(table) as Record<string, Column>;
    const hiddenSet = new Set(hidden);
    const relationNames = getRelationNamesFromTable(table);

    const populatableColumns = Object.keys(columns).filter(
        (name) => name !== 'id' && !hiddenSet.has(name),
    );
    const allPopulateValues = [...populatableColumns, ...relationNames];

    return z.preprocess((rawInput: unknown): unknown => {
        if (typeof rawInput !== 'object' || rawInput === null) {
            return { populate: undefined };
        }

        const raw = rawInput as Record<string, unknown>;
        const populateRaw = raw['populate'];

        if (!populateRaw || typeof populateRaw !== 'string') {
            return { populate: undefined };
        }

        if (populateRaw === '*') {
            return {
                populate: {
                    columns: populatableColumns,
                    relations: [...relationNames],
                },
            };
        }

        const values = populateRaw.split(',').map((v) => v.trim()).filter(Boolean);
        const cols: string[] = [];
        const rels: string[] = [];
        const invalid: string[] = [];

        for (const val of values) {
            if (populatableColumns.includes(val)) {
                cols.push(val);
            } else if (relationNames.includes(val)) {
                rels.push(val);
            } else {
                invalid.push(val);
            }
        }

        if (invalid.length > 0) {
            return { populate: { columns: invalid, relations: [] } };
        }

        const finalCols = cols.length === 0 && rels.length > 0
            ? populatableColumns
            : cols;
        return { populate: { columns: finalCols, relations: rels } };
    }, z.object({
        populate: z.object({
            columns: z.array(z.string()),
            relations: z.array(z.string()),
        }).optional().default({ columns: populatableColumns, relations: [] }),
    })).superRefine((val, ctx) => {
        if (val.populate) {
            for (const col of val.populate.columns) {
                if (!populatableColumns.includes(col) && !relationNames.includes(col)) {
                    ctx.addIssue({
                        code: 'custom',
                        message: `Invalid populate value '${col}' (allowed: ${allPopulateValues.join(', ')})`,
                        path: ['populate'],
                    });
                }
            }
        }
    }).transform((val) => ({
        populate: val.populate as PopulateConfig,
    }));
};
