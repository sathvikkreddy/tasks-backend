import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from '@/db/drizzle.js';
import { logger } from '@/core/logger.js';

const runMigrations = async (): Promise<void> => {
    logger.info('Running migrations...');
    await migrate(db, { migrationsFolder: './drizzle' });
    logger.info('Migrations completed successfully.');
    process.exit(0);
};

runMigrations().catch((err: unknown) => {
    logger.error({ error: err }, 'Migration failed');
    process.exit(1);
});
