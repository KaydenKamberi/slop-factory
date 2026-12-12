// The Tower's login, used when it runs online (Vercel). One password (TOWER_PASSWORD),
// then a signed, HttpOnly cookie that lasts 30 days. Locally (`npm run tower`) there's
// no login unless you pass --login, because the page only listens on 127.0.0.1.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'tower_session';
const DAYS = 30;
export const MIN_PASSWORD = 12;

const sha = (s) => createHash('sha256').update(String(s)).digest();
const sign = (secret, text) => createHmac('sha256', secret).update(text).digest('base64url');

/** Settings from the environment, or null when no password is set. */
export function authFromEnv(env = process.env) {
  const password = env.TOWER_PASSWORD?.trim();
  if (!password) return null;
  if (password.length < MIN_PASSWORD) {
    throw new Error(`TOWER_PASSWORD must be at least ${MIN_PASSWORD} characters.`);
  }
  // The cookie key comes from the password, so changing the password logs everyone out.
  return { password, secret: sha(`slop-tower-session-v1\0${password}`) };
}

export function checkPassword(auth, attempt) {
  return timingSafeEqual(sha(auth.password), sha(attempt ?? ''));
}

export function makeSession(auth, now = Date.now()) {
  const expires = String(now + DAYS * 864e5);
  return `${expires}.${sign(auth.secret, expires)}`;
}

export function validSession(auth, value, now = Date.now()) {
  const [expires, mac] = String(value ?? '').split('.');
  if (!/^\d{13}$/.test(expires ?? '') || !mac) return false;
  const want = Buffer.from(sign(auth.secret, expires));
  const got = Buffer.from(mac);
  return want.length === got.length && timingSafeEqual(want, got) && Number(expires) > now;
}

export function readCookie(req, name = COOKIE) {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

const isHttps = (req) => req.headers['x-forwarded-proto'] === 'https' || req.socket?.encrypted;

export function sessionCookie(req, value) {
  const attrs = [`${COOKIE}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${DAYS * 86400}`];
  if (isHttps(req)) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearCookie(req) {
  const attrs = [`${COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Strict', 'Max-Age=0'];
  if (isHttps(req)) attrs.push('Secure');
  return attrs.join('; ');
}

/** Slows down password guessing: a growing delay per address after failures. */
export function attemptLimiter({ windowMs = 15 * 60_000, freeTries = 5, maxDelayMs = 10_000 } = {}) {
  const fails = new Map();
  return {
    delayFor(key, now = Date.now()) {
      const f = fails.get(key);
      if (!f || now - f.first > windowMs) return 0;
      return f.count < freeTries ? 0 : Math.min(maxDelayMs, 1000 * 2 ** (f.count - freeTries));
    },
    fail(key, now = Date.now()) {
      const f = fails.get(key);
      if (!f || now - f.first > windowMs) fails.set(key, { first: now, count: 1 });
      else f.count++;
      if (fails.size > 5000) fails.clear();
    },
    reset(key) {
      fails.delete(key);
    },
  };
}
