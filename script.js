/**
 * ================================================================
 * TaskFlow – Modern To-Do List Application
 * script.js
 * ================================================================
 * Table of Contents:
 *  1. Constants & State
 *  2. Utility Functions
 *  3. Local Storage (persistence)
 *  4. Theme Management
 *  5. Sidebar & Navigation
 *  6. Toast Notifications
 *  7. Modal Management
 *  8. Task CRUD Operations
 *  9. Task Rendering
 * 10. Dashboard Stats & Charts
 * 11. Search & Filter
 * 12. Sorting
 * 13. Drag & Drop (SortableJS)
 * 14. Calendar View
 * 15. Profile Management
 * 16. Export (PDF + CSV) / Import (CSV)
 * 17. Task Reminders
 * 18. Event Listeners & Bootstrap
 * ================================================================
 */

'use strict';

/* ================================================================
   1. CONSTANTS & STATE
   ================================================================ */

/** Current application state */
const STATE = {
  tasks:       [],          // All tasks array
  profile:     { name: 'User', avatarColor: '#6c63ff' },
  currentView: 'dashboard', // Active view key
  sortField:   'createdAt', // Current sort field
  sortDir:     'desc',      // 'asc' | 'desc'
  searchQuery: '',          // Live search string
  activeFilters: new Set(), // Set of active filter strings
  calendarDate: new Date(), // Calendar reference month
  taskToDelete: null,       // ID of task queued for deletion
  taskToEdit:   null,       // ID of task being edited
  taskToDetail: null,       // ID of task shown in detail modal
  reminderTimers: [],       // setTimeout IDs for reminders
};

/** Category metadata */
const CATEGORIES = {
  personal: { label: 'Personal',  emoji: '🏠', color: 'var(--cat-personal)' },
  work:     { label: 'Work',      emoji: '💼', color: 'var(--cat-work)'     },
  study:    { label: 'Study',     emoji: '📚', color: 'var(--cat-study)'    },
  shopping: { label: 'Shopping',  emoji: '🛒', color: 'var(--cat-shopping)' },
  custom:   { label: 'Custom',    emoji: '🏷️', color: 'var(--brand-primary)' },
};

/** Priority order for sorting */
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

/** View configuration */
const VIEWS = {
  dashboard:    { title: 'Dashboard',  filter: null },
  tasks:        { title: 'All Tasks',  filter: t => true },
  today:        { title: 'Today',      filter: t => isToday(t.dueDate) },
  upcoming:     { title: 'Upcoming',   filter: t => isUpcoming(t.dueDate) && !t.completed },
  overdue:      { title: 'Overdue',    filter: t => isOverdue(t.dueDate, t.dueTime) && !t.completed },
  completed:    { title: 'Completed',  filter: t => t.completed },
  'cat-personal': { title: 'Personal', filter: t => t.category === 'personal' },
  'cat-work':     { title: 'Work',     filter: t => t.category === 'work'     },
  'cat-study':    { title: 'Study',    filter: t => t.category === 'study'    },
  'cat-shopping': { title: 'Shopping', filter: t => t.category === 'shopping' },
};

/* ================================================================
   2. UTILITY FUNCTIONS
   ================================================================ */

/** Generate a unique ID */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Format a date string (YYYY-MM-DD) → readable string */
function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Format a date + time for display */
function formatDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + (timeStr ? `T${timeStr}` : 'T00:00:00'));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
       + (timeStr ? ` at ${formatTime(timeStr)}` : '');
}

