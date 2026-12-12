// Slop Factory HQ: the map and the Tower panel.
// The map is drawn in pixel art at 400x225 and scaled up. Greyscale only, plus
// hazard yellow and alert red for things that need Kayden. No HUD: click the Tower.

const W = 400;
const H = 225;
const TW = 16; // tile width
const TH = 8; // tile height
const N = 22; // map is N x N tiles
const OX = W / 2;
const OY = 30;
const CENTER = 11;

const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
const hit = document.getElementById('tower-hit');
const panel = document.getElementById('panel');
const content = document.getElementById('content');
const badge = document.getElementById('badge');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let state = null;
let loadError = null;

// ---------- helpers ----------
function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const iso = (x, y, z = 0) => [Math.round(OX + ((x - y) * TW) / 2), Math.round(OY + ((x + y) * TH) / 2 - z)];
const grey = (v) => `rgb(${v},${v},${v})`;

function poly(points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** An isometric box. shade = base grey value. */
function box(x, y, w, d, h, shade) {
  const t0 = iso(x, y, h), t1 = iso(x + w, y, h), t2 = iso(x + w, y + d, h), t3 = iso(x, y + d, h);
  const b1 = iso(x + w, y, 0), b2 = iso(x + w, y + d, 0), b3 = iso(x, y + d, 0);
  poly([t3, t2, b2, b3], grey(shade - 18)); // left face
  poly([t1, t2, b2, b1], grey(shade - 34)); // right face
  poly([t0, t1, t2, t3], grey(shade + 14)); // top
}

// ---------- the world (built once, seeded so it never changes) ----------
const R = rng(1337);
const occupied = new Set();
const mark = (x, y, w = 1, d = 1) => {
  for (let i = x - 1; i <= x + w; i++) for (let j = y - 1; j <= y + d; j++) occupied.add(`${i},${j}`);
};
mark(CENTER - 3, CENTER - 3, 7, 7); // the Tower's yard

// District 1: seven factories along a road to the south-east of the Tower.
const FACTORY_SPOTS = [
  [15, 2], [18, 5], [15, 7], [18, 10], [15.5, 14.5], [18, 16], [13, 18],
];
const factories = FACTORY_SPOTS.map(([x, y], i) => {
  const f = { id: null, x, y, w: 2, d: 2, h: 13 + Math.floor(R() * 9), shade: 70 + Math.floor(R() * 14), chimney: R() > 0.15, index: i };
  mark(Math.floor(x), Math.floor(y), 2, 2);
  return f;
});

const road = new Set();
for (let x = CENTER + 3; x <= 17; x++) road.add(`${x},${CENTER}`);
for (let y = 1; y <= 19; y++) road.add(`17,${y}`);

const trees = [];
while (trees.length < 16) {
  const x = Math.floor(R() * N), y = Math.floor(R() * N);
  if (occupied.has(`${x},${y}`) || road.has(`${x},${y}`)) continue;
  occupied.add(`${x},${y}`);
  trees.push({ x: x + 0.5, y: y + 0.5, h: 9 + Math.floor(R() * 8), seed: Math.floor(R() * 1e6) });
}
const rubble = [];
while (rubble.length < 10) {
  const x = Math.floor(R() * 9), y = Math.floor(R() * N);
  if (occupied.has(`${x},${y}`)) continue;
  occupied.add(`${x},${y}`);
  rubble.push({ x, y, h: 2 + Math.floor(R() * 4), shade: 55 + Math.floor(R() * 20) });
}

// Ground is drawn once into its own canvas.
const ground = document.createElement('canvas');
ground.width = W;
ground.height = H;
(function drawGround() {
  const g = ground.getContext('2d');
  const r = rng(42);
  g.fillStyle = '#121212';
  g.fillRect(0, 0, W, H);
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      const [a, b] = [iso(x, y), iso(x + 1, y)];
      const [c, d] = [iso(x + 1, y + 1), iso(x, y + 1)];
      const isRoad = road.has(`${x},${y}`);
      const yard = Math.abs(x - CENTER + 0.5) < 3.5 && Math.abs(y - CENTER + 0.5) < 3.5;
      const v = isRoad ? 34 + r() * 4 : yard ? 46 + r() * 5 : 50 + r() * 14;
      g.beginPath();
      g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]);
      g.closePath();
      g.fillStyle = grey(Math.round(v));
      g.fill();
    }
  }
  // ash speckles and cracks
  for (let i = 0; i < 900; i++) {
    const x = r() * N, y = r() * N;
    const [sx, sy] = iso(x, y);
    g.fillStyle = r() > 0.5 ? 'rgba(150,150,150,.35)' : 'rgba(10,10,10,.35)';
    g.fillRect(sx, sy, 1, 1);
  }
  g.strokeStyle = 'rgba(20,20,20,.6)';
  for (let i = 0; i < 14; i++) {
    let [sx, sy] = iso(r() * N, r() * N);
    g.beginPath();
    g.moveTo(sx, sy);
    for (let k = 0; k < 5; k++) { sx += Math.round((r() - 0.5) * 8); sy += Math.round((r() - 0.3) * 4); g.lineTo(sx, sy); }
    g.stroke();
  }
})();

