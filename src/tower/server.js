// Checkpoint 10: the Tower's web server. The same handler runs locally (`npm run tower`,
// 127.0.0.1 only) and online on Vercel (api/index.js), where a password login guards
// everything. The Supabase key always stays server-side.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDecision } from './stores.js';
import {
  readCookie, validSession, checkPassword, makeSession, sessionCookie, clearCookie, attemptLimiter,
} from './auth.js';

const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const UUIDISH = /^[0-9a-zA-Z-]{1,64}$/;
const OPEN_PATHS = new Set(['/login', '/login.css']); // reachable before logging in

const HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'",
};

function send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'content-type': type, ...HEADERS, ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req, limit = 10_000) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw Object.assign(new Error('Request too large'), { status: 413 });
  }
  return raw;
}

async function readJson(req) {
  const raw = await readBody(req);
  try {
    return JSON.parse(raw || '{}');
  } catch {
    throw Object.assign(new Error('Body must be JSON'), { status: 400 });
  }
}

/** Blocks other websites from clicking approve/reject through your browser. */
function sameOrigin(req) {
  if (req.headers['x-tower'] !== '1') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function loginPage(error = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Slop Factory HQ: sign in</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/login.css">
</head>
<body>
<main>
  <p class="eyebrow">Slop Factory HQ</p>
  <h1>The Tower</h1>
  <form method="post" action="/login">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
    ${error ? `<p class="error" role="alert">${error}</p>` : ''}
    <button type="submit">Enter</button>
  </form>
</main>
</body>
</html>`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clientKey = (req) => String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '?').split(',')[0].trim();

/**
 * The request handler. `auth` comes from authFromEnv(); null means no login (local only).
 * Vercel sends every path to one function; it arrives as ?__path=/... (see vercel.json).
 */
export function towerHandler({ store, log = () => {}, auth = null, limiter = attemptLimiter(), failDelayMs = 800 }) {
  return async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.searchParams.get('__path') ?? url.pathname;
      const loggedIn = !auth || validSession(auth, readCookie(req));

      if (auth && path === '/login' && req.method === 'POST') {
        const key = clientKey(req);
        const wait = limiter.delayFor(key);
        if (wait) await sleep(wait);
        const form = new URLSearchParams(await readBody(req, 2_000));
        if (!checkPassword(auth, form.get('password'))) {
          limiter.fail(key);
          await sleep(failDelayMs);
          log('Tower: wrong password.');
          return send(res, 401, loginPage('That password is not right.'), TYPES['.html']);
        }
        limiter.reset(key);
        return send(res, 303, '', 'text/plain', { location: '/', 'set-cookie': sessionCookie(req, makeSession(auth)) });
      }
      if (auth && path === '/logout' && req.method === 'POST') {
        if (!sameOrigin(req)) return send(res, 403, { error: 'Requests must come from the Tower page' });
        return send(res, 200, { ok: true }, undefined, { 'set-cookie': clearCookie(req) });
      }
      if (auth && path === '/login' && req.method === 'GET') {
        if (loggedIn) return send(res, 303, '', 'text/plain', { location: '/' });
        return send(res, 200, loginPage(), TYPES['.html']);
      }
      if (!loggedIn && !OPEN_PATHS.has(path)) {
        if (path.startsWith('/api/')) return send(res, 401, { error: 'Please sign in again.', login: true });
        return send(res, 303, '', 'text/plain', { location: '/login' });
      }

      if (req.method === 'GET' && path === '/api/state') {
        return send(res, 200, { ...(await store.state()), online: Boolean(auth) });
      }

      const m = path.match(/^\/api\/briefs\/([^/]+)\/decision$/);
      if (m) {
        if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
        if (!sameOrigin(req)) return send(res, 403, { error: 'Requests must come from the Tower page' });
        if (!UUIDISH.test(m[1])) return send(res, 400, { error: 'Bad brief id' });
        const brief = await store.decide(m[1], validateDecision(await readJson(req)));
        log(`Brief "${brief.title}" ${brief.status}.`);
        return send(res, 200, { brief });
      }

      if (req.method === 'GET') {
        const file = normalize(join(PUBLIC_DIR, path === '/' ? '/index.html' : path));
        if (!file.startsWith(PUBLIC_DIR) || !TYPES[extname(file)]) return send(res, 404, { error: 'Not found' });
        try {
          return send(res, 200, await readFile(file), TYPES[extname(file)]);
        } catch {
          return send(res, 404, { error: 'Not found' });
        }
      }
      send(res, 404, { error: 'Not found' });
    } catch (err) {
      const status = err.status ?? 500;
      if (status === 500) log(`Error: ${err.message}`);
      send(res, status, { error: status === 500 ? 'Something went wrong in the Tower. Check the logs.' : err.message });
    }
  };
}

export function createTowerServer(options) {
  return createServer(towerHandler(options));
}
