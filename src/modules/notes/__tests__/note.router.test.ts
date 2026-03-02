import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { createApp } from '@/app.js';

// ─── App instance for integration testing ──────────────────────────

const app = createApp();

const tasksApi = (path: string, init?: RequestInit) =>
    app.request(`http://localhost/api/v1/tasks${path}`, init);

const notesApi = (path: string, init?: RequestInit) =>
    app.request(`http://localhost/api/v1/notes${path}`, init);

const json = async (res: Response) => res.json() as Promise<Record<string, unknown>>;

// ─── Shared test data ──────────────────────────────────────────────

let parentTaskId: string;
const createdNoteIds: string[] = [];

beforeAll(async () => {
    // Create a parent task for note tests
    const res = await tasksApi('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Parent task for note tests' }),
    });
    const body = await json(res);
    parentTaskId = (body.data as { id: string }).id;
});

afterAll(async () => {
    // Clean up notes
    for (const id of createdNoteIds) {
        await notesApi(`/${id}`, { method: 'DELETE' });
    }
    // Clean up parent task
    if (parentTaskId) {
        await tasksApi(`/${parentTaskId}`, { method: 'DELETE' });
    }
});

// ═══════════════════════════════════════════════════════════════════
// GET /api/v1/notes — List
// ═══════════════════════════════════════════════════════════════════

describe('GET /notes — list', () => {
    test('returns 200 with paginated data', async () => {
        const res = await notesApi('?page=1&limit=5');
        expect(res.status).toBe(200);
        const body = await json(res);
        expect(body.success).toBe(true);
        const data = body.data as Record<string, unknown>;
        expect(data).toHaveProperty('items');
        expect(data).toHaveProperty('pagination');
    });

    test('returns 400 for invalid UUID filter', async () => {
        const res = await notesApi('?taskId%5Beq%5D=not-a-uuid');
        expect(res.status).toBe(400);
    });

    test('filters by taskId[eq] with valid UUID', async () => {
        const res = await notesApi(`?taskId%5Beq%5D=${parentTaskId}`);
        expect(res.status).toBe(200);
    });

    test('rejects invalid sortBy', async () => {
        const res = await notesApi('?sortBy=nonexistent');
        expect(res.status).toBe(400);
    });

    test('search works', async () => {
        const res = await notesApi('?search=test');
        expect(res.status).toBe(200);
    });
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/v1/notes — Create
// ═══════════════════════════════════════════════════════════════════

describe('POST /notes — create', () => {
    test('creates a note with valid taskId', async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId: parentTaskId,
                title: 'Test note from integration test',
            }),
        });
        expect(res.status).toBe(201);
        const body = await json(res);
        expect(body.success).toBe(true);
        const data = body.data as { id: string; title: string; taskId: string };
        expect(data.title).toBe('Test note from integration test');
        expect(data.taskId).toBe(parentTaskId);
        createdNoteIds.push(data.id);
    });

    test('creates a note with description', async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId: parentTaskId,
                title: 'Detailed note',
                description: 'Some details here',
            }),
        });
        expect(res.status).toBe(201);
        const body = await json(res);
        const data = body.data as { id: string; description: string };
        expect(data.description).toBe('Some details here');
        createdNoteIds.push(data.id);
    });

    test('returns 400 for missing title', async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ taskId: parentTaskId }),
        });
        expect(res.status).toBe(400);
    });

    test('returns 400 for missing taskId', async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Orphan note' }),
        });
        expect(res.status).toBe(400);
    });

    test('returns 400 for invalid taskId format', async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ taskId: 'not-a-uuid', title: 'Bad ref' }),
        });
        expect(res.status).toBe(400);
    });

    test('returns 404 for nonexistent taskId', async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId: '00000000-0000-0000-0000-000000000000',
                title: 'Ghost parent',
            }),
        });
        expect(res.status).toBe(404);
    });
});

// ═══════════════════════════════════════════════════════════════════
// GET /api/v1/notes/:id — Get by ID
// ═══════════════════════════════════════════════════════════════════

describe('GET /notes/:id — get by ID', () => {
    let testNoteId: string;

    beforeAll(async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId: parentTaskId,
                title: 'Note for get test',
            }),
        });
        const body = await json(res);
        testNoteId = (body.data as { id: string }).id;
        createdNoteIds.push(testNoteId);
    });

    test('returns the note with parent task when populated', async () => {
        const res = await notesApi(`/${testNoteId}?populate=task`);
        expect(res.status).toBe(200);
        const body = await json(res);
        expect(body.success).toBe(true);
        const data = body.data as { id: string; task: { id: string } };
        expect(data.id).toBe(testNoteId);
        expect(data.task).toBeDefined();
        expect(data.task.id).toBe(parentTaskId);
    });

    test('returns note without task by default', async () => {
        const res = await notesApi(`/${testNoteId}`);
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as Record<string, unknown>;
        expect(data.id).toBe(testNoteId);
        expect(data.task).toBeUndefined();
    });

    test('returns 400 for invalid UUID', async () => {
        const res = await notesApi('/bad-id');
        expect(res.status).toBe(400);
    });

    test('returns 404 for nonexistent UUID', async () => {
        const res = await notesApi('/00000000-0000-0000-0000-000000000000');
        expect(res.status).toBe(404);
    });
});

// ═══════════════════════════════════════════════════════════════════
// PATCH /api/v1/notes/:id — Update
// ═══════════════════════════════════════════════════════════════════

describe('PATCH /notes/:id — update', () => {
    let testNoteId: string;

    beforeAll(async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId: parentTaskId,
                title: 'Note for update test',
            }),
        });
        const body = await json(res);
        testNoteId = (body.data as { id: string }).id;
        createdNoteIds.push(testNoteId);
    });

    test('updates note title', async () => {
        const res = await notesApi(`/${testNoteId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Updated note title' }),
        });
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { title: string };
        expect(data.title).toBe('Updated note title');
    });

    test('updates note description', async () => {
        const res = await notesApi(`/${testNoteId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ description: 'New description' }),
        });
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { description: string };
        expect(data.description).toBe('New description');
    });

    test('returns 400 for empty update body', async () => {
        const res = await notesApi(`/${testNoteId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
        });
        expect(res.status).toBe(400);
    });

    test('returns 404 for nonexistent note', async () => {
        const res = await notesApi('/00000000-0000-0000-0000-000000000000', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'ghost' }),
        });
        expect(res.status).toBe(404);
    });
});

// ═══════════════════════════════════════════════════════════════════
// DELETE /api/v1/notes/:id — Delete
// ═══════════════════════════════════════════════════════════════════

describe('DELETE /notes/:id — delete', () => {
    let testNoteId: string;

    beforeAll(async () => {
        const res = await notesApi('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId: parentTaskId,
                title: 'Note for delete test',
            }),
        });
        const body = await json(res);
        testNoteId = (body.data as { id: string }).id;
    });

    test('deletes the note', async () => {
        const res = await notesApi(`/${testNoteId}`, { method: 'DELETE' });
        expect(res.status).toBe(200);
        const body = await json(res);
        expect(body.success).toBe(true);
    });

    test('returns 404 when deleting again', async () => {
        const res = await notesApi(`/${testNoteId}`, { method: 'DELETE' });
        expect(res.status).toBe(404);
    });

    test('returns 400 for invalid UUID', async () => {
        const res = await notesApi('/bad-id', { method: 'DELETE' });
        expect(res.status).toBe(400);
    });
});