// ---------- drawing ----------
function drawTree(t) {
  const [x, y] = iso(t.x, t.y);
  const r = rng(t.seed);
  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(x, y - t.h, 1, t.h);
  for (let i = 0; i < 4; i++) {
    const by = y - t.h + 2 + Math.floor(r() * (t.h - 4));
    const dir = r() > 0.5 ? 1 : -1;
    const len = 2 + Math.floor(r() * 4);
    for (let k = 1; k <= len; k++) ctx.fillRect(x + dir * k, by - Math.floor(k / 2), 1, 1);
  }
}

function drawFactory(f, t) {
  box(f.x, f.y, f.w, f.d, f.h, f.shade);
  // dark windows on the left face
  const [wx, wy] = iso(f.x, f.y + f.d, f.h * 0.55);
  ctx.fillStyle = '#1a1a1a';
  for (let i = 0; i < 3; i++) ctx.fillRect(wx + 3 + i * 5, wy + 2 + i * 2, 2, 3);
  // hazard stripes when this factory is waiting on Kayden
  if (f.needsKayden) {
    const blink = reduceMotion || Math.floor(t / 600) % 2 === 0;
    const a = iso(f.x, f.y + f.d, 3), b = iso(f.x + f.w, f.y + f.d, 3);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? (blink ? '#f2c230' : '#8a6d18') : '#111';
      const px = Math.round(a[0] + ((b[0] - a[0]) * i) / 8);
      const py = Math.round(a[1] + ((b[1] - a[1]) * i) / 8);
      ctx.fillRect(px, py, 2, 2);
    }
  }
  if (f.chimney) {
    const cx = f.x + f.w - 0.7, cy = f.y + 0.3;
    box(cx, cy, 0.4, 0.4, f.h + 11, f.shade - 10);
    f.top = iso(cx + 0.2, cy + 0.2, f.h + 11);
  }
}

