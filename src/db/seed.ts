import { db } from '@/db/drizzle.js';
import { tasks } from '@/db/schema.js';
import { pinoLogger } from '@/core/logger.js';
import type { InferInsertModel } from 'drizzle-orm';

type NewTask = InferInsertModel<typeof tasks>;

const sampleTasks: NewTask[] = [
    { title: 'Set up CI/CD pipeline', description: 'Configure GitHub Actions for automated testing and deployment', status: 'done' },
    { title: 'Design database schema', description: 'Create Drizzle ORM schema for all entities', status: 'done' },
    { title: 'Implement authentication', description: 'Add JWT-based auth with refresh tokens', status: 'in_progress' },
    { title: 'Write API documentation', description: 'Generate OpenAPI spec from route definitions', status: 'in_progress' },
    { title: 'Add rate limiting', description: 'Implement sliding window rate limiter middleware', status: 'todo' },
    { title: 'Create monitoring dashboard', description: 'Set up Grafana dashboards for key metrics', status: 'todo' },
    { title: 'Implement webhook system', description: 'Allow external services to subscribe to task events', status: 'todo' },
    { title: 'Add search functionality', description: 'Full-text search across task titles and descriptions', status: 'todo' },
    { title: 'Performance optimization', description: 'Profile and optimize slow database queries', status: 'todo' },
    { title: 'Security audit', description: 'Run OWASP ZAP scan and fix vulnerabilities', status: 'todo' },
];

const seed = async (): Promise<void> => {
    pinoLogger.info('Seeding database...');
    await db.insert(tasks).values(sampleTasks);
    pinoLogger.info(`Seeded ${sampleTasks.length} tasks.`);
    process.exit(0);
};

seed().catch((err: unknown) => {
    pinoLogger.error({ error: err }, 'Seed failed');
    process.exit(1);
});