/** Format HH:MM time string → 12h display */
function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${suffix}`;
}

/** Check if a date string is today */
function isToday(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  const d = new Date(dateStr + 'T00:00:00');
  return d.toDateString() === today.toDateString();
}

/** Check if a date is in the future (upcoming = next 7 days, not today) */
function isUpcoming(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const limit = new Date(today);
  limit.setDate(limit.getDate() + 7);
  return d > today && d <= limit;
}

/** Check if task is overdue */
function isOverdue(dateStr, timeStr) {
  if (!dateStr) return false;
  const dueStr = dateStr + (timeStr ? `T${timeStr}` : 'T23:59:59');
  return new Date(dueStr) < new Date();
}

/** Clamp a number between min and max */
function clamp(val, min, max) { return Math.min(Math.max(val, min), max); }

/** Escape HTML to prevent XSS */
function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

/** Get today's date as YYYY-MM-DD */
function todayStr() {
  return new Date().toISOString().split('T')[0];
}

/** Deep clone an object */
function clone(obj) { return JSON.parse(JSON.stringify(obj)); }


/* ================================================================
   3. LOCAL STORAGE
   ================================================================ */

const LS_TASKS   = 'taskflow_tasks';
const LS_PROFILE = 'taskflow_profile';
const LS_THEME   = 'taskflow_theme';

/** Load all tasks from localStorage */
function loadTasks() {
  try {
    const raw = localStorage.getItem(LS_TASKS);
    STATE.tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    STATE.tasks = [];
  }
}

/** Save all tasks to localStorage */
function saveTasks() {
  localStorage.setItem(LS_TASKS, JSON.stringify(STATE.tasks));
}

/** Load profile from localStorage */
function loadProfile() {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    if (raw) STATE.profile = JSON.parse(raw);
  } catch (e) { /* ignore */ }
}

/** Save profile to localStorage */
function saveProfile() {
  localStorage.setItem(LS_PROFILE, JSON.stringify(STATE.profile));
}


/* ================================================================
   4. THEME MANAGEMENT
   ================================================================ */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const icon  = document.getElementById('theme-icon');
  const label = document.getElementById('theme-label');
  if (theme === 'dark') {
    icon.setAttribute('data-feather', 'moon');
    label.textContent = 'Dark Mode';
  } else {
    icon.setAttribute('data-feather', 'sun');
    label.textContent = 'Light Mode';
  }
  feather.replace(); // Re-render icons after attribute change
  localStorage.setItem(LS_THEME, theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

function loadTheme() {
  const saved = localStorage.getItem(LS_THEME) || 'dark';
  applyTheme(saved);
}


/* ================================================================
   5. SIDEBAR & NAVIGATION
   ================================================================ */

/** Toggle sidebar collapsed state (desktop) */
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  sidebar.classList.toggle('collapsed');
  const btn = document.getElementById('sidebar-toggle');
  btn.setAttribute('aria-expanded', !sidebar.classList.contains('collapsed'));
}

/** Open mobile sidebar */
function openMobileSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('mobile-overlay');
  const mobileBtn = document.getElementById('mobile-menu-btn');
  sidebar.classList.add('mobile-open');
  overlay.hidden = false;
  mobileBtn.setAttribute('aria-expanded', 'true');
}

/** Close mobile sidebar */
function closeMobileSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('mobile-overlay');
  const mobileBtn = document.getElementById('mobile-menu-btn');
  sidebar.classList.remove('mobile-open');
  overlay.hidden = true;
  mobileBtn.setAttribute('aria-expanded', 'false');
}

/** Switch the active view */
function switchView(viewKey) {
  if (!VIEWS[viewKey]) return;

  STATE.currentView = viewKey;

  // Update nav active state
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === viewKey);
  });

  // Update page title
  document.getElementById('page-title').textContent = VIEWS[viewKey].title;

  // Show/hide sections
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

  if (viewKey === 'dashboard') {
    document.getElementById('view-dashboard').classList.add('active');
  } else {
    document.getElementById('view-tasks').classList.add('active');
    const heading = document.getElementById('tasks-heading');
    heading.textContent = VIEWS[viewKey].title;
    renderTaskList();
  }

  // Close mobile sidebar
  closeMobileSidebar();
}

/** Update all sidebar nav badges */
function updateNavBadges() {
  const tasks = STATE.tasks;

  document.getElementById('nav-all-count').textContent      = tasks.length;
  document.getElementById('nav-today-count').textContent    = tasks.filter(t => isToday(t.dueDate)).length;
  document.getElementById('nav-overdue-count').textContent  = tasks.filter(t => isOverdue(t.dueDate, t.dueTime) && !t.completed).length;

  document.getElementById('nav-personal-count').textContent = tasks.filter(t => t.category === 'personal').length;
  document.getElementById('nav-work-count').textContent     = tasks.filter(t => t.category === 'work').length;
  document.getElementById('nav-study-count').textContent    = tasks.filter(t => t.category === 'study').length;
  document.getElementById('nav-shopping-count').textContent = tasks.filter(t => t.category === 'shopping').length;
}

/** Update profile display in sidebar */
function updateSidebarProfile() {
  const { name, avatarColor } = STATE.profile;
  const initial = (name || 'U')[0].toUpperCase();

  document.getElementById('sidebar-username').textContent  = name || 'User';
  document.getElementById('sidebar-avatar').textContent    = initial;
  document.getElementById('sidebar-avatar').style.background = `linear-gradient(135deg, ${avatarColor}, ${avatarColor}cc)`;
}


/* ================================================================
   6. TOAST NOTIFICATIONS
   ================================================================ */

const TOAST_ICONS = {
  success: 'check',
  error:   'alert-circle',
  info:    'info',
  warning: 'alert-triangle',
};

/**
 * Show a toast notification
 * @param {string} title   - Toast heading
 * @param {string} message - Toast body text
 * @param {'success'|'error'|'info'|'warning'} type
 * @param {number} duration - ms before auto-dismiss (0 = permanent)
 */
function showToast(title, message = '', type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.setAttribute('role', 'alert');
  toast.innerHTML = `
    <div class="toast-icon">
      <i data-feather="${TOAST_ICONS[type]}"></i>
    </div>
    <div class="toast-content">
      <div class="toast-title">${escHtml(title)}</div>
      ${message ? `<div class="toast-msg">${escHtml(message)}</div>` : ''}
    </div>`;

  container.appendChild(toast);
  feather.replace();

  if (duration > 0) {
    setTimeout(() => dismissToast(toast), duration);
  }

  return toast;
}

function dismissToast(toast) {
  toast.classList.add('toast-leaving');
  toast.addEventListener('animationend', () => toast.remove(), { once: true });
}


/* ================================================================
   7. MODAL MANAGEMENT
   ================================================================ */

/** Open a modal */
function openModal(id) {
  const modal = document.getElementById(id);
  modal.hidden = false;
  // Focus first focusable element
  const focusable = modal.querySelector('button, input, textarea, select, [tabindex]');
  if (focusable) setTimeout(() => focusable.focus(), 50);
  feather.replace();
}

/** Close a modal */
function closeModal(id) {
  document.getElementById(id).hidden = true;
}

/** Close modal on overlay click */
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) {
      overlay.hidden = true;
      STATE.taskToDelete = null;
      STATE.taskToEdit   = null;
    }
  });
});

/** Close modals on ESC key */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay:not([hidden])').forEach(m => {
      m.hidden = true;
    });
    STATE.taskToDelete = null;
    STATE.taskToEdit   = null;
  }
});


/* ================================================================
   8. TASK CRUD OPERATIONS
   ================================================================ */

/** Open the Add Task modal */
function openAddTaskModal() {
  STATE.taskToEdit = null;
  resetTaskForm();
  document.getElementById('task-modal-title').textContent = 'Add New Task';
  document.getElementById('submit-btn-label').textContent  = 'Add Task';
  const icon = document.querySelector('#form-submit-btn i');
  if (icon) icon.setAttribute('data-feather', 'plus');
  openModal('task-modal');
}

/** Open Edit Task modal pre-filled with task data */
function openEditTaskModal(taskId) {
  const task = STATE.tasks.find(t => t.id === taskId);
  if (!task) return;

  STATE.taskToEdit = taskId;
  populateTaskForm(task);
  document.getElementById('task-modal-title').textContent = 'Edit Task';
  document.getElementById('submit-btn-label').textContent  = 'Save Changes';
  const icon = document.querySelector('#form-submit-btn i');
  if (icon) icon.setAttribute('data-feather', 'save');
  openModal('task-modal');
}

/** Reset the task form to default state */
function resetTaskForm() {
  const form = document.getElementById('task-form');
  form.reset();
  document.getElementById('task-title').value     = '';
  document.getElementById('task-desc').value      = '';
  document.getElementById('task-category').value  = 'personal';
  document.getElementById('task-due-date').value  = '';
  document.getElementById('task-due-time').value  = '';
  document.getElementById('desc-count').textContent = '0';
  document.getElementById('title-error').textContent = '';
  document.getElementById('date-error').textContent  = '';

  // Reset priority to low
  const lowRadio = form.querySelector('input[name="priority"][value="low"]');
  if (lowRadio) lowRadio.checked = true;
}

/** Populate form fields for editing */
function populateTaskForm(task) {
  resetTaskForm();
  document.getElementById('task-title').value    = task.title;
  document.getElementById('task-desc').value     = task.description || '';
  document.getElementById('desc-count').textContent = (task.description || '').length;
  document.getElementById('task-category').value = task.category;
  document.getElementById('task-due-date').value = task.dueDate || '';
  document.getElementById('task-due-time').value = task.dueTime || '';

  const radio = document.querySelector(`input[name="priority"][value="${task.priority}"]`);
  if (radio) radio.checked = true;
}

/** Handle task form submission (add/edit) */
function handleTaskFormSubmit(e) {
  e.preventDefault();

  const title    = document.getElementById('task-title').value.trim();
  const desc     = document.getElementById('task-desc').value.trim();
  const category = document.getElementById('task-category').value;
  const priority = document.querySelector('input[name="priority"]:checked')?.value || 'low';
  const dueDate  = document.getElementById('task-due-date').value;
  const dueTime  = document.getElementById('task-due-time').value;

  let valid = true;

  // Validate title
  if (!title) {
    document.getElementById('title-error').textContent = 'Task title is required.';
    document.getElementById('task-title').focus();
    valid = false;
  } else {
    document.getElementById('title-error').textContent = '';
  }

  // Validate date (not in the past for new tasks)
  if (dueDate && !STATE.taskToEdit) {
    const today = new Date(); today.setHours(0,0,0,0);
    const d = new Date(dueDate + 'T00:00:00');
    if (d < today) {
      document.getElementById('date-error').textContent = 'Due date cannot be in the past.';
      valid = false;
    } else {
      document.getElementById('date-error').textContent = '';
    }
  } else {
    document.getElementById('date-error').textContent = '';
  }

  if (!valid) return;

  if (STATE.taskToEdit) {
    // Edit existing task
    const idx = STATE.tasks.findIndex(t => t.id === STATE.taskToEdit);
    if (idx !== -1) {
      STATE.tasks[idx] = {
        ...STATE.tasks[idx],
        title, description: desc, category, priority, dueDate, dueTime,
        updatedAt: new Date().toISOString(),
      };
      saveTasks();
      scheduleReminders();
      refresh();
      closeModal('task-modal');
      showToast('Task Updated', `"${title}" was saved successfully.`, 'success');
    }
  } else {
    // Create new task
    const task = {
      id:          uid(),
      title,
      description: desc,
      category,
      priority,
      dueDate,
      dueTime,
      completed:   false,
      createdAt:   new Date().toISOString(),
      updatedAt:   new Date().toISOString(),
      order:       STATE.tasks.length,
    };
    STATE.tasks.unshift(task);
    saveTasks();
    scheduleReminders();
    refresh();
    closeModal('task-modal');
    showToast('Task Added', `"${title}" was added successfully.`, 'success');
  }

  STATE.taskToEdit = null;
}

/** Toggle completion status of a task */
function toggleTaskComplete(taskId, e) {
  if (e) e.stopPropagation();
  const task = STATE.tasks.find(t => t.id === taskId);
  if (!task) return;

  task.completed  = !task.completed;
  task.updatedAt  = new Date().toISOString();
  if (task.completed) task.completedAt = new Date().toISOString();
  else delete task.completedAt;

  saveTasks();
  refresh();

  if (task.completed) {
    showToast('Task Completed! 🎉', `"${task.title}" is done!`, 'success', 2500);
  } else {
    showToast('Task Reopened', `"${task.title}" is pending again.`, 'info', 2500);
  }
}

/** Prompt to delete a task */
function confirmDeleteTask(taskId, e) {
  if (e) e.stopPropagation();
  STATE.taskToDelete = taskId;
  openModal('delete-modal');
}

/** Execute the confirmed deletion */
function executeDeleteTask() {
  const id = STATE.taskToDelete;
  if (!id) return;

  const task = STATE.tasks.find(t => t.id === id);
  const title = task?.title || 'Task';

  STATE.tasks = STATE.tasks.filter(t => t.id !== id);
  STATE.taskToDelete = null;
  saveTasks();
  refresh();
  closeModal('delete-modal');
  showToast('Task Deleted', `"${title}" was removed.`, 'info', 2500);
}

/** Open task detail modal */
function openTaskDetail(taskId) {
  const task = STATE.tasks.find(t => t.id === taskId);
  if (!task) return;

  STATE.taskToDetail = taskId;

  const catMeta = CATEGORIES[task.category] || CATEGORIES.custom;
  const dueFmt  = formatDateTime(task.dueDate, task.dueTime);
  const overdue = isOverdue(task.dueDate, task.dueTime) && !task.completed;

  const body = document.getElementById('detail-modal-body');
  body.innerHTML = `
    <div class="detail-title">${escHtml(task.title)}</div>
    ${task.description ? `<div class="detail-desc">${escHtml(task.description)}</div>` : ''}
    <div class="detail-meta-grid">
      <div class="detail-meta-item">
        <div class="detail-meta-label">Status</div>
        <div class="detail-meta-value">
          ${task.completed
            ? '<span class="badge badge-low">✓ Completed</span>'
            : overdue
              ? '<span class="badge badge-high">⚠ Overdue</span>'
              : '<span class="badge badge-medium">⏳ Pending</span>'}
        </div>
      </div>
      <div class="detail-meta-item">
        <div class="detail-meta-label">Priority</div>
        <div class="detail-meta-value">
          <span class="badge badge-${task.priority}">${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</span>
        </div>
      </div>
      <div class="detail-meta-item">
        <div class="detail-meta-label">Category</div>
        <div class="detail-meta-value">${catMeta.emoji} ${catMeta.label}</div>
      </div>
      <div class="detail-meta-item">
        <div class="detail-meta-label">Due Date</div>
        <div class="detail-meta-value">${dueFmt ? escHtml(dueFmt) : '—'}</div>
      </div>
      <div class="detail-meta-item">
        <div class="detail-meta-label">Created</div>
        <div class="detail-meta-value">${formatDate(task.createdAt.split('T')[0])}</div>
      </div>
      ${task.completedAt ? `
      <div class="detail-meta-item">
        <div class="detail-meta-label">Completed On</div>
        <div class="detail-meta-value">${formatDate(task.completedAt.split('T')[0])}</div>
      </div>` : ''}
    </div>`;

  openModal('detail-modal');
}


/* ================================================================
   9. TASK RENDERING
   ================================================================ */

/** Get filtered tasks for the current view + search + active filters */
function getFilteredTasks() {
  const view   = VIEWS[STATE.currentView];
  const query  = STATE.searchQuery.toLowerCase();
  const filters = STATE.activeFilters;

  let tasks = STATE.tasks.slice();

  // View filter
  if (view && view.filter) {
    tasks = tasks.filter(view.filter);
  }

  // Search filter
  if (query) {
    tasks = tasks.filter(t =>
      t.title.toLowerCase().includes(query)       ||
      (t.description || '').toLowerCase().includes(query) ||
      t.category.toLowerCase().includes(query)
    );
  }

  // Active filter checkboxes
  if (filters.size > 0) {
    tasks = tasks.filter(t => {
      let pass = false;
      // Status filters
      if (filters.has('pending')   && !t.completed) pass = true;
      if (filters.has('completed') && t.completed)  pass = true;
      // Priority filters
      if (filters.has('high')   && t.priority === 'high')   pass = true;
      if (filters.has('medium') && t.priority === 'medium') pass = true;
      if (filters.has('low')    && t.priority === 'low')    pass = true;
      return pass;
    });
  }

  // Sort
  tasks = sortTasks(tasks);

  return tasks;
}

/** Sort tasks array */
function sortTasks(tasks) {
  const { sortField, sortDir } = STATE;
  const dir = sortDir === 'asc' ? 1 : -1;

  return tasks.sort((a, b) => {
    let va, vb;
    switch (sortField) {
      case 'dueDate':
        va = a.dueDate || '9999-12-31';
        vb = b.dueDate || '9999-12-31';
        break;
      case 'priority':
        va = PRIORITY_ORDER[a.priority] ?? 2;
        vb = PRIORITY_ORDER[b.priority] ?? 2;
        break;
      case 'title':
        va = a.title.toLowerCase();
        vb = b.title.toLowerCase();
        break;
      default: // createdAt
        va = a.createdAt;
        vb = b.createdAt;
    }
    if (va < vb) return -dir;
    if (va > vb) return  dir;
    return 0;
  });
}

/** Build a single task card HTML string */
function buildTaskCard(task) {
  const overdue  = isOverdue(task.dueDate, task.dueTime) && !task.completed;
  const dueFmt   = formatDateTime(task.dueDate, task.dueTime);
  const catMeta  = CATEGORIES[task.category] || CATEGORIES.custom;

  const classes = [
    'task-card',
    `priority-${task.priority}`,
    task.completed ? 'completed' : '',
    overdue ? 'overdue' : '',
  ].filter(Boolean).join(' ');

  return `
    <div class="${classes}" data-id="${task.id}" role="listitem" tabindex="0"
         aria-label="${escHtml(task.title)}, ${task.priority} priority, ${task.completed ? 'completed' : 'pending'}">
      
      <!-- Drag handle -->
      <div class="drag-handle" title="Drag to reorder" aria-hidden="true">
        <i data-feather="grip-vertical"></i>
      </div>

      <!-- Checkbox -->
      <div class="task-checkbox-wrapper">
        <button class="task-checkbox" 
                data-action="toggle" 
                data-id="${task.id}"
                aria-label="${task.completed ? 'Mark as pending' : 'Mark as completed'}"
                title="${task.completed ? 'Mark as pending' : 'Mark as completed'}">
          <i data-feather="check"></i>
        </button>
      </div>

      <!-- Body -->
      <div class="task-body">
        <div class="task-title-row">
          <span class="task-title">${escHtml(task.title)}</span>
          <span class="badge badge-${task.priority}">${task.priority}</span>
          <span class="badge badge-${task.category}">${catMeta.emoji} ${catMeta.label}</span>
        </div>

        ${task.description ? `<div class="task-desc">${escHtml(task.description)}</div>` : ''}

        <div class="task-meta">
          ${dueFmt ? `
            <span class="task-meta-item ${overdue ? 'overdue-label' : ''}">
              <i data-feather="clock"></i>
              ${escHtml(dueFmt)}${overdue ? ' · Overdue' : ''}
            </span>` : ''}
          <span class="task-meta-item">
            <i data-feather="calendar"></i>
            Added ${formatDate(task.createdAt.split('T')[0])}
          </span>
        </div>
      </div>

      <!-- Actions -->
      <div class="task-actions" aria-label="Task actions">
        <button class="task-action-btn" data-action="detail" data-id="${task.id}" aria-label="View details" title="View details">
          <i data-feather="eye"></i>
        </button>
        <button class="task-action-btn" data-action="edit" data-id="${task.id}" aria-label="Edit task" title="Edit task">
          <i data-feather="edit-2"></i>
        </button>
        <button class="task-action-btn delete" data-action="delete" data-id="${task.id}" aria-label="Delete task" title="Delete task">
          <i data-feather="trash-2"></i>
        </button>
      </div>
    </div>`;
}

/** Render the full task list for current view */
function renderTaskList() {
  const listEl   = document.getElementById('task-list');
  const emptyEl  = document.getElementById('empty-state');
  const countEl  = document.getElementById('tasks-count-label');

  const tasks = getFilteredTasks();

  countEl.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`;

  if (tasks.length === 0) {
    listEl.innerHTML = '';
    emptyEl.hidden   = false;
    updateEmptyState();
    return;
  }

  emptyEl.hidden  = true;
  listEl.innerHTML = tasks.map(buildTaskCard).join('');
  feather.replace();
  initSortable();
}

