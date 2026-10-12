const taskList = document.querySelector('#task-list');
const taskDialog = document.querySelector('#task-dialog');
const taskForm = document.querySelector('#task-form');
const searchInput = document.querySelector('#search-input');
const toast = document.querySelector('#toast');

let tasks = [];
let activeView = 'all';
let editingId = null;
let toastTimer;

const viewNames = {
  all: 'All tasks',
  in_progress: 'In progress',
  completed: 'Completed'
};

function formatDate(value, options = { month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat(undefined, options).format(value);
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle('is-error', isError);
  toast.classList.add('is-visible');
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers }
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || 'Something went wrong. Please try again.');
  }
  return response.status === 204 ? null : response.json();
}

function setConnection(isOnline) {
  const indicator = document.querySelector('.connection-dot');
  indicator.classList.toggle('is-online', isOnline);
  indicator.classList.toggle('is-offline', !isOnline);
  document.querySelector('#connection-label').textContent = isOnline ? 'Connected to MongoDB' : 'Connection unavailable';
}

async function loadTasks() {
  try {
    tasks = await request('/api/tasks');
    setConnection(true);
    render();
  } catch (error) {
    setConnection(false);
    taskList.innerHTML = `<div class="empty-state"><span class="empty-mark">!</span><strong>We couldn't reach your tasks.</strong><span>${escapeHtml(error.message)}</span><button class="secondary-button" type="button" data-action="retry">Try again</button></div>`;
  }
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function getVisibleTasks() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  return tasks.filter((task) => {
    const matchesView = activeView === 'all' || task.status === activeView;
    const haystack = `${task.title} ${task.description || ''}`.toLocaleLowerCase();
    return matchesView && haystack.includes(query);
  });
}

function renderStats() {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === 'completed').length;
  const active = tasks.filter((task) => task.status === 'in_progress').length;
  const percentage = total === 0 ? 0 : Math.round(completed / total * 100);
  document.querySelector('#all-count').textContent = total;
  document.querySelector('#doing-count').textContent = active;
  document.querySelector('#done-count').textContent = completed;
  document.querySelector('#stat-total').textContent = total;
  document.querySelector('#stat-active').textContent = active;
  document.querySelector('#stat-completed').textContent = completed;
  document.querySelector('#progress-percent').textContent = `${percentage}%`;
  document.querySelector('#progress-fill').style.width = `${percentage}%`;
  document.querySelector('#progress-track').setAttribute('aria-valuenow', percentage);
}

function formatDueDate(value) {
  if (!value) return '';
  const due = new Date(`${value.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (due.getTime() === today.getTime()) return 'Today';
  if (due.getTime() === tomorrow.getTime()) return 'Tomorrow';
  return formatDate(due, { month: 'short', day: 'numeric' });
}

function renderTask(task, index) {
  const complete = task.status === 'completed';
  const dueText = formatDueDate(task.dueDate);
  const due = task.dueDate ? new Date(`${task.dueDate.slice(0, 10)}T00:00:00`) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdue = due && due < today && !complete;
  const statusLabel = { todo: 'To do', in_progress: 'In progress', completed: 'Completed' }[task.status];
  const priorityLabel = task.priority ? task.priority[0].toUpperCase() + task.priority.slice(1) : 'Medium';

  return `<article class="task-row${complete ? ' is-completed' : ''}" style="animation-delay:${Math.min(index * 35, 210)}ms">
    <button class="task-check" type="button" data-action="toggle" data-id="${task._id}" aria-label="${complete ? 'Reopen' : 'Complete'} ${escapeHtml(task.title)}" aria-pressed="${complete}">${complete ? '✓' : ''}</button>
    <div class="task-copy"><h3 class="task-title">${escapeHtml(task.title)}</h3>${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}</div>
    <div class="task-meta"><span class="task-status status-${task.status}">${statusLabel}</span><span class="priority priority-${task.priority || 'medium'}"><span class="priority-dot"></span>${priorityLabel}</span></div>
    <span class="task-due${overdue ? ' is-overdue' : ''}">${dueText ? `${overdue ? 'Overdue · ' : ''}${dueText}` : ''}</span>
    <div class="task-actions"><button class="icon-button" type="button" data-action="edit" data-id="${task._id}" aria-label="Edit ${escapeHtml(task.title)}" title="Edit task">✎</button><button class="icon-button delete-button" type="button" data-action="delete" data-id="${task._id}" aria-label="Delete ${escapeHtml(task.title)}" title="Delete task">×</button></div>
  </article>`;
}

function render() {
  renderStats();
  const visible = getVisibleTasks();
  document.querySelector('#visible-count').textContent = visible.length;
  document.querySelector('#list-heading').textContent = activeView === 'all' ? 'Your tasks' : viewNames[activeView];

  if (visible.length) {
    taskList.innerHTML = visible.map(renderTask).join('');
    return;
  }

  const isSearching = searchInput.value.trim().length > 0;
  const title = isSearching ? 'No matches this time.' : activeView === 'completed' ? 'Nothing wrapped up yet.' : activeView === 'in_progress' ? 'A clear runway.' : 'A little room to begin.';
  const detail = isSearching ? 'Try another search, or clear the field to see all tasks.' : activeView === 'in_progress' ? 'Move a task into progress when you’re ready to start.' : activeView === 'completed' ? 'Finished tasks will find their way here.' : 'Add a task and give your day a starting point.';
  taskList.innerHTML = `<div class="empty-state"><span class="empty-mark" aria-hidden="true">✳</span><strong>${title}</strong><span>${detail}</span>${!isSearching && activeView !== 'completed' ? '<button class="secondary-button" type="button" data-action="new">Add a task</button>' : ''}</div>`;
}

function openDialog(task) {
  editingId = task?._id || null;
  taskForm.reset();
  document.querySelector('#dialog-title').innerHTML = editingId ? 'Edit task<span class="title-period">.</span>' : 'A new task<span class="title-period">.</span>';
  document.querySelector('#save-task-button').textContent = editingId ? 'Save changes' : 'Create task';
  document.querySelector('#task-title').value = task?.title || '';
  document.querySelector('#task-description').value = task?.description || '';
  document.querySelector('#task-priority').value = task?.priority || 'medium';
  document.querySelector('#task-status').value = task?.status || 'todo';
  document.querySelector('#task-due-date').value = task?.dueDate ? task.dueDate.slice(0, 10) : '';
  taskDialog.showModal();
  requestAnimationFrame(() => document.querySelector('#task-title').focus());
}

async function saveTask(event) {
  event.preventDefault();
  const formData = new FormData(taskForm);
  const payload = {
    title: formData.get('title').trim(),
    description: formData.get('description').trim(),
    priority: formData.get('priority'),
    status: formData.get('status'),
    dueDate: formData.get('dueDate') || null
  };
  const button = document.querySelector('#save-task-button');
  button.disabled = true;
  button.textContent = editingId ? 'Saving…' : 'Creating…';
  try {
    if (editingId) {
      await request(`/api/tasks/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
      showToast('Changes saved.');
    } else {
      await request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Task added to your list.');
    }
    taskDialog.close();
    await loadTasks();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = editingId ? 'Save changes' : 'Create task';
  }
}

