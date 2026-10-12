const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const Task = require('./models/task');

const app = express();
const editableFields = new Set(['title', 'description', 'status', 'priority', 'dueDate']);

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/tasks', async (req, res) => {
  const filter = {};
  if (req.query.status !== undefined) {
    if (!['todo', 'in_progress', 'completed'].includes(req.query.status)) {
      return res.status(400).json({ error: 'Invalid task status' });
    }
    filter.status = req.query.status;
  }

  const tasks = await Task.find(filter).sort({ updatedAt: -1 }).lean();
  res.json(tasks);
});

app.get('/api/tasks/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }

  const task = await Task.findById(req.params.id).lean();
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  res.json(task);
});

app.post('/api/tasks', async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  if (hasUnsupportedFields(req.body)) {
    return res.status(400).json({ error: 'Request contains unsupported task fields' });
  }

  const task = await Task.create(pickEditableFields(req.body));
  res.status(201).json(task);
});

app.patch('/api/tasks/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  if (hasUnsupportedFields(req.body)) {
    return res.status(400).json({ error: 'Request contains unsupported task fields' });
  }

  const updates = pickEditableFields(req.body);
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'Provide at least one editable task field' });
  }

  const task = await Task.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true
  });
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  res.json(task);
});

app.delete('/api/tasks/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid task id' });
  }

  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  res.status(204).end();
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: err.message });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON request body' });
  }

  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

function pickEditableFields(input) {
  return Object.fromEntries(
    Object.entries(input).filter(([field]) => editableFields.has(field))
  );
}

function hasUnsupportedFields(input) {
  return Object.keys(input).some((field) => !editableFields.has(field));
}

module.exports = app;
