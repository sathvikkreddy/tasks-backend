import type { Request, Response, NextFunction } from 'express';
import type { z } from 'zod';
import { sendError } from '@/core/http-response.js';

interface ValidationSchemas {
    body?: z.ZodType;
    params?: z.ZodType;
    query?: z.ZodType;
}

const formatZodError = (error: z.ZodError): string =>
    error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');

export const validate =
    (schemas: ValidationSchemas) =>
        (req: Request, res: Response, next: NextFunction): void => {
            if (schemas.params && !schemas.params.safeParse(req.params).success) {
                const result = schemas.params.safeParse(req.params);
                if (!result.success) {
                    sendError(res, 'VALIDATION_ERROR', formatZodError(result.error), 400);
                    return;
                }
            }

            if (schemas.query) {
                const result = schemas.query.safeParse(req.query);
                if (!result.success) {
                    sendError(res, 'VALIDATION_ERROR', formatZodError(result.error), 400);
                    return;
                }
            }

            if (schemas.body) {
                const result = schemas.body.safeParse(req.body);
                if (!result.success) {
                    sendError(res, 'VALIDATION_ERROR', formatZodError(result.error), 400);
                    return;
                }
            }

            next();
        };
