import { Hono } from 'hono';
import { zValidator } from '@/core/validate.js';
import {
    createNoteSchema,
    updateNoteSchema,
    noteIdParamSchema,
    listNotesQuerySchema,
    populateNotesSchema,
} from '@/modules/notes/note.schema.js';
import * as noteService from '@/modules/notes/note.service.js';

export const noteRoutes = new Hono();

// ─── List notes ────────────────────────────────────────────────────
noteRoutes.get('/', zValidator('query', listNotesQuerySchema), async (c) => {
    const query = c.req.valid('query');
    const result = await noteService.listNotes(query);
    return c.json({ success: true, data: result });
});

// ─── Get note by ID ────────────────────────────────────────────────
noteRoutes.get(
    '/:id',
    zValidator('param', noteIdParamSchema),
    zValidator('query', populateNotesSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const { populate } = c.req.valid('query');
        const note = await noteService.getNoteById(id, populate);
        return c.json({ success: true, data: note });
    },
);

// ─── Create note ───────────────────────────────────────────────────
noteRoutes.post(
    '/',
    zValidator('json', createNoteSchema),
    async (c) => {
        const input = c.req.valid('json');
        const note = await noteService.createNote(input);
        return c.json({ success: true, data: note }, 201);
    },
);

// ─── Update note ───────────────────────────────────────────────────
noteRoutes.patch(
    '/:id',
    zValidator('param', noteIdParamSchema),
    zValidator('json', updateNoteSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const input = c.req.valid('json');
        const note = await noteService.updateNote(id, input);
        return c.json({ success: true, data: note });
    },
);

// ─── Delete note ───────────────────────────────────────────────────
noteRoutes.delete(
    '/:id',
    zValidator('param', noteIdParamSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const note = await noteService.deleteNote(id);
        return c.json({ success: true, data: note });
    },
);
