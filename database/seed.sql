-- TaskFlow Idempotent Seed Data
-- Demo account credentials: demo@taskflow.com / Demo@123

USE taskflow_db;

-- 1. Insert demo user if not already present (10-round bcrypt hash for 'Demo@123')
INSERT INTO users (name, email, password)
SELECT
  'Demo User',
  'demo@taskflow.com',
  '$2b$10$jQDs/H7xcvA8Z/N6bZ/oduaUPd6tRG4uCWMnV.Uw9mpLgy4yoFIwS'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM users WHERE email = 'demo@taskflow.com'
);

-- 2. Insert 7 sample tasks for the demo user only if they currently have 0 tasks
INSERT INTO tasks (user_id, title, description, status, priority, due_date, due_time)
SELECT
  u.id,
  t.title,
  t.description,
  t.status,
  t.priority,
  t.due_date,
  t.due_time
FROM users u
CROSS JOIN (
  SELECT
    'Submit Q4 project status report' AS title,
    'Compile weekly metrics, highlight blockers, and email the summary to the engineering lead.' AS description,
    'Pending' AS status,
    'High' AS priority,
    DATE_SUB(CURDATE(), INTERVAL 1 DAY) AS due_date,
    CAST('17:00:00' AS TIME) AS due_time
  UNION ALL
  SELECT
    'Review pull requests for auth module',
    'Check JWT expiration handling, input validation, and unit test coverage.',
    'In Progress',
    'High',
    CURDATE(),
    CAST('14:30:00' AS TIME)
  UNION ALL
  SELECT
    'Prepare sprint planning agenda',
    'Prioritize backlog items and estimate story points for upcoming sprint.',
    'Pending',
    'Medium',
    CURDATE(),
    CAST('18:00:00' AS TIME)
  UNION ALL
  SELECT
    'Update API documentation',
    'Document query parameters and response schemas for the tasks endpoints.',
    'Pending',
    'Medium',
    DATE_ADD(CURDATE(), INTERVAL 1 DAY),
    CAST('11:00:00' AS TIME)
  UNION ALL
  SELECT
    'Refactor CSS utility variables',
    'Standardize spacing tokens and button hover states across dashboard components.',
    'In Progress',
    'Low',
    DATE_ADD(CURDATE(), INTERVAL 1 DAY),
    CAST(NULL AS TIME)
  UNION ALL
  SELECT
    'Schedule database backup audit',
    'Verify automated MySQL snapshot retention and test point-in-time recovery.',
    'Pending',
    'Low',
    DATE_ADD(CURDATE(), INTERVAL 3 DAY),
    CAST('15:00:00' AS TIME)
  UNION ALL
  SELECT
    'Set up local MySQL development environment',
    'Initialize taskflow_db schema and verify connection pooling settings.',
    'Completed',
    'Medium',
    DATE_SUB(CURDATE(), INTERVAL 1 DAY),
    CAST('09:30:00' AS TIME)
) AS t
WHERE u.email = 'demo@taskflow.com'
  AND NOT EXISTS (
    SELECT 1 FROM tasks existing WHERE existing.user_id = u.id
  );
