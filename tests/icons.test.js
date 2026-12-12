// UI kit (offline): pixel icons render with an outline and export as valid PNG/SVG.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { ICONS, OUTLINE, render, toSvg } from '../src/ui-kit/icons.js';
import { iconToPng, checkerPng } from '../src/ui-kit/png.js';

test('every icon has a dark outline around its pixels', () => {
  for (const [name, icon] of Object.entries(ICONS)) {
    const flat = icon.pixels.flat();
    assert.ok(flat.some((c) => c && c !== OUTLINE), `${name} has colour`);
    if (!name.startsWith('sparkle')) assert.ok(flat.includes(OUTLINE), `${name} is outlined`);
    assert.equal(icon.pixels.length, icon.height);
    assert.ok(icon.pixels.every((r) => r.length === icon.width), `${name} rows are even`);
  }
});

test('render adds a 1-pixel outline and shades top and bottom', () => {
  const icon = render([['A', 'A'], ['A', 'A']], { A: '#888888' }, { A: ['#FFFFFF', '#000000'] });
  assert.equal(icon.width, 4);
  assert.equal(icon.pixels[0][0], OUTLINE, 'outline in the corner');
  assert.equal(icon.pixels[1][1], '#FFFFFF', 'top-left is highlight');
  assert.equal(icon.pixels[2][2], '#000000', 'bottom-right is shadow');
});

test('PNG export is a real, crisp, transparent PNG', () => {
  const icon = ICONS.coin;
  const png = iconToPng(icon, 8);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), icon.width * 8);
  assert.equal(png.readUInt32BE(20), icon.height * 8);
  const idatLen = png.readUInt32BE(33);
  const raw = inflateSync(png.subarray(41, 41 + idatLen));
  assert.equal(raw.length, (icon.width * 8 * 4 + 1) * icon.height * 8);
  assert.equal(raw[1 + 3], 0, 'corner pixel is transparent');
  assert.ok(checkerPng().length > 50);
});

test('SVG export keeps pixels sharp', () => {
  const svg = toSvg(ICONS.gem, 64);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /width="64"/);
});
