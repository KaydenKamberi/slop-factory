// The template depot's starter seed (from the PRD). Briefs may only list templates
// from here. When the depot builds a new template, add it here with its version.
export const DEPOT_TEMPLATES = {
  leaderstats: 'Player stats board (currency, rebirths) using the game\'s own currency name',
  'click-to-gain': 'Click or tap to earn currency, with upgrades that raise the rate',
  'basic-shop': 'Buy upgrades and items with in-game currency',
  rebirths: 'Reset progress for a permanent multiplier',
  'save-system': 'Auto-save, save on leave, retries, UpdateAsync so servers never overwrite each other',
  monetization: 'Game passes (2x currency, auto-click, VIP) and developer products (currency packs, boosts)',
  'shop-module': 'Polished Robux shop: cheap first item, top-up flow, duplicate-safe payments, purchases visible in the world',
};

export const TEMPLATE_NAMES = Object.keys(DEPOT_TEMPLATES);

/** Every game ships with these, so briefs don't need to justify them. */
export const ALWAYS_INCLUDED = ['leaderstats', 'save-system', 'monetization', 'shop-module'];
