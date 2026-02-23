# Tasks Backend

> Production-grade, LLM-tool-compatible backend starter template.

Express + TypeScript + Drizzle ORM + Zod + Vercel AI SDK

---

## Architecture

```
src/
├── config/
│   └── env.ts                  # Zod-validated environment config
├── core/
│   ├── async-handler.ts        # Async error wrapper
│   ├── error-handler.ts        # AppError + factory functions
│   ├── http-response.ts        # Typed API response helpers
│   ├── logger.ts               # Pino structured logger
│   ├── pagination.ts           # Offset + cursor pagination
│   └── middleware/
│       ├── error.ts            # Global error middleware
│       ├── request-id.ts       # X-Request-Id tracking
│       ├── request-logger.ts   # Request logging
│       └── validate.ts         # Zod validation middleware
├── db/
│   ├── drizzle.ts              # DB connection
│   ├── migrate.ts              # Migration runner
│   ├── schema.ts               # Drizzle table definitions
│   └── seed.ts                 # Sample data seeder
├── modules/
│   └── tasks/
│       ├── task.controller.ts  # Route handlers
│       ├── task.router.ts      # Express routes
│       ├── task.schema.ts      # Zod request schemas
│       ├── task.service.ts     # Business logic + DB access
│       └── task.types.ts       # Type definitions
├── ai/
│   ├── tool-registry.ts        # All tools aggregated
│   └── tools/
│       ├── create-task.tool.ts
│       ├── delete-task.tool.ts
│       ├── get-task.tool.ts
│       ├── list-tasks.tool.ts
│       └── update-task.tool.ts
├── app.ts                      # Express app factory
└── server.ts                   # Entry point + graceful shutdown
```

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

```bash
cp .env.example .env
# Edit .env with your DATABASE_URL
```

### 3. Set up PostgreSQL

Ensure PostgreSQL is running locally and create the database:

```bash
createdb tasks_db
```

### 4. Run migrations

```bash
npm run db:generate   # Generate migration SQL from schema
npm run db:migrate    # Apply migrations to database
```

### 5. Seed sample data (optional)

```bash
npm run db:seed
```

### 6. Start development server

```bash
npm run dev
```

Server starts at `http://localhost:3000`.

---

## API Endpoints

| Method   | Endpoint             | Description            |
|----------|----------------------|------------------------|
| `GET`    | `/health`            | Health check           |
| `GET`    | `/api/v1/tasks`      | List tasks (paginated) |
| `GET`    | `/api/v1/tasks/:id`  | Get task by ID         |
| `POST`   | `/api/v1/tasks`      | Create a task          |
| `PATCH`  | `/api/v1/tasks/:id`  | Update a task          |
| `DELETE` | `/api/v1/tasks/:id`  | Delete a task          |

### Response Format

All responses follow this structure:

```json
{
  "success": true,
  "data": { ... }
}
```

Error responses:

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Task with id '...' not found"
  }
}
```

---

## Example curl Commands

### Health check

```bash
curl http://localhost:3000/health
```

### Create a task

```bash
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "Deploy v2", "description": "Deploy version 2 to production", "status": "todo"}'
```

### List tasks (with filtering)

```bash
# All tasks, page 1
curl "http://localhost:3000/api/v1/tasks?page=1&limit=10"

# Filter by status
curl "http://localhost:3000/api/v1/tasks?status=in_progress"

# Search by title
curl "http://localhost:3000/api/v1/tasks?search=deploy"

# Cursor-based pagination
curl "http://localhost:3000/api/v1/tasks?cursor=<uuid>&limit=10"
```

### Get a task

```bash
curl http://localhost:3000/api/v1/tasks/<uuid>
```

### Update a task

```bash
curl -X PATCH http://localhost:3000/api/v1/tasks/<uuid> \
  -H "Content-Type: application/json" \
  -d '{"status": "done", "title": "Deploy v2 (completed)"}'
```

### Delete a task

```bash
curl -X DELETE http://localhost:3000/api/v1/tasks/<uuid>
```

---

## AI Tool Usage

The backend exposes structured tools for LLM agents via the Vercel AI SDK.

### Import tools

```typescript
import { taskTools } from '@/ai/tool-registry.js';
// or import individually
import { createTaskTool } from '@/ai/tools/create-task.tool.js';
```

### Use with Vercel AI SDK

```typescript
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { taskTools } from '@/ai/tool-registry.js';

const result = await generateText({
  model: openai('gpt-4o'),
  tools: taskTools,
  prompt: 'Create a task titled "Set up monitoring" with status "todo"',
});

console.log(result.toolResults);
```

### Available tools

| Tool           | Description                                          |
|----------------|------------------------------------------------------|
| `createTask`   | Create a new task (title, description, status)       |
| `updateTask`   | Update any fields on a task (title, description, status) |
| `listTasks`    | List tasks with pagination, status filter, search    |
| `getTask`      | Get a single task by UUID                            |
| `deleteTask`   | Delete a task by UUID                                |

Each tool has:
- Strict **Zod parameter schema** (machine-readable)
- **Description** for the LLM to understand intent
- **Structured JSON return** value

---

## Scripts

| Script           | Command                  | Description              |
|------------------|--------------------------|--------------------------|
| `dev`            | `npm run dev`            | Start dev server (tsx)   |
| `build`          | `npm run build`          | Compile TypeScript       |
| `start`          | `npm run start`          | Run compiled output      |
| `lint`           | `npm run lint`           | Run ESLint               |
| `format`         | `npm run format`         | Format with Prettier     |
| `db:generate`    | `npm run db:generate`    | Generate Drizzle migrations |
| `db:migrate`     | `npm run db:migrate`     | Apply migrations         |
| `db:seed`        | `npm run db:seed`        | Seed sample data         |

---

## Design Principles

- **Functional programming** — pure functions, no classes (except `AppError` for Error inheritance)
- **Named exports** — no default exports anywhere
- **Zod everywhere** — request body, params, query, env vars, AI tool params
- **Consistent API responses** — `{ success, data, error }` format on every response
- **Request tracking** — every request tagged with `X-Request-Id`
- **Structured logging** — Pino JSON logs with request context
- **Graceful shutdown** — SIGTERM/SIGINT with timeout

---

## License

MIT
