import express from 'express';
import cors from 'cors';
import { requestIdMiddleware } from '@/core/middleware/request-id.js';
import { requestLoggerMiddleware } from '@/core/middleware/request-logger.js';
import { globalErrorHandler } from '@/core/middleware/error.js';
import { sendSuccess, sendError } from '@/core/http-response.js';
import { taskRouter } from '@/modules/tasks/task.router.js';

export const createApp = (): express.Application => {
    const app = express();

    // ─── Global middleware ──────────────────────────────────────────
    app.use(cors());
    app.use(express.json({ limit: '1mb' }));
    app.use(requestIdMiddleware);
    app.use(requestLoggerMiddleware);

    // ─── Health check ───────────────────────────────────────────────
    app.get('/health', (_req, res) => {
        sendSuccess(res, {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
        });
    });

    // ─── API routes ─────────────────────────────────────────────────
    app.use('/api/v1/tasks', taskRouter);

    // ─── 404 handler ────────────────────────────────────────────────
    app.use((_req, res) => {
        sendError(res, 'NOT_FOUND', 'Route not found', 404);
    });

    // ─── Global error handler ──────────────────────────────────────
    app.use(globalErrorHandler);

    return app;
};
