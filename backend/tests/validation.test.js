import test, { after, before, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

import {
  isValidCalendarDate,
  normalizeDueDate,
  normalizeDueTime,
  parseTaskId,
  validateLogin,
  validateRegister,
  validateTaskCreate,
  validateTaskQuery,
  validateTaskStatus,
  validateTaskUpdate
} from '../utils/validators.js';
import { authMiddleware, getJwtSecret } from '../middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from '../middleware/errorMiddleware.js';
import { getSslConfig } from '../config/db.js';
import { buildTaskQueryParts, taskModel } from '../models/taskModel.js';
import { userModel } from '../models/userModel.js';
import app from '../server.js';

describe('Validation helpers', () => {
  test('validateRegister accepts valid registration payload', () => {
    const res = validateRegister({
      name: '  Alice Johnson  ',
      email: '  Alice@Example.com ',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(res.valid, true);
    assert.equal(res.data.name, 'Alice Johnson');
    assert.equal(res.data.email, 'alice@example.com');
  });

  test('validateRegister rejects missing fields, invalid email, short password, and mismatched confirmPassword', () => {
    const empty = validateRegister({});
    assert.equal(empty.valid, false);
    assert.ok(empty.errors.length >= 4);

    const badEmail = validateRegister({
      name: 'Alice',
      email: 'not-an-email',
      password: 'password',
      confirmPassword: 'password'
    });
    assert.equal(badEmail.valid, false);
    assert.match(badEmail.errors[0], /email/i);

    const shortPwd = validateRegister({
      name: 'Alice',
      email: 'alice@example.com',
      password: '123',
      confirmPassword: '123'
    });
    assert.equal(shortPwd.valid, false);
    assert.match(shortPwd.errors[0], /6 characters/i);

    const mismatch = validateRegister({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password1',
      confirmPassword: 'password2'
    });
    assert.equal(mismatch.valid, false);
    assert.match(mismatch.errors[0], /do not match/i);
  });

  test('validateLogin validates email, password, and rememberMe flag', () => {
    const valid = validateLogin({
      email: 'Demo@TaskFlow.com',
      password: 'Demo@123',
      rememberMe: true
    });
    assert.equal(valid.valid, true);
    assert.equal(valid.data.email, 'demo@taskflow.com');
    assert.equal(valid.data.rememberMe, true);

    const invalid = validateLogin({ email: 'bad', password: '' });
    assert.equal(invalid.valid, false);
    assert.equal(invalid.errors.length, 2);
  });

  test('date and time validators reject impossible dates/times and normalize empty values', () => {
    assert.equal(isValidCalendarDate('2026-02-28'), true);
    assert.equal(isValidCalendarDate('2026-02-30'), false);
    assert.equal(isValidCalendarDate('2026-13-01'), false);

    assert.deepEqual(normalizeDueDate(''), { valid: true, value: null });
    assert.deepEqual(normalizeDueDate('2026-05-15'), { valid: true, value: '2026-05-15' });
    assert.equal(normalizeDueDate('05/15/2026').valid, false);

    assert.deepEqual(normalizeDueTime(''), { valid: true, value: null });
    assert.deepEqual(normalizeDueTime('14:30'), { valid: true, value: '14:30:00' });
    assert.equal(normalizeDueTime('25:99').valid, false);
  });

  test('validateTaskCreate validates required title, enums, and optional dates', () => {
    const valid = validateTaskCreate({
      title: '  Ship backend  ',
      description: '  Finish API  ',
      priority: 'High',
      status: 'In Progress',
      due_date: '2026-12-25',
      due_time: '09:30'
    });
    assert.equal(valid.valid, true);
    assert.deepEqual(valid.data, {
      title: 'Ship backend',
      description: 'Finish API',
      status: 'In Progress',
      priority: 'High',
      due_date: '2026-12-25',
      due_time: '09:30:00'
    });

    const missingTitle = validateTaskCreate({ title: '   ' });
    assert.equal(missingTitle.valid, false);

    const badEnums = validateTaskCreate({
      title: 'Task',
      status: 'Archived',
      priority: 'Critical'
    });
    assert.equal(badEnums.valid, false);
    assert.equal(badEnums.errors.length, 2);
  });

  test('validateTaskUpdate & validateTaskStatus & parseTaskId', () => {
    assert.equal(validateTaskUpdate({}).valid, false);
    assert.equal(validateTaskUpdate({ title: '' }).valid, false);
    assert.deepEqual(validateTaskUpdate({ title: 'Updated', due_date: null }), {
      valid: true,
      errors: [],
      data: { title: 'Updated', due_date: null }
    });

    assert.equal(validateTaskStatus({ status: 'Completed' }).valid, true);
    assert.equal(validateTaskStatus({ status: 'Done' }).valid, false);

    assert.deepEqual(parseTaskId('42'), { valid: true, id: 42 });
    assert.equal(parseTaskId('0').valid, false);
    assert.equal(parseTaskId('-5').valid, false);
    assert.equal(parseTaskId('abc').valid, false);
  });

  test('validateTaskQuery handles defaults, All values, and rejects invalid enums', () => {
    const defaults = validateTaskQuery({});
    assert.equal(defaults.valid, true);
    assert.deepEqual(defaults.data, {
      search: '',
      status: null,
      priority: null,
      sort: 'due_date_asc'
    });

    const allFilters = validateTaskQuery({
      search: '  sprint ',
      status: 'All',
      priority: 'High',
      sort: 'priority_desc'
    });
    assert.equal(allFilters.valid, true);
    assert.deepEqual(allFilters.data, {
      search: 'sprint',
      status: null,
      priority: 'High',
      sort: 'priority_desc'
    });

    const invalid = validateTaskQuery({ status: 'Unknown', sort: 'random' });
    assert.equal(invalid.valid, false);
    assert.equal(invalid.errors.length, 2);
  });
});

describe('Task SQL query builder', () => {
  test('buildTaskQueryParts scopes by user_id, uses DATE_FORMAT, and orders NULLs last', () => {
    const { sql, params } = buildTaskQueryParts(7, {
      search: '100% done',
      status: 'Pending',
      priority: 'High',
      sort: 'due_date_desc'
    });

    assert.match(sql, /DATE_FORMAT\(due_date, '%Y-%m-%d'\) AS due_date/);
    assert.match(sql, /WHERE user_id = \? AND title LIKE \? AND status = \? AND priority = \?/);
    assert.match(sql, /ORDER BY \(due_date IS NULL\) ASC, due_date DESC/);
    assert.deepEqual(params, [7, '%100\\% done%', 'Pending', 'High']);
  });

  test('buildTaskQueryParts defaults to due_date_asc with NULLs last', () => {
    const { sql, params } = buildTaskQueryParts(3, {});
    assert.match(sql, /ORDER BY \(due_date IS NULL\) ASC, due_date ASC/);
    assert.deepEqual(params, [3]);
  });
});

describe('Middleware unit tests', () => {
  function createMockRes() {
    return {
      statusCode: 200,
      body: null,
      headersSent: false,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      }
    };
  }

  test('authMiddleware returns 401 when token is missing or invalid', () => {
    const res1 = createMockRes();
    let called = false;
    authMiddleware({ headers: {} }, res1, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(res1.statusCode, 401);

    const res2 = createMockRes();
    authMiddleware({ headers: { authorization: 'Bearer invalid.jwt.token' } }, res2, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(res2.statusCode, 401);
  });

  test('authMiddleware attaches req.user for valid JWT', () => {
    const token = jwt.sign(
      { id: 99, name: 'Test User', email: 'test@taskflow.com' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let called = false;
    authMiddleware(req, res, () => {
      called = true;
    });
    assert.equal(called, true);
    assert.deepEqual(req.user, { id: 99, name: 'Test User', email: 'test@taskflow.com' });
  });

  test('notFoundHandler and errorHandler return clean JSON responses', () => {
    const res404 = createMockRes();
    notFoundHandler({ method: 'GET', originalUrl: '/api/missing' }, res404);
    assert.equal(res404.statusCode, 404);
    assert.match(res404.body.message, /Route not found/);

    const res400 = createMockRes();
    const jsonErr = new SyntaxError('Unexpected token');
    jsonErr.status = 400;
    jsonErr.body = '{bad';
    errorHandler(jsonErr, {}, res400, () => {});
    assert.equal(res400.statusCode, 400);

    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    try {
      const res500 = createMockRes();
      errorHandler(new Error('Boom'), {}, res500, () => {});
      assert.equal(res500.statusCode, 500);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});

describe('Express HTTP integration tests (mocked DB models, no live MySQL required)', () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    mock.restoreAll();
    await new Promise((resolve) => server.close(resolve));
  });

  test('GET /api/health returns 200 ok', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'taskflow-backend');
  });

  test('Protected routes reject unauthenticated requests with 401', async () => {
    const tasksRes = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(tasksRes.status, 401);

    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meRes.status, 401);
  });

  test('POST /api/auth/register returns 400 on validation errors and 409 on duplicate email', async () => {
    const badRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', email: 'bad', password: '123', confirmPassword: '456' })
    });
    assert.equal(badRes.status, 400);

    const findMock = mock.method(userModel, 'findByEmail', async () => ({
      id: 1,
      email: 'dup@taskflow.com'
    }));

    try {
      const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Dup User',
          email: 'dup@taskflow.com',
          password: 'Password123',
          confirmPassword: 'Password123'
        })
      });
      assert.equal(dupRes.status, 409);
    } finally {
      findMock.mock.restore();
    }
  });

  test('POST /api/auth/login respects rememberMe TTL (24h vs 30d)', async () => {
    const passwordHash = await bcrypt.hash('Demo@123', 10);
    const findMock = mock.method(userModel, 'findByEmail', async () => ({
      id: 5,
      name: 'Demo User',
      email: 'demo@taskflow.com',
      password: passwordHash
    }));

    try {
      const shortRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'demo@taskflow.com',
          password: 'Demo@123',
          rememberMe: false
        })
      });
      assert.equal(shortRes.status, 200);
      const shortData = await shortRes.json();
      const shortDecoded = jwt.verify(shortData.token, getJwtSecret());
      assert.equal(shortDecoded.exp - shortDecoded.iat, 24 * 60 * 60);

      const longRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'demo@taskflow.com',
          password: 'Demo@123',
          rememberMe: true
        })
      });
      assert.equal(longRes.status, 200);
      const longData = await longRes.json();
      const longDecoded = jwt.verify(longData.token, getJwtSecret());
      assert.equal(longDecoded.exp - longDecoded.iat, 30 * 24 * 60 * 60);
    } finally {
      findMock.mock.restore();
    }
  });

  test('GET /api/tasks enforces user_id scoping and returns global stats alongside filtered tasks', async () => {
    const token = jwt.sign(
      { id: 42, name: 'Scoped User', email: 'scoped@taskflow.com' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    const findTasksMock = mock.method(taskModel, 'findAllByUser', async (userId, filters) => {
      assert.equal(userId, 42);
      assert.equal(filters.status, 'Pending');
      return [{ id: 10, user_id: 42, title: 'Filtered task', status: 'Pending', due_date: '2026-12-24' }];
    });
    const statsMock = mock.method(taskModel, 'getStatsByUser', async (userId) => {
      assert.equal(userId, 42);
      return { total: 5, pending: 2, inProgress: 1, completed: 2 };
    });

    try {
      const res = await fetch(`${baseUrl}/api/tasks?status=Pending`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.tasks.length, 1);
      assert.deepEqual(data.stats, { total: 5, pending: 2, inProgress: 1, completed: 2 });
    } finally {
      findTasksMock.mock.restore();
      statsMock.mock.restore();
    }
  });

  test('PUT/PATCH/DELETE return 404 when task does not belong to req.user.id', async () => {
    const token = jwt.sign(
      { id: 77, name: 'Other User', email: 'other@taskflow.com' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    const updateMock = mock.method(taskModel, 'updateTask', async () => null);
    const patchMock = mock.method(taskModel, 'updateTaskStatus', async () => null);
    const deleteMock = mock.method(taskModel, 'deleteTask', async () => false);

    try {
      const putRes = await fetch(`${baseUrl}/api/tasks/123`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title: 'Hijack attempt' })
      });
      assert.equal(putRes.status, 404);

      const patchRes = await fetch(`${baseUrl}/api/tasks/123/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: 'Completed' })
      });
      assert.equal(patchRes.status, 404);

      const delRes = await fetch(`${baseUrl}/api/tasks/123`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(delRes.status, 404);
    } finally {
      updateMock.mock.restore();
      patchMock.mock.restore();
      deleteMock.mock.restore();
    }
  });
});

describe('Render + TiDB Cloud production hardening', () => {
  let server;
  let baseUrl;
  let port;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  test('getJwtSecret throws in production when JWT_SECRET is unset or whitespace', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;

    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      assert.throws(() => getJwtSecret(), /JWT_SECRET/);

      process.env.JWT_SECRET = '   ';
      assert.throws(() => getJwtSecret(), /JWT_SECRET/);

      process.env.JWT_SECRET = 'prod_secret_123';
      assert.equal(getJwtSecret(), 'prod_secret_123');
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
      if (prevSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = prevSecret;
      }
    }
  });

  test('getSslConfig returns TLSv1.2 config when DB_SSL is true and undefined otherwise', () => {
    const prevDbSsl = process.env.DB_SSL;

    try {
      process.env.DB_SSL = 'true';
      assert.deepEqual(getSslConfig(), {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true
      });

      process.env.DB_SSL = 'false';
      assert.equal(getSslConfig(), undefined);

      delete process.env.DB_SSL;
      assert.equal(getSslConfig(), undefined);
    } finally {
      if (prevDbSsl === undefined) {
        delete process.env.DB_SSL;
      } else {
        process.env.DB_SSL = prevDbSsl;
      }
    }
  });

  test('/api CORS allows no-Origin, same-origin, and CLIENT_URL origins, rejects unknown origins with 403, and skips non-/api routes', async () => {
    const prevClientUrl = process.env.CLIENT_URL;
    const prevNodeEnv = process.env.NODE_ENV;

    try {
      process.env.NODE_ENV = 'production';
      process.env.CLIENT_URL = 'https://app.taskflow.test, https://staging.taskflow.test';

      // 1. No Origin header -> allowed
      const noOriginRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(noOriginRes.status, 200);

      // 2. Same-origin via direct host -> allowed
      const sameOriginRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: `http://127.0.0.1:${port}` }
      });
      assert.equal(sameOriginRes.status, 200);
      assert.equal(sameOriginRes.headers.get('access-control-allow-origin'), `http://127.0.0.1:${port}`);

      // 3. Same-origin via reverse proxy forwarded headers -> allowed
      const proxiedSameOriginRes = await fetch(`${baseUrl}/api/health`, {
        headers: {
          Origin: 'https://taskflow.onrender.com',
          'x-forwarded-proto': 'https',
          'x-forwarded-host': 'taskflow.onrender.com'
        }
      });
      assert.equal(proxiedSameOriginRes.status, 200);
      assert.equal(proxiedSameOriginRes.headers.get('access-control-allow-origin'), 'https://taskflow.onrender.com');

      // 4. Configured CLIENT_URL origin -> allowed
      const allowedClientRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://staging.taskflow.test' }
      });
      assert.equal(allowedClientRes.status, 200);
      assert.equal(allowedClientRes.headers.get('access-control-allow-origin'), 'https://staging.taskflow.test');

      // 5. Unknown origin on /api -> rejected with 403
      const blockedRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil.example.com' }
      });
      assert.equal(blockedRes.status, 403);
      const blockedBody = await blockedRes.json();
      assert.match(blockedBody.message, /CORS origin not allowed/);

      // 6. Non-/api route with unknown Origin -> NOT rejected by /api CORS middleware
      const nonApiRes = await fetch(`${baseUrl}/non-api-route`, {
        headers: { Origin: 'https://evil.example.com' }
      });
      assert.equal(nonApiRes.status, 404);
    } finally {
      if (prevClientUrl === undefined) {
        delete process.env.CLIENT_URL;
      } else {
        process.env.CLIENT_URL = prevClientUrl;
      }
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
    }
  });
});
