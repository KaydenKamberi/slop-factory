// The instructions Claude Code follows when it writes the weekly briefs.
// Tune these after checkpoint 9 (Kayden's review of the first briefs).

import { UI_ACCENTS } from './validate.js';

export function briefPrompt(context, previousErrors = []) {
  const fix = previousErrors.length
    ? `\n\nYour last draft failed these checks. Fix every one:\n- ${previousErrors.join('\n- ')}\n`
    : '';
  return `You are the manager of the idea factory in Slop Factory HQ (District 1: simple simulator-style Roblox games).
Write this week's game briefs from the trend data below. Kayden approves each brief at the Tower before it is built.

Rules:
- Write ${context.rules.min_briefs} to ${context.rules.max_briefs} briefs.
- Each brief: title, theme, core_loop (ONE line), twist (the one new idea), templates, complexity, evidence, ui_theme.
- ui_theme dresses the game in the house UI style (pixel-art icons, textured buttons, framed shops; see the roblox-ui-style skill):
  shop_title (the framed shop's name in CAPITALS, e.g. "CRYSTAL SHOP"), mascot (an ORIGINAL character that fits the theme, described in a few words),
  decoration (the objects that hang from and spill over the shop's corners), accent (one of: ${UI_ACCENTS.join(', ')}).
- templates: only names from "templates" below. Every game already gets: ${context.always_included.join(', ')}.
- complexity: Low = existing templates cover nearly everything; Medium = one mechanic needs real new code; High = several new systems.${
    context.rules.low_only ? `\n- IMPORTANT: only ${context.rules.games_built_so_far} games built so far, so EVERY brief must be Low.` : ''
  }
- evidence: at least 2 items, each {"universeId": <id from the data> OR "mechanic": "<name from the data>", "claim": "<what the data shows, with the real number>"}.
  At least one item per brief must point at a real game. Use numbers exactly as they appear in the data. "This is popular" is not evidence.
- Original creatures, characters and names only. Never reuse a real game's name or anyone else's characters or brands.
- Keep it simple and fun: Roblox ranks retention above monetization, so the core loop must be fun on its own.
- Prefer mechanics that are rising across several games, not one lucky spike.

Reply with ONLY this JSON, no other text:
{"briefs":[{"title":"","theme":"","core_loop":"","twist":"","templates":[],"complexity":"Low","evidence":[{"universeId":0,"claim":""},{"mechanic":"","claim":""}],"ui_theme":{"shop_title":"","mascot":"","decoration":"","accent":"blue"}}]}${fix}

This week's data:
${JSON.stringify(context, null, 1)}
`;
}
