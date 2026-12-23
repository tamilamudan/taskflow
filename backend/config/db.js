import 'dotenv/config';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = Number(process.env.DB_PORT) || 3306;
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD ?? '';
const DB_NAME = process.env.DB_NAME || 'taskflow_db';

if (!/^[a-zA-Z0-9_]+$/.test(DB_NAME)) {
  throw new Error(`Invalid DB_NAME "${DB_NAME}". Only letters, numbers, and underscores are allowed.`);
}

export function getSslConfig() {
  if (process.env.DB_SSL === 'true') {
    return { minVersion: 'TLSv1.2', rejectUnauthorized: true };
  }
  return undefined;
}

const sslConfig = getSslConfig();

export const pool = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  ...(sslConfig ? { ssl: sslConfig } : {}),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

const CREATE_USERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

const CREATE_TASKS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    status ENUM('Pending', 'In Progress', 'Completed') NOT NULL DEFAULT 'Pending',
    priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
    due_date DATE NULL,
    due_time TIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_tasks_user_id (user_id),
    INDEX idx_tasks_status (status),
    INDEX idx_tasks_due_date (due_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

/**
 * Idempotently initializes the TaskFlow MySQL database, schema tables,
 * and demo user + 7 sample tasks when demo@taskflow.com does not yet exist.
 */
export async function initDatabase() {
  const runtimeSslConfig = getSslConfig();
  const bootstrapConnection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    ...(runtimeSslConfig ? { ssl: runtimeSslConfig } : {})
  });

  try {
    await bootstrapConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await bootstrapConnection.end();
  }

  await pool.query(CREATE_USERS_TABLE_SQL);
  await pool.query(CREATE_TASKS_TABLE_SQL);

  const [existingUsers] = await pool.query(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    ['demo@taskflow.com']
  );

  if (existingUsers.length === 0) {
    const passwordHash = await bcrypt.hash('Demo@123', 10);
    const [userResult] = await pool.query(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      ['Demo User', 'demo@taskflow.com', passwordHash]
    );
    const demoUserId = userResult.insertId;

    await pool.query(
      `INSERT INTO tasks (user_id, title, description, status, priority, due_date, due_time) VALUES
        (?, 'Finalize Q4 sprint roadmap', 'Review priorities with engineering and lock milestone dates.', 'In Progress', 'High', CURDATE(), '10:30:00'),
        (?, 'Send daily standup summary', 'Share blockers and completed tickets with the team.', 'Pending', 'Medium', CURDATE(), '17:00:00'),
        (?, 'Prepare client demo deck', 'Add updated metrics and walkthrough screenshots for tomorrow.', 'Pending', 'High', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'),
        (?, 'Audit dependency security updates', 'Check npm audit output and schedule non-breaking upgrades.', 'In Progress', 'Low', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '11:00:00'),
        (?, 'Submit expense reimbursement report', 'Attach travel receipts from last week conference.', 'Pending', 'High', DATE_SUB(CURDATE(), INTERVAL 1 DAY), '09:00:00'),
        (?, 'Update API documentation examples', 'Verify request/response payloads match the latest release.', 'In Progress', 'Medium', DATE_SUB(CURDATE(), INTERVAL 2 DAY), '16:00:00'),
        (?, 'Configure local dev environment', 'Set up repository, environment variables, and verify tests.', 'Completed', 'Low', CURDATE(), '09:30:00')`,
      [
        demoUserId,
        demoUserId,
        demoUserId,
        demoUserId,
        demoUserId,
        demoUserId,
        demoUserId
      ]
    );
  }
}

export default pool;
