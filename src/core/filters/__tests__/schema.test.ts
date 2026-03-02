import { describe, test, expect } from 'bun:test';
import { createQuerySchema } from '@/core/filters/schema.js';
import { tasks, notes } from '@/db/schema.js';

// ─── Schema from the tasks table (mirrors task.schema.ts) ──────────

const tasksSchema = createQuerySchema(tasks, {
    searchColumns: ['title', 'description'],
    omit: ['updatedAt'],
});

const notesSchema = createQuerySchema(notes, {
    searchColumns: ['title', 'description'],
    omit: ['updatedAt'],
});

// ─── Helper: simulate flat query params from Hono ──────────────────

const parse = (schema: typeof tasksSchema, params: Record<string, string>) => schema.parse(params);
const safeParse = (schema: typeof tasksSchema, params: Record<string, string>) => schema.safeParse(params);

// ═══════════════════════════════════════════════════════════════════
// Pagination
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — pagination', () => {
    test('defaults page=1, limit=20 when omitted', () => {
        const result = parse(tasksSchema, {});
        expect(result.pagination.page).toBe(1);
        expect(result.pagination.limit).toBe(20);
    });

    test('coerces string page and limit to numbers', () => {
        const result = parse(tasksSchema, { page: '3', limit: '10' });
        expect(result.pagination.page).toBe(3);
        expect(result.pagination.limit).toBe(10);
    });

    test('rejects non-positive page', () => {
        const r = safeParse(tasksSchema, { page: '0' });
        expect(r.success).toBe(false);
    });

    test('rejects limit > 100', () => {
        const r = safeParse(tasksSchema, { limit: '101' });
        expect(r.success).toBe(false);
    });

    test('rejects non-integer page', () => {
        const r = safeParse(tasksSchema, { page: '1.5' });
        expect(r.success).toBe(false);
    });
});

// ═══════════════════════════════════════════════════════════════════
// Sort
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — sort', () => {
    test('defaults sortOrder to asc', () => {
        const result = parse(tasksSchema, {});
        expect(result.sort.sortOrder).toBe('asc');
        expect(result.sort.sortBy).toBeUndefined();
    });

    test('accepts valid sortBy column', () => {
        const result = parse(tasksSchema, { sortBy: 'title', sortOrder: 'desc' });
        expect(result.sort.sortBy).toBe('title');
        expect(result.sort.sortOrder).toBe('desc');
    });

    test('accepts createdAt as sortBy', () => {
        const result = parse(tasksSchema, { sortBy: 'createdAt' });
        expect(result.sort.sortBy).toBe('createdAt');
    });

    test('rejects invalid sortBy column', () => {
        const r = safeParse(tasksSchema, { sortBy: 'nonexistent' });
        expect(r.success).toBe(false);
    });

    test('rejects omitted column in sortBy', () => {
        const r = safeParse(tasksSchema, { sortBy: 'updatedAt' });
        expect(r.success).toBe(false);
    });

    test('rejects invalid sortOrder', () => {
        const r = safeParse(tasksSchema, { sortOrder: 'random' });
        expect(r.success).toBe(false);
    });
});

// ═══════════════════════════════════════════════════════════════════
// Search
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — search', () => {
    test('passes search string through', () => {
        const result = parse(tasksSchema, { search: 'hello' });
        expect(result.search).toBe('hello');
    });

    test('search is optional', () => {
        const result = parse(tasksSchema, {});
        expect(result.search).toBeUndefined();
    });

    test('search carries configured searchColumns', () => {
        const result = parse(tasksSchema, { search: 'test' });
        expect(result.searchColumns).toEqual(['title', 'description']);
    });
});

// ═══════════════════════════════════════════════════════════════════
// Bracket filters — enum (status)
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — enum filters', () => {
    test('parses status[eq]=todo', () => {
        const result = parse(tasksSchema, { 'status[eq]': 'todo' });
        expect(result.filters.status?.eq).toBe('todo');
    });

    test('parses status[neq]=done', () => {
        const result = parse(tasksSchema, { 'status[neq]': 'done' });
        expect(result.filters.status?.neq).toBe('done');
    });

    test('parses status[in]=todo,in_progress', () => {
        const result = parse(tasksSchema, { 'status[in]': 'todo,in_progress' });
        expect(result.filters.status?.in).toBe('todo,in_progress');
    });

    test('rejects invalid enum value', () => {
        const r = safeParse(tasksSchema, { 'status[eq]': 'invalid' });
        expect(r.success).toBe(false);
        if (!r.success) {
            const msg = r.error.issues.map((i) => i.message).join('; ');
            expect(msg).toContain("allowed: todo, in_progress, done");
        }
    });

    test('rejects invalid value in status[in]', () => {
        const r = safeParse(tasksSchema, { 'status[in]': 'todo,INVALID' });
        expect(r.success).toBe(false);
    });

    test('silently ignores disallowed operator (like) on enum', () => {
        // like is not in OPERATORS_BY_CATEGORY.enum, so Zod strips it
        const result = parse(tasksSchema, { 'status[like]': 'todo' });
        expect(result.filters.status?.like).toBeUndefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Bracket filters — UUID (id)
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — UUID filters', () => {
    const validUUID = '3a2e39d4-9f3f-476d-b618-725781d7dcfe';

    test('parses id[eq] with valid UUID', () => {
        const result = parse(tasksSchema, { 'id[eq]': validUUID });
        expect(result.filters.id?.eq).toBe(validUUID);
    });

    test('rejects id[eq] with invalid UUID', () => {
        const r = safeParse(tasksSchema, { 'id[eq]': 'not-a-uuid' });
        expect(r.success).toBe(false);
        if (!r.success) {
            const msg = r.error.issues.map((i) => i.message).join('; ');
            expect(msg).toContain("Invalid UUID");
        }
    });

    test('parses id[in] with multiple valid UUIDs', () => {
        const uuid2 = '3d57fca9-ea56-4853-a933-74ddec626dfe';
        const result = parse(tasksSchema, { 'id[in]': `${validUUID},${uuid2}` });
        expect(result.filters.id?.in).toBe(`${validUUID},${uuid2}`);
    });

    test('rejects id[in] with any invalid UUID', () => {
        const r = safeParse(tasksSchema, { 'id[in]': `${validUUID},bad-id` });
        expect(r.success).toBe(false);
    });

    test('validates taskId UUID on notes schema', () => {
        const r = safeParse(notesSchema, { 'taskId[eq]': 'not-uuid' });
        expect(r.success).toBe(false);
    });
});

