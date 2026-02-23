import { tool, zodSchema } from 'ai';
import type { z } from 'zod';
import { createTaskSchema } from '@/modules/tasks/task.schema.js';
import * as taskService from '@/modules/tasks/task.service.js';

export const createTaskTool = tool({
    description:
        'Create a new task. Provide a title (required), optional description, and optional status (defaults to "todo"). Returns the created task with id, timestamps, etc.',
    inputSchema: zodSchema(createTaskSchema),
    execute: async (input: z.infer<typeof createTaskSchema>) => {
        const task = await taskService.createTask(input);
        return task;
    },
});
