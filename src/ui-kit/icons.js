// Pixel-art icon kit for the house Roblox UI style (see .claude/skills/roblox-ui-style).
// Each icon is a small grid of letters. render() adds the dark outline and the
// light-top / dark-bottom shading automatically, so new icons only need the fill.
//
// To add an icon: draw its grid with one letter per colour, give a palette, and list
// which letters get shading in `ramps` as { letter: [highlight, shadow] }.

export const OUTLINE = '#1B1633';

const grid = (rows) => {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, '.').split(''));
};
const blank = (w, h) => Array.from({ length: h }, () => Array(w).fill('.'));
const paint = (g, ox, oy, rows) => rows.forEach((r, y) => [...r].forEach((c, x) => {
  if (c !== '.' && g[oy + y] && g[oy + y][ox + x] !== undefined) g[oy + y][ox + x] = c;
}));
const circle = (g, cx, cy, r, c) => g.forEach((row, y) => row.forEach((_, x) => {
  if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) g[y][x] = c;
}));

/** Grid -> { width, height, pixels } where pixels[y][x] is a hex colour or null. */
export function render(g, palette, ramps = {}, outline = true) {
  const H = g.length + 2;
  const W = g[0].length + 2;
  const G = [Array(W).fill('.'), ...g.map((r) => ['.', ...r, '.']), Array(W).fill('.')];
  const filled = (y, x) => y >= 0 && y < H && x >= 0 && x < W && G[y][x] !== '.';
  const pixels = G.map((row, y) => row.map((c, x) => {
    if (c === '.') {
      if (!outline) return null;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dy || dx) && filled(y + dy, x + dx)) return OUTLINE;
      }
      return null;
    }
    let col = palette[c];
    if (!col) throw new Error(`No colour for "${c}"`);
    if (ramps[c]) {
      if (!filled(y + 1, x) || !filled(y, x + 1)) col = ramps[c][1];
      if (!filled(y - 1, x) || !filled(y, x - 1)) col = ramps[c][0];
    }
    return col;
  }));
  return { width: W, height: H, pixels };
}

const I = {};

{
  const g = blank(12, 12);
  circle(g, 6, 6, 6, 'Y');
  g.forEach((row, y) => row.forEach((_, x) => {
    const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
    if (d >= 3.3 && d <= 4.3) g[y][x] = 'O';
  }));
  paint(g, 5, 4, ['WW', 'W.']);
  I.coin = render(g, { Y: '#FFC928', O: '#E58A00', W: '#FFF6B0' }, { Y: ['#FFE66B', '#F0A000'] });
}

I.gem = render(grid([
  '...GGGGGG...', '..GWGGGGGG..', '.GWGGGGGGGG.', 'GGGGGGGGGGGG', '.GGGGGGGGGG.',
  '..GGGGGGGG..', '...GGGGGG...', '....GGGG....', '.....GG.....',
]), { G: '#38D6FF', W: '#FFFFFF' }, { G: ['#9BF0FF', '#1393E0'] });

I.crate = render(grid([
  'YYYYYYYYYYYYYY', 'YPPPPPPPPPPPPY', 'YPPPPWWWWPPPPY', 'YPPPWWPPWWPPPY', 'YPPPPPPPWWPPPY', 'YYYYYYYWWYYYYY',
  'YPPPPPWWPPPPPY', 'YPPPPPWWPPPPPY', 'YPPPPPPPPPPPPY', 'YPPPPPWWPPPPPY', 'YPPPPPPPPPPPPY', 'YYYYYYYYYYYYYY',
]), { Y: '#FFC928', P: '#8E4DFF', W: '#FFFFFF' }, { P: ['#B98BFF', '#6A2BE0'], Y: ['#FFE66B', '#E59A00'] });

I.potion = render(grid([
  '....CCCC....', '....CCCC....', '.....LL.....', '.....LL.....', '....LLLL....', '..GGGGGGGG..', '.GGGGGGGGGG.',
  '.GWGGGGGGGG.', 'GWWGGGGGGGGG', 'GGGGGGYYGGGG', 'GGGGGYYYYGGG', '.GGGGGYYGGG.', '.GGGGGGGGGG.', '..GGGGGGGG..',
]), { C: '#B56A2E', L: '#D8F4FF', G: '#3BE06A', W: '#E8FFE8', Y: '#FFE14A' },
{ G: ['#8BFF9E', '#14A845'], C: ['#D99050', '#8A4A1A'] });

I.bolt = render(grid([
  '.....YYYY.', '....YYYY..', '...YYYY...', '..YYYY....', '.YYYYYYYY.', 'YYYYYYYYY.',
  '....YYYY..', '...YYYY...', '..YYYY....', '.YYY......', '.YY.......',
]), { Y: '#FFD21A' }, { Y: ['#FFF27A', '#F08A00'] });

