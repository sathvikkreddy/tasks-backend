import { eq, count, asc, desc, type Column, getTableColumns } from 'drizzle-orm';
import { db } from '@/db/drizzle.js';
import { tasks } from '@/db/schema.js';
import { notFoundError } from '@/core/error-handler.js';
import {
    buildPaginatedResult,
    getOffset,
    type PaginatedResult,
} from '@/core/pagination.js';
import { applyFilters, type FilterMap } from '@/core/filters/index.js';
import type { Task } from '@/modules/tasks/task.types.js';
import type { CreateTaskInput, UpdateTaskInput } from '@/modules/tasks/task.schema.js';
import { listTasksQuerySchema } from '@/modules/tasks/task.schema.js';
import type { z } from 'zod';

// ─── Helper: resolve sort column ───────────────────────────────────

const getSortColumn = (sortBy?: string): Column => {
    if (!sortBy) return tasks.createdAt;
    const columns = getTableColumns(tasks) as Record<string, Column>;
    return columns[sortBy] ?? tasks.createdAt;
};

// ─── List tasks ────────────────────────────────────────────────────

export const listTasks = async (
    query: z.infer<typeof listTasksQuerySchema>,
    filters: FilterMap = {},
): Promise<PaginatedResult<Task>> => {
    const { page, limit, search, sortBy, sortOrder } = query;

    const where = applyFilters(tasks, filters, {
        search,
        searchColumns: ['title', 'description'],
    });

    const offset = getOffset({ page, limit });
    const sortCol = getSortColumn(sortBy);
    const orderFn = sortOrder === 'desc' ? desc : asc;

    const [items, totalResult] = await Promise.all([
        db
            .select()
            .from(tasks)
            .where(where)
            .limit(limit)
            .offset(offset)
            .orderBy(orderFn(sortCol), tasks.id),
        db.select({ total: count() }).from(tasks).where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;
    return buildPaginatedResult(items, total, { page, limit });
};

// ─── Get task by ID ────────────────────────────────────────────────

export const getTaskById = async (id: string): Promise<Task> => {
    const result = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    const task = result[0];

    if (!task) {
        throw notFoundError('Task', id);
    }

    return task;
};

// ─── Create task ───────────────────────────────────────────────────

export const createTask = async (input: CreateTaskInput): Promise<Task> => {
    const result = await db.insert(tasks).values(input).returning();
    const task = result[0];

    if (!task) {
        throw new Error('Failed to create task');
    }

    return task;
};

// ─── Update task ───────────────────────────────────────────────────

export const updateTask = async (
    id: string,
    input: UpdateTaskInput,
): Promise<Task> => {
    await getTaskById(id);

    const result = await db
        .update(tasks)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(tasks.id, id))
        .returning();
    const task = result[0];

    if (!task) {
        throw new Error('Failed to update task');
    }

    return task;
};

// ─── Delete task ───────────────────────────────────────────────────

export const deleteTask = async (id: string): Promise<Task> => {
    await getTaskById(id);

    const result = await db.delete(tasks).where(eq(tasks.id, id)).returning();
    const task = result[0];

    if (!task) {
        throw new Error('Failed to delete task');
    }

    return task;
};
