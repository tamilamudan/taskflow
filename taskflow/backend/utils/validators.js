export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_SORTS = ['due_date_asc', 'due_date_desc', 'created_desc', 'priority_desc'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/**
 * Checks whether a YYYY-MM-DD string represents a real calendar date.
 */
export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Validates and normalizes an optional HH:MM or HH:MM:SS time string to HH:MM:SS.
 */
export function normalizeDueTime(value) {
  if (value === undefined || value === null || value === '') {
    return { valid: true, value: null };
  }
  if (typeof value !== 'string') {
    return { valid: false, error: 'due_time must be a valid time string (HH:MM).' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }
  const match = TIME_REGEX.exec(trimmed);
  if (!match) {
    return { valid: false, error: 'due_time must be a valid 24-hour time (HH:MM or HH:MM:SS).' };
  }
  const [, hours, minutes, seconds = '00'] = match;
  return { valid: true, value: `${hours}:${minutes}:${seconds}` };
}

/**
 * Validates and normalizes an optional YYYY-MM-DD date string.
 */
export function normalizeDueDate(value) {
  if (value === undefined || value === null || value === '') {
    return { valid: true, value: null };
  }
  if (typeof value !== 'string') {
    return { valid: false, error: 'due_date must be a valid date string (YYYY-MM-DD).' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }
  if (!isValidCalendarDate(trimmed)) {
    return { valid: false, error: 'due_date must be a valid calendar date in YYYY-MM-DD format.' };
  }
  return { valid: true, value: trimmed };
}

export function validateRegister(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!name) {
    errors.push('Name is required.');
  } else if (name.length > 100) {
    errors.push('Name must be 100 characters or fewer.');
  }

  if (!email) {
    errors.push('Email is required.');
  } else if (!EMAIL_REGEX.test(email) || email.length > 255) {
    errors.push('Please provide a valid email address.');
  }

  if (!password) {
    errors.push('Password is required.');
  } else if (password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }

  if (!confirmPassword) {
    errors.push('Confirm password is required.');
  } else if (password !== confirmPassword) {
    errors.push('Passwords do not match.');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { name, email, password }
  };
}

export function validateLogin(body = {}) {
  const errors = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const rememberMe = Boolean(body.rememberMe);

  if (!email) {
    errors.push('Email is required.');
  } else if (!EMAIL_REGEX.test(email)) {
    errors.push('Please provide a valid email address.');
  }

  if (!password) {
    errors.push('Password is required.');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { email, password, rememberMe }
  };
}

export function validateTaskCreate(body = {}) {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';

  if (!title) {
    errors.push('Title is required.');
  } else if (title.length > 255) {
    errors.push('Title must be 255 characters or fewer.');
  }

  let description = null;
  if (body.description !== undefined && body.description !== null) {
    if (typeof body.description !== 'string') {
      errors.push('Description must be a string.');
    } else {
      const trimmed = body.description.trim();
      description = trimmed.length > 0 ? trimmed : null;
    }
  }

  const status = body.status === undefined || body.status === '' ? 'Pending' : body.status;
  if (!TASK_STATUSES.includes(status)) {
    errors.push(`Status must be one of: ${TASK_STATUSES.join(', ')}.`);
  }

  const priority = body.priority === undefined || body.priority === '' ? 'Medium' : body.priority;
  if (!TASK_PRIORITIES.includes(priority)) {
    errors.push(`Priority must be one of: ${TASK_PRIORITIES.join(', ')}.`);
  }

  const dueDateResult = normalizeDueDate(body.due_date);
  if (!dueDateResult.valid) {
    errors.push(dueDateResult.error);
  }

  const dueTimeResult = normalizeDueTime(body.due_time);
  if (!dueTimeResult.valid) {
    errors.push(dueTimeResult.error);
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      title,
      description,
      status,
      priority,
      due_date: dueDateResult.value ?? null,
      due_time: dueTimeResult.value ?? null
    }
  };
}

export function validateTaskUpdate(body = {}) {
  const errors = [];
  const updates = {};

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      errors.push('Title cannot be empty.');
    } else if (title.length > 255) {
      errors.push('Title must be 255 characters or fewer.');
    } else {
      updates.title = title;
    }
  }

  if (body.description !== undefined) {
    if (body.description === null) {
      updates.description = null;
    } else if (typeof body.description !== 'string') {
      errors.push('Description must be a string or null.');
    } else {
      const trimmed = body.description.trim();
      updates.description = trimmed.length > 0 ? trimmed : null;
    }
  }

  if (body.status !== undefined) {
    if (!TASK_STATUSES.includes(body.status)) {
      errors.push(`Status must be one of: ${TASK_STATUSES.join(', ')}.`);
    } else {
      updates.status = body.status;
    }
  }

  if (body.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(body.priority)) {
      errors.push(`Priority must be one of: ${TASK_PRIORITIES.join(', ')}.`);
    } else {
      updates.priority = body.priority;
    }
  }

  if (body.due_date !== undefined) {
    const dueDateResult = normalizeDueDate(body.due_date);
    if (!dueDateResult.valid) {
      errors.push(dueDateResult.error);
    } else {
      updates.due_date = dueDateResult.value;
    }
  }

  if (body.due_time !== undefined) {
    const dueTimeResult = normalizeDueTime(body.due_time);
    if (!dueTimeResult.valid) {
      errors.push(dueTimeResult.error);
    } else {
      updates.due_time = dueTimeResult.value;
    }
  }

  if (errors.length === 0 && Object.keys(updates).length === 0) {
    errors.push('At least one valid task field must be provided for update.');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: updates
  };
}

export function validateTaskStatus(body = {}) {
  const errors = [];
  const status = body.status;

  if (!status || !TASK_STATUSES.includes(status)) {
    errors.push(`Status must be one of: ${TASK_STATUSES.join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { status }
  };
}

export function validateTaskQuery(query = {}) {
  const errors = [];

  const search = typeof query.search === 'string' ? query.search.trim() : '';

  let status = null;
  if (typeof query.status === 'string' && query.status.trim() !== '' && query.status !== 'All') {
    const trimmedStatus = query.status.trim();
    if (!TASK_STATUSES.includes(trimmedStatus)) {
      errors.push(`Invalid status filter. Allowed: ${TASK_STATUSES.join(', ')}.`);
    } else {
      status = trimmedStatus;
    }
  }

  let priority = null;
  if (typeof query.priority === 'string' && query.priority.trim() !== '' && query.priority !== 'All') {
    const trimmedPriority = query.priority.trim();
    if (!TASK_PRIORITIES.includes(trimmedPriority)) {
      errors.push(`Invalid priority filter. Allowed: ${TASK_PRIORITIES.join(', ')}.`);
    } else {
      priority = trimmedPriority;
    }
  }

  let sort = 'due_date_asc';
  if (typeof query.sort === 'string' && query.sort.trim() !== '') {
    const trimmedSort = query.sort.trim();
    if (!TASK_SORTS.includes(trimmedSort)) {
      errors.push(`Invalid sort option. Allowed: ${TASK_SORTS.join(', ')}.`);
    } else {
      sort = trimmedSort;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { search, status, priority, sort }
  };
}

export function parseTaskId(idParam) {
  const str = String(idParam ?? '').trim();
  if (!/^\d+$/.test(str)) {
    return { valid: false, error: 'Task ID must be a positive integer.' };
  }
  const id = Number(str);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { valid: false, error: 'Task ID must be a positive integer.' };
  }
  return { valid: true, id };
}
