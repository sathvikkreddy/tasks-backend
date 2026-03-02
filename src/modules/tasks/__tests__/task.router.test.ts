import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { createApp } from '@/app.js';

// ─── App instance for integration testing ──────────────────────────

const app = createApp();

const api = (path: string, init?: RequestInit) =>
    app.request(`http://localhost/api/v1/tasks${path}`, init);

const json = async (res: Response) => res.json() as Promise<Record<string, unknown>>;

// ─── Track created IDs for cleanup ─────────────────────────────────

const createdIds: string[] = [];

afterAll(async () => {
    // Clean up any tasks created during tests
    for (const id of createdIds) {
        await api(`/${id}`, { method: 'DELETE' });
    }
});

// ═══════════════════════════════════════════════════════════════════
// GET /api/v1/tasks — List
// ═══════════════════════════════════════════════════════════════════

describe('GET /tasks — list', () => {
    test('returns 200 with paginated data', async () => {
        const res = await api('?page=1&limit=5');
        expect(res.status).toBe(200);
        const body = await json(res);
        expect(body.success).toBe(true);
        const data = body.data as Record<string, unknown>;
        expect(data).toHaveProperty('items');
        expect(data).toHaveProperty('pagination');
        expect(Array.isArray(data.items)).toBe(true);
        const pagination = data.pagination as Record<string, number>;
        expect(pagination.page).toBe(1);
        expect(pagination.limit).toBe(5);
    });

    test('filters by status[eq]=todo', async () => {
        const res = await api('?status%5Beq%5D=todo');
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { items: { status: string }[] };
        for (const item of data.items) {
            expect(item.status).toBe('todo');
        }
    });

    test('filters by status[in]=todo,in_progress', async () => {
        const res = await api('?status%5Bin%5D=todo,in_progress');
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { items: { status: string }[] };
        for (const item of data.items) {
            expect(['todo', 'in_progress']).toContain(item.status);
        }
    });

    test('returns 400 for invalid enum value', async () => {
        const res = await api('?status%5Beq%5D=invalid');
        expect(res.status).toBe(400);
        const body = await json(res);
        expect(body.success).toBe(false);
    });

    test('returns 400 for invalid UUID filter', async () => {
        const res = await api('?id%5Beq%5D=not-a-uuid');
        expect(res.status).toBe(400);
        const body = await json(res);
        expect(body.success).toBe(false);
    });

    test('search filters by title/description', async () => {
        const res = await api('?search=auth');
        expect(res.status).toBe(200);
    });

    test('sorts by title descending', async () => {
        const res = await api('?sortBy=title&sortOrder=desc&limit=100');
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { items: { title: string }[] };
        const titles = data.items.map((i) => i.title);
        // Verify consecutive pairs are in non-ascending order (DB collation)
        for (let i = 1; i < titles.length; i++) {
            expect(titles[i - 1]! >= titles[i]!).toBe(true);
        }
    });

    test('rejects invalid sortBy', async () => {
        const res = await api('?sortBy=nonexistent');
        expect(res.status).toBe(400);
    });

    test('pagination respects limit', async () => {
        const res = await api('?limit=2');
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { items: unknown[] };
        expect(data.items.length).toBeLessThanOrEqual(2);
    });

    test('defaults to page 1 with 20 items', async () => {
        const res = await api('');
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { pagination: { page: number; limit: number } };
        expect(data.pagination.page).toBe(1);
        expect(data.pagination.limit).toBe(20);
    });
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/v1/tasks — Create
// ═══════════════════════════════════════════════════════════════════

describe('POST /tasks — create', () => {
    test('creates a task with valid input', async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Test Task from integration test' }),
        });
        expect(res.status).toBe(201);
        const body = await json(res);
        expect(body.success).toBe(true);
        const data = body.data as { id: string; title: string; status: string };
        expect(data.title).toBe('Test Task from integration test');
        expect(data.status).toBe('todo');
        expect(data.id).toBeDefined();
        createdIds.push(data.id);
    });

    test('creates a task with all fields', async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title: 'Full test task',
                description: 'A detailed description',
                status: 'in_progress',
            }),
        });
        expect(res.status).toBe(201);
        const body = await json(res);
        const data = body.data as { title: string; description: string; status: string; id: string };
        expect(data.title).toBe('Full test task');
        expect(data.description).toBe('A detailed description');
        expect(data.status).toBe('in_progress');
        createdIds.push(data.id);
    });

    test('returns 400 for missing title', async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
        });
        expect(res.status).toBe(400);
    });

    test('returns 400 for invalid status', async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Bad status', status: 'invalid' }),
        });
        expect(res.status).toBe(400);
    });

    test('returns 400 for title too long', async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'x'.repeat(256) }),
        });
        expect(res.status).toBe(400);
    });
});

