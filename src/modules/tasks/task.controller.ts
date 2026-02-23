import { asyncHandler } from '@/core/async-handler.js';
import { sendSuccess } from '@/core/http-response.js';
import { parseFilterParams } from '@/core/filters/index.js';
import * as taskService from '@/modules/tasks/task.service.js';
import { listTasksQuerySchema } from '@/modules/tasks/task.schema.js';
import type { CreateTaskInput, UpdateTaskInput } from '@/modules/tasks/task.schema.js';

export const list = asyncHandler(async (req, res) => {
    const { filters, rest } = parseFilterParams(req.query);
    const query = listTasksQuerySchema.parse(rest);
    const result = await taskService.listTasks(query, filters);
    sendSuccess(res, result);
});

export const getById = asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: string };
    const task = await taskService.getTaskById(id);
    sendSuccess(res, task);
});

export const create = asyncHandler(async (req, res) => {
    const input = req.body as CreateTaskInput;
    const task = await taskService.createTask(input);
    sendSuccess(res, task, 201);
});

export const update = asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: string };
    const input = req.body as UpdateTaskInput;
    const task = await taskService.updateTask(id, input);
    sendSuccess(res, task);
});

export const remove = asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as { id: string };
    const task = await taskService.deleteTask(id);
    sendSuccess(res, task);
});
