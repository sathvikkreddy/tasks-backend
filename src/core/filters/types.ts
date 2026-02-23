// ─── Supported filter operators ────────────────────────────────────

export const FILTER_OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'in', 'isNull'] as const;
export type FilterOperator = (typeof FILTER_OPERATORS)[number];

// ─── Parsed filter from query string ───────────────────────────────

export interface ParsedFilter {
    field: string;
    operator: FilterOperator;
    value: string;
}

// ─── Filters grouped by field ──────────────────────────────────────

export type FilterMap = Record<string, Partial<Record<FilterOperator, string>>>;

// ─── Column type categories for operator allowlists ────────────────

export type ColumnCategory = 'enum' | 'uuid' | 'string' | 'number' | 'boolean' | 'date';

export const OPERATORS_BY_CATEGORY: Record<ColumnCategory, readonly FilterOperator[]> = {
    enum: ['eq', 'neq', 'in'],
    uuid: ['eq', 'neq', 'in'],
    string: ['eq', 'neq', 'like', 'in', 'isNull'],
    number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in'],
    boolean: ['eq', 'neq'],
    date: ['eq', 'gt', 'gte', 'lt', 'lte'],
};

// ─── Config for createListSchema ───────────────────────────────────

export interface ListSchemaConfig {
    /** Columns to search across with ?search= (ilike) */
    searchColumns?: string[];
    /** Columns to exclude from filters */
    omit?: string[];
    /** Max page size */
    maxLimit?: number;
}
