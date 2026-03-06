import { z } from 'zod';
import { notes } from '@/db/schema.js';
import { createQuerySchema, createPopulateSchema } from '@/core/filters/index.js';

// ─── Mutation schemas ──────────────────────────────────────────────

export const createNoteSchema = z.object({
    taskId: z.uuid('Invalid task ID format'),
    title: z.string().min(1, 'Title is required').max(255),
    description: z.string().max(2000).nullish(),
});

export const updateNoteSchema = z.object({
    title: z.string().min(1).max(255).optional(),
    description: z.string().max(2000).nullish(),
}).refine(
    (data) => Object.keys(data).length > 0,
    { message: 'At least one field must be provided' },
);

export const noteIdParamSchema = z.object({
    id: z.uuid('Invalid note ID format'),
});

// ─── List query schema (auto-generated from Drizzle table) ────────

export const listNotesQuerySchema = createQuerySchema(notes, {
    searchColumns: ['title', 'description'],
    omit: ['updatedAt'],
    hidden: ['updatedAt'],
});

export const populateNotesSchema = createPopulateSchema(notes, {
    hidden: ['updatedAt'],
});

// ─── Types ─────────────────────────────────────────────────────────

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