function ellipse(cx, cy, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

const TOWER = (() => {
  const [cx, cy] = iso(CENTER, CENTER);
  return { cx, cy, wallH: 10, rx: 28, ry: 14, inner: 0.78, towerH: 64, trx: 7, try: 3.5 };
})();

function drawRingTop(frontOnly) {
  const { cx, cy, wallH, rx, ry, inner } = TOWER;
  ctx.save();
  if (frontOnly) { ctx.beginPath(); ctx.rect(0, cy - wallH, W, H); ctx.clip(); }
  ctx.beginPath();
  ctx.ellipse(cx, cy - wallH, rx, ry, 0, 0, Math.PI * 2);
  ctx.ellipse(cx, cy - wallH, rx * inner, ry * inner, 0, 0, Math.PI * 2);
  ctx.fillStyle = grey(96);
  ctx.fill('evenodd');
  ctx.restore();
}

function drawTower(t) {
  const { cx, cy, wallH, rx, ry, inner, towerH, trx } = TOWER;
  // outer wall (cells), then courtyard
  ellipse(cx, cy, rx, ry, grey(58));
  ctx.fillStyle = grey(66);
  ctx.fillRect(cx - rx, cy - wallH, rx * 2, wallH);
  ellipse(cx, cy, rx, ry, grey(62));
  ctx.save();
  ctx.beginPath(); ctx.rect(0, cy - wallH, W, wallH + ry + 1); ctx.clip();
  ellipse(cx, cy - wallH, rx, ry, grey(72));
  ctx.restore();
  // wall body: shade left lighter, right darker
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, cy - wallH);
  ctx.ellipse(cx, cy - wallH, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  const grad = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  grad.addColorStop(0, grey(86)); grad.addColorStop(1, grey(48));
  ctx.fillStyle = grad;
  ctx.fill();
  // cell windows on the front of the ring
  ctx.fillStyle = '#151515';
  for (let i = -5; i <= 5; i++) {
    const a = Math.PI / 2 + (i / 6) * (Math.PI / 2);
    const wx = Math.round(cx + Math.cos(a) * rx * 0.98);
    const wy = Math.round(cy + Math.sin(a) * ry * 0.98 - wallH / 2 - 1);
    ctx.fillRect(wx, wy, 1, 3);
  }
  drawRingTop(false);
  ellipse(cx, cy - wallH, rx * inner, ry * inner, grey(40)); // courtyard

  // the central tower
  const top = cy - towerH;
  const body = ctx.createLinearGradient(cx - trx, 0, cx + trx, 0);
  body.addColorStop(0, grey(112)); body.addColorStop(0.45, grey(84)); body.addColorStop(1, grey(44));
  ctx.fillStyle = body;
  ctx.fillRect(cx - trx, top, trx * 2, towerH);
  ellipse(cx, cy, trx, 3.5, grey(60));
  ctx.fillStyle = body;
  ctx.fillRect(cx - trx, top, trx * 2, towerH - 1);
  // observation deck
  ellipse(cx, top + 4, trx + 4, 5, grey(58));
  ctx.fillStyle = grey(70);
  ctx.fillRect(cx - trx - 4, top - 2, (trx + 4) * 2, 6);
  ellipse(cx, top - 2, trx + 4, 5, grey(104));
  ctx.fillStyle = '#cfcfc4';
  for (let i = -3; i <= 3; i++) ctx.fillRect(cx + i * 3 - 1, top, 2, 2);
  // roof and mast
  ellipse(cx, top - 4, trx, 3, grey(124));
  ctx.fillStyle = grey(30);
  ctx.fillRect(cx, top - 14, 1, 10);

  // red light: blinks when approvals are waiting
  const waiting = (state?.pending?.length ?? 0) > 0;
  const on = waiting && (reduceMotion || Math.floor(t / 500) % 2 === 0);
  ctx.fillStyle = on ? '#ff3b2f' : waiting ? '#5a1512' : grey(60);
  ctx.fillRect(cx - 1, top - 16, 3, 2);
  if (on) {
    const glow = ctx.createRadialGradient(cx, top - 15, 0, cx, top - 15, 10);
    glow.addColorStop(0, 'rgba(255,60,40,.55)'); glow.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 10, top - 25, 20, 20);
  }

  drawRingTop(true); // front of the ring sits in front of the tower base
  TOWER.bounds = { x0: cx - rx, x1: cx + rx, y0: top - 18, y1: cy + ry };
}

