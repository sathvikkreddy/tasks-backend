import { Router } from 'express';
import { validate } from '@/core/middleware/validate.js';
import {
    createTaskSchema,
    updateTaskSchema,
    taskIdParamSchema,
    listTasksQuerySchema,
} from '@/modules/tasks/task.schema.js';
import * as taskController from '@/modules/tasks/task.controller.js';

export const taskRouter = Router();

taskRouter.get(
    '/',
    validate({ query: listTasksQuerySchema }),
    taskController.list,
);

taskRouter.get(
    '/:id',
    validate({ params: taskIdParamSchema }),
    taskController.getById,
);

taskRouter.post(
    '/',
    validate({ body: createTaskSchema }),
    taskController.create,
);

taskRouter.patch(
    '/:id',
    validate({ params: taskIdParamSchema, body: updateTaskSchema }),
    taskController.update,
);

taskRouter.delete(
    '/:id',
    validate({ params: taskIdParamSchema }),
    taskController.remove,
);
