import {
    eq,
    ne,
    gt,
    gte,
    lt,
    lte,
    ilike,
    inArray,
    isNull,
    and,
    or,
    type SQL,
    type Column,
    getTableColumns,
    type Table,
} from 'drizzle-orm';
import type {
    FilterMap,
    FilterOperator,
    ColumnCategory,
} from '@/core/filters/types.js';
import { OPERATORS_BY_CATEGORY } from '@/core/filters/types.js';
import { badRequestError } from '@/core/error-handler.js';

// ─── Column type detection ─────────────────────────────────────────

export const getColumnCategory = (col: Column): ColumnCategory => {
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

// ─── Value coercion per column category ────────────────────────────

const coerceValue = (raw: string, category: ColumnCategory): unknown => {
    switch (category) {
        case 'number':
            return Number(raw);
        case 'boolean':
            return raw === 'true';
        case 'date':
            return new Date(raw);
        default:
            return raw;
    }
};

// ─── Single operator → Drizzle SQL ─────────────────────────────────

const applyOperator = (
    col: Column,
    op: FilterOperator,
    raw: string,
    category: ColumnCategory,
): SQL | undefined => {
    switch (op) {
        case 'eq':
            return eq(col, coerceValue(raw, category));
        case 'neq':
            return ne(col, coerceValue(raw, category));
        case 'gt':
            return gt(col, coerceValue(raw, category));
        case 'gte':
            return gte(col, coerceValue(raw, category));
        case 'lt':
            return lt(col, coerceValue(raw, category));
        case 'lte':
            return lte(col, coerceValue(raw, category));
        case 'like':
            return ilike(col, `%${raw}%`);
        case 'in': {
            const values = raw.split(',').map((v) => coerceValue(v.trim(), category));
            return inArray(col, values);
        }
        case 'isNull':
            return raw === 'true' ? isNull(col) : undefined;
        default:
            return undefined;
    }
};

// ─── Main: apply parsed filters to build WHERE clause ──────────────

export interface ApplyFilterOptions {
    search?: string;
    searchColumns?: string[];
    /** Column names to exclude from filtering (e.g. ['createdAt', 'updatedAt']) */
    omit?: string[];
}

export const applyFilters = <T extends Table>(
    table: T,
    filterMap: FilterMap,
    options: ApplyFilterOptions = {},
): SQL | undefined => {
    const columns = getTableColumns(table) as Record<string, Column>;
    const omitted = new Set(options.omit ?? []);
    const conditions: SQL[] = [];
    const errors: string[] = [];

    // Bracket filters: field[op]=value
    for (const [field, operators] of Object.entries(filterMap)) {
        if (omitted.has(field)) {
            errors.push(`Filtering on '${field}' is not allowed`);
            continue;
        }

        const col = columns[field];
        if (!col) {
            errors.push(`Unknown filter field '${field}'`);
            continue;
        }

        const category = getColumnCategory(col);
        const allowed = OPERATORS_BY_CATEGORY[category];

        for (const [op, rawValue] of Object.entries(operators)) {
            if (!allowed.includes(op as FilterOperator)) {
                errors.push(`Operator '${op}' is not allowed on field '${field}' (allowed: ${allowed.join(', ')})`);
                continue;
            }
            if (rawValue === undefined) continue;

            // Validate enum values before sending to DB
            if (category === 'enum' && col.enumValues && col.enumValues.length > 0) {
                const valuesToCheck = op === 'in'
                    ? rawValue.split(',').map((v) => v.trim())
                    : [rawValue];
                const invalid = valuesToCheck.filter((v) => !col.enumValues!.includes(v));
                if (invalid.length > 0) {
                    errors.push(`Invalid value(s) for '${field}': ${invalid.join(', ')} (allowed: ${col.enumValues.join(', ')})`);
                    continue;
                }
            }

            // Validate UUID format before sending to DB
            if (category === 'uuid') {
                const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                const valuesToCheck = op === 'in'
                    ? rawValue.split(',').map((v) => v.trim())
                    : [rawValue];
                const invalid = valuesToCheck.filter((v) => !UUID_REGEX.test(v));
                if (invalid.length > 0) {
                    errors.push(`Invalid UUID(s) for '${field}': ${invalid.join(', ')}`);
                    continue;
                }
            }

            // Validate date format before sending to DB
            if (category === 'date') {
                const d = new Date(rawValue);
                if (isNaN(d.getTime())) {
                    errors.push(`Invalid date for '${field}': ${rawValue}`);
                    continue;
                }
            }

            const condition = applyOperator(col, op as FilterOperator, rawValue, category);
            if (condition) conditions.push(condition);
        }
    }

    if (errors.length > 0) {
        throw badRequestError(`Invalid filters: ${errors.join('; ')}`);
    }

    // Search: ilike OR across configured columns
    if (options.search && options.searchColumns && options.searchColumns.length > 0) {
        const searchConditions: SQL[] = [];
        for (const colName of options.searchColumns) {
            const col = columns[colName];
            if (col) {
                searchConditions.push(ilike(col, `%${options.search}%`));
            }
        }
        if (searchConditions.length > 0) {
            const orResult = or(...searchConditions);
            if (orResult) conditions.push(orResult);
        }
    }

    if (conditions.length === 0) return undefined;
    if (conditions.length === 1) return conditions[0];
    return and(...conditions);
};