function drawSearchlight(t) {
  const { cx, cy, towerH } = TOWER;
  const angle = reduceMotion ? 0.6 : (t / 5200) % (Math.PI * 2);
  const reach = 9;
  const gx = CENTER + Math.cos(angle) * reach, gy = CENTER + Math.sin(angle) * reach;
  const [tx, ty] = iso(gx, gy);
  const sx = cx, sy = cy - towerH + 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  const perpX = -(ty - sy), perpY = tx - sx;
  const len = Math.hypot(perpX, perpY) || 1;
  ctx.lineTo(tx + (perpX / len) * 14, ty + (perpY / len) * 7);
  ctx.lineTo(tx - (perpX / len) * 14, ty - (perpY / len) * 7);
  ctx.closePath();
  const beam = ctx.createLinearGradient(sx, sy, tx, ty);
  beam.addColorStop(0, 'rgba(230,230,215,.22)'); beam.addColorStop(1, 'rgba(230,230,215,.04)');
  ctx.fillStyle = beam;
  ctx.fill();
  const pool = ctx.createRadialGradient(tx, ty, 0, tx, ty, 16);
  pool.addColorStop(0, 'rgba(230,230,215,.18)'); pool.addColorStop(1, 'rgba(230,230,215,0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(tx, ty, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// smoke = a factory's agents are running
const puffs = [];
function updateSmoke(dt) {
  for (const f of factories) {
    if (!f.working || !f.top) continue;
    f.acc = (f.acc ?? 0) + dt;
    while (f.acc > 320) {
      f.acc -= 320;
      puffs.push({ x: f.top[0] + Math.random() * 2, y: f.top[1], r: 1.5, life: 0, max: 4200 + Math.random() * 1800, wob: Math.random() * 6 });
    }
  }
  for (const p of puffs) {
    p.life += dt;
    p.y -= dt * 0.012;
    p.x += dt * (0.005 + p.life / 700000) + Math.sin((p.life + p.wob * 400) / 500) * 0.04;
    p.r += dt * 0.0016;
  }
  for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life > puffs[i].max) puffs.splice(i, 1);
}
function drawSmoke() {
  for (const p of puffs) {
    const a = 0.42 * (1 - p.life / p.max);
    ctx.fillStyle = `rgba(${150 - p.life / 60 | 0},${150 - p.life / 60 | 0},${150 - p.life / 60 | 0},${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(Math.round(p.x), Math.round(p.y), p.r, 0, Math.PI * 2); ctx.fill();
  }
}

const ash = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.004 + Math.random() * 0.01 }));
function drawAsh(dt) {
  ctx.fillStyle = 'rgba(190,190,190,.5)';
  for (const a of ash) {
    if (!reduceMotion) { a.y += dt * a.s; a.x += dt * a.s * 0.4; }
    if (a.y > H) { a.y = -2; a.x = Math.random() * W; }
    if (a.x > W) a.x = 0;
    ctx.fillRect(Math.round(a.x), Math.round(a.y), 1, 1);
  }
}

let vignette;
function drawVignette() {
  if (!vignette) {
    vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.7);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,.75)');
  }
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

let last = performance.now();
function frame(t) {
  const dt = Math.min(100, t - last);
  last = t;
  ctx.drawImage(ground, 0, 0);

  // everything sorted back-to-front by depth
  const things = [
    ...rubble.map((r) => ({ depth: r.x + r.y + 2, draw: () => box(r.x + 0.1, r.y + 0.2, 0.8, 0.6, r.h, r.shade) })),
    ...trees.map((tr) => ({ depth: tr.x + tr.y, draw: () => drawTree(tr) })),
    ...factories.map((f) => ({ depth: f.x + f.y + f.w + f.d, draw: () => drawFactory(f, t) })),
    { depth: CENTER * 2 + 3, draw: () => drawTower(t) },
  ].sort((a, b) => a.depth - b.depth);
  for (const th of things) th.draw();

  updateSmoke(reduceMotion ? 0 : dt);
  drawSmoke();
  drawSearchlight(t);
  drawAsh(dt);
  drawVignette();
  placeHitArea();
  requestAnimationFrame(frame);
}

// ---------- fit the map to the window ----------
let view = { scale: 1, left: 0, top: 0 };
function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  const s = scale >= 2 ? Math.floor(scale) : scale; // whole-number scale keeps pixels crisp
  const w = Math.round(W * s), h = Math.round(H * s);
  view = { scale: s, left: Math.round((window.innerWidth - w) / 2), top: Math.round((window.innerHeight - h) / 2) };
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px`, left: `${view.left}px`, top: `${view.top}px` });
}
function placeHitArea() {
  const b = TOWER.bounds;
  if (!b) return;
  Object.assign(hit.style, {
    left: `${view.left + b.x0 * view.scale}px`, top: `${view.top + b.y0 * view.scale}px`,
    width: `${(b.x1 - b.x0) * view.scale}px`, height: `${(b.y1 - b.y0) * view.scale}px`,
  });
}
window.addEventListener('resize', fit);
fit();

