import type { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import type { tags } from '@/db/schema.js';

export type Tag = InferSelectModel<typeof tags>;
export type NewTag = InferInsertModel<typeof tags>;
