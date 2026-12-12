---
name: roblox-ui-style
description: The house UI style for every Slop Factory Roblox game (District 1). Use whenever you design, build, review or theme any in-game UI, including the HUD, shops, gamepass cards, crate/egg openings, reward popups, top-up prompts, buttons, icons, or a brief's ui_theme.
---

# Slop Factory Roblox UI style

Every District 1 game uses this look. It was copied from top simulator games Kayden picked
(Dec 11, 2026). Only the per-game theme changes: the shop name, mascot, corner decorations
and accent colours come from the brief's `ui_theme`. The rules below don't change.

Look at the mockups before building anything: `docs/ui-style/mockups/` (`.png` stills,
`.gif` clips showing the motion). Live canvas: https://claude.ai/artifact/WfD3qWDfzBnEMFQANgFz47

## The kit (use these, don't re-invent them)

| File | What it is |
|---|---|
| `depot/ui-kit/UIStyle.luau` | Colours, sizes, fonts, icon ids, and helpers: `block()`, `text()`, `icon()`, `bob()`, `pulse()`, `wiggle()`, `spin()`, `glint()` |
| `src/ui-kit/icons.js` | Pixel-art icon definitions (coin, gem, crate, potion, bolt, tools, pets, mascot…) |
| `npm run icons` | Writes every icon to `assets/icons/` as PNG (8x, crisp) + SVG, plus `checker.png` |
| `docs/ui-style/mockups/` | The 5 reference screens |

GitHub + Rojo own all scripts: build UI in Luau with `UIStyle.luau`. Use the Studio MCP
only for layout tweaks and playtesting.

## Look

1. **Pixel-art icons only.** Blocky pixels, a 1-pixel dark outline (`#1B1633`), light
   top-left edge and dark bottom-right edge (icons.js adds outline and shading for you).
   Never smooth vector icons, emoji or Roblox default icons.
2. **Textured blocks.** Every button, card, bar and tab is a `UIStyle.block()`:
   - vertical gradient from a swatch (light top → saturated bottom)
   - 3px dark outline (5px on big panels), 7px corners (12px on panels)
   - 2px white inner line at 45% transparency
   - an 8px checker texture over the face (white at ~15%)
   - a solid dark shadow 4px straight down (no blur, no soft shadows)
3. **Text is white with a dark outline.** Labels, prices and names use Fredoka One
   (`UIStyle.LabelFont`). Big headings ("CRYSTAL SHOP", "2X LUCK!", "MYSTERY CRATE") use
   the slanted `UIStyle.TitleFont`, in capitals. Body hints can be dark (`#1B1633`) on light.
4. **Bright and saturated.** Swatches: green (buy/confirm/+), yellow (shop, active tab,
   featured), cyan (shop header, currency), blue, orange, purple (gamepasses, epic),
   red (close, gift), grey (inactive, owned, common), light (panel body, icon wells).
   Give each item card its own colour, so a grid of cards looks like a rainbow.
5. **Everything moves a little.** Icons and pets `bob`, buy buttons `glint`, featured buy
   buttons and "SALE!" badges `pulse`/`wiggle`, sunburst rays `spin`, sparkles twinkle,
   "+1,250" gains float up and fade. Keep motion gentle: 1–3s loops, 6–10px.
6. **Rarity colours:** Common grey, Rare blue, Epic purple, Legendary yellow (+ glint).

## Screens (copy these layouts)

**HUD** (`1-hud`): currency bars top-left (coin, then gem), each with the icon
overlapping the bar's left end and a small green **+** that opens the top-up flow.
Below that, a 2×2 grid of 80px menu buttons: Shop (yellow, glint), Pets, Rebirth, Daily
(red notification dot). Quest bar top-centre (icon, task, "312 / 500", striped fill).
Active boosts top-right as 64px tiles with a timer underneath. Backpack capacity
bottom-left (pulses "FULL!" near the cap). Roblox-style numbered hotbar bottom-centre
(translucent dark slots, white border on the selected one). Paid things are visible in
the world: glowing pads with a floating price sign, a VIP gate, and pets following you.

