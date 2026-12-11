// Tags each game with the core mechanics it seems to use, from its name, description
// and genre. Simple keyword rules: cheap, predictable, and easy to tune after Kayden's
// review at checkpoint 7. Add or edit patterns here; tests cover the tricky ones.

export const MECHANICS = {
  fishing: [/\bfish(es|ing|er)?\b/i, /\bfishing rod\b/i, /\bcatch(ing)? fish\b/i],
  clicking: [/\bclick(er|ing|s)?\b/i, /\btap(per|ping)?\b/i],
  pets: [/\bpets?\b/i, /\bhatch(ing)?\b/i, /\beggs?\b/i],
  merging: [/\bmerg(e|ing)\b/i],
  obby: [/\bobby\b/i, /\bobbies\b/i, /\bparkour\b/i, /\btower of\b/i],
  tycoon: [/\btycoon\b/i],
  rebirths: [/\brebirths?\b/i],
  gardening: [/\bgarden(ing)?\b/i, /\bgrow\b/i, /\bseeds?\b/i, /\bfarm(ing)?\b/i, /\bharvest\b/i],
  mining: [/\bmin(e|ing)\b/i, /\bdig(ging)?\b/i, /\bores?\b/i],
  lifting: [/\blift(ing)?\b/i, /\bmuscles?\b/i, /\bstrength\b/i, /\bgym\b/i],
  rng: [/\brng\b/i, /\bauras?\b/i, /\broll(s|ing)?\b/i, /\bluck\b/i],
  'tower defense': [/\btower defen[cs]e\b/i, /\bTD\b/],
  racing: [/\brac(e|es|ing)\b/i, /\bspeed\b/i],
  stealing: [/\bsteal(ing)?\b/i, /\brob(bing)?\b/i],
  survival: [/\bsurviv(e|al)\b/i, /\bnights?\b/i],
  horror: [/\bhorror\b/i, /\bscary\b/i, /\bmonsters?\b/i],
  roleplay: [/\broleplay\b/i, /\bRP\b/, /\blife\b/i, /\bcity\b/i],
  fighting: [/\bbattlegrounds?\b/i, /\bfight(ing)?\b/i, /\bpvp\b/i, /\bcombat\b/i],
  simulator: [/\bsimulator\b/i, /\bsim\b/i],
  idle: [/\bidle\b/i, /\bafk\b/i],
  cooking: [/\bcook(ing)?\b/i, /\brestaurant\b/i, /\bbak(e|ery|ing)\b/i],
};

/** Returns the sorted list of mechanics a game matches. */
export function tagMechanics(game) {
  // Name counts fully; only the first 400 characters of the description, so long
  // keyword-stuffed descriptions don't tag every game with everything.
  const text = `${game.name ?? ''}\n${(game.description ?? '').slice(0, 400)}`;
  const tags = [];
  for (const [mechanic, patterns] of Object.entries(MECHANICS)) {
    if (patterns.some((p) => p.test(text))) tags.push(mechanic);
  }
  if (/simulat/i.test(game.genre ?? '') && !tags.includes('simulator')) tags.push('simulator');
  return tags.sort();
}

/** A friendly genre label: Roblox's own genre if it has one, otherwise our best guess. */
export function genreOf(game) {
  const g = (game.genre ?? '').trim();
  if (g && !/^all$/i.test(g)) return g;
  const tags = tagMechanics(game);
  if (tags.includes('obby')) return 'Obby & Platformer';
  if (tags.includes('tycoon')) return 'Tycoon';
  if (tags.includes('horror')) return 'Horror';
  if (tags.includes('roleplay')) return 'Roleplay';
  if (tags.includes('simulator') || tags.includes('clicking')) return 'Simulation';
  return 'Unknown';
}
