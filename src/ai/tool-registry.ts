import { createTaskTool } from '@/ai/tools/create-task.tool.js';
import { updateTaskTool } from '@/ai/tools/update-task.tool.js';
import { listTasksTool } from '@/ai/tools/list-tasks.tool.js';
import { deleteTaskTool } from '@/ai/tools/delete-task.tool.js';
import { getTaskTool } from '@/ai/tools/get-task.tool.js';

/**
 * All task-related AI tools, ready to be passed to an LLM agent.
 *
 * Usage with Vercel AI SDK:
 * ```ts
 * import { taskTools } from '@/ai/tool-registry.js';
 * import { generateText } from 'ai';
 *
 * const result = await generateText({
 *   model: yourModel,
 *   tools: taskTools,
 *   prompt: 'Create a task titled "Deploy v2"',
 * });
 * ```
 */
export const taskTools = {
    createTask: createTaskTool,
    updateTask: updateTaskTool,
    listTasks: listTasksTool,
    deleteTask: deleteTaskTool,
    getTask: getTaskTool,
};

export {
    createTaskTool,
    updateTaskTool,
    listTasksTool,
    deleteTaskTool,
    getTaskTool,
};
