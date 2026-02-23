import { tool, zodSchema } from 'ai';
import { z } from 'zod';
import * as taskService from '@/modules/tasks/task.service.js';

const deleteTaskParams = z.object({
    id: z.string().uuid().describe('The UUID of the task to delete'),
});

export const deleteTaskTool = tool({
    description:
        'Delete a task by its ID. Returns the deleted task for confirmation. Throws if the task does not exist.',
    inputSchema: zodSchema(deleteTaskParams),
    execute: async ({ id }: z.infer<typeof deleteTaskParams>) => {
        const task = await taskService.deleteTask(id);
        return task;
    },
});
