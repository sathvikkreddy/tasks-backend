import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { requestId } from 'hono/request-id';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import { AppError } from '@/core/error-handler.js';
import { pinoLogger } from '@/core/logger.js';
import { taskRoutes } from '@/modules/tasks/task.router.js';
import { noteRoutes } from '@/modules/notes/note.router.js';
import { tagRoutes } from '@/modules/tags/tag.router.js';

export const createApp = () => {
    const app = new Hono();

    // ─── Global middleware ──────────────────────────────────────────
    app.use('*', cors());
    app.use('*', requestId());
    app.use('*', logger());

    // ─── Health check ───────────────────────────────────────────────
    app.get('/health', (c) =>
        c.json({
            success: true,
            data: {
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
            },
        }),
    );

    // ─── API routes ─────────────────────────────────────────────────
    app.route('/api/v1/tasks', taskRoutes);
    app.route('/api/v1/notes', noteRoutes);
    app.route('/api/v1/tags', tagRoutes);

    // ─── 404 handler ────────────────────────────────────────────────
    app.notFound((c) =>
        c.json(
            { success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } },
            404,
        ),
    );

    // ─── Global error handler ──────────────────────────────────────
    app.onError((err, c) => {
        if (err instanceof HTTPException) {
            return c.json(
                { success: false, error: { code: 'HTTP_ERROR', message: err.message } },
                err.status,
            );
        }

        if (err instanceof ZodError) {
            const messages = err.issues.map(
                (i) => `${i.path.join('.')}: ${i.message}`,
            );
            return c.json(
                { success: false, error: { code: 'VALIDATION_ERROR', message: messages.join('; ') } },
                400,
            );
        }

        if (err instanceof AppError) {
            pinoLogger.warn(
                {
                    requestId: c.get('requestId'),
                    code: err.code,
                    statusCode: err.statusCode,
                    message: err.message,
                },
                `AppError: ${err.message}`,
            );

            return c.json(
                { success: false, error: { code: err.code, message: err.message } },
                err.statusCode as 400 | 404 | 409 | 500,
            );
        }

        pinoLogger.error(
            {
                requestId: c.get('requestId'),
                error: err.message,
                stack: err.stack,
            },
            `Unhandled error: ${err.message}`,
        );

        return c.json(
            { success: false, error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } },
            500,
        );
    });

    return app;
};
