import { z } from 'zod';
import { getTableColumns } from 'drizzle-orm';
import type { Table } from 'drizzle-orm';
import type { ListSchemaConfig } from '@/core/filters/types.js';

/**
 * Base list query schema with statically typed fields.
 * This gives z.infer proper types for page, limit, search, etc.
 */
const baseListSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().max(200).optional(),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

/**
 * Creates a Zod list query schema from a Drizzle table.
 *
 * Generates: pagination, search, sort fields — all statically typed.
 * Bracket filter params (`field[op]=value`) are parsed separately by
 * `parseFilterParams()` before this schema runs.
 *
 * Usage:
 * ```ts
 * export const listTasksQuerySchema = createListSchema(tasks, {
 *   searchColumns: ['title', 'description'],
 *   omit: ['updatedAt'],
 * });
 * type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
 * ```
 */
export const createListSchema = <T extends Table>(
    table: T,
    config: ListSchemaConfig = {},
) => {
    const { omit = [], maxLimit = 100 } = config;
    const columns = getTableColumns(table);
    const columnNames = Object.keys(columns).filter((name) => !omit.includes(name));

    // Override limit max from config
    const withConfig = baseListSchema.extend({
        limit: z.coerce.number().int().positive().max(maxLimit).default(20),
    });

    if (columnNames.length > 0) {
        return withConfig.extend({
            sortBy: z.enum(columnNames as [string, ...string[]]).optional(),
        });
    }

    return withConfig.extend({
        sortBy: z.string().optional(),
    });
};