/** Update empty state message based on context */
function updateEmptyState() {
  const title = document.getElementById('empty-title');
  const desc  = document.getElementById('empty-desc');
  const query = STATE.searchQuery;

  if (query) {
    title.textContent = `No results for "${query}"`;
    desc.textContent  = 'Try a different search term or clear the search.';
  } else if (STATE.activeFilters.size > 0) {
    title.textContent = 'No matching tasks';
    desc.textContent  = 'Try adjusting or clearing your filters.';
  } else {
    const v = VIEWS[STATE.currentView];
    title.textContent = v ? `No ${v.title.toLowerCase()} tasks` : 'No tasks here yet!';
    desc.textContent  = 'Add your first task to get started.';
  }
}


/* ================================================================
  10. DASHBOARD STATS & CHARTS
   ================================================================ */

/** Compute task statistics */
function getStats() {
  const tasks     = STATE.tasks;
  const total     = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending   = total - completed;
  const overdue   = tasks.filter(t => isOverdue(t.dueDate, t.dueTime) && !t.completed).length;
  const pct       = total ? Math.round((completed / total) * 100) : 0;

  const high   = tasks.filter(t => t.priority === 'high').length;
  const medium = tasks.filter(t => t.priority === 'medium').length;
  const low    = tasks.filter(t => t.priority === 'low').length;

  return { total, completed, pending, overdue, pct, high, medium, low };
}

