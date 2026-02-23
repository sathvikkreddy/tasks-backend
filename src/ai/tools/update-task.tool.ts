import { tool, zodSchema } from 'ai';
import { z } from 'zod';
import { taskStatusValues } from '@/modules/tasks/task.schema.js';
import * as taskService from '@/modules/tasks/task.service.js';

const updateTaskParams = z.object({
    id: z.string().uuid().describe('The UUID of the task to update'),
    title: z.string().min(1).max(255).optional().describe('New title for the task'),
    description: z.string().max(2000).nullish().describe('New description for the task'),
    status: z
        .enum(taskStatusValues)
        .optional()
        .describe('New status: "todo", "in_progress", or "done"'),
});

export const updateTaskTool = tool({
    description:
        'Update an existing task. Provide the task ID and any fields to update: title, description, and/or status. Returns the updated task.',
    inputSchema: zodSchema(updateTaskParams),
    execute: async ({ id, ...updates }: z.infer<typeof updateTaskParams>) => {
        const task = await taskService.updateTask(id, updates);
        return task;
    },
});
