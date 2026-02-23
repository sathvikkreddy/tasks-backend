import type { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import type { notes } from '@/db/schema.js';

export type Note = InferSelectModel<typeof notes>;
export type NewNote = InferInsertModel<typeof notes>;