const pick = (head, hi, sh) => render(grid([
  '.SSSSS........', 'SSSSSSSS......', 'SS....SSSS....', '.......SSSS...', '......HHSSS...', '.....HH..SSS..',
  '....HH....SS..', '...HH......SS.', '..HH........S.', '.HH...........', 'HH............',
]), { S: head, H: '#A0612C' }, { S: [hi, sh], H: ['#C98A4E', '#6E3E18'] });
I.pick = pick('#B9C6D6', '#E9F0F8', '#7A8AA0');
I.pick_gold = pick('#FFC928', '#FFF27A', '#E08A00');

const drill = (c, hi, sh) => render(grid([
  'CCCCCCC.........', 'CCCCCCCSSSS.....', 'CCCCCCCSsSSSS...', 'HHCCCCCSSsSSSSS.', 'HHCCCCCSSSsSSSSS',
  'HHCCCCCSSsSSSSS.', 'CCCCCCCSsSSSS...', 'CCCCCCCSSSS.....', 'CCCCCCC.........',
]), { C: c, S: '#C9D4E2', s: '#7D8CA3', H: '#4A4F63' }, { C: [hi, sh], S: ['#F2F6FB', '#93A3B8'] });
I.drill_red = drill('#FF4B3E', '#FF9A8A', '#C41F1F');
I.drill_blue = drill('#2E9BFF', '#8FD3FF', '#1460D6');
I.drill_purple = drill('#9B4DFF', '#C99BFF', '#6A1FE0');

I.basket = render(grid([
  '....SSSSSS....', '...S......S...', '..S........S..', 'RRRRRRRRRRRRRR', 'RRRRRRRRRRRRRR',
  '.RrRrRrRrRrRR.', '.RRRRRRRRRRRR.', '..RrRrRrRrRR..', '..RRRRRRRRRR..', '...RRRRRRRR...',
]), { S: '#9AA6B8', R: '#FF3B4E', r: '#B5122A' }, { R: ['#FF8A94', '#C41530'] });

I.gift = render(grid([
  '..YY..YY..', '.Y..YY..Y.', '..YYYYYY..', 'RRRRYYRRRR', 'RRRRYYRRRR',
  '.RRRYYRRR.', '.RRRYYRRR.', '.RRRYYRRR.', '.RRRYYRRR.',
]), { Y: '#FFD21A', R: '#2FBF5A' }, { R: ['#7BEA8F', '#178A3A'], Y: ['#FFF27A', '#E59A00'] });

I.star = render(grid([
  '.....YY.....', '....YYYY....', '....YYYY....', 'YYYYYYYYYYYY', '.YYYYYYYYYY.',
  '..YYYYYYYY..', '...YYYYYY...', '..YYYYYYYY..', '..YYY..YYY..', '.YYY....YYY.',
]), { Y: '#B26BFF' }, { Y: ['#DDB8FF', '#7A2BE6'] });

I.sparkle = render(grid(['...W...', '...W...', '..WWW..', 'WWWWWWW', '..WWW..', '...W...', '...W...']), { W: '#FFFFFF' }, {}, false);
I.sparkle_gold = render(grid(['...W...', '..WWW..', 'WWWWWWW', '..WWW..', '...W...']), { W: '#FFE14A' }, {}, false);

I.backpack = render(grid([
  '...BBBB...', '..B....B..', '.BBBBBBBB.', 'BBBBBBBBBB', 'BBYYYYYYBB',
  'BBYBBBBYBB', 'BBYYYYYYBB', 'BBBBBBBBBB', '.BBBBBBBB.',
]), { B: '#FF8A1E', Y: '#FFD95A' }, { B: ['#FFBF6B', '#D45F00'] });

I.arrow = render(grid(['.....AA...', '.....AAA..', 'AAAAAAAAA.', 'AAAAAAAAAA', 'AAAAAAAAA.', '.....AAA..', '.....AA...']),
  { A: '#FFC928' }, { A: ['#FFE66B', '#E08A00'] });

I.lantern = render(grid(['..SS..', '.SSSS.', 'YYYYYY', 'YWYYYY', 'YYYYYY', '.YYYY.', '..SS..']),
  { S: '#4A4F63', Y: '#FFC928', W: '#FFF6B0' }, { Y: ['#FFE66B', '#E08A00'] });

const crystal = (c, hi, sh) => render(grid([
  '....C.....', '...CCC....', '...CCC..C.', '..CCCCC.CC', 'C.CCCCCCCC', 'CCCCCCCCCC', 'CCCCCCCCCC',
]), { C: c }, { C: [hi, sh] });
I.crystal_cyan = crystal('#38D6FF', '#A6F3FF', '#1393E0');
I.crystal_purple = crystal('#A35CFF', '#D6B3FF', '#6A1FE0');
I.crystal_yellow = crystal('#FFC928', '#FFF27A', '#E08A00');

