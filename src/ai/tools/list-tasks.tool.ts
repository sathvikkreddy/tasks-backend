import { tool, zodSchema } from 'ai';
import { z } from 'zod';
import { taskStatusValues } from '@/modules/tasks/task.schema.js';
import * as taskService from '@/modules/tasks/task.service.js';
import type { ValidatedQuery } from '@/core/filters/index.js';

const listTasksParams = z.object({
    page: z.number().int().positive().default(1).describe('Page number (1-indexed)'),
    limit: z.number().int().positive().max(100).default(20).describe('Items per page'),
    status: z
        .enum(taskStatusValues)
        .optional()
        .describe('Filter by status: "todo", "in_progress", or "done"'),
    search: z
        .string()
        .max(200)
        .optional()
        .describe('Search string to filter tasks by title (case-insensitive)'),
    sortBy: z
        .string()
        .optional()
        .describe('Column to sort by (e.g. "createdAt", "title")'),
    sortOrder: z
        .enum(['asc', 'desc'])
        .default('asc')
        .describe('Sort direction: "asc" or "desc"'),
});

export const listTasksTool = tool({
    description:
        'List tasks with optional filtering by status and search term. Supports pagination and sorting. Returns paginated results with total count.',
    inputSchema: zodSchema(listTasksParams),
    execute: async (input: z.infer<typeof listTasksParams>) => {
        const { status, page, limit, search, sortBy, sortOrder } = input;
        const query: ValidatedQuery = {
            pagination: { page, limit },
            sort: { sortBy, sortOrder },
            search,
            searchColumns: ['title', 'description'],
            filters: status ? { status: { eq: status } } : {},
            populate: {
                columns: ['title', 'description', 'status', 'createdAt'],
                relations: [],
            },
        };
        const result = await taskService.listTasks(query);
        return result;
    },
});

