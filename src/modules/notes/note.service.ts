import { eq, count, asc, desc, type Column, getTableColumns } from 'drizzle-orm';
import { db } from '@/db/drizzle.js';
import { notes, tasks } from '@/db/schema.js';
import { notFoundError } from '@/core/error-handler.js';
import {
    buildPaginatedResult,
    getOffset,
    type PaginatedResult,
} from '@/core/pagination.js';
import { buildWhere, type ValidatedQuery, type PopulateConfig } from '@/core/filters/index.js';
import type { CreateNoteInput, UpdateNoteInput } from '@/modules/notes/note.schema.js';

// ─── Helper: resolve sort column ───────────────────────────────────

const getSortColumn = (sortBy?: string): Column => {
    if (!sortBy) return notes.createdAt;
    const columns = getTableColumns(notes) as Record<string, Column>;
    return columns[sortBy] ?? notes.createdAt;
};

// ─── Helper: build Drizzle columns/with from populate config ───────

const buildPopulateOptions = (populate: PopulateConfig) => {
    const columnsObj: Record<string, true> = { id: true };
    for (const col of populate.columns) {
        columnsObj[col] = true;
    }

    const withObj: Record<string, true> = {};
    for (const rel of populate.relations) {
        withObj[rel] = true;
    }

    return {
        columns: columnsObj,
        with: Object.keys(withObj).length > 0 ? withObj : undefined,
    };
};

// ─── List notes ────────────────────────────────────────────────────

export const listNotes = async (
    query: ValidatedQuery,
): Promise<PaginatedResult<Record<string, unknown>>> => {
    const { pagination, sort, populate } = query;
    const { page, limit } = pagination;
    const { sortBy, sortOrder } = sort;

    const where = buildWhere(notes, query);
    const offset = getOffset({ page, limit });
    const sortCol = getSortColumn(sortBy);
    const orderFn = sortOrder === 'desc' ? desc : asc;

    const { columns, with: withRels } = buildPopulateOptions(populate);

    const [items, totalResult] = await Promise.all([
        db.query.notes.findMany({
            columns,
            with: withRels,
            where,
            limit,
            offset,
            orderBy: [orderFn(sortCol), notes.id],
        }),
        db.select({ total: count() }).from(notes).where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;
    return buildPaginatedResult(items as Record<string, unknown>[], total, { page, limit });
};

// ─── Get note by ID ────────────────────────────────────────────────

export const getNoteById = async (id: string, populate?: PopulateConfig) => {
    const options: Parameters<typeof db.query.notes.findFirst>[0] = {
        where: eq(notes.id, id),
    };

    if (populate) {
        const { columns, with: withRels } = buildPopulateOptions(populate);
        options.columns = columns;
        options.with = withRels;
    } else {
        options.with = { task: true };
    }

    const note = await db.query.notes.findFirst(options);

    if (!note) {
        throw notFoundError('Note', id);
    }

    return note;
};

// ─── Create note ───────────────────────────────────────────────────

export const createNote = async (input: CreateNoteInput) => {
    // Verify task exists
    const task = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, input.taskId)).limit(1);
    if (task.length === 0) {
        throw notFoundError('Task', input.taskId);
    }

    const result = await db.insert(notes).values(input).returning();
    const note = result[0];

    if (!note) {
        throw new Error('Failed to create note');
    }

    return note;
};

// ─── Update note ───────────────────────────────────────────────────

export const updateNote = async (id: string, input: UpdateNoteInput) => {
    await getNoteById(id);

    const result = await db
        .update(notes)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(notes.id, id))
        .returning();
    const note = result[0];

    if (!note) {
        throw new Error('Failed to update note');
    }

    return note;
};

// ─── Delete note ───────────────────────────────────────────────────

export const deleteNote = async (id: string) => {
    await getNoteById(id);

    const result = await db.delete(notes).where(eq(notes.id, id)).returning();
    const note = result[0];

    if (!note) {
        throw new Error('Failed to delete note');
    }

    return note;
};
