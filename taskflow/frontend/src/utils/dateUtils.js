/**
 * Returns today's calendar date in client local time as 'YYYY-MM-DD'.
 */
export function getLocalTodayString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes a date string (e.g., '2026-12-23' or ISO timestamp) to 'YYYY-MM-DD'.
 */
export function normalizeDateString(value) {
  if (!value || typeof value !== 'string') return '';
  return value.slice(0, 10);
}

/**
 * Returns a human-readable header date in client local time, e.g. 'Wednesday, December 23, 2026'.
 */
export function formatHeaderDate(date = new Date()) {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Formats a 'YYYY-MM-DD' due_date relative to localToday ('Today', 'Tomorrow', 'Yesterday')
 * or as a readable short date (e.g., 'Dec 28, 2026').
 */
export function formatDueDate(dueDate) {
  const normalized = normalizeDateString(dueDate);
  if (!normalized) return '';

  const [year, month, day] = normalized.split('-').map(Number);
  if (!year || !month || !day) return normalized;

  const today = new Date();
  const todayStr = getLocalTodayString(today);

  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const tomorrowStr = getLocalTodayString(tomorrow);

  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayStr = getLocalTodayString(yesterday);

  if (normalized === todayStr) return 'Today';
  if (normalized === tomorrowStr) return 'Tomorrow';
  if (normalized === yesterdayStr) return 'Yesterday';

  const localDate = new Date(year, month - 1, day);
  return localDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Formats 'HH:MM' or 'HH:MM:SS' into localized 12h/24h time string (e.g., '2:30 PM').
 */
export function formatDueTime(dueTime) {
  if (!dueTime || typeof dueTime !== 'string') return '';
  const parts = dueTime.split(':').map(Number);
  const hours = parts[0];
  const minutes = parts[1];
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return dueTime;

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Determines whether a task is overdue in client local time.
 * Overdue when status !== 'Completed' and due date/time is strictly in the past.
 */
export function isTaskOverdue(task, now = new Date()) {
  if (!task || task.status === 'Completed' || !task.due_date) {
    return false;
  }

  const dueDateStr = normalizeDateString(task.due_date);
  if (!dueDateStr) return false;

  const todayStr = getLocalTodayString(now);

  if (dueDateStr < todayStr) return true;
  if (dueDateStr > todayStr) return false;

  // Due today: only overdue if a specific due_time has already passed in local time
  if (!task.due_time) return false;

  const [year, month, day] = dueDateStr.split('-').map(Number);
  const [hours = 0, minutes = 0, seconds = 0] = String(task.due_time)
    .split(':')
    .map(Number);

  const dueDateTime = new Date(year, month - 1, day, hours, minutes, seconds);
  return dueDateTime.getTime() < now.getTime();
}
