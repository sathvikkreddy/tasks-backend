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
    FilterOperator,
    ColumnCategory,
    ValidatedQuery,
} from '@/core/filters/types.js';

// ─── Column type detection ─────────────────────────────────────────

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

// ─── Main: build WHERE clause from validated query ─────────────────

/**
 * Converts a validated query's filters + search into a Drizzle WHERE clause.
 *
 * All validation (field existence, operator allowlists, value formats) has
 * already been handled by the Zod schema from `createQuerySchema()`.
 * This function only performs value coercion and SQL generation.
 */
export const buildWhere = <T extends Table>(
    table: T,
    query: ValidatedQuery,
): SQL | undefined => {
    const columns = getTableColumns(table) as Record<string, Column>;
    const conditions: SQL[] = [];

    // Bracket filters → SQL conditions
    for (const [field, operators] of Object.entries(query.filters)) {
        const col = columns[field];
        if (!col) continue; // Should not happen after validation

        const category = getColumnCategory(col);

        for (const [op, rawValue] of Object.entries(operators)) {
            if (rawValue === undefined) continue;
            const condition = applyOperator(col, op as FilterOperator, rawValue, category);
            if (condition) conditions.push(condition);
        }
    }

    // Search: ilike OR across configured columns
    if (query.search && query.searchColumns && query.searchColumns.length > 0) {
        const searchConditions: SQL[] = [];
        for (const colName of query.searchColumns) {
            const col = columns[colName];
            if (col) {
                searchConditions.push(ilike(col, `%${query.search}%`));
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
