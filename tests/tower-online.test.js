// The online Tower (Vercel): everything sits behind the password login.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTowerServer } from '../src/tower/server.js';
import { memoryStore } from '../src/tower/stores.js';
import { demoSeed } from '../src/tower/demo.js';
import { authFromEnv, makeSession, validSession, attemptLimiter } from '../src/tower/auth.js';

const PASSWORD = 'correct horse battery';
const auth = authFromEnv({ TOWER_PASSWORD: PASSWORD });
let server;
let base;

before(async () => {
  server = createTowerServer({ store: memoryStore(demoSeed()), auth, failDelayMs: 0 });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const get = (path, headers = {}) => fetch(`${base}${path}`, { headers, redirect: 'manual' });
const login = (password, headers = {}) =>
  fetch(`${base}/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams({ password }).toString(),
  });
const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];

test('signed out: pages go to the login, data is refused', async () => {
  const page = await get('/');
  assert.equal(page.status, 303);
  assert.equal(page.headers.get('location'), '/login');
  const api = await get('/api/state');
  assert.equal(api.status, 401);
  assert.equal((await api.json()).login, true);
  assert.equal((await get('/tower.js')).status, 303, 'even the scripts are hidden');
  const form = await get('/login');
  assert.equal(form.status, 200);
  assert.match(await form.text(), /type="password"/);
  assert.equal((await get('/login.css')).status, 200);
});

test('wrong password is refused, right one signs in with a safe cookie', async () => {
  const bad = await login('nope');
  assert.equal(bad.status, 401);
  assert.match(await bad.text(), /not right/);
  assert.equal(bad.headers.get('set-cookie'), null);

  const good = await login(PASSWORD);
  assert.equal(good.status, 303);
  const cookie = good.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.doesNotMatch(cookie, /Secure/, 'plain http locally');
  const https = await login(PASSWORD, { 'x-forwarded-proto': 'https' });
  assert.match(https.headers.get('set-cookie'), /Secure/, 'Secure on Vercel (https)');

  const s = await get('/api/state', { cookie: cookieOf(good) });
  assert.equal(s.status, 200);
  assert.equal((await s.json()).online, true);
  assert.equal((await get('/', { cookie: cookieOf(good) })).status, 200);
});

test('signed in: approve works, forged or expired cookies do not', async () => {
  const cookie = cookieOf(await login(PASSWORD));
  const ok = await fetch(`${base}/api/briefs/demo-1/decision`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json', 'x-tower': '1' },
    body: JSON.stringify({ decision: 'approved' }),
  });
  assert.equal(ok.status, 200);
  const forged = cookie.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'));
  assert.equal((await get('/api/state', { cookie: forged })).status, 401);
  const other = authFromEnv({ TOWER_PASSWORD: 'a different password' });
  assert.equal((await get('/api/state', { cookie: `tower_session=${makeSession(other)}` })).status, 401);
  assert.equal(validSession(auth, makeSession(auth, 0), Date.now()), false, 'expires after 30 days');
});

test('Vercel routing (?__path=) still needs the login', async () => {
  assert.equal((await get('/api/index?__path=/api/state')).status, 401);
  const cookie = cookieOf(await login(PASSWORD));
  assert.equal((await get('/api/index?__path=/api/state', { cookie })).status, 200);
  assert.equal((await get('/api/index?__path=/login.css')).status, 200);
});

test('sign out clears the cookie and needs the Tower page header', async () => {
  const cookie = cookieOf(await login(PASSWORD));
  assert.equal((await fetch(`${base}/logout`, { method: 'POST', headers: { cookie } })).status, 403);
  const out = await fetch(`${base}/logout`, { method: 'POST', headers: { cookie, 'x-tower': '1' } });
  assert.equal(out.status, 200);
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/);
});

test('password rules and slowing down guessing', () => {
  assert.equal(authFromEnv({}), null);
  assert.throws(() => authFromEnv({ TOWER_PASSWORD: 'short' }), /at least 12/);
  const l = attemptLimiter();
  for (let i = 0; i < 5; i++) l.fail('1.2.3.4', 1000);
  assert.equal(l.delayFor('1.2.3.4', 1000), 1000);
  l.fail('1.2.3.4', 1000);
  assert.equal(l.delayFor('1.2.3.4', 1000), 2000);
  assert.equal(l.delayFor('1.2.3.4', 1000 + 16 * 60_000), 0, 'forgets after 15 minutes');
  l.reset('1.2.3.4');
  assert.equal(l.delayFor('1.2.3.4', 1000), 0);
});

test('Vercel function stays locked without TOWER_PASSWORD', async () => {
  const saved = process.env.TOWER_PASSWORD;
  delete process.env.TOWER_PASSWORD;
  const { default: tower } = await import('../api/index.js');
  let status;
  let body = '';
  await tower({ url: '/', headers: {} }, { writeHead: (s) => (status = s), end: (b) => (body = b) });
  if (saved !== undefined) process.env.TOWER_PASSWORD = saved;
  assert.equal(status, 503);
  assert.match(body, /TOWER_PASSWORD is not set/);
});
