import 'dotenv/config';

/** Reads required settings from .env and explains clearly what's missing. */
export function loadEnv() {
  const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY'].filter((k) => !process.env[k]);
  if (missing.length) {
    throw new Error(
      `Missing ${missing.join(' and ')} in .env. Copy .env.example to .env and fill in ` +
        'the values from Supabase (Project Settings > API).'
    );
  }
  if (process.env.ANTHROPIC_API_KEY) {
    console.warn(
      'Warning: ANTHROPIC_API_KEY is set. Claude Code will bill the API instead of your Pro plan. ' +
        'Remove it unless you mean to.'
    );
  }
  return {
    supabaseUrl: process.env.SUPABASE_URL.trim(),
    supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY.trim(),
  };
}
