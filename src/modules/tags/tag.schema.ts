import { z } from 'zod';
import { tags } from '@/db/schema.js';
import { createQuerySchema, createPopulateSchema } from '@/core/filters/index.js';

// ─── Mutation schemas ──────────────────────────────────────────────

export const createTagSchema = z.object({
    name: z.string().min(1, 'Name is required').max(50),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a valid hex color (e.g. #6366f1)').optional(),
});

export const updateTagSchema = z.object({
    name: z.string().min(1).max(50).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a valid hex color').optional(),
}).refine(
    (data) => Object.keys(data).length > 0,
    { message: 'At least one field must be provided' },
);

export const tagIdParamSchema = z.object({
    id: z.uuid('Invalid tag ID format'),
});

// ─── List query schema (auto-generated from Drizzle table) ────────

export const listTagsQuerySchema = createQuerySchema(tags, {
    searchColumns: ['name'],
    omit: [],
    hidden: [],
});

export const populateTagsSchema = createPopulateSchema(tags);

// ─── Types ─────────────────────────────────────────────────────────

export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