/** Animate a number counter */
function animateCounter(el, target) {
  const start    = parseInt(el.textContent, 10) || 0;
  const duration = 600;
  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease out cubic
    el.textContent = Math.round(start + (target - start) * eased);
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

/** Render the dashboard */
function renderDashboard() {
  const stats = getStats();

  // Stat counters
  animateCounter(document.getElementById('stat-total'),     stats.total);
  animateCounter(document.getElementById('stat-completed'), stats.completed);
  animateCounter(document.getElementById('stat-pending'),   stats.pending);
  animateCounter(document.getElementById('stat-overdue'),   stats.overdue);

  // Progress bar
  const fill  = document.getElementById('progress-bar-fill');
  const track = document.getElementById('progress-bar-track');
  const pctEl = document.getElementById('progress-pct');

  fill.style.width = `${stats.pct}%`;
  track.setAttribute('aria-valuenow', stats.pct);
  pctEl.textContent = `${stats.pct}%`;

  // Priority bars
  const maxP = Math.max(stats.high, stats.medium, stats.low, 1);
  document.getElementById('pbar-high').style.width   = `${(stats.high   / maxP) * 100}%`;
  document.getElementById('pbar-medium').style.width = `${(stats.medium / maxP) * 100}%`;
  document.getElementById('pbar-low').style.width    = `${(stats.low    / maxP) * 100}%`;
  document.getElementById('pbar-high-count').textContent   = stats.high;
  document.getElementById('pbar-medium-count').textContent = stats.medium;
  document.getElementById('pbar-low-count').textContent    = stats.low;

  // Category distribution
  renderCategoryDist();

  // Recent tasks
  renderRecentTasks();
}

/** Render category distribution */
function renderCategoryDist() {
  const container = document.getElementById('category-dist');
  const tasks     = STATE.tasks;

  const cats = Object.entries(CATEGORIES).filter(([k]) => k !== 'custom').map(([key, meta]) => ({
    key,
    label: meta.label,
    emoji: meta.emoji,
    color: meta.color,
    count: tasks.filter(t => t.category === key).length,
  }));

  container.innerHTML = cats.map(c => `
    <div class="cat-dist-row">
      <div class="cat-dist-dot" style="background:${c.color}"></div>
      <span class="cat-dist-name">${c.emoji} ${c.label}</span>
      <span class="cat-dist-count">${c.count}</span>
    </div>`).join('');
}

/** Render recent tasks in dashboard */
function renderRecentTasks() {
  const container = document.getElementById('recent-tasks-list');
  const recent    = STATE.tasks.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  if (recent.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1rem 0">No tasks yet. Add one to get started!</p>';
    return;
  }

  container.innerHTML = recent.map(t => {
    const overdue = isOverdue(t.dueDate, t.dueTime) && !t.completed;
    return `
      <div class="recent-task-item" data-action="detail" data-id="${t.id}" tabindex="0" role="button" aria-label="${escHtml(t.title)}">
        <span class="badge badge-${t.priority}" style="flex-shrink:0">${t.priority}</span>
        <span class="task-title ${t.completed ? 'completed-text' : ''}">${escHtml(t.title)}</span>
        ${overdue ? '<span class="badge badge-high" style="flex-shrink:0">⚠ Overdue</span>' : ''}
        ${t.completed ? '<i data-feather="check-circle" style="width:14px;height:14px;color:var(--accent-emerald);flex-shrink:0"></i>' : ''}
      </div>`;
  }).join('');

  feather.replace();
}


/* ================================================================
  11. SEARCH & FILTER
   ================================================================ */

/** Handle real-time search input */
function handleSearch(query) {
  STATE.searchQuery = query.trim();
  document.getElementById('search-clear-btn').hidden = !query;

  // If in dashboard, switch to tasks view for search
  if (STATE.currentView === 'dashboard' && query) {
    switchView('tasks');
  } else if (STATE.currentView !== 'dashboard') {
    renderTaskList();
  }
}

/** Toggle a filter checkbox */
function handleFilterChange(filterKey, checked) {
  if (checked) STATE.activeFilters.add(filterKey);
  else         STATE.activeFilters.delete(filterKey);

  // Show/hide the active dot
  document.getElementById('filter-active-dot').hidden = STATE.activeFilters.size === 0;

  if (STATE.currentView !== 'dashboard') renderTaskList();
}

/** Clear all active filters */
function clearFilters() {
  STATE.activeFilters.clear();
  document.querySelectorAll('#filter-menu input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
  document.getElementById('filter-active-dot').hidden = true;
  if (STATE.currentView !== 'dashboard') renderTaskList();
}


/* ================================================================
  12. SORTING
   ================================================================ */

function handleSort(field) {
  if (STATE.sortField === field) {
    STATE.sortDir = STATE.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    STATE.sortField = field;
    STATE.sortDir   = 'desc';
  }

  // Update button active states
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.sort === field);
    btn.setAttribute('aria-pressed', btn.dataset.sort === field);
  });

  // Update direction icon
  const icon = document.getElementById('sort-dir-icon');
  icon.setAttribute('data-feather', STATE.sortDir === 'asc' ? 'arrow-up' : 'arrow-down');
  feather.replace();

  renderTaskList();
}


