// npm run icons            -> writes every icon to assets/icons/ as PNG (8x) and SVG
// npm run icons -- coin gem -> only those icons
// npm run icons -- --scale=4
// Upload the PNGs to Roblox as Images (the publish factory does this with the
// Open Cloud key), then put the asset ids in depot/ui-kit/UIStyle.luau -> Icons.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ICONS, toSvg } from '../ui-kit/icons.js';
import { iconToPng, checkerPng } from '../ui-kit/png.js';

const args = process.argv.slice(2);
const scale = Number(args.find((a) => a.startsWith('--scale='))?.split('=')[1] ?? 8);
const names = args.filter((a) => !a.startsWith('--'));
const unknown = names.filter((n) => !ICONS[n]);
if (unknown.length) {
  console.error(`Unknown icon(s): ${unknown.join(', ')}\nKnown: ${Object.keys(ICONS).join(', ')}`);
  process.exit(1);
}
const out = join(process.cwd(), 'assets', 'icons');
mkdirSync(out, { recursive: true });
for (const name of names.length ? names : Object.keys(ICONS)) {
  writeFileSync(join(out, `${name}.png`), iconToPng(ICONS[name], scale));
  writeFileSync(join(out, `${name}.svg`), toSvg(ICONS[name]));
  console.log(`✅ ${name} (${ICONS[name].width * scale}×${ICONS[name].height * scale})`);
}
if (!names.length) {
  writeFileSync(join(out, 'checker.png'), checkerPng());
  console.log('✅ checker (button texture)');
}
console.log(`Saved to ${out}`);