// ═══════════════════════════════════════════════════════════════════
// GET /api/v1/tasks/:id — Get by ID
// ═══════════════════════════════════════════════════════════════════

describe('GET /tasks/:id — get by ID', () => {
    let testTaskId: string;

    beforeAll(async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Task for get test' }),
        });
        const body = await json(res);
        testTaskId = (body.data as { id: string }).id;
        createdIds.push(testTaskId);
    });

    test('returns the task with notes when populated', async () => {
        const res = await api(`/${testTaskId}?populate=notes`);
        expect(res.status).toBe(200);
        const body = await json(res);
        expect(body.success).toBe(true);
        const data = body.data as { id: string; title: string; notes: unknown[] };
        expect(data.id).toBe(testTaskId);
        expect(data.title).toBe('Task for get test');
        expect(Array.isArray(data.notes)).toBe(true);
    });

    test('returns task without notes by default', async () => {
        const res = await api(`/${testTaskId}`);
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as Record<string, unknown>;
        expect(data.id).toBe(testTaskId);
        expect(data.notes).toBeUndefined();
    });

    test('returns 400 for invalid UUID param', async () => {
        const res = await api('/not-a-uuid');
        expect(res.status).toBe(400);
    });

    test('returns 404 for nonexistent UUID', async () => {
        const res = await api('/00000000-0000-0000-0000-000000000000');
        expect(res.status).toBe(404);
    });
});

// ═══════════════════════════════════════════════════════════════════
// PATCH /api/v1/tasks/:id — Update
// ═══════════════════════════════════════════════════════════════════

describe('PATCH /tasks/:id — update', () => {
    let testTaskId: string;

    beforeAll(async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Task for update test' }),
        });
        const body = await json(res);
        testTaskId = (body.data as { id: string }).id;
        createdIds.push(testTaskId);
    });

    test('updates task title', async () => {
        const res = await api(`/${testTaskId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Updated title' }),
        });
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { title: string };
        expect(data.title).toBe('Updated title');
    });

    test('updates task status', async () => {
        const res = await api(`/${testTaskId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'done' }),
        });
        expect(res.status).toBe(200);
        const body = await json(res);
        const data = body.data as { status: string };
        expect(data.status).toBe('done');
    });

    test('returns 400 for empty update body', async () => {
        const res = await api(`/${testTaskId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
        });
        expect(res.status).toBe(400);
    });

    test('returns 404 for nonexistent task', async () => {
        const res = await api('/00000000-0000-0000-0000-000000000000', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'ghost' }),
        });
        expect(res.status).toBe(404);
    });
});

// ═══════════════════════════════════════════════════════════════════
// DELETE /api/v1/tasks/:id — Delete
// ═══════════════════════════════════════════════════════════════════

describe('DELETE /tasks/:id — delete', () => {
    let testTaskId: string;

    beforeAll(async () => {
        const res = await api('', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Task for delete test' }),
        });
        const body = await json(res);
        testTaskId = (body.data as { id: string }).id;
    });

    test('deletes the task', async () => {
        const res = await api(`/${testTaskId}`, { method: 'DELETE' });
        expect(res.status).toBe(200);
        const body = await json(res);
        expect(body.success).toBe(true);
    });

    test('returns 404 when deleting again', async () => {
        const res = await api(`/${testTaskId}`, { method: 'DELETE' });
        expect(res.status).toBe(404);
    });

    test('returns 400 for invalid UUID', async () => {
        const res = await api('/bad-id', { method: 'DELETE' });
        expect(res.status).toBe(400);
    });
});