/* ================================================================
  13. DRAG & DROP (SortableJS)
   ================================================================ */

let sortableInstance = null;

function initSortable() {
  const list = document.getElementById('task-list');
  if (sortableInstance) sortableInstance.destroy();

  sortableInstance = Sortable.create(list, {
    animation:   200,
    handle:      '.drag-handle',
    ghostClass:  'sortable-ghost',
    chosenClass: 'sortable-chosen',
    dragClass:   'sortable-drag',
    onEnd(evt) {
      // Get re-ordered IDs from DOM
      const newOrder = [...list.querySelectorAll('.task-card')].map(el => el.dataset.id);

      // Re-order tasks to match DOM order for currently filtered set
      const filteredIds = new Set(newOrder);
      const otherTasks  = STATE.tasks.filter(t => !filteredIds.has(t.id));
      const reordered   = newOrder.map(id => STATE.tasks.find(t => t.id === id)).filter(Boolean);

      STATE.tasks = [...reordered, ...otherTasks];
      saveTasks();
      showToast('Order Saved', 'Task order updated.', 'info', 1500);
    },
  });
}


/* ================================================================
  14. CALENDAR VIEW
   ================================================================ */

function openCalendar() {
  STATE.calendarDate = new Date();
  renderCalendar();
  openModal('calendar-modal');
}

function renderCalendar() {
  const grid     = document.getElementById('calendar-grid');
  const label    = document.getElementById('cal-month-label');
  const d        = STATE.calendarDate;
  const year     = d.getFullYear();
  const month    = d.getMonth();

  label.textContent = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const firstDay  = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMo  = new Date(year, month + 1, 0).getDate();
  const today     = new Date();

  // Build map: YYYY-MM-DD -> tasks[]
  const taskMap = {};
  STATE.tasks.forEach(t => {
    if (t.dueDate) {
      if (!taskMap[t.dueDate]) taskMap[t.dueDate] = [];
      taskMap[t.dueDate].push(t);
    }
  });

  // Day headers
  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let html = dayNames.map(n => `<div class="cal-day-header">${n}</div>`).join('');

  // Blank cells for offset
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-day other-month"></div>`;
  }

  for (let day = 1; day <= daysInMo; day++) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year;
    const dayTasks = taskMap[dateStr] || [];

    const dots = dayTasks.slice(0, 3).map(t => {
      const color = t.priority === 'high' ? 'var(--priority-high)'
                  : t.priority === 'medium' ? 'var(--priority-medium)'
                  : 'var(--priority-low)';
      return `<div class="cal-dot" style="background:${color}" title="${escHtml(t.title)}"></div>`;
    }).join('');

    html += `
      <div class="cal-day ${isToday ? 'today' : ''}" data-date="${dateStr}" title="${dateStr}">
        <span class="cal-day-num">${day}</span>
        <div class="cal-dots">${dots}</div>
      </div>`;
  }

  grid.innerHTML = html;
}

