// Checkpoint 10: the Tower's local web server. Runs only on Kayden's computer
// (127.0.0.1), keeps the Supabase key server-side, and serves the HQ map page.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDecision } from './stores.js';

const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const UUIDISH = /^[0-9a-zA-Z-]{1,64}$/;

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'",
  });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req, limit = 10_000) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw Object.assign(new Error('Request too large'), { status: 413 });
  }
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

export function createTowerServer({ store, log = () => {} }) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      if (req.method === 'GET' && url.pathname === '/api/state') {
        return send(res, 200, await store.state());
      }

      const m = url.pathname.match(/^\/api\/briefs\/([^/]+)\/decision$/);
      if (m) {
        if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
        if (!sameOrigin(req)) return send(res, 403, { error: 'Requests must come from the Tower page' });
        if (!UUIDISH.test(m[1])) return send(res, 400, { error: 'Bad brief id' });
        const brief = await store.decide(m[1], validateDecision(await readJson(req)));
        log(`Brief "${brief.title}" ${brief.status}.`);
        return send(res, 200, { brief });
      }

      if (req.method === 'GET') {
        const path = url.pathname === '/' ? '/index.html' : url.pathname;
        const file = normalize(join(PUBLIC_DIR, path));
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
      send(res, status, { error: err.message });
    }
  });
}
