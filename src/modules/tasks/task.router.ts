import { Hono } from 'hono';
import { zValidator } from '@/core/validate.js';
import {
    createTaskSchema,
    updateTaskSchema,
    taskIdParamSchema,
    listTasksQuerySchema,
} from '@/modules/tasks/task.schema.js';
import { parseFilterParams } from '@/core/filters/index.js';
import * as taskService from '@/modules/tasks/task.service.js';

export const taskRoutes = new Hono();

// ─── List tasks ────────────────────────────────────────────────────
taskRoutes.get('/', async (c) => {
    const { filters, rest } = parseFilterParams(c.req.query());
    const query = listTasksQuerySchema.parse(rest);
    const result = await taskService.listTasks(query, filters);
    return c.json({ success: true, data: result });
});

// ─── Get task by ID ────────────────────────────────────────────────
taskRoutes.get(
    '/:id',
    zValidator('param', taskIdParamSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const task = await taskService.getTaskById(id);
        return c.json({ success: true, data: task });
    },
);

// ─── Create task ───────────────────────────────────────────────────
taskRoutes.post(
    '/',
    zValidator('json', createTaskSchema),
    async (c) => {
        const input = c.req.valid('json');
        const task = await taskService.createTask(input);
        return c.json({ success: true, data: task }, 201);
    },
);

// ─── Update task ───────────────────────────────────────────────────
taskRoutes.patch(
    '/:id',
    zValidator('param', taskIdParamSchema),
    zValidator('json', updateTaskSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const input = c.req.valid('json');
        const task = await taskService.updateTask(id, input);
        return c.json({ success: true, data: task });
    },
);

// ─── Delete task ───────────────────────────────────────────────────
taskRoutes.delete(
    '/:id',
    zValidator('param', taskIdParamSchema),
    async (c) => {
        const { id } = c.req.valid('param');
        const task = await taskService.deleteTask(id);
        return c.json({ success: true, data: task });
    },
);
