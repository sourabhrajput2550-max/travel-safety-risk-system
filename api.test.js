const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const os = require('os');
const fs = require('fs');

process.env.DB_FILE = path.join(os.tmpdir(), `tsr-test-${process.pid}.json`);
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_PASSWORD = 'test-admin-pass';

const { app } = require('../server');
const { ensureAdmin } = require('../src/auth');

let server, base;
let travelerToken, adminToken;

async function call(method, url, body, token) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

test.before(async () => {
  ensureAdmin();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

test.after(() => {
  server.close();
  fs.rmSync(process.env.DB_FILE, { force: true });
});

test('registration validates input and returns a token', async () => {
  const bad = await call('POST', '/auth/register', { name: '', email: 'x', password: 'short' });
  assert.equal(bad.status, 400);
  const ok = await call('POST', '/auth/register', { name: 'Asha', email: 'asha@example.com', password: 'password123' });
  assert.equal(ok.status, 201);
  assert.ok(ok.data.token);
  travelerToken = ok.data.token;
});

test('login rejects wrong password and accepts correct one', async () => {
  const wrong = await call('POST', '/auth/login', { email: 'asha@example.com', password: 'nope' });
  assert.equal(wrong.status, 401);
  const right = await call('POST', '/auth/login', { email: 'asha@example.com', password: 'password123' });
  assert.equal(right.status, 200);
});

test('admin login works and protected routes enforce roles', async () => {
  const login = await call('POST', '/auth/login', { email: 'admin@travelsafe.local', password: 'test-admin-pass' });
  adminToken = login.data.token;
  assert.equal((await call('GET', '/admin/overview', null, travelerToken)).status, 403);
  assert.equal((await call('GET', '/admin/overview', null, adminToken)).status, 200);
  assert.equal((await call('GET', '/user/plans')).status, 401);
});

test('destination search and risk detail', async () => {
  const list = await call('GET', '/destinations?q=tok');
  assert.equal(list.data.destinations[0].id, 'tokyo');
  const detail = await call('GET', '/destinations/tokyo');
  assert.equal(detail.status, 200);
  assert.ok(['Low', 'Moderate', 'High'].includes(detail.data.level));
  assert.equal((await call('GET', '/destinations/nowhere')).status, 404);
});

test('travel plan validation and subscription flow with admin alert', async () => {
  const badPlan = await call('POST', '/user/plans', { destinationId: 'paris', startDate: '2027-01-10', endDate: '2027-01-01' }, travelerToken);
  assert.equal(badPlan.status, 400);
  const plan = await call('POST', '/user/plans', { destinationId: 'paris', startDate: '2027-01-01', endDate: '2027-01-10' }, travelerToken);
  assert.equal(plan.status, 201);

  const sub = await call('POST', '/user/subscriptions', { destinationId: 'paris', category: 'all' }, travelerToken);
  assert.equal(sub.status, 201);

  const alert = await call('POST', '/admin/alerts', { destinationId: 'paris', category: 'political', severity: 3, description: 'Protests planned downtown.' }, adminToken);
  assert.equal(alert.status, 201);
  assert.equal(alert.data.notified, 1);

  const notes = await call('GET', '/user/notifications', null, travelerToken);
  assert.equal(notes.data.notifications.length, 1);
});