function calPrev() {
  const d = STATE.calendarDate;
  STATE.calendarDate = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  renderCalendar();
}

function calNext() {
  const d = STATE.calendarDate;
  STATE.calendarDate = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  renderCalendar();
}


/* ================================================================
  15. PROFILE MANAGEMENT
   ================================================================ */

function openProfileModal() {
  const { name, avatarColor } = STATE.profile;

  document.getElementById('profile-name').value         = name;
  document.getElementById('profile-avatar-color').value = avatarColor;
  updateProfileAvatarPreview(name, avatarColor);
  renderProfileStats();
  openModal('profile-modal');
}

function updateProfileAvatarPreview(name, color) {
  const el = document.getElementById('profile-avatar-display');
  el.textContent       = (name || 'U')[0].toUpperCase();
  el.style.background  = `linear-gradient(135deg, ${color}, ${color}cc)`;

  // Badge based on task count
  const count = STATE.tasks.length;
  const badge = document.getElementById('profile-badge');
  if (count >= 50)     { badge.textContent = '🏆 Pro Tasker'; }
  else if (count >= 20) { badge.textContent = '⭐ Regular'; }
  else if (count >= 5)  { badge.textContent = '🌱 Getting Started'; }
  else                  { badge.textContent = '✨ New User'; }
}

function renderProfileStats() {
  const container = document.getElementById('profile-stats');
  const stats     = getStats();

  container.innerHTML = `
    <div class="profile-stat">
      <div class="profile-stat-value">${stats.total}</div>
      <div class="profile-stat-label">Total Tasks</div>
    </div>
    <div class="profile-stat">
      <div class="profile-stat-value">${stats.completed}</div>
      <div class="profile-stat-label">Completed</div>
    </div>
    <div class="profile-stat">
      <div class="profile-stat-value">${stats.pct}%</div>
      <div class="profile-stat-label">Completion Rate</div>
    </div>
    <div class="profile-stat">
      <div class="profile-stat-value">${stats.overdue}</div>
      <div class="profile-stat-label">Overdue</div>
    </div>`;
}

function saveProfileData() {
  const name  = document.getElementById('profile-name').value.trim() || 'User';
  const color = document.getElementById('profile-avatar-color').value;

  STATE.profile = { name, avatarColor: color };
  saveProfile();
  updateSidebarProfile();
  closeModal('profile-modal');
  showToast('Profile Saved', `Welcome, ${name}!`, 'success');
}


/* ================================================================
  16. EXPORT (PDF + CSV) / IMPORT (CSV)
   ================================================================ */

/** Export tasks as PDF using jsPDF */
function exportPDF() {
  if (typeof window.jspdf === 'undefined') {
    showToast('Error', 'PDF library not loaded.', 'error');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc    = new jsPDF({ unit: 'mm', format: 'a4' });
  const tasks  = STATE.tasks;
  const stats  = getStats();
  const now    = new Date().toLocaleDateString('en-US', { dateStyle: 'long' });

  let y = 20;

  // Header
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(108, 99, 255);
  doc.text('TaskFlow – Task Report', 20, y); y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 120);
  doc.text(`Generated: ${now}  |  Total: ${stats.total}  |  Completed: ${stats.completed}  |  Pending: ${stats.pending}  |  Overdue: ${stats.overdue}`, 20, y); y += 12;

  // Divider
  doc.setDrawColor(200, 200, 220);
  doc.line(20, y, 190, y); y += 8;

  // Column headers
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(80, 80, 100);
  doc.text('TITLE', 20, y);
  doc.text('CATEGORY', 100, y);
  doc.text('PRIORITY', 130, y);
  doc.text('DUE DATE', 158, y);
  doc.text('STATUS', 182, y);
  y += 5;
  doc.line(20, y, 190, y); y += 6;

  // Task rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  tasks.forEach((t, i) => {
    if (y > 270) { doc.addPage(); y = 20; }

    const rowColor = i % 2 === 0 ? [245, 245, 252] : [255, 255, 255];
    doc.setFillColor(...rowColor);
    doc.rect(19, y - 4, 172, 8, 'F');

    doc.setTextColor(30, 30, 50);
    const title = t.title.length > 50 ? t.title.slice(0, 47) + '…' : t.title;
    doc.text(title, 20, y);
    doc.text(CATEGORIES[t.category]?.label || t.category, 100, y);

    // Priority color
    const pc = t.priority === 'high' ? [220, 70, 90] : t.priority === 'medium' ? [245, 158, 11] : [16, 185, 129];
    doc.setTextColor(...pc);
    doc.text(t.priority.charAt(0).toUpperCase() + t.priority.slice(1), 130, y);
    doc.setTextColor(30, 30, 50);

    doc.text(t.dueDate ? formatDate(t.dueDate) : '—', 158, y);

    const sc = t.completed ? [16, 185, 129] : isOverdue(t.dueDate, t.dueTime) ? [220, 70, 90] : [100, 100, 120];
    doc.setTextColor(...sc);
    doc.text(t.completed ? 'Done' : isOverdue(t.dueDate, t.dueTime) ? 'Overdue' : 'Pending', 182, y);
    doc.setTextColor(30, 30, 50);

    y += 8;
  });

  doc.save(`taskflow-tasks-${todayStr()}.pdf`);
  showToast('PDF Exported', `${tasks.length} tasks exported.`, 'success');
}

