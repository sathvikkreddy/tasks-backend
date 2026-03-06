import { eq, count, asc, desc } from 'drizzle-orm';
import { db } from '@/db/drizzle.js';
import { tags } from '@/db/schema.js';
import { notFoundError } from '@/core/error-handler.js';
import {
    buildPaginatedResult,
    getOffset,
    type PaginatedResult,
} from '@/core/pagination.js';
import {
    buildWhere,
    buildPopulateOptions,
    getSortColumn,
    type ValidatedQuery,
    type PopulateConfig,
} from '@/core/filters/index.js';
import type { CreateTagInput, UpdateTagInput } from '@/modules/tags/tag.schema.js';

// ─── List tags ─────────────────────────────────────────────────────

export const listTags = async (
    query: ValidatedQuery,
): Promise<PaginatedResult<Record<string, unknown>>> => {
    const { pagination, sort, populate } = query;
    const { page, limit } = pagination;
    const { sortBy, sortOrder } = sort;

    const where = buildWhere(tags, query);
    const offset = getOffset({ page, limit });
    const sortCol = getSortColumn(tags, sortBy);
    const orderFn = sortOrder === 'desc' ? desc : asc;

    const { columns, with: withRels } = buildPopulateOptions(populate);

    const [items, totalResult] = await Promise.all([
        db.query.tags.findMany({
            columns,
            with: withRels,
            where,
            limit,
            offset,
            orderBy: [orderFn(sortCol), tags.id],
        }),
        db.select({ total: count() }).from(tags).where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;
    return buildPaginatedResult(items as Record<string, unknown>[], total, { page, limit });
};

// ─── Get tag by ID ─────────────────────────────────────────────────

export const getTagById = async (id: string, populate?: PopulateConfig) => {
    const options: Parameters<typeof db.query.tags.findFirst>[0] = {
        where: eq(tags.id, id),
    };

    if (populate) {
        const { columns, with: withRels } = buildPopulateOptions(populate);
        options.columns = columns;
        options.with = withRels;
    } else {
        options.with = { taskTags: true };
    }

    const tag = await db.query.tags.findFirst(options);

    if (!tag) {
        throw notFoundError('Tag', id);
    }

    return tag;
};

// ─── Create tag ────────────────────────────────────────────────────

export const createTag = async (input: CreateTagInput) => {
    const result = await db.insert(tags).values(input).returning();
    const tag = result[0];

    if (!tag) {
        throw new Error('Failed to create tag');
    }

    return tag;
};

// ─── Update tag ────────────────────────────────────────────────────

export const updateTag = async (id: string, input: UpdateTagInput) => {
    await getTagById(id);

    const result = await db
        .update(tags)
        .set(input)
        .where(eq(tags.id, id))
        .returning();
    const tag = result[0];

    if (!tag) {
        throw new Error('Failed to update tag');
    }

    return tag;
};

// ─── Delete tag ────────────────────────────────────────────────────

export const deleteTag = async (id: string) => {
    await getTagById(id);

    const result = await db.delete(tags).where(eq(tags.id, id)).returning();
    const tag = result[0];

    if (!tag) {
        throw new Error('Failed to delete tag');
    }

    return tag;
};
