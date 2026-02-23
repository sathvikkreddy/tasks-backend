import { FILTER_OPERATORS, type FilterMap, type FilterOperator } from '@/core/filters/types.js';

/**
 * Parses Express query params like `{ "status[eq]": "todo", "createdAt[gte]": "2024-01-01" }`
 * into a structured FilterMap: `{ status: { eq: "todo" }, createdAt: { gte: "2024-01-01" } }`
 *
 * Non-filter params (page, limit, search, sortBy, sortOrder) are left untouched.
 */
const RESERVED_PARAMS = new Set(['page', 'limit', 'search', 'sortBy', 'sortOrder']);

const BRACKET_REGEX = /^(.+)\[(\w+)]$/;

export const parseFilterParams = (
    query: Record<string, unknown>,
): { filters: FilterMap; rest: Record<string, unknown> } => {
    const filters: FilterMap = {};
    const rest: Record<string, unknown> = {};

    for (const [key, rawValue] of Object.entries(query)) {
        if (RESERVED_PARAMS.has(key)) {
            rest[key] = rawValue;
            continue;
        }

        const match = BRACKET_REGEX.exec(key);

        if (!match) {
            // Bare key like `?status=todo` → treat as `eq`
            rest[key] = rawValue;
            continue;
        }

        const field = match[1]!;
        const op = match[2]!;

        if (!FILTER_OPERATORS.includes(op as FilterOperator)) {
            // Unknown operator — skip
            continue;
        }

        const value = typeof rawValue === 'string' ? rawValue : String(rawValue);

        if (!filters[field]) {
            filters[field] = {};
        }
        filters[field]![op as FilterOperator] = value;
    }

    return { filters, rest };
};
