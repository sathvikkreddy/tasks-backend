import type { Request, Response, NextFunction } from 'express';
import { AppError } from '@/core/error-handler.js';
import { sendError } from '@/core/http-response.js';
import { logger } from '@/core/logger.js';

export const globalErrorHandler = (
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction,
): void => {
    if (err instanceof AppError) {
        logger.warn(
            {
                requestId: req.requestId,
                code: err.code,
                statusCode: err.statusCode,
                message: err.message,
            },
            `AppError: ${err.message}`,
        );

        sendError(res, err.code, err.message, err.statusCode);
        return;
    }

    logger.error(
        {
            requestId: req.requestId,
            error: err.message,
            stack: err.stack,
        },
        `Unhandled error: ${err.message}`,
    );

    sendError(res, 'INTERNAL_ERROR', 'An unexpected error occurred', 500);
};
