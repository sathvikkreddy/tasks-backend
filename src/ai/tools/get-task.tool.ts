import { tool, zodSchema } from 'ai';
import { z } from 'zod';
import * as taskService from '@/modules/tasks/task.service.js';

const getTaskParams = z.object({
    id: z.string().uuid().describe('The UUID of the task to retrieve'),
});

export const getTaskTool = tool({
    description:
        'Get a single task by its ID. Returns the full task object including title, description, status, and timestamps. Throws if the task does not exist.',
    inputSchema: zodSchema(getTaskParams),
    execute: async ({ id }: z.infer<typeof getTaskParams>) => {
        const task = await taskService.getTaskById(id);
        return task;
    },
});
