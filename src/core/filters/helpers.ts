import { type Column, getTableColumns, type Table } from 'drizzle-orm';
import type { PopulateConfig } from '@/core/filters/types.js';

// ─── Build Drizzle columns/with from PopulateConfig ────────────────

export const buildPopulateOptions = (populate: PopulateConfig) => {
    const columnsObj: Record<string, true> = { id: true };
    for (const col of populate.columns) {
        columnsObj[col] = true;
    }

    const withObj: Record<string, true> = {};
    for (const rel of populate.relations) {
        withObj[rel] = true;
    }

    return {
        columns: columnsObj,
        with: Object.keys(withObj).length > 0 ? withObj : undefined,
    };
};

// ─── Resolve sort column from table ────────────────────────────────

export const getSortColumn = <T extends Table>(
    table: T,
    sortBy?: string,
): Column => {
    const columns = getTableColumns(table) as Record<string, Column>;
    if (sortBy && columns[sortBy]) return columns[sortBy]!;
    // Default: createdAt if it exists, otherwise first column
    return columns['createdAt'] ?? Object.values(columns)[0]!;
};