// ---------- data ----------
async function load() {
  try {
    const res = await fetch('/api/state');
    if (res.status === 401) return window.location.assign('/login');
    if (!res.ok) throw new Error((await res.json()).error ?? `HTTP ${res.status}`);
    state = await res.json();
    loadError = null;
    document.getElementById('logout').hidden = !state.online;
  } catch (err) {
    loadError = err.message;
  }
  const byId = new Map((state?.factories ?? []).map((f) => [f.id, f]));
  const order = ['idea', 'template_depot', 'build', 'art', 'qa', 'publish', 'analytics'];
  factories.forEach((f, i) => {
    const info = byId.get(order[i]);
    f.id = order[i];
    f.working = Boolean(info?.working);
    f.needsKayden = order[i] === 'idea' && (state?.pending?.length ?? 0) > 0;
  });
  const n = state?.pending?.length ?? 0;
  badge.hidden = n === 0;
  badge.textContent = String(n);
  if (panel.classList.contains('open')) render();
}

// ---------- the panel ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}
const fmt = (n) => (n === null || n === undefined ? '?' : Math.round(n).toLocaleString('en-US'));
const safeUrl = (u) => (typeof u === 'string' && /^https:\/\/www\.roblox\.com\//.test(u) ? u : null);
const gameLink = (name, url) => (safeUrl(url) ? h('a', { href: safeUrl(url), target: '_blank', rel: 'noopener noreferrer' }, name) : name);

function briefCard(b) {
  const note = h('textarea', { placeholder: 'Optional note for the idea factory (why, what to change)', 'aria-label': `Note about ${b.title}` });
  const result = h('span', { class: 'result' });
  const decide = async (decision, btns) => {
    btns.forEach((x) => (x.disabled = true));
    try {
      const res = await fetch(`/api/briefs/${encodeURIComponent(b.id)}/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-tower': '1' },
        body: JSON.stringify({ decision, feedback: note.value }),
      });
      if (res.status === 401) return window.location.assign('/login');
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      result.textContent = decision === 'approved' ? 'Approved' : 'Rejected';
      result.className = `result ${decision}`;
      card.classList.add('done');
      setTimeout(load, 900);
    } catch (err) {
      result.textContent = `Could not save: ${err.message}`;
      btns.forEach((x) => (x.disabled = false));
    }
  };
  const approve = h('button', { class: 'btn approve', type: 'button' }, 'Approve');
  const reject = h('button', { class: 'btn reject', type: 'button' }, 'Reject');
  approve.addEventListener('click', () => decide('approved', [approve, reject]));
  reject.addEventListener('click', () => decide('rejected', [approve, reject]));

  const card = h('article', { class: 'card' },
    h('h3', {}, b.title, h('span', { class: `tag ${String(b.complexity).toLowerCase()}` }, `${b.complexity} complexity`)),
    h('dl', {},
      h('dt', {}, 'Theme'), h('dd', {}, b.theme),
      h('dt', {}, 'Loop'), h('dd', {}, b.core_loop),
      h('dt', {}, 'Twist'), h('dd', {}, b.twist),
      ...(b.ui_theme?.shop_title ? [h('dt', {}, 'UI'), h('dd', {}, `${b.ui_theme.shop_title} · ${b.ui_theme.accent} · mascot: ${b.ui_theme.mascot} · ${b.ui_theme.decoration}`)] : []),
      h('dt', {}, 'Uses'), h('dd', {}, h('div', { class: 'chips' }, (b.templates ?? []).map((t) => h('span', { class: 'chip' }, t)))),
    ),
    h('p', { class: 'meta' }, 'Evidence'),
    h('ul', { class: 'evidence' }, (b.evidence ?? []).map((e) => h('li', {}, e.claim, e.game ? [' (', gameLink(e.game, e.url), ')'] : null))),
    note,
    h('div', { class: 'actions' }, approve, reject, result),
  );
  return card;
}

function render() {
  content.replaceChildren();
  if (loadError) content.append(h('p', { class: 'error' }, `Couldn't load the Tower's data: ${loadError}`));
  if (!state) return;
  const { note, pending, recent, report } = state;

  if (!note) {
    content.append(h('section', {}, h('h2', {}, 'Daily brief'), h('p', { class: 'empty' }, 'No daily scan yet. Run `npm run scan` and the first note appears here.')));
  } else {
    const src = note.sources ?? {};
    content.append(h('section', {},
      h('h2', {}, `Daily brief · ${note.note_date}`),
      h('p', { class: 'summary' }, note.summary),
      h('p', { class: 'meta' }, `${fmt(src.games_scanned)} games scanned · Roblox ${src.roblox ? 'on' : 'off'} · TikTok ${src.tiktok ? 'on' : 'off'}`),
    ));
  }

  content.append(h('section', {},
    h('h2', {}, 'Waiting for your approval ', h('span', { class: 'count' }, `(${pending.length})`)),
    pending.length ? pending.map(briefCard) : h('p', { class: 'empty' }, 'Nothing waiting. New briefs arrive with the weekly run.'),
  ));

  if (note) {
    const rising = note.rising_games ?? [];
    content.append(h('section', {},
      h('h2', {}, 'Rising today ', h('span', { class: 'count' }, `(${rising.length})`)),
      rising.length
        ? h('ul', { class: 'rows' }, rising.map((g) => h('li', {},
            h('div', { class: 'line1' }, h('span', {}, h('span', { class: 'up' }, '▲ '), gameLink(g.name, g.url), ` · ${g.genre}`), h('span', { class: 'num' }, `${fmt(g.playing)} playing`)),
            h('div', { class: 'ev' }, [(g.mechanics ?? []).join(', '), ...(g.evidence ?? [])].filter(Boolean).join(' · ')),
          )))
        : h('p', { class: 'empty' }, 'Nothing rising past the bar today.'),
    ));

    const mechs = (note.mechanics ?? []).filter((m) => m.mechanic !== 'simulator').slice(0, 10);
    const most = Math.max(1, ...mechs.map((m) => m.gameCount));
    content.append(h('section', {},
      h('h2', {}, 'Mechanics on the charts'),
      h('p', { class: 'meta' }, 'Right column: games on the charts · change since the last scan · ▲ rising'),
      mechs.map((m) => h('div', { class: 'mech' },
        h('span', {}, m.mechanic),
        h('div', { class: 'bar', role: 'img', 'aria-label': `${m.gameCount} games` }, h('span', { class: m.risingCount ? 'hot' : '', style: null })),
        h('span', { class: 'num' }, `${m.gameCount} · ${m.change > 0 ? '+' : ''}${m.change} · ${m.risingCount}▲`),
      )),
    ));
    // widths are set after creation so the strict content policy allows them
    content.querySelectorAll('.mech .bar span').forEach((el, i) => { el.style.width = `${(mechs[i].gameCount / most) * 100}%`; });

    content.append(h('section', {},
      h('h2', {}, 'Top games overall (any genre)'),
      h('ul', { class: 'rows' }, (note.top_games ?? []).map((g, i) => h('li', {},
        h('div', { class: 'line1' }, h('span', {}, `${i + 1}. `, gameLink(g.name, g.url), ` · ${g.genre}`), h('span', { class: 'num' }, `${fmt(g.playing)} playing`)),
      ))),
    ));
  }

  if (report) {
    content.append(h('section', {},
      h('h2', {}, `Big games worth a look · week of ${report.week_of}`),
      h('ul', { class: 'rows' }, (report.big_games ?? []).map((g) => h('li', {},
        h('div', { class: 'line1' }, h('span', {}, gameLink(g.name, g.url), ` · ${g.genre}`), h('span', { class: 'num' }, `~${fmt(g.avgPlaying)} avg playing`)),
      ))),
    ));
  }

  if (recent?.length) {
    content.append(h('section', {},
      h('h2', {}, 'Recent decisions'),
      h('ul', { class: 'rows' }, recent.map((b) => h('li', {},
        h('div', { class: 'line1' }, h('span', {}, b.title), h('span', { class: `result ${b.status}` }, b.status)),
        b.feedback ? h('div', { class: 'ev' }, `“${b.feedback}”`) : null,
      ))),
    ));
  }
}

function openPanel() {
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  render();
  document.getElementById('close').focus();
}
function closePanel() {
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  hit.focus();
}
hit.addEventListener('click', openPanel);
document.getElementById('close').addEventListener('click', closePanel);
document.getElementById('logout').addEventListener('click', async () => {
  await fetch('/logout', { method: 'POST', headers: { 'x-tower': '1' } }).catch(() => {});
  window.location.assign('/login');
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('open')) closePanel(); });
canvas.addEventListener('click', () => { if (panel.classList.contains('open')) closePanel(); });

load();
setInterval(load, 60_000);
requestAnimationFrame(frame);

// For automated checks: lets a test open the panel and read state.
window.__tower = { openPanel, closePanel, load, get state() { return state; } };
