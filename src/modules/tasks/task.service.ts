import { eq, count, asc, desc, type Column, getTableColumns } from 'drizzle-orm';
import { db } from '@/db/drizzle.js';
import { tasks } from '@/db/schema.js';
import { notFoundError } from '@/core/error-handler.js';
import {
    buildPaginatedResult,
    getOffset,
    type PaginatedResult,
} from '@/core/pagination.js';
import { buildWhere, type ValidatedQuery, type PopulateConfig } from '@/core/filters/index.js';
import type { CreateTaskInput, UpdateTaskInput } from '@/modules/tasks/task.schema.js';

// ─── Helper: resolve sort column ───────────────────────────────────

const getSortColumn = (sortBy?: string): Column => {
    if (!sortBy) return tasks.createdAt;
    const columns = getTableColumns(tasks) as Record<string, Column>;
    return columns[sortBy] ?? tasks.createdAt;
};

// ─── Helper: build Drizzle columns/with from populate config ───────

const buildPopulateOptions = (populate: PopulateConfig) => {
    // Columns: always include id, plus requested columns
    const columnsObj: Record<string, true> = { id: true };
    for (const col of populate.columns) {
        columnsObj[col] = true;
    }

    // Relations
    const withObj: Record<string, true> = {};
    for (const rel of populate.relations) {
        withObj[rel] = true;
    }

    return {
        columns: columnsObj,
        with: Object.keys(withObj).length > 0 ? withObj : undefined,
    };
};

// ─── List tasks ────────────────────────────────────────────────────

export const listTasks = async (
    query: ValidatedQuery,
): Promise<PaginatedResult<Record<string, unknown>>> => {
    const { pagination, sort, populate } = query;
    const { page, limit } = pagination;
    const { sortBy, sortOrder } = sort;

    const where = buildWhere(tasks, query);
    const offset = getOffset({ page, limit });
    const sortCol = getSortColumn(sortBy);
    const orderFn = sortOrder === 'desc' ? desc : asc;

    const { columns, with: withRels } = buildPopulateOptions(populate);

    const [items, totalResult] = await Promise.all([
        db.query.tasks.findMany({
            columns,
            with: withRels,
            where,
            limit,
            offset,
            orderBy: [orderFn(sortCol), tasks.id],
        }),
        db.select({ total: count() }).from(tasks).where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;
    return buildPaginatedResult(items as Record<string, unknown>[], total, { page, limit });
};

// ─── Get task by ID ────────────────────────────────────────────────

export const getTaskById = async (id: string, populate?: PopulateConfig) => {
    const options: Parameters<typeof db.query.tasks.findFirst>[0] = {
        where: eq(tasks.id, id),
    };

    if (populate) {
        const { columns, with: withRels } = buildPopulateOptions(populate);
        options.columns = columns;
        options.with = withRels;
    } else {
        // Default: all columns + all relations
        options.with = { notes: true };
    }

    const task = await db.query.tasks.findFirst(options);

    if (!task) {
        throw notFoundError('Task', id);
    }

    return task;
};

// ─── Create task ───────────────────────────────────────────────────

export const createTask = async (input: CreateTaskInput) => {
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
) => {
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

export const deleteTask = async (id: string) => {
    await getTaskById(id);

    const result = await db.delete(tasks).where(eq(tasks.id, id)).returning();
    const task = result[0];

    if (!task) {
        throw new Error('Failed to delete task');
    }

    return task;
};
