import type { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import type { tasks } from '@/db/schema.js';

export type Task = InferSelectModel<typeof tasks>;
export type NewTask = InferInsertModel<typeof tasks>;

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface TaskFilters {
    status?: TaskStatus;
    search?: string;
}

export interface UpdateTaskInput {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
}
