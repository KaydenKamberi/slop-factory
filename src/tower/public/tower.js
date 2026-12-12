// Slop Factory HQ: the map and the Tower panel.
// The map is pixel art drawn at a low resolution and scaled up to fill the whole window:
// a floating block of wasteland in a starry void. Greyscale only, plus hazard yellow and
// alert red for things that need Kayden. No HUD: hover the Tower to peek, click to pin.

const TW = 16; // tile width
const TH = 8; // tile height
const N = 22; // the block is N x N tiles
const CENTER = 11;
const CLIFF = 22; // how thick the floating block is, in pixels
// How much room the block needs around its top corner (OX, OY), in map pixels.
const CONTENT_TOP = 22;
const CONTENT_BOTTOM = N * TH + CLIFF + 12;
const CONTENT_W = N * TW + 24;
const CONTENT_H = CONTENT_TOP + CONTENT_BOTTOM;

let W = 400;
let H = 225;
let OX = 200;
let OY = 30;
let SCALE = 1;

const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const panel = document.getElementById('panel');
const content = document.getElementById('content');
const badge = document.getElementById('badge');
const tip = document.getElementById('tip');
const hotspots = document.getElementById('hotspots');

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

function poly(points, fill, g = ctx) {
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (const p of points.slice(1)) g.lineTo(p[0], p[1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/** An isometric box. shade = base grey value. */
function box(x, y, w, d, h, shade) {
  const t0 = iso(x, y, h), t1 = iso(x + w, y, h), t2 = iso(x + w, y + d, h), t3 = iso(x, y + d, h);
  const b1 = iso(x + w, y, 0), b2 = iso(x + w, y + d, 0), b3 = iso(x, y + d, 0);
  poly([t3, t2, b2, b3], grey(shade - 18)); // left face
  poly([t1, t2, b2, b1], grey(shade - 34)); // right face
  poly([t0, t1, t2, t3], grey(shade + 14)); // top
}

/** Is a map pixel on the floating block (or its cliff)? Used to keep twinkling stars off it. */
function onBlock(px, py) {
  for (const drop of [0, CLIFF / 2, CLIFF + 6]) {
    const u = (px - OX) / (TW / 2), v = (py - drop - OY) / (TH / 2);
    const tx = (u + v) / 2, ty = (v - u) / 2;
    if (tx > -1 && ty > -1 && tx < N + 1 && ty < N + 1) return true;
  }
  return false;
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
const ORDER = ['idea', 'template_depot', 'build', 'art', 'qa', 'publish', 'analytics'];
const FALLBACK_NAMES = ['Idea factory', 'Template depot', 'Build factory', 'Art factory', 'QA factory', 'Publish factory', 'Analytics factory'];
const factories = FACTORY_SPOTS.map(([x, y], i) => {
  const f = {
    id: ORDER[i], name: FALLBACK_NAMES[i], x, y, w: 2, d: 2,
    h: 13 + Math.floor(R() * 9), shade: 70 + Math.floor(R() * 14), chimney: R() > 0.15, index: i,
  };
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

// Little chunks of rock floating near the block, as offsets from its top corner.
const DEBRIS = [
  [-206, 74, 5, 0.0], [-194, 120, 3, 1.7], [-226, 40, 2, 3.1],
  [202, 62, 4, 0.9], [218, 108, 3, 2.4], [236, 30, 2, 4.0],
  [-118, 186, 3, 2.0], [-62, 200, 4, 0.4], [58, 204, 3, 3.6], [126, 184, 4, 1.2],
];

// ---------- the backdrop: void, stars, the block's cliff and its ground ----------
let backdrop = document.createElement('canvas');
let twinklers = [];

function buildBackdrop() {
  backdrop = document.createElement('canvas');
  backdrop.width = W;
  backdrop.height = H;
  const g = backdrop.getContext('2d');

  // the void, a touch lighter in the middle
  const voidGrad = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
  voidGrad.addColorStop(0, '#141414'); voidGrad.addColorStop(1, '#070707');
  g.fillStyle = voidGrad;
  g.fillRect(0, 0, W, H);

  // stars: lots of faint dots, a few bright ones, a handful of crosses
  const r = rng(7);
  const count = Math.round((W * H) / 260);
  twinklers = [];
  for (let i = 0; i < count; i++) {
    const x = Math.floor(r() * W), y = Math.floor(r() * H);
    const roll = r();
    const v = roll > 0.97 ? 200 + r() * 40 : roll > 0.85 ? 120 + r() * 50 : 50 + r() * 50;
    g.fillStyle = grey(Math.round(v));
    g.fillRect(x, y, 1, 1);
    if (roll > 0.992) { // a little plus-shaped star
      g.fillStyle = grey(Math.round(v * 0.45));
      g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1);
    }
    if (roll > 0.9 && twinklers.length < 70 && !onBlock(x, y)) twinklers.push({ x, y, v, phase: r() * Math.PI * 2, speed: 0.6 + r() * 1.4 });
  }

  // the cliff: the block's two front faces, with a jagged bottom edge
  const L = iso(0, N), B = iso(N, N), Rc = iso(N, 0);
  const steps = N * 2;
  const jag = (i) => Math.round(CLIFF * 0.55 + r() * CLIFF * 0.45 + (i % 7 === 0 ? 3 : 0));
  const leftBottom = [], rightBottom = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    leftBottom.push([Math.round(L[0] + (B[0] - L[0]) * t), Math.round(L[1] + (B[1] - L[1]) * t) + jag(i)]);
    rightBottom.push([Math.round(B[0] + (Rc[0] - B[0]) * t), Math.round(B[1] + (Rc[1] - B[1]) * t) + jag(i + steps)]);
  }
  leftBottom[0][1] = L[1] + 4; rightBottom[steps][1] = Rc[1] + 4; // tuck the far corners in
  rightBottom[0][1] = leftBottom[steps][1]; // the front corner is shared
  poly([L, B, ...leftBottom.slice().reverse()], grey(42), g);
  poly([B, Rc, ...rightBottom.slice().reverse()], grey(27), g);
  // rock layers and grit
  for (const [a, bEnd, faceShade] of [[L, B, 32], [B, Rc, 19]]) {
    for (const depth of [5, 10, 15]) {
      g.fillStyle = grey(faceShade);
      for (let i = 0; i <= 60; i++) {
        if (r() < 0.25) continue;
        const t = i / 60;
        g.fillRect(Math.round(a[0] + (bEnd[0] - a[0]) * t), Math.round(a[1] + (bEnd[1] - a[1]) * t) + depth + Math.round(r() * 2), 2, 1);
      }
    }
  }
  // drips hanging off the bottom
  for (const edge of [leftBottom, rightBottom]) {
    for (let i = 2; i < edge.length - 2; i += 3) {
      if (r() < 0.45) continue;
      const [dx, dy] = edge[i];
      const len = 2 + Math.floor(r() * 6);
      g.fillStyle = edge === leftBottom ? grey(36) : grey(23);
      g.fillRect(dx, dy - 1, 2, len);
      g.fillRect(dx, dy + len - 1, 1, 2);
    }
  }
  // a thin dark lip where the ground meets the cliff
  g.strokeStyle = '#151515';
  g.beginPath(); g.moveTo(L[0], L[1] + 1); g.lineTo(B[0], B[1] + 1); g.lineTo(Rc[0], Rc[1] + 1); g.stroke();

  // the ground tiles
  const rg = rng(42);
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      const [a, b] = [iso(x, y), iso(x + 1, y)];
      const [c, d] = [iso(x + 1, y + 1), iso(x, y + 1)];
      const isRoad = road.has(`${x},${y}`);
      const yard = Math.abs(x - CENTER + 0.5) < 3.5 && Math.abs(y - CENTER + 0.5) < 3.5;
      const v = isRoad ? 34 + rg() * 4 : yard ? 46 + rg() * 5 : 50 + rg() * 14;
      poly([a, b, c, d], grey(Math.round(v)), g);
    }
  }
  // ash speckles and cracks
  for (let i = 0; i < 900; i++) {
    const [sx, sy] = iso(rg() * N, rg() * N);
    g.fillStyle = rg() > 0.5 ? 'rgba(150,150,150,.35)' : 'rgba(10,10,10,.35)';
    g.fillRect(sx, sy, 1, 1);
  }
  g.strokeStyle = 'rgba(20,20,20,.6)';
  for (let i = 0; i < 14; i++) {
    let [sx, sy] = iso(rg() * N, rg() * N);
    g.beginPath();
    g.moveTo(sx, sy);
    for (let k = 0; k < 5; k++) { sx += Math.round((rg() - 0.5) * 8); sy += Math.round((rg() - 0.3) * 4); g.lineTo(sx, sy); }
    g.stroke();
  }
}

// ---------- drawing ----------
function drawTwinkles(t) {
  if (reduceMotion) return;
  for (const s of twinklers) {
    const k = (Math.sin(t / 1000 * s.speed + s.phase) + 1) / 2;
    if (k < 0.55) continue;
    ctx.fillStyle = `rgba(235,235,225,${((k - 0.55) * 1.6).toFixed(2)})`;
    ctx.fillRect(s.x, s.y, 1, 1);
    if (k > 0.93) { ctx.fillRect(s.x - 1, s.y, 1, 1); ctx.fillRect(s.x + 1, s.y, 1, 1); ctx.fillRect(s.x, s.y - 1, 1, 1); ctx.fillRect(s.x, s.y + 1, 1, 1); }
  }
}

function drawDebris(t) {
  for (const [dx, dy, size, phase] of DEBRIS) {
    const bob = reduceMotion ? 0 : Math.round(Math.sin(t / 1700 + phase) * 1.5);
    const x = OX + dx, y = OY + dy + bob;
    const top = [[x, y - size / 2], [x + size, y], [x, y + size / 2], [x - size, y]];
    poly([[x - size, y], [x, y + size / 2], [x, y + size * 1.4], [x - size + 1, y + size * 0.8]], grey(40));
    poly([[x, y + size / 2], [x + size, y], [x + size - 1, y + size * 0.8], [x, y + size * 1.4]], grey(26));
    poly(top, grey(66));
  }
}

function drawTree(tr) {
  const [x, y] = iso(tr.x, tr.y);
  const r = rng(tr.seed);
  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(x, y - tr.h, 1, tr.h);
  for (let i = 0; i < 4; i++) {
    const by = y - tr.h + 2 + Math.floor(r() * (tr.h - 4));
    const dir = r() > 0.5 ? 1 : -1;
    const len = 2 + Math.floor(r() * 4);
    for (let k = 1; k <= len; k++) ctx.fillRect(x + dir * k, by - Math.floor(k / 2), 1, 1);
  }
}

function drawFactory(f, t) {
  const lift = f.hover || f.selected ? 16 : 0;
  box(f.x, f.y, f.w, f.d, f.h, f.shade + lift);
  // dark windows on the left face; they glow faintly while the factory is working
  const [wx, wy] = iso(f.x, f.y + f.d, f.h * 0.55);
  ctx.fillStyle = f.working ? '#6b6550' : '#1a1a1a';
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
  let roofTop = iso(f.x, f.y, f.h)[1];
  if (f.chimney) {
    const cx = f.x + f.w - 0.7, cy = f.y + 0.3;
    box(cx, cy, 0.4, 0.4, f.h + 11, f.shade - 10 + lift);
    f.top = iso(cx + 0.2, cy + 0.2, f.h + 11);
    roofTop = Math.min(roofTop, f.top[1]);
  }
  f.bounds = {
    x0: iso(f.x, f.y + f.d)[0] - 1, x1: iso(f.x + f.w, f.y)[0] + 1,
    y0: roofTop - 2, y1: iso(f.x + f.w, f.y + f.d)[1] + 1,
  };
  // the exact outline, for hover and clicks: the box's six outer corners, plus the chimney
  f.shape = [iso(f.x, f.y, f.h), iso(f.x + f.w, f.y, f.h), iso(f.x + f.w, f.y, 0), iso(f.x + f.w, f.y + f.d, 0), iso(f.x, f.y + f.d, 0), iso(f.x, f.y + f.d, f.h)];
  f.chim = f.chimney && f.top ? { x0: f.top[0] - 4, x1: f.top[0] + 4, y0: f.top[1] - 2, y1: iso(f.x, f.y, f.h)[1] + 2 } : null;
}

function ellipse(cx, cy, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

const TOWER = { wallH: 10, rx: 28, ry: 14, inner: 0.78, towerH: 64, trx: 7, cx: 0, cy: 0, hover: false };
function placeTower() {
  const [cx, cy] = iso(CENTER, CENTER);
  TOWER.cx = cx;
  TOWER.cy = cy;
}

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
  const lift = TOWER.hover || panel.classList.contains('open') ? 14 : 0;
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
  body.addColorStop(0, grey(112 + lift)); body.addColorStop(0.45, grey(84 + lift)); body.addColorStop(1, grey(44 + lift));
  ctx.fillStyle = body;
  ctx.fillRect(cx - trx, top, trx * 2, towerH);
  ellipse(cx, cy, trx, 3.5, grey(60));
  ctx.fillStyle = body;
  ctx.fillRect(cx - trx, top, trx * 2, towerH - 1);
  // observation deck: its windows light up hazard yellow while you're looking at it
  ellipse(cx, top + 4, trx + 4, 5, grey(58));
  ctx.fillStyle = grey(70);
  ctx.fillRect(cx - trx - 4, top - 2, (trx + 4) * 2, 6);
  ellipse(cx, top - 2, trx + 4, 5, grey(104 + lift));
  ctx.fillStyle = lift ? '#f2c230' : '#cfcfc4';
  for (let i = -3; i <= 3; i++) ctx.fillRect(cx + i * 3 - 1, top, 2, 2);
  // roof and mast
  ellipse(cx, top - 4, trx, 3, grey(124 + lift));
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

let ash = [];
function spawnAsh() {
  ash = Array.from({ length: Math.round((W * H) / 2200) }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.004 + Math.random() * 0.01 }));
}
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
    vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,.55)');
  }
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

