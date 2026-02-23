import type { z } from 'zod';
import type { ValidationTargets } from 'hono';
import { zValidator as zv } from '@hono/zod-validator';

/**
 * Wrapper around @hono/zod-validator that returns our standard error format
 * on validation failure. Avoids passing a hook on every route.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const zValidator = <T extends z.ZodType, Target extends keyof ValidationTargets>(
    target: Target,
    schema: T,
) =>
    zv(target, schema, ((result: any, c: any) => {
        if (!result.success) {
            const messages = (result.error.issues as { path: PropertyKey[]; message: string }[]).map(
                (i) => `${i.path.join('.')}: ${i.message}`,
            );
            return c.json(
                { success: false, error: { code: 'VALIDATION_ERROR', message: messages.join('; ') } },
                400,
            );
        }
    }) as any);
