import { Hono } from 'hono';
import { zValidator } from '@/core/validate.js';
import {
    createTagSchema,
    updateTagSchema,
    tagIdParamSchema,
    listTagsQuerySchema,
    populateTagsSchema,
} from '@/modules/tags/tag.schema.js';
import * as tagService from '@/modules/tags/tag.service.js';

export const tagRoutes = new Hono();

// ─── List tags ─────────────────────────────────────────────────────
tagRoutes.get('/', zValidator('query', listTagsQuerySchema), async (c) => {
    const query = c.req.valid('query');
    const result = await tagService.listTags(query);
    return c.json({ success: true, data: result });
});

// ─── Get tag by ID ─────────────────────────────────────────────────
tagRoutes.get(
    '/:id',
    zValidator('param', tagIdParamSchema),
    zValidator('query', populateTagsSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const { populate } = c.req.valid('query');
        const tag = await tagService.getTagById(id, populate);
        return c.json({ success: true, data: tag });
    },
);

// ─── Create tag ────────────────────────────────────────────────────
tagRoutes.post(
    '/',
    zValidator('json', createTagSchema),
    async (c) => {
        const input = c.req.valid('json');
        const tag = await tagService.createTag(input);
        return c.json({ success: true, data: tag }, 201);
    },
);

// ─── Update tag ────────────────────────────────────────────────────
tagRoutes.patch(
    '/:id',
    zValidator('param', tagIdParamSchema),
    zValidator('json', updateTagSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const input = c.req.valid('json');
        const tag = await tagService.updateTag(id, input);
        return c.json({ success: true, data: tag });
    },
);

// ─── Delete tag ────────────────────────────────────────────────────
tagRoutes.delete(
    '/:id',
    zValidator('param', tagIdParamSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const tag = await tagService.deleteTag(id);
        return c.json({ success: true, data: tag });
    },
);