let last = performance.now();
function frame(t) {
  const dt = Math.min(100, t - last);
  last = t;
  ctx.drawImage(backdrop, 0, 0);
  drawTwinkles(t);
  drawDebris(t);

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
  placeHotspots();
  requestAnimationFrame(frame);
}

// ---------- fill the window ----------
function layout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const fit = Math.min(vw / CONTENT_W, (vh * 0.97) / CONTENT_H);
  const whole = Math.floor(fit);
  // A whole-number scale keeps the pixels crisp; use it unless it would shrink the block a lot.
  SCALE = whole >= 2 && whole / fit >= 0.9 ? whole : Math.max(fit, 0.5);
  W = Math.ceil(vw / SCALE);
  H = Math.ceil(vh / SCALE);
  canvas.width = W;
  canvas.height = H;
  Object.assign(canvas.style, { width: `${W * SCALE}px`, height: `${H * SCALE}px`, left: '0px', top: '0px' });
  OX = Math.round(W / 2);
  OY = Math.round(H / 2 - CONTENT_H / 2 + CONTENT_TOP);
  placeTower();
  buildBackdrop();
  spawnAsh();
  vignette = null;
  puffs.length = 0;
}
window.addEventListener('resize', layout);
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

function renderTower() {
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

// ---------- factory status ----------
function statusOf(f) {
  if (f.needsKayden) return { key: 'waiting', label: 'Waiting for you' };
  if (f.working) return { key: 'working', label: 'Working' };
  if (f.stage === 'live') return { key: 'idle', label: 'Idle' };
  if (f.stage === 'started') return { key: 'started', label: 'Being built' };
  return { key: 'planned', label: 'Not built yet' };
}

// ---------- the sidebar: one panel for the Tower and every factory ----------
// view: 'tower' or a factory id. pinned: stays open until ✕ (or Esc).
let view = 'tower';
let pinned = false;
let closeTimer = null;
const titleEl = document.getElementById('panel-title');
const eyebrowEl = document.getElementById('panel-eyebrow');
const tabsEl = document.getElementById('tabs');
const pinHint = document.getElementById('pin-hint');

function render() {
  const f = factories.find((x) => x.id === view);
  titleEl.textContent = f ? f.name : 'The Tower';
  eyebrowEl.textContent = f ? `District 1 · Factory ${f.num ?? f.index + 1}` : 'Slop Factory HQ';
  tabsEl.hidden = Boolean(f);
  pinHint.hidden = pinned;
  factories.forEach((x) => (x.selected = panel.classList.contains('open') && x.id === view));
  if (f) renderFactory(f);
  else renderTower();
}

function renderFactory(f) {
  content.replaceChildren();
  if (loadError) content.append(h('p', { class: 'error' }, `Couldn't load the Tower's data: ${loadError}`));
  const st = statusOf(f);
  const order = factories.slice().sort((a, b) => a.index - b.index);
  const prev = order[f.index - 1], next = order[f.index + 1];
  content.append(
    h('section', {},
      h('p', { class: `status-line ${st.key}` }, h('span', { class: 'dot' }), st.label),
      h('p', { class: 'summary' }, f.job ?? ''),
    ),
    h('section', {},
      h('h2', {}, 'What it does'),
      h('p', {}, f.about ?? 'No details yet.'),
      f.hands ? h('p', { class: 'meta' }, f.hands) : null,
    ),
  );
  if (f.id === 'idea') {
    const note = state?.note;
    const n = state?.pending?.length ?? 0;
    content.append(h('section', {},
      h('h2', {}, 'Right now'),
      h('dl', {},
        h('dt', {}, 'Daily scan'), h('dd', {}, 'Every day at 5pm'),
        h('dt', {}, 'Briefs'), h('dd', {}, 'Every Sunday at 5:30pm'),
        h('dt', {}, 'Last note'), h('dd', {}, note ? `${note.note_date} · ${fmt(note.sources?.games_scanned)} games scanned` : 'None yet'),
        h('dt', {}, 'To approve'), h('dd', {}, n ? `${n} brief${n === 1 ? '' : 's'} waiting in the Tower` : 'Nothing waiting'),
      ),
    ));
  }
  content.append(h('section', {},
    h('h2', {}, 'In the chain'),
    h('ul', { class: 'rows' },
      prev ? h('li', {}, h('button', { class: 'linklike', type: 'button', onclick: () => show(prev.id, true) }, `← ${prev.name}`), h('span', { class: 'num' }, ' comes before')) : null,
      next ? h('li', {}, h('button', { class: 'linklike', type: 'button', onclick: () => show(next.id, true) }, `${next.name} →`), h('span', { class: 'num' }, ' comes after')) : null,
    ),
    h('button', { class: 'btn back', type: 'button', onclick: () => show('tower', true) }, 'Open the Tower'),
  ));
}

// When the sidebar is pinned, slide the map left so no factory hides behind it.
// (Never while just peeking: moving the Tower out from under the mouse would close it again.)
let shift = 0;
function applyShift() {
  let want = 0;
  if (pinned && panel.classList.contains('open') && window.innerWidth > 760) {
    const panelLeft = window.innerWidth - panel.offsetWidth;
    const rightmost = Math.max(...factories.map((f) => (f.bounds ? f.bounds.x1 : 0))) * SCALE;
    want = Math.min(0, panelLeft - 24 - rightmost);
  }
  shift = Math.round(want);
  canvas.style.transform = `translateX(${shift}px)`;
  hotspots.style.transform = `translateX(${shift}px)`;
}

function show(which, pin) {
  clearTimeout(closeTimer);
  view = which;
  if (pin) pinned = true;
  const wasOpen = panel.classList.contains('open');
  panel.classList.add('open');
  panel.classList.toggle('peek', !pinned);
  panel.setAttribute('aria-hidden', 'false');
  render();
  applyShift();
  if (pin && !wasOpen) document.getElementById('close').focus({ preventScroll: true });
}
function closePanel() {
  clearTimeout(closeTimer);
  pinned = false;
  panel.classList.remove('open', 'peek');
  panel.setAttribute('aria-hidden', 'true');
  factories.forEach((x) => (x.selected = false));
  applyShift();
}
function closeSoon() {
  if (pinned) return;
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => { if (!pinned && !panel.matches(':hover')) closePanel(); }, 350);
}
const openPanel = () => show('tower', true);

