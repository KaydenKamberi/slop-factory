import { pathToFileURL } from 'node:url';

// Checkpoint 4: `npm run tiktok:probe` tests whether TikTok trend data can be read
// automatically, for free, without logging in. It only reads public pages and changes
// nothing. If every probe fails, the daily scan starts with Roblox data only (per the PRD).
const PROBES = [
  {
    name: 'TikTok Creative Center: trending hashtags page',
    url: 'https://ads.tiktok.com/business/creativecenter/inspiration/popular/hashtag/pc/en',
    // The page is usable only if trend data is in the HTML itself, not loaded later by script.
    looksUsable: (text) => /"hashtag_name"|"hashtagName"/.test(text),
  },
  {
    name: 'TikTok tag page: #roblox',
    url: 'https://www.tiktok.com/tag/roblox',
    looksUsable: (text) => /"videoCount"|"viewCount"/.test(text),
  },
];

export async function runProbes({ fetchFn = fetch } = {}) {
  const results = [];
  for (const p of PROBES) {
    try {
      const res = await fetchFn(p.url, {
        headers: { 'user-agent': 'Mozilla/5.0 (slop-factory trend probe)', accept: 'text/html' },
      });
      const text = await res.text();
      const usable = res.ok && p.looksUsable(text);
      results.push({ name: p.name, status: res.status, usable, bytes: text.length });
    } catch (err) {
      results.push({ name: p.name, status: null, usable: false, error: err.message });
    }
  }
  return { results, anyUsable: results.some((r) => r.usable) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { results, anyUsable } = await runProbes();
  for (const r of results) {
    const how = r.error ? `error: ${r.error}` : `HTTP ${r.status}, ${r.bytes} bytes`;
    console.log(`${r.usable ? '✅' : '❌'} ${r.name} (${how})`);
  }
  console.log(
    anyUsable
      ? '\nTikTok data looks readable. Claude can add it to the daily scan.'
      : '\nTikTok data is not readable automatically. The daily scan starts with Roblox data only.'
  );
}