/** Round "blob" pets: same face, different body colour and ears. Easy to extend. */
const PETS = {
  pup: { body: '#B9C2D0', ramp: ['#E6EBF2', '#8792A6'], ear: '#8A5A35' },
  bat: { body: '#9B5BFF', ramp: ['#C9A2FF', '#6A2BE0'], ear: '#7A3BE0' },
  golem: { body: '#FFC928', ramp: ['#FFE66B', '#E08A00'], ear: '#FFC928' },
  dragon: { body: '#38D6FF', ramp: ['#A6F3FF', '#1393E0'], ear: '#2FB8E8' },
};
export function pet(kind, body, ramp, ear) {
  const p = PETS[kind] ?? PETS.pup;
  body ??= p.body; ramp ??= p.ramp; ear ??= p.ear;
  const g = blank(16, 16);
  if (kind === 'pup') { paint(g, 1, 4, ['EE', 'EEE', 'EEE', 'EE']); paint(g, 13, 4, ['.EE', 'EEE', 'EEE', '.EE']); }
  if (kind === 'bat') {
    paint(g, 0, 5, ['EE', 'EEE', 'EEEE', 'EEE']); paint(g, 12, 5, ['..EE', '.EEE', 'EEEE', '.EEE']);
    paint(g, 4, 2, ['E', 'EE']); paint(g, 11, 2, ['EE', 'E']);
  }
  if (kind === 'dragon') {
    paint(g, 4, 1, ['H', 'HH']); paint(g, 11, 1, ['.H', 'HH']);
    paint(g, 0, 6, ['EE', 'EEE', 'EE']); paint(g, 13, 6, ['.EE', 'EEE', '.EE']);
  }
  if (kind === 'golem') {
    for (let y = 3; y < 15; y++) for (let x = 3; x < 13; x++) g[y][x] = 'B';
    paint(g, 1, 8, ['BB', 'BB', 'BB']); paint(g, 13, 8, ['BB', 'BB', 'BB']);
  } else circle(g, 8, 9, 6, 'B');
  paint(g, 5, 7, ['KK..KK', 'KW..KW']);
  paint(g, 4, 10, ['c......c']);
  if (kind === 'golem') { paint(g, 7, 4, ['GG']); paint(g, 4, 12, ['b....b.b']); paint(g, 10, 5, ['b']); }
  if (kind === 'bat') paint(g, 7, 11, ['W.W']);
  return render(g, { B: body, K: OUTLINE, W: '#FFFFFF', c: '#FF8FB0', E: ear, H: '#FFE14A', G: '#38D6FF', b: '#D98A00' }, { B: ramp });
}
for (const k of Object.keys(PETS)) I[`pet_${k}`] = pet(k);

{
  const g = blank(22, 20);
  circle(g, 11, 12, 9, 'B');
  for (let y = 0; y < 7; y++) for (let x = 0; x < 22; x++) {
    if ((x + 0.5 - 11) ** 2 + (y + 0.5 - 8) ** 2 <= 7.5 ** 2) g[y][x] = 'H';
  }
  paint(g, 2, 7, ['HHHHHHHHHHHHHHHHHH']);
  paint(g, 9, 1, ['LLLL', 'LWLL', 'LLLL']);
  paint(g, 6, 10, ['KK.......KK', 'KW.......KW']);
  paint(g, 9, 13, ['NNNN', '.NN.']);
  paint(g, 4, 14, ['cc']); paint(g, 16, 14, ['cc']);
  paint(g, 2, 17, ['PPPP', 'PPPP', 'PPPP']); paint(g, 16, 17, ['PPPP', 'PPPP', 'PPPP']);
  I.mascot_mole = render(g, { B: '#9A6A44', H: '#FFC928', L: '#FFF6B0', W: '#FFFFFF', K: OUTLINE, N: '#FF7FA0', c: '#E9A07A', P: '#F2C7A5' },
    { B: ['#C99470', '#6E4428'], H: ['#FFE66B', '#E08A00'], P: ['#FFE3CF', '#C99470'] });
}

export const ICONS = I;

/** SVG for web previews (crisp at any size). */
export function toSvg(icon, size = icon.width * 8) {
  let body = '';
  icon.pixels.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let n = 1;
      while (x + n < row.length && row[x + n] === c) n++;
      if (c) body += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${c}"/>`;
      x += n;
    }
  });
  const h = Math.round((size * icon.height) / icon.width);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${h}" viewBox="0 0 ${icon.width} ${icon.height}" shape-rendering="crispEdges">${body}</svg>`;
}
