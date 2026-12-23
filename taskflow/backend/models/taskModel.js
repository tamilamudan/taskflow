import pool from '../config/db.js';

const TASK_COLUMNS = `
  id,
  user_id,
  title,
  description,
  status,
  priority,
  DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date,
  TIME_FORMAT(due_time, '%H:%i') AS due_time,
  created_at,
  updated_at
`;

const SORT_CLAUSES = {
  due_date_asc: '(due_date IS NULL) ASC, due_date ASC, (due_time IS NULL) ASC, due_time ASC, created_at DESC, id DESC',
  due_date_desc: '(due_date IS NULL) ASC, due_date DESC, (due_time IS NULL) ASC, due_time DESC, created_at DESC, id DESC',
  created_desc: 'created_at DESC, id DESC',
  priority_desc: "FIELD(priority, 'High', 'Medium', 'Low') ASC, (due_date IS NULL) ASC, due_date ASC, created_at DESC, id DESC"
};

/**
 * Builds parameterized SQL and bindings for filtered/sorted task queries.
 */
export function buildTaskQueryParts(userId, { search = '', status = null, priority = null, sort = 'due_date_asc' } = {}) {
  const conditions = ['user_id = ?'];
  const params = [userId];

  if (search) {
    const escapedSearch = search.replace(/[\\%_]/g, '\\$&');
    conditions.push('title LIKE ?');
    params.push(`%${escapedSearch}%`);
  }

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }

  if (priority) {
    conditions.push('priority = ?');
    params.push(priority);
  }

  const orderBy = SORT_CLAUSES[sort] || SORT_CLAUSES.due_date_asc;
  const sql = `
    SELECT ${TASK_COLUMNS}
    FROM tasks
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderBy}
  `.trim();

  return { sql, params };
}

export const taskModel = {
  async findAllByUser(userId, filters = {}) {
    const { sql, params } = buildTaskQueryParts(userId, filters);
    const [rows] = await pool.query(sql, params);
    return rows;
  },

  async getStatsByUser(userId) {
    const [rows] = await pool.query(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(status = 'Pending'), 0) AS pending,
        COALESCE(SUM(status = 'In Progress'), 0) AS inProgress,
        COALESCE(SUM(status = 'Completed'), 0) AS completed
      FROM tasks
      WHERE user_id = ?`,
      [userId]
    );
    const stats = rows[0] || {};
    return {
      total: Number(stats.total || 0),
      pending: Number(stats.pending || 0),
      inProgress: Number(stats.inProgress || 0),
      completed: Number(stats.completed || 0)
    };
  },

  async findByIdAndUser(id, userId) {
    const [rows] = await pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks WHERE id = ? AND user_id = ? LIMIT 1`,
      [id, userId]
    );
    return rows[0] || null;
  },

  async createTask(userId, { title, description = null, status = 'Pending', priority = 'Medium', due_date = null, due_time = null }) {
    const [result] = await pool.query(
      `INSERT INTO tasks (user_id, title, description, status, priority, due_date, due_time)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, title, description, status, priority, due_date, due_time]
    );
    return this.findByIdAndUser(result.insertId, userId);
  },

  async updateTask(id, userId, updates) {
    const allowedFields = ['title', 'description', 'status', 'priority', 'due_date', 'due_time'];
    const setClauses = [];
    const params = [];

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(updates, field)) {
        setClauses.push(`${field} = ?`);
        params.push(updates[field]);
      }
    }

    if (setClauses.length === 0) {
      return this.findByIdAndUser(id, userId);
    }

    params.push(id, userId);
    const [result] = await pool.query(
      `UPDATE tasks SET ${setClauses.join(', ')} WHERE id = ? AND user_id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findByIdAndUser(id, userId);
  },

  async updateTaskStatus(id, userId, status) {
    const [result] = await pool.query(
      'UPDATE tasks SET status = ? WHERE id = ? AND user_id = ?',
      [status, id, userId]
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findByIdAndUser(id, userId);
  },

  async deleteTask(id, userId) {
    const [result] = await pool.query(
      'DELETE FROM tasks WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    return result.affectedRows > 0;
  }
};

export default taskModel;