async function handleTaskAction(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'retry') return loadTasks();
  if (action === 'new') return openDialog();
  const task = tasks.find((item) => item._id === id);
  if (!task) return;

  try {
    if (action === 'toggle') {
      const status = task.status === 'completed' ? 'todo' : 'completed';
      await request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      showToast(status === 'completed' ? 'Nicely done. Task completed.' : 'Task moved back to your list.');
    } else if (action === 'edit') {
      openDialog(task);
      return;
    } else if (action === 'delete') {
      if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return;
      await request(`/api/tasks/${id}`, { method: 'DELETE' });
      showToast('Task deleted.');
    }
    await loadTasks();
  } catch (error) {
    showToast(error.message, true);
  }
}

function setView(view) {
  activeView = view;
  document.querySelectorAll('.nav-item').forEach((button) => {
    const isActive = button.dataset.view === view;
    button.classList.toggle('is-active', isActive);
    if (isActive) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelector('#page-title').innerHTML = `${viewNames[view]}<span class="title-period">.</span>`;
  document.querySelector('#breadcrumb-view').textContent = viewNames[view];
  document.querySelector('#heading-subtitle').textContent = view === 'all' ? 'One thing at a time. You’ve got this.' : view === 'in_progress' ? 'Keep your momentum, one step at a time.' : 'Look at everything you’ve moved forward.';
  render();
}

function initializeDates() {
  const now = new Date();
  document.querySelector('#today-date').textContent = formatDate(now, { weekday: 'short', month: 'short', day: 'numeric' });
  document.querySelector('#overview-date').textContent = formatDate(now, { month: 'long', day: 'numeric', year: 'numeric' });
  const hour = now.getHours();
  document.querySelector('#greeting').textContent = hour < 12 ? 'A LITTLE CLARITY GOES A LONG WAY' : hour < 18 ? 'MAKE SPACE FOR WHAT MATTERS' : 'A GOOD DAY, WELL SPENT';
}

document.querySelector('#new-task-button').addEventListener('click', () => openDialog());
document.querySelector('#close-dialog').addEventListener('click', () => taskDialog.close());
document.querySelector('#cancel-dialog').addEventListener('click', () => taskDialog.close());
taskDialog.addEventListener('click', (event) => {
  if (event.target === taskDialog) taskDialog.close();
});
taskForm.addEventListener('submit', saveTask);
taskList.addEventListener('click', handleTaskAction);
searchInput.addEventListener('input', render);
document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchInput.focus();
  }
});

initializeDates();
loadTasks();