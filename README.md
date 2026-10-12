# To-Do List Management

An Express and MongoDB task manager with a browser-based interface and JSON API.

## Setup

The app connects to `mongodb://localhost:27017/todoDB` by default. Set
`MONGODB_URI` to override it. `PORT` is optional and defaults to `3000`.

```powershell
$env:MONGODB_URI = "mongodb://localhost:27017/todoDB"
npm start
```

Open `http://localhost:3000` to use the task manager. The interface supports
creating, editing, searching, completing, and deleting tasks.

Use `npm run dev` to start with automatic restarts during development.

## API

- `POST /api/tasks` — create a task with a required `title`; optional fields are
  `description`, `status` (`todo`, `in_progress`, `completed`), `priority`
  (`low`, `medium`, `high`), and `dueDate`.
- `GET /api/tasks` — list tasks, newest updated first. Optionally filter with
  `?status=todo`.
- `GET /api/tasks/:id` — fetch a task.
- `PATCH /api/tasks/:id` — update one or more task fields.
- `DELETE /api/tasks/:id` — delete a task.

Task documents use MongoDB ObjectIds, automatic `createdAt`/`updatedAt`
timestamps, and indexes for status/due-date filtering and updated-time ordering.
