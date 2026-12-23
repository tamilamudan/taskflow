import assert from 'node:assert/strict';

const API_URL = process.env.API_URL || 'http://localhost:5000';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function decodeJwtPayload(token) {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

async function runE2E() {
  console.log(`Running E2E API checks against ${API_URL}...`);

  // 1. Health check
  const health = await request('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');
  console.log('✓ GET /api/health');

  // 2. Demo login & seeded data check
  const demoLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'demo@taskflow.com',
      password: 'Demo@123',
      rememberMe: false
    })
  });
  assert.equal(demoLogin.status, 200);
  assert.ok(demoLogin.data.token);
  const demoPayload = decodeJwtPayload(demoLogin.data.token);
  assert.equal(demoPayload.exp - demoPayload.iat, 24 * 60 * 60);

  const demoTasks = await request('/api/tasks', {
    headers: { Authorization: `Bearer ${demoLogin.data.token}` }
  });
  assert.equal(demoTasks.status, 200);
  assert.ok(demoTasks.data.tasks.length >= 7);
  assert.ok(demoTasks.data.stats.total >= 7);
  console.log('✓ Demo login & seeded tasks verified');

  // 3. Register User A & duplicate rejection
  const suffix = Date.now();
  const userAEmail = `e2e_user_a_${suffix}@taskflow.com`;
  const userBEmail = `e2e_user_b_${suffix}@taskflow.com`;
  const password = 'Password@123';

  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'E2E User A',
      email: userAEmail,
      password,
      confirmPassword: password
    })
  });
  assert.equal(regA.status, 201);
  assert.ok(regA.data.token);
  assert.equal(regA.data.user.email, userAEmail);

  const dupReg = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'E2E User A',
      email: userAEmail,
      password,
      confirmPassword: password
    })
  });
  assert.equal(dupReg.status, 409);
  console.log('✓ User registration & 409 duplicate check');

  // 4. Remember Me login (30d TTL) & /api/auth/me
  const loginRemember = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: userAEmail,
      password,
      rememberMe: true
    })
  });
  assert.equal(loginRemember.status, 200);
  const rememberPayload = decodeJwtPayload(loginRemember.data.token);
  assert.equal(rememberPayload.exp - rememberPayload.iat, 30 * 24 * 60 * 60);
  const tokenA = loginRemember.data.token;

  const meRes = await request('/api/auth/me', {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.email, userAEmail);

  const meUnauth = await request('/api/auth/me');
  assert.equal(meUnauth.status, 401);
  console.log('✓ RememberMe (30d JWT) & /api/auth/me verified');

  // 5. CRUD for User A
  const create1 = await request('/api/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({
      title: 'Alpha High Priority Task',
      description: 'First task',
      priority: 'High',
      status: 'Pending',
      due_date: '2026-12-30',
      due_time: '14:00'
    })
  });
  assert.equal(create1.status, 201);
  assert.equal(create1.data.task.due_date, '2026-12-30');
  const task1Id = create1.data.task.id;

  const create2 = await request('/api/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({
      title: 'Beta Low Priority Task',
      priority: 'Low',
      status: 'In Progress',
      due_date: null
    })
  });
  assert.equal(create2.status, 201);
  assert.equal(create2.data.task.due_date, null);
  const task2Id = create2.data.task.id;

  // Update task 1
  const update1 = await request(`/api/tasks/${task1Id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({
      title: 'Alpha Updated Task',
      description: 'Updated description',
      priority: 'High',
      status: 'In Progress',
      due_date: '2026-12-28',
      due_time: '15:30'
    })
  });
  assert.equal(update1.status, 200);
  assert.equal(update1.data.task.title, 'Alpha Updated Task');
  assert.equal(update1.data.task.due_date, '2026-12-28');

  // Patch status
  const patch1 = await request(`/api/tasks/${task1Id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ status: 'Completed' })
  });
  assert.equal(patch1.status, 200);
  assert.equal(patch1.data.task.status, 'Completed');
  console.log('✓ Task Create, Update, and Status Patch verified');

  // 6. Filters, search, sorting, and global stats invariance
  const filtered = await request('/api/tasks?search=Beta&status=In%20Progress&priority=Low&sort=due_date_asc', {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.tasks.length, 1);
  assert.equal(filtered.data.tasks[0].id, task2Id);
  assert.deepEqual(filtered.data.stats, {
    total: 2,
    pending: 0,
    inProgress: 1,
    completed: 1
  });

  // NULLs last check on due_date_asc & due_date_desc
  const sortedAsc = await request('/api/tasks?sort=due_date_asc', {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(sortedAsc.data.tasks[0].id, task1Id);
  assert.equal(sortedAsc.data.tasks[1].id, task2Id);

  const sortedDesc = await request('/api/tasks?sort=due_date_desc', {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(sortedDesc.data.tasks[0].id, task1Id);
  assert.equal(sortedDesc.data.tasks[1].id, task2Id);
  console.log('✓ Search, filters, NULLs-last sorting, and global stats verified');

  // 7. User isolation check (User B cannot access/mutate User A tasks)
  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'E2E User B',
      email: userBEmail,
      password,
      confirmPassword: password
    })
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.data.token;

  const listB = await request('/api/tasks', {
    headers: { Authorization: `Bearer ${tokenB}` }
  });
  assert.equal(listB.status, 200);
  assert.equal(listB.data.tasks.length, 0);
  assert.deepEqual(listB.data.stats, { total: 0, pending: 0, inProgress: 0, completed: 0 });

  const hijackPut = await request(`/api/tasks/${task1Id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${tokenB}` },
    body: JSON.stringify({ title: 'Hijacked' })
  });
  assert.equal(hijackPut.status, 404);

  const hijackPatch = await request(`/api/tasks/${task1Id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenB}` },
    body: JSON.stringify({ status: 'Pending' })
  });
  assert.equal(hijackPatch.status, 404);

  const hijackDel = await request(`/api/tasks/${task1Id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` }
  });
  assert.equal(hijackDel.status, 404);
  console.log('✓ Cross-user isolation verified');

  // 8. Delete User A tasks
  const del1 = await request(`/api/tasks/${task1Id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(del1.status, 200);
  assert.equal(del1.data.id, task1Id);

  const del2 = await request(`/api/tasks/${task2Id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(del2.status, 200);
  console.log('✓ Task deletion verified');

  console.log('All E2E live-API checks passed!');
}

runE2E().catch((err) => {
  console.error('E2E test failed:', err);
  process.exit(1);
});
