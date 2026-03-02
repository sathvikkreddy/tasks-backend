import { describe, test, expect } from 'bun:test';
import { buildWhere } from '@/core/filters/apply.js';
import { tasks } from '@/db/schema.js';
import type { ValidatedQuery } from '@/core/filters/types.js';

// ─── Helper: build a ValidatedQuery with defaults ──────────────────

const makeQuery = (overrides: Partial<ValidatedQuery> = {}): ValidatedQuery => ({
    pagination: { page: 1, limit: 20 },
    sort: { sortOrder: 'asc' },
    searchColumns: ['title', 'description'],
    filters: {},
    populate: { columns: [], relations: [] },
    ...overrides,
});

// ═══════════════════════════════════════════════════════════════════
// Empty / undefined results
// ═══════════════════════════════════════════════════════════════════

describe('buildWhere — empty cases', () => {
    test('returns undefined for empty filters and no search', () => {
        const result = buildWhere(tasks, makeQuery());
        expect(result).toBeUndefined();
    });

    test('returns undefined for empty filters and no search columns', () => {
        const result = buildWhere(tasks, makeQuery({ searchColumns: [] }));
        expect(result).toBeUndefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Single filter conditions
// ═══════════════════════════════════════════════════════════════════

describe('buildWhere — single filters', () => {
    test('builds eq condition for enum field', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { status: { eq: 'todo' } },
        }));
        expect(result).toBeDefined();
        // Verify it produces SQL (Drizzle SQL objects have a toSQL method or queryChunks)
        expect(result).toHaveProperty('queryChunks');
    });

    test('builds eq condition for string field', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { title: { eq: 'Test Task' } },
        }));
        expect(result).toBeDefined();
    });

    test('builds neq condition', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { status: { neq: 'done' } },
        }));
        expect(result).toBeDefined();
    });

    test('builds like condition for string field', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { title: { like: 'test' } },
        }));
        expect(result).toBeDefined();
    });

    test('builds in condition', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { status: { in: 'todo,in_progress' } },
        }));
        expect(result).toBeDefined();
    });

    test('builds isNull condition', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { description: { isNull: 'true' } },
        }));
        expect(result).toBeDefined();
    });

    test('isNull=false returns undefined (skipped)', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { description: { isNull: 'false' } },
        }));
        expect(result).toBeUndefined();
    });

    test('builds gte condition for date field', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { createdAt: { gte: '2024-01-01' } },
        }));
        expect(result).toBeDefined();
    });

    test('builds lt condition for date field', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { createdAt: { lt: '2025-01-01' } },
        }));
        expect(result).toBeDefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Multiple filters (AND)
// ═══════════════════════════════════════════════════════════════════

describe('buildWhere — multiple filters', () => {
    test('combines multiple field filters with AND', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: {
                status: { eq: 'todo' },
                title: { like: 'test' },
            },
        }));
        expect(result).toBeDefined();
    });

    test('combines multiple operators on same field', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: {
                createdAt: { gte: '2024-01-01', lt: '2025-01-01' },
            },
        }));
        expect(result).toBeDefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Search conditions
// ═══════════════════════════════════════════════════════════════════

describe('buildWhere — search', () => {
    test('builds OR search across configured columns', () => {
        const result = buildWhere(tasks, makeQuery({
            search: 'hello',
        }));
        expect(result).toBeDefined();
    });

    test('no search condition when search is empty', () => {
        const result = buildWhere(tasks, makeQuery({
            search: undefined,
        }));
        expect(result).toBeUndefined();
    });

    test('no search condition when searchColumns is empty', () => {
        const result = buildWhere(tasks, makeQuery({
            search: 'hello',
            searchColumns: [],
        }));
        expect(result).toBeUndefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Filters + Search combined
// ═══════════════════════════════════════════════════════════════════

describe('buildWhere — filters + search combined', () => {
    test('combines filters AND search with AND', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { status: { eq: 'todo' } },
            search: 'hello',
        }));
        expect(result).toBeDefined();
    });
});

// ═══════════════════════════════════════════════════════════════════
// Unknown field (should skip gracefully)
// ═══════════════════════════════════════════════════════════════════

describe('buildWhere — unknown fields', () => {
    test('ignores unknown field in filters', () => {
        const result = buildWhere(tasks, makeQuery({
            filters: { nonexistent: { eq: 'value' } },
        }));
        expect(result).toBeUndefined();
    });
});