/** Export tasks as CSV */
function exportCSV() {
  const headers = ['ID', 'Title', 'Description', 'Category', 'Priority', 'Due Date', 'Due Time', 'Completed', 'Created At'];
  const rows = STATE.tasks.map(t => [
    t.id,
    `"${(t.title || '').replace(/"/g, '""')}"`,
    `"${(t.description || '').replace(/"/g, '""')}"`,
    t.category,
    t.priority,
    t.dueDate || '',
    t.dueTime || '',
    t.completed ? 'Yes' : 'No',
    t.createdAt,
  ]);

  const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `taskflow-tasks-${todayStr()}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast('CSV Exported', `${STATE.tasks.length} tasks exported.`, 'success');
}

/** Open import modal */
function openImportModal() {
  document.getElementById('import-file-name').textContent = '';
  document.getElementById('csv-file-input').value         = '';
  document.getElementById('import-confirm-btn').disabled  = true;
  openModal('import-modal');
}

let importFileData = null;

/** Parse and import CSV data */
function handleImportFile(file) {
  if (!file || !file.name.endsWith('.csv')) {
    showToast('Invalid File', 'Please select a .csv file.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = e => {
    importFileData = e.target.result;
    document.getElementById('import-file-name').textContent = `✓ ${file.name}`;
    document.getElementById('import-confirm-btn').disabled = false;
  };
  reader.readAsText(file);
}

/** Execute CSV import */
function executeImport() {
  if (!importFileData) return;

  try {
    const lines = importFileData.trim().split('\n');
    if (lines.length < 2) throw new Error('Empty file');

    // Expect header: ID,Title,Description,Category,Priority,Due Date,Due Time,Completed,Created At
    const imported = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVLine(lines[i]);
      if (cols.length < 5) continue;

      const [id, title, desc, category, priority, dueDate, dueTime, completed, createdAt] = cols;

      // Skip if already exists
      if (STATE.tasks.find(t => t.id === id)) continue;

      imported.push({
        id:          id || uid(),
        title:       title || 'Untitled',
        description: desc || '',
        category:    ['personal','work','study','shopping'].includes(category) ? category : 'personal',
        priority:    ['high','medium','low'].includes(priority) ? priority : 'low',
        dueDate:     dueDate || '',
        dueTime:     dueTime || '',
        completed:   completed === 'Yes',
        createdAt:   createdAt || new Date().toISOString(),
        updatedAt:   new Date().toISOString(),
        order:       STATE.tasks.length,
      });
    }

    STATE.tasks = [...STATE.tasks, ...imported];
    saveTasks();
    refresh();
    closeModal('import-modal');
    showToast('Import Successful', `${imported.length} task(s) imported.`, 'success');
  } catch (err) {
    showToast('Import Failed', 'Could not parse the CSV file.', 'error');
  }
}

/** Parse a single CSV line (handles quoted fields) */
function parseCSVLine(line) {
  const result = [];
  let current  = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && !inQuotes) { inQuotes = true; }
    else if (ch === '"' && inQuotes) {
      if (line[i+1] === '"') { current += '"'; i++; }
      else inQuotes = false;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}


/* ================================================================
  17. TASK REMINDERS
   ================================================================ */

/** Schedule browser Notification reminders for tasks with due dates */
function scheduleReminders() {
  // Clear existing timers
  STATE.reminderTimers.forEach(clearTimeout);
  STATE.reminderTimers = [];

  if (!('Notification' in window)) return;
  if (Notification.permission !== 'granted') {
    Notification.requestPermission();
    return;
  }

  const now = Date.now();

  STATE.tasks.filter(t => !t.completed && t.dueDate && t.dueTime).forEach(t => {
    const dueMs  = new Date(`${t.dueDate}T${t.dueTime}`).getTime();
    const remind = dueMs - 15 * 60 * 1000; // 15 min before

    if (remind > now) {
      const timer = setTimeout(() => {
        new Notification('TaskFlow Reminder', {
          body: `"${t.title}" is due in 15 minutes!`,
          icon: '/favicon.ico',
        });
      }, remind - now);
      STATE.reminderTimers.push(timer);
    }
  });
}


/* ================================================================
  18. GLOBAL REFRESH
   ================================================================ */

/** Refresh everything after state changes */
function refresh() {
  updateNavBadges();
  updateSidebarProfile();

  if (STATE.currentView === 'dashboard') {
    renderDashboard();
  } else {
    renderTaskList();
    // Update dashboard stats in background for nav badges
    renderDashboard();
    // Re-show tasks view
    document.getElementById('view-dashboard').classList.remove('active');
    document.getElementById('view-tasks').classList.add('active');
  }
}


/* ================================================================
  18. EVENT LISTENERS & BOOTSTRAP
   ================================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ------ Load stored data ------ */
  loadTasks();
  loadProfile();
  loadTheme();

  /* ------ Initial render ------ */
  updateNavBadges();
  updateSidebarProfile();
  renderDashboard();

  /* ------ Feather icons initial render ------ */
  feather.replace();

  /* ==================================================
     SIDEBAR & NAVIGATION
  ================================================== */

  // Sidebar toggle (desktop)
  document.getElementById('sidebar-toggle').addEventListener('click', toggleSidebar);

  // Mobile menu open
  document.getElementById('mobile-menu-btn').addEventListener('click', openMobileSidebar);

  // Mobile overlay close
  document.getElementById('mobile-overlay').addEventListener('click', closeMobileSidebar);

  // Nav items (all views)
  document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      switchView(el.dataset.view);
    });
  });

  // Stat cards click to navigate
  document.querySelectorAll('.stat-card[data-view]').forEach(card => {
    card.addEventListener('click', () => switchView(card.dataset.view));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') switchView(card.dataset.view); });
  });

  // Dashboard "View All" buttons
  document.querySelectorAll('.btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Sidebar profile card → open profile
  const profileCard = document.getElementById('sidebar-profile-card');
  profileCard.addEventListener('click', openProfileModal);
  profileCard.addEventListener('keydown', e => { if (e.key === 'Enter') openProfileModal(); });

  /* ==================================================
     THEME TOGGLE
  ================================================== */

  document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);

  /* ==================================================
     ADD TASK BUTTONS
  ================================================== */

  document.getElementById('add-task-btn').addEventListener('click', openAddTaskModal);
  document.getElementById('fab-btn').addEventListener('click', openAddTaskModal);
  document.getElementById('empty-add-btn').addEventListener('click', openAddTaskModal);

  /* ==================================================
     TASK FORM
  ================================================== */

  document.getElementById('task-form').addEventListener('submit', handleTaskFormSubmit);

  document.getElementById('form-cancel-btn').addEventListener('click', () => {
    closeModal('task-modal');
    STATE.taskToEdit = null;
  });

  document.getElementById('task-modal-close').addEventListener('click', () => {
    closeModal('task-modal');
    STATE.taskToEdit = null;
  });

  // Character counter for description
  document.getElementById('task-desc').addEventListener('input', function() {
    document.getElementById('desc-count').textContent = this.value.length;
  });

  // Clear title error on input
  document.getElementById('task-title').addEventListener('input', () => {
    document.getElementById('title-error').textContent = '';
  });

  /* ==================================================
     DELETE MODAL
  ================================================== */

  document.getElementById('delete-confirm-btn').addEventListener('click', executeDeleteTask);
  document.getElementById('delete-cancel-btn').addEventListener('click', () => {
    closeModal('delete-modal');
    STATE.taskToDelete = null;
  });

  /* ==================================================
     DETAIL MODAL
  ================================================== */

  document.getElementById('detail-modal-close').addEventListener('click', () => closeModal('detail-modal'));
  document.getElementById('detail-edit-btn').addEventListener('click', () => {
    const id = STATE.taskToDetail;
    closeModal('detail-modal');
    openEditTaskModal(id);
  });

  /* ==================================================
     TASK LIST – EVENT DELEGATION
  ================================================== */

  // Main task list actions
  document.getElementById('task-list').addEventListener('click', e => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const { action, id } = actionEl.dataset;

    switch (action) {
      case 'toggle': toggleTaskComplete(id, e); break;
      case 'edit':   openEditTaskModal(id);      break;
      case 'delete': confirmDeleteTask(id, e);   break;
      case 'detail': openTaskDetail(id);         break;
    }
  });

  // Keyboard navigation on task cards
  document.getElementById('task-list').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const card = e.target.closest('.task-card');
      if (card && e.target === card) openTaskDetail(card.dataset.id);
    }
  });

  // Click on task card body (not on action buttons) → open detail
  document.getElementById('task-list').addEventListener('click', e => {
    const card = e.target.closest('.task-card');
    if (!card) return;
    if (e.target.closest('[data-action]') || e.target.closest('.drag-handle')) return;
    openTaskDetail(card.dataset.id);
  });

  // Recent tasks in dashboard → open detail
  document.getElementById('recent-tasks-list').addEventListener('click', e => {
    const item = e.target.closest('[data-action="detail"][data-id]');
    if (item) openTaskDetail(item.dataset.id);
  });

  document.getElementById('recent-tasks-list').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const item = e.target.closest('[data-id]');
      if (item) openTaskDetail(item.dataset.id);
    }
  });

  /* ==================================================
     SEARCH
  ================================================== */

  document.getElementById('search-input').addEventListener('input', e => handleSearch(e.target.value));
  document.getElementById('search-clear-btn').addEventListener('click', () => {
    const input = document.getElementById('search-input');
    input.value = '';
    handleSearch('');
    input.focus();
  });

  /* ==================================================
     FILTER DROPDOWN
  ================================================== */

  const filterBtn     = document.getElementById('filter-btn');
  const filterMenu    = document.getElementById('filter-menu');
  const filterWrapper = document.getElementById('filter-dropdown-wrapper');

  filterBtn.addEventListener('click', e => {
    e.stopPropagation();
    const open = !filterMenu.hidden;
    filterMenu.hidden = open;
    filterBtn.setAttribute('aria-expanded', !open);
    if (!open) feather.replace();
  });

  filterMenu.querySelectorAll('input[data-filter]').forEach(cb => {
    cb.addEventListener('change', () => handleFilterChange(cb.dataset.filter, cb.checked));
  });

  document.getElementById('clear-filters-btn').addEventListener('click', clearFilters);

  // Close filter on outside click
  document.addEventListener('click', e => {
    if (!filterWrapper.contains(e.target)) {
      filterMenu.hidden = true;
      filterBtn.setAttribute('aria-expanded', 'false');
    }
  });

  /* ==================================================
     EXPORT DROPDOWN
  ================================================== */

  const exportBtn     = document.getElementById('export-btn');
  const exportMenu    = document.getElementById('export-menu');
  const exportWrapper = document.getElementById('export-dropdown-wrapper');

  exportBtn.addEventListener('click', e => {
    e.stopPropagation();
    const open = !exportMenu.hidden;
    exportMenu.hidden = open;
    exportBtn.setAttribute('aria-expanded', !open);
    if (!open) feather.replace();
  });

  document.getElementById('export-pdf-btn').addEventListener('click', () => {
    exportMenu.hidden = true;
    exportPDF();
  });

  document.getElementById('export-csv-btn').addEventListener('click', () => {
    exportMenu.hidden = true;
    exportCSV();
  });

  document.getElementById('import-csv-btn').addEventListener('click', () => {
    exportMenu.hidden = true;
    openImportModal();
  });

  // Close export on outside click
  document.addEventListener('click', e => {
    if (!exportWrapper.contains(e.target)) {
      exportMenu.hidden = true;
      exportBtn.setAttribute('aria-expanded', 'false');
    }
  });

  /* ==================================================
     SORT CONTROLS
  ================================================== */

  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => handleSort(btn.dataset.sort));
  });

  document.getElementById('sort-dir-btn').addEventListener('click', () => {
    STATE.sortDir = STATE.sortDir === 'asc' ? 'desc' : 'asc';
    const icon = document.getElementById('sort-dir-icon');
    icon.setAttribute('data-feather', STATE.sortDir === 'asc' ? 'arrow-up' : 'arrow-down');
    feather.replace();
    renderTaskList();
  });

  /* ==================================================
     CALENDAR
  ================================================== */

  document.getElementById('open-calendar-btn').addEventListener('click', openCalendar);
  document.getElementById('calendar-modal-close').addEventListener('click', () => closeModal('calendar-modal'));
  document.getElementById('cal-prev').addEventListener('click', calPrev);
  document.getElementById('cal-next').addEventListener('click', calNext);

  /* ==================================================
     PROFILE
  ================================================== */

  document.getElementById('open-profile-btn').addEventListener('click', openProfileModal);
  document.getElementById('profile-modal-close').addEventListener('click', () => closeModal('profile-modal'));
  document.getElementById('save-profile-btn').addEventListener('click', saveProfileData);

  // Live avatar preview
  document.getElementById('profile-name').addEventListener('input', function() {
    const color = document.getElementById('profile-avatar-color').value;
    updateProfileAvatarPreview(this.value, color);
  });

  document.getElementById('profile-avatar-color').addEventListener('input', function() {
    const name = document.getElementById('profile-name').value;
    updateProfileAvatarPreview(name, this.value);
  });

  /* ==================================================
     IMPORT MODAL
  ================================================== */

  document.getElementById('import-modal-close').addEventListener('click', () => closeModal('import-modal'));
  document.getElementById('import-cancel-btn').addEventListener('click', () => closeModal('import-modal'));
  document.getElementById('import-confirm-btn').addEventListener('click', executeImport);

  // File input change
  document.getElementById('csv-file-input').addEventListener('change', e => {
    handleImportFile(e.target.files[0]);
  });

  // Drag & drop for file drop zone
  const dropZone = document.getElementById('file-drop-zone');

  dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));

  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) {
      document.getElementById('csv-file-input').files = e.dataTransfer.files;
      handleImportFile(file);
    }
  });

  /* ==================================================
     REMINDERS
  ================================================== */

  scheduleReminders();

  /* ==================================================
     WELCOME TOAST (first time)
  ================================================== */

  if (!localStorage.getItem('taskflow_visited')) {
    localStorage.setItem('taskflow_visited', '1');
    setTimeout(() => {
      showToast('Welcome to TaskFlow! 🚀', 'Add your first task to get started.', 'info', 5000);
    }, 800);
  }

  /* ==================================================
     KEYBOARD SHORTCUT: Ctrl+N → Add Task
  ================================================== */

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      openAddTaskModal();
    }
  });

}); /* end DOMContentLoaded */
