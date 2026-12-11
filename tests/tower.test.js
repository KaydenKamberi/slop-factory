// Checkpoint 10 (offline): the Tower's server with in-memory data. Checks the page
// loads, the data arrives, and approve/reject update a brief's status safely.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTowerServer } from '../src/tower/server.js';
import { memoryStore, validateDecision } from '../src/tower/stores.js';
import { demoSeed } from '../src/tower/demo.js';

let server;
let base;
let store;

before(async () => {
  store = memoryStore(demoSeed());
  server = createTowerServer({ store });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const decide = (id, body, headers = { 'x-tower': '1' }) =>
  fetch(`${base}/api/briefs/${id}/decision`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

test('serves the page, its script and styles', async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<canvas id="map"/);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal((await fetch(`${base}/tower.js`)).headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal((await fetch(`${base}/tower.css`)).status, 200);
});

test('state has the daily note, pending briefs and factories', async () => {
  const s = await (await fetch(`${base}/api/state`)).json();
  assert.match(s.note.summary, /rising/);
  assert.equal(s.pending.length, 2);
  assert.equal(s.factories.length, 7);
  assert.equal(s.factories.find((f) => f.id === 'idea').working, true);
});

test('approve and reject update the status, with feedback', async () => {
  const a = await decide('demo-1', { decision: 'approved', feedback: '  love the mutation idea  ' });
  assert.equal(a.status, 200);
  const { brief } = await a.json();
  assert.equal(brief.status, 'approved');
  assert.equal(brief.feedback, 'love the mutation idea');
  assert.ok(brief.decided_at);

  const r = await decide('demo-2', { decision: 'rejected' });
  assert.equal((await r.json()).brief.status, 'rejected');

  const s = await (await fetch(`${base}/api/state`)).json();
  assert.equal(s.pending.length, 0);
  assert.deepEqual(s.recent.map((b) => b.status).sort(), ['approved', 'rejected']);
});

test('a brief cannot be decided twice', async () => {
  const again = await decide('demo-1', { decision: 'rejected' });
  assert.equal(again.status, 409);
  assert.equal(store.data.briefs.find((b) => b.id === 'demo-1').status, 'approved');
});

test('refuses bad decisions, other websites and odd paths', async () => {
  const fresh = memoryStore({ briefs: [{ id: 'b1', title: 't', status: 'pending' }] });
  const s2 = createTowerServer({ store: fresh });
  await new Promise((r) => s2.listen(0, '127.0.0.1', r));
  const b2 = `http://127.0.0.1:${s2.address().port}`;
  const post = (body, headers) => fetch(`${b2}/api/briefs/b1/decision`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
  try {
    assert.equal((await post(JSON.stringify({ decision: 'maybe' }), { 'x-tower': '1' })).status, 400);
    assert.equal((await post('not json', { 'x-tower': '1' })).status, 400);
    assert.equal((await post(JSON.stringify({ decision: 'approved' }), {})).status, 403, 'missing Tower header');
    assert.equal((await post(JSON.stringify({ decision: 'approved' }), { 'x-tower': '1', origin: 'https://evil.example' })).status, 403);
    assert.equal((await fetch(`${b2}/api/briefs/b1/decision`)).status, 405);
    assert.equal((await fetch(`${b2}/../../.env`)).status, 404);
    assert.equal((await fetch(`${b2}/%2e%2e/%2e%2e/package.json`)).status, 404);
    assert.equal(fresh.data.briefs[0].status, 'pending', 'nothing changed');
  } finally {
    s2.close();
  }
});

test('decision validation', () => {
  assert.deepEqual(validateDecision({ decision: 'approved' }), { decision: 'approved', feedback: null });
  assert.throws(() => validateDecision({ decision: 'APPROVED' }));
  assert.equal(validateDecision({ decision: 'rejected', feedback: 'x'.repeat(5000) }).feedback.length, 2000);
});
