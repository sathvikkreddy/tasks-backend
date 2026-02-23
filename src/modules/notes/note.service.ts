import { eq, count, asc, desc, type Column, getTableColumns } from 'drizzle-orm';
import { db } from '@/db/drizzle.js';
import { notes, tasks } from '@/db/schema.js';
import { notFoundError } from '@/core/error-handler.js';
import {
    buildPaginatedResult,
    getOffset,
    type PaginatedResult,
} from '@/core/pagination.js';
import { applyFilters, type FilterMap } from '@/core/filters/index.js';
import type { Note } from '@/modules/notes/note.types.js';
import type { CreateNoteInput, UpdateNoteInput } from '@/modules/notes/note.schema.js';
import { listNotesQuerySchema } from '@/modules/notes/note.schema.js';
import type { z } from 'zod';

// ─── Helper: resolve sort column ───────────────────────────────────

const getSortColumn = (sortBy?: string): Column => {
    if (!sortBy) return notes.createdAt;
    const columns = getTableColumns(notes) as Record<string, Column>;
    return columns[sortBy] ?? notes.createdAt;
};

// ─── List notes ────────────────────────────────────────────────────

export const listNotes = async (
    query: z.infer<typeof listNotesQuerySchema>,
    filters: FilterMap = {},
): Promise<PaginatedResult<Note>> => {
    const { page, limit, search, sortBy, sortOrder } = query;

    const where = applyFilters(notes, filters, {
        search,
        searchColumns: ['title', 'description'],
    });

    const offset = getOffset({ page, limit });
    const sortCol = getSortColumn(sortBy);
    const orderFn = sortOrder === 'desc' ? desc : asc;

    const [items, totalResult] = await Promise.all([
        db
            .select()
            .from(notes)
            .where(where)
            .limit(limit)
            .offset(offset)
            .orderBy(orderFn(sortCol), notes.id),
        db.select({ total: count() }).from(notes).where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;
    return buildPaginatedResult(items, total, { page, limit });
};

// ─── Get note by ID ────────────────────────────────────────────────

export const getNoteById = async (id: string) => {
    const note = await db.query.notes.findFirst({
        where: eq(notes.id, id),
        with: { task: true },
    });

    if (!note) {
        throw notFoundError('Note', id);
    }

    return note;
};

// ─── Create note ───────────────────────────────────────────────────

export const createNote = async (input: CreateNoteInput): Promise<Note> => {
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

export const updateNote = async (id: string, input: UpdateNoteInput): Promise<Note> => {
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

export const deleteNote = async (id: string): Promise<Note> => {
    await getNoteById(id);

    const result = await db.delete(notes).where(eq(notes.id, id)).returning();
    const note = result[0];

    if (!note) {
        throw new Error('Failed to delete note');
    }

    return note;
};
