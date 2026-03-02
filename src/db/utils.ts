import {
    extractTablesRelationalConfig,
    createTableRelationsHelpers,
    getTableName,
    type Table,
} from 'drizzle-orm';
import * as schema from '@/db/schema.js';

// ─── Pre-compute relational config at module load ──────────────────

const relationalConfig = extractTablesRelationalConfig(schema, createTableRelationsHelpers);

// ─── Public API ────────────────────────────────────────────────────

/**
 * Returns the relation names for a Drizzle table.
 *
 * ```ts
 * getRelationNames(tasks)  // → ['notes']
 * getRelationNames(notes)  // → ['task']
 * ```
 */
export const getRelationNames = <T extends Table>(table: T): string[] => {
    const tableName = getTableName(table);
    const tableConfig = relationalConfig.tables[tableName];
    return tableConfig ? Object.keys(tableConfig.relations) : [];
};
