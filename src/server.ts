import { env } from '@/config/env.js';
import { pinoLogger } from '@/core/logger.js';
import { createApp } from '@/app.js';

const app = createApp();

pinoLogger.info(
    { port: env.PORT, env: env.NODE_ENV },
    `🚀 Server running on http://localhost:${env.PORT}`,
);

// ─── Graceful shutdown ─────────────────────────────────────────────

process.on('SIGTERM', () => {
    pinoLogger.info('Received SIGTERM. Shutting down...');
    process.exit(0);
});

process.on('SIGINT', () => {
    pinoLogger.info('Received SIGINT. Shutting down...');
    process.exit(0);
});

process.on('unhandledRejection', (reason: unknown) => {
    pinoLogger.fatal({ reason }, 'Unhandled Promise rejection');
    process.exit(1);
});

process.on('uncaughtException', (error: Error) => {
    pinoLogger.fatal({ error: error.message, stack: error.stack }, 'Uncaught exception');
    process.exit(1);
});

// ─── Bun server ────────────────────────────────────────────────────

export default {
    port: env.PORT,
    fetch: app.fetch,
};
