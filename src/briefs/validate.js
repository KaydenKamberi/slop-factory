// Checkpoint 8: checks a draft of weekly briefs before anything is saved.
// Every brief needs all required fields and REAL evidence: each evidence item must
// point at a game or mechanic from this week's notes and include a number.
import { TEMPLATE_NAMES } from './depot.js';

const REQUIRED = ['title', 'theme', 'core_loop', 'twist', 'templates', 'complexity', 'evidence', 'ui_theme'];
/** Accent swatches from depot/ui-kit/UIStyle.luau a game's shop frame can use. */
export const UI_ACCENTS = ['green', 'blue', 'yellow', 'orange', 'purple', 'red', 'cyan'];
const UI_FIELDS = ['shop_title', 'mascot', 'decoration', 'accent'];
const COMPLEXITY = ['Low', 'Medium', 'High'];

/** All numbers mentioned in a value (commas ignored), e.g. "2,400 (+167%)" -> ["2400","167"]. */
export function numbersIn(value) {
  return (JSON.stringify(value ?? '').replace(/(\d),(\d)/g, '$1$2').match(/\d+(\.\d+)?/g) ?? []).map((n) => String(Number(n)));
}

/** Numbers a claim about this game may honestly use. */
function knownNumbers(g) {
  const nums = new Set(numbersIn(g));
  if (typeof g.bestChange === 'number') nums.add(String(Math.round(g.bestChange * 100)));
  return nums;
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Pulls the JSON object out of a model reply (handles ```json fences and chatter). */
export function extractJson(text) {
  if (text && typeof text === 'object') return text;
  const s = String(text ?? '');
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : s;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('No JSON object found in the brief writer output.');
  return JSON.parse(body.slice(start, end + 1));
}

/** Returns { ok, errors, briefs } — briefs normalised and ready for the briefs table. */
export function validateBriefs(draft, context) {
  const errors = [];
  const list = Array.isArray(draft?.briefs) ? draft.briefs : null;
  if (!list) return { ok: false, errors: ['Output must be {"briefs": [...]}.'], briefs: [] };

  const { min_briefs: min, max_briefs: max, low_only: lowOnly } = context.rules;
  if (list.length < min || list.length > max) errors.push(`Write ${min} to ${max} briefs (got ${list.length}).`);

  const gameIds = new Map(
    [...context.rising_games, ...context.big_games].map((g) => [Number(g.universeId), g])
  );
  const mechanics = new Set(context.mechanics.map((m) => m.mechanic));
  // Names of real charted games: a brief must not reuse them (original games only).
  const chartedNames = [...gameIds.values()].map((g) => norm(g.name)).filter((n) => n.length >= 6);

  const titles = new Set();
  const briefs = list.map((b, i) => {
    const label = `Brief ${i + 1}${b?.title ? ` ("${b.title}")` : ''}`;
    for (const f of REQUIRED) {
      const v = b?.[f];
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) errors.push(`${label}: missing ${f}.`);
    }
    if (b?.core_loop && (String(b.core_loop).includes('\n') || String(b.core_loop).length > 160)) {
      errors.push(`${label}: core_loop must be one line (under 160 characters).`);
    }
    if (b?.complexity && !COMPLEXITY.includes(b.complexity)) errors.push(`${label}: complexity must be Low, Medium or High.`);
    if (lowOnly && b?.complexity && b.complexity !== 'Low') {
      errors.push(`${label}: the first games must be Low complexity (got ${b.complexity}).`);
    }
    for (const t of b?.templates ?? []) {
      if (!TEMPLATE_NAMES.includes(t)) errors.push(`${label}: "${t}" is not a depot template. Use only: ${TEMPLATE_NAMES.join(', ')}.`);
    }

    if (b?.ui_theme !== undefined && b?.ui_theme !== null && b?.ui_theme !== '') {
      const ui = b.ui_theme;
      if (typeof ui !== 'object' || Array.isArray(ui)) errors.push(`${label}: ui_theme must be an object.`);
      else {
        for (const f of UI_FIELDS) if (!String(ui[f] ?? '').trim()) errors.push(`${label}: ui_theme is missing ${f}.`);
        if (ui.accent && !UI_ACCENTS.includes(ui.accent)) errors.push(`${label}: ui_theme.accent must be one of ${UI_ACCENTS.join(', ')}.`);
        if (ui.shop_title && String(ui.shop_title).length > 24) errors.push(`${label}: ui_theme.shop_title must be 24 characters or fewer.`);
      }
    }

    const t = norm(b?.title);
    if (t && titles.has(t)) errors.push(`${label}: duplicate title.`);
    titles.add(t);
    const own = `${norm(b?.title)} ${norm(b?.theme)} ${norm(b?.ui_theme?.shop_title)} ${norm(b?.ui_theme?.mascot)}`;
    for (const name of chartedNames) {
      if (own.includes(name)) errors.push(`${label}: reuses the name of a real game ("${name}"). Briefs must be original.`);
    }

    const ev = Array.isArray(b?.evidence) ? b.evidence : [];
    let gameRefs = 0;
    if (ev.length && ev.length < 2) errors.push(`${label}: needs at least 2 evidence items.`);
    ev.forEach((e, j) => {
      const where = `${label}, evidence ${j + 1}`;
      if (!e || typeof e !== 'object') return errors.push(`${where}: must be an object.`);
      if (!/\d/.test(e.claim ?? '')) errors.push(`${where}: claim needs a real number (players, % change, days rising).`);
      if (e.universeId !== undefined && e.universeId !== null) {
        const g = gameIds.get(Number(e.universeId));
        if (!g) errors.push(`${where}: game ${e.universeId} is not in this week's notes.`);
        else {
          gameRefs++;
          const known = knownNumbers(g);
          if (/\d/.test(e.claim ?? '') && !numbersIn(e.claim).some((n) => known.has(n))) {
            errors.push(`${where}: the numbers in this claim don't match the data for ${g.name}. Use the real figures.`);
          }
        }
      } else if (e.mechanic) {
        if (!mechanics.has(e.mechanic)) errors.push(`${where}: mechanic "${e.mechanic}" is not in this week's notes.`);
      } else {
        errors.push(`${where}: must reference a universeId or a mechanic from the notes.`);
      }
    });
    if (ev.length && !gameRefs) errors.push(`${label}: at least one evidence item must point at a real game.`);

    return {
      week_of: context.week_of,
      title: String(b?.title ?? '').trim(),
      theme: String(b?.theme ?? '').trim(),
      core_loop: String(b?.core_loop ?? '').trim(),
      twist: String(b?.twist ?? '').trim(),
      templates: [...new Set(b?.templates ?? [])],
      complexity: b?.complexity,
      evidence: ev.map((e) => {
        const g = e?.universeId !== undefined && e?.universeId !== null ? gameIds.get(Number(e.universeId)) : null;
        return {
          claim: e?.claim,
          ...(g ? { universeId: g.universeId, game: g.name, url: g.url } : {}),
          ...(e?.mechanic ? { mechanic: e.mechanic } : {}),
        };
      }),
      ui_theme: Object.fromEntries(UI_FIELDS.map((f) => [f, String(b?.ui_theme?.[f] ?? '').trim()])),
      status: 'pending',
    };
  });

  return { ok: errors.length === 0, errors, briefs };
}
