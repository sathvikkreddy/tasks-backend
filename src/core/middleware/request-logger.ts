import type { Request, Response, NextFunction } from 'express';
import { logger } from '@/core/logger.js';

export const requestLoggerMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const start = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(
            {
                requestId: req.requestId,
                method: req.method,
                url: req.originalUrl,
                statusCode: res.statusCode,
                duration: `${duration}ms`,
            },
            `${req.method} ${req.originalUrl} ${res.statusCode} — ${duration}ms`,
        );
    });

    next();
};
