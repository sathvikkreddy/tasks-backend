import { z } from 'zod';
import { tasks } from '@/db/schema.js';
import { createQuerySchema, createPopulateSchema } from '@/core/filters/index.js';

// ─── Task status enum ──────────────────────────────────────────────

export const taskStatusValues = ['todo', 'in_progress', 'done'] as const;

// ─── Mutation schemas ──────────────────────────────────────────────

export const createTaskSchema = z.object({
    title: z.string().min(1, 'Title is required').max(255),
    description: z.string().max(2000).nullish(),
    status: z.enum(taskStatusValues).optional().default('todo'),
});

export const updateTaskSchema = z.object({
    title: z.string().min(1).max(255).optional(),
    description: z.string().max(2000).nullish(),
    status: z.enum(taskStatusValues).optional(),
}).refine(
    (data) => Object.keys(data).length > 0,
    { message: 'At least one field must be provided' },
);

export const taskIdParamSchema = z.object({
    id: z.uuid('Invalid task ID format'),
});

// ─── List query schema (auto-generated from Drizzle table) ────────

export const listTasksQuerySchema = createQuerySchema(tasks, {
    searchColumns: ['title', 'description'],
    omit: ['updatedAt'],
    hidden: ['updatedAt'],
});

export const populateTasksSchema = createPopulateSchema(tasks, {
    hidden: ['updatedAt'],
});

// ─── Types ─────────────────────────────────────────────────────────

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskIdParam = z.infer<typeof taskIdParamSchema>;

