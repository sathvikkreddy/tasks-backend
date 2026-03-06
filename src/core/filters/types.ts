// ─── Supported filter operators ────────────────────────────────────

export const FILTER_OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'in', 'isNull'] as const;
export type FilterOperator = (typeof FILTER_OPERATORS)[number];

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

// ─── Config for createQuerySchema ──────────────────────────────────

export interface QuerySchemaConfig {
    /** Columns to search across with ?search= (ilike) */
    searchColumns?: string[];
    /** Columns to exclude from filters and sortBy */
    omit?: string[];
    /** Columns that are never returned (excluded from populate) */
    hidden?: string[];
    /** Max page size */
    maxLimit?: number;
}

export interface PopulateSchemaConfig {
    /** Columns that are never returned (excluded from populate) */
    hidden?: string[];
}

// ─── Validated query output ────────────────────────────────────────

export interface PopulateConfig {
    /** Column names to include in the response */
    columns: string[];
    /** Relation names to include in the response */
    relations: string[];
}

export interface ValidatedQuery {
    pagination: { page: number; limit: number };
    sort: { sortBy?: string; sortOrder: 'asc' | 'desc' };
    search?: string;
    searchColumns: string[];
    filters: FilterMap;
    populate: PopulateConfig;
}