// ═══════════════════════════════════════════════════════════════════
// Bracket filters — date (createdAt)
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — date filters', () => {
    test('parses createdAt[gte] with valid ISO date', () => {
        const result = parse(tasksSchema, { 'createdAt[gte]': '2024-01-01' });
        expect(result.filters.createdAt?.gte).toBe('2024-01-01');
    });

    test('parses createdAt[lt] with ISO datetime', () => {
        const result = parse(tasksSchema, { 'createdAt[lt]': '2024-12-31T23:59:59Z' });
        expect(result.filters.createdAt?.lt).toBe('2024-12-31T23:59:59Z');
    });

    test('rejects invalid date', () => {
        const r = safeParse(tasksSchema, { 'createdAt[gte]': 'not-a-date' });
        expect(r.success).toBe(false);
        if (!r.success) {
            const msg = r.error.issues.map((i) => i.message).join('; ');
            expect(msg).toContain("Invalid date");
        }
    });
});

// ═══════════════════════════════════════════════════════════════════
// Bracket filters — string (title, description)
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — string filters', () => {
    test('parses title[like]=test', () => {
        const result = parse(tasksSchema, { 'title[like]': 'test' });
        expect(result.filters.title?.like).toBe('test');
    });

    test('parses title[eq]=exact', () => {
        const result = parse(tasksSchema, { 'title[eq]': 'exact match' });
        expect(result.filters.title?.eq).toBe('exact match');
    });

    test('parses description[isNull]=true', () => {
        const result = parse(tasksSchema, { 'description[isNull]': 'true' });
        expect(result.filters.description?.isNull).toBe('true');
    });
});

// ═══════════════════════════════════════════════════════════════════
// Omitted columns
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — omitted columns', () => {
    test('ignores filters on omitted column (updatedAt)', () => {
        const result = parse(tasksSchema, { 'updatedAt[gte]': '2024-01-01' });
        // updatedAt is omitted, so the filter is silently dropped
        expect(result.filters.updatedAt).toBeUndefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Unknown fields / edge cases
// ═══════════════════════════════════════════════════════════════════

describe('createQuerySchema — edge cases', () => {
    test('ignores bare non-reserved params', () => {
        const result = parse(tasksSchema, { foo: 'bar' });
        // foo is not a bracket key and not reserved, so it's skipped
        expect(result.filters).toEqual({});
    });

    test('ignores unknown operators', () => {
        const result = parse(tasksSchema, { 'status[xxx]': 'todo' });
        expect(result.filters).toEqual({});
    });

    test('handles multiple filters on different fields', () => {
        const validUUID = '3a2e39d4-9f3f-476d-b618-725781d7dcfe';
        const result = parse(tasksSchema, {
            'status[eq]': 'todo',
            'id[eq]': validUUID,
            'createdAt[gte]': '2024-01-01',
        });
        expect(result.filters.status?.eq).toBe('todo');
        expect(result.filters.id?.eq).toBe(validUUID);
        expect(result.filters.createdAt?.gte).toBe('2024-01-01');
    });

    test('handles combined filters + pagination + sort + search', () => {
        const result = parse(tasksSchema, {
            'status[eq]': 'todo',
            page: '2',
            limit: '5',
            sortBy: 'title',
            sortOrder: 'desc',
            search: 'auth',
        });
        expect(result.pagination).toEqual({ page: 2, limit: 5 });
        expect(result.sort).toEqual({ sortBy: 'title', sortOrder: 'desc' });
        expect(result.search).toBe('auth');
        expect(result.filters.status?.eq).toBe('todo');
    });

    test('output conforms to ValidatedQuery shape', () => {
        const result = parse(tasksSchema, {});
        expect(result).toHaveProperty('pagination');
        expect(result).toHaveProperty('sort');
        expect(result).toHaveProperty('filters');
        expect(result).toHaveProperty('searchColumns');
        expect(result.pagination).toHaveProperty('page');
        expect(result.pagination).toHaveProperty('limit');
        expect(result.sort).toHaveProperty('sortOrder');
    });
});