// ---------- hover labels and hotspots ----------
function showTip(target, title, lines, statusKey) {
  tip.replaceChildren(
    h('strong', {}, title),
    ...lines.map((l, i) => h('span', { class: i === lines.length - 1 && statusKey ? `tip-status ${statusKey}` : 'tip-line' }, l)),
  );
  tip.hidden = false;
  tip.dataset.for = target;
  positionTip();
}
function hideTip(target) {
  if (!target || tip.dataset.for === target) tip.hidden = true;
}
function positionTip() {
  if (tip.hidden) return;
  const b = tip.dataset.for === 'tower' ? TOWER.bounds : factories.find((f) => f.id === tip.dataset.for)?.bounds;
  if (!b) return;
  const cx = ((b.x0 + b.x1) / 2) * SCALE + shift;
  const top = b.y0 * SCALE;
  const w = tip.offsetWidth, hgt = tip.offsetHeight;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, cx - w / 2));
  const y = top - hgt - 10 < 8 ? b.y1 * SCALE + 10 : top - hgt - 10;
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(y)}px`;
}

function makeHotspot(id, label) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'hotspot';
  el.setAttribute('aria-label', label);
  el.dataset.id = id;
  hotspots.append(el);
  return el;
}
const towerSpot = makeHotspot('tower', 'The Tower');
towerSpot.id = 'tower-hit';
const towerEnter = () => {
  TOWER.hover = true;
  showTip('tower', 'The Tower', [pinned ? 'Your approvals and the daily brief' : 'Click to keep it open']);
  if (!pinned) show('tower', false);
  else if (view !== 'tower') { /* pinned on a factory: don't swap the view on a hover */ }
};
const towerLeave = () => { TOWER.hover = false; hideTip('tower'); closeSoon(); };
towerSpot.addEventListener('focus', () => { TOWER.hover = true; showTip('tower', 'The Tower', ['Press Enter to open']); });
towerSpot.addEventListener('blur', () => { TOWER.hover = false; hideTip('tower'); });
towerSpot.addEventListener('click', () => show('tower', true));

for (const f of factories) {
  f.spot = makeHotspot(f.id, f.name);
  const enter = () => {
    f.hover = true;
    const st = statusOf(f);
    showTip(f.id, `${f.num ?? f.index + 1}. ${f.name}`, [f.job ?? '', st.label], st.key);
  };
  const leave = () => { f.hover = false; hideTip(f.id); };
  f.enter = enter;
  f.leave = leave;
  f.spot.addEventListener('focus', enter);
  f.spot.addEventListener('blur', leave);
  f.spot.addEventListener('click', () => { hideTip(f.id); show(f.id, true); });
}

// Mouse: test the real shapes (front-most first), so neighbours never steal each other's clicks.
// The hotspot buttons stay for keyboard users (Tab to them, Enter to open).
function inPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inRect = (px, py, b) => b && px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1;
function towerHit(px, py) {
  const { cx, cy, wallH, rx, ry, towerH, trx } = TOWER;
  if (px >= cx - trx - 5 && px <= cx + trx + 5 && py >= cy - towerH - 18 && py <= cy) return true;
  const dx = (px - cx) / rx, dy = (py - (cy - wallH / 2)) / (ry + wallH / 2);
  return dx * dx + dy * dy <= 1;
}
function pick(px, py) {
  const candidates = [
    ...factories.map((f) => ({ id: f.id, depth: f.x + f.y + f.w + f.d, hit: () => (f.shape && inPoly(px, py, f.shape)) || inRect(px, py, f.chim) })),
    { id: 'tower', depth: CENTER * 2 + 3, hit: () => towerHit(px, py) },
  ].sort((a, b) => b.depth - a.depth);
  return candidates.find((c) => c.hit())?.id ?? null;
}
let hovered = null;
function setHovered(id) {
  if (id === hovered) return;
  if (hovered === 'tower') towerLeave();
  else if (hovered) factories.find((f) => f.id === hovered)?.leave();
  hovered = id;
  if (id === 'tower') towerEnter();
  else if (id) factories.find((f) => f.id === id)?.enter();
  canvas.classList.toggle('pointer', Boolean(id));
}
canvas.addEventListener('mousemove', (e) => setHovered(pick((e.clientX - shift) / SCALE, e.clientY / SCALE)));
canvas.addEventListener('mouseleave', () => setHovered(null));
canvas.addEventListener('click', (e) => {
  const id = pick((e.clientX - shift) / SCALE, e.clientY / SCALE);
  if (!id) return;
  hideTip(id);
  show(id, true);
});

function placeHotspots() {
  const place = (el, b, z) => {
    if (!b) return;
    el.style.left = `${Math.round(b.x0 * SCALE)}px`;
    el.style.top = `${Math.round(b.y0 * SCALE)}px`;
    el.style.width = `${Math.round((b.x1 - b.x0) * SCALE)}px`;
    el.style.height = `${Math.round((b.y1 - b.y0) * SCALE)}px`;
    el.style.zIndex = String(z);
  };
  place(towerSpot, TOWER.bounds, CENTER * 2 + 3);
  for (const f of factories) place(f.spot, f.bounds, Math.round((f.x + f.y + f.w + f.d) * 2));
  positionTip();
}

panel.addEventListener('mouseenter', () => clearTimeout(closeTimer));
panel.addEventListener('mouseleave', closeSoon);
pinHint.addEventListener('click', () => { pinned = true; panel.classList.remove('peek'); render(); applyShift(); });
window.addEventListener('resize', () => applyShift());
document.getElementById('close').addEventListener('click', closePanel);
document.getElementById('logout').addEventListener('click', async () => {
  await fetch('/logout', { method: 'POST', headers: { 'x-tower': '1' } }).catch(() => {});
  window.location.assign('/login');
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('open')) closePanel(); });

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
  for (const f of factories) {
    const info = byId.get(f.id) ?? {};
    Object.assign(f, {
      name: info.name ?? f.name, num: info.num, job: info.job, about: info.about, hands: info.hands, stage: info.stage,
      working: Boolean(info.working),
      needsKayden: f.id === 'idea' && (state?.pending?.length ?? 0) > 0,
    });
    f.spot.setAttribute('aria-label', `${f.name}: ${statusOf(f).label}`);
  }
  const n = state?.pending?.length ?? 0;
  badge.hidden = n === 0;
  badge.textContent = String(n);
  if (panel.classList.contains('open')) render();
}

layout();
load();
setInterval(load, 60_000);
requestAnimationFrame(frame);

// For automated checks: lets a test open the panel and read state.
window.__tower = { openPanel, closePanel, show, load, get state() { return state; }, get pinned() { return pinned; }, factories, TOWER, get scale() { return SCALE; } };