**Store** (`2-store-tools`): three big tab buttons above the panel (Sell / Upgrades /
Buy; the active one gets a white outline). Panel header in cyan: basket icon, "Store",
then coins, green **+**, red **X**. A 2×2 grid of item cards, each its own colour: name
top-left, coin + price under it, stat bottom-left ("+50 Power"), big icon on the right,
small Buy button bottom-right (grey "Owned" once bought). Category tabs along the
bottom (active green, others grey). A strip of owned items under the panel. Corner
decorations peek over the panel's bottom corners.

**Crates & gamepasses** (`3-crates-and-gamepasses`): a framed shop with a scalloped top
edge, the title plate sitting on the top border, a red X on the top-right corner,
hanging decorations swinging at both top corners, the game's mascot peeking out from
behind decorations at the bottom-left, and decorations spilling over both bottom corners.
Inside:
- Featured row: a big bobbing crate/egg on spinning rays, its name in slanted capitals,
  a dark "Ends in 23:59:12" timer pill, one card per pet with its % odds in a dark
  badge, and three green price buttons: BUY 10 / BUY 5 / BUY 1.
- A ribbon divider: "GAMEPASSES" on a purple plate with gems and lines either side.
- Gamepass cards: icon well on the left, slanted title ("2X SPEED"), short italic
  line ("Run 2x faster!"), green R$ price button and a small red gift button.

**Reward popup** (`4-reward-popup`): dims the screen, huge white sunburst rays spinning
behind, coins/gems/sparkles floating, a giant bobbing icon, slanted title
("2X LUCK!"), a one-line detail, and a pulsing "TAP TO CONTINUE". Use it for every
reward: boosts, crate/egg hatches, daily rewards, unlocks.

**Top-up** (`5-top-up-flow`): if a player can't afford something, show "ALMOST THERE!"
(yellow header), the item and its price, a "You have / Need X more" bar, the smallest
pack that covers the gap, and one green "R$ 25 · Buy & Get It!" button (plus "Not now").
After payment, show "UNLOCKED!" (green header) with the item on spinning rays and an
"Equip Now!" button. The purchase logic is the depot's shop-module; this is only its UI.

## Theming a game (from the brief's `ui_theme`)

The idea factory adds a `ui_theme` to every brief:
`{ "shop_title": "CRYSTAL SHOP", "mascot": "a mole miner in a yellow hard hat", "decoration": "crystal clusters and hanging lanterns", "accent": "blue" }`

- `shop_title` → the title plate on the framed shop.
- `mascot` → a new original pixel character (add it to icons.js, about 22×20 pixels).
- `decoration` → the corner pieces and hanging ornaments (add as icons).
- `accent` → the frame and header swatch. Item cards still use the full rainbow.

Original characters and objects only. Never copy another game's mascot, logo or icons.

## Adding an icon

1. In `src/ui-kit/icons.js`, draw a grid (one letter per colour; `.` is empty), give a
   palette, and list shaded letters in `ramps` as `{ letter: [highlight, shadow] }`.
   Pets: reuse `pet(kind)` and add a new kind with its own ears/colours.
2. `npm run icons -- <name>` and look at `assets/icons/<name>.png`.
3. Upload to Roblox as an Image under the group (publish factory, with
   `ROBLOX_OPEN_CLOUD_KEY` and `ROBLOX_GROUP_ID` from `.env`), then put the id in
   `UIStyle.Icons`. In Roblox, always set `ResampleMode = Pixelated`.

## Checklist before calling UI done

- [ ] Every button/card is a `UIStyle.block`; no flat, unoutlined frames
- [ ] All icons are pixel art from the kit; none are blank (`rbxassetid://0`)
- [ ] Text is white with the dark stroke; titles are slanted capitals
- [ ] Something is gently moving on every screen
- [ ] Touch targets are at least 44px; it fits a phone screen (test with the device emulator)
- [ ] Prices and currency come from the server; the UI only asks
- [ ] Compare side by side with the matching mockup in `docs/ui-style/mockups/`
