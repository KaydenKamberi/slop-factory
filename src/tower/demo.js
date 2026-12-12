// Made-up sample data so the Tower can be tried without Supabase: `npm run tower -- --demo`.
// All names are invented.
const game = (universeId, name, genre, playing, extra = {}) => ({
  universeId, name, genre, playing, mechanics: [], url: `https://www.roblox.com/games/${universeId}`, evidence: [], ...extra,
});

export function demoSeed() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    working: ['idea'],
    note: {
      note_date: today,
      summary: '3 games rising, led by Reef Rod Rush (+167% to 2,400 playing). 1 falling. Spreading: fishing (2 rising), pets (1 rising). Biggest game overall: Giant Hangout World (Roleplay, 150,000 playing). Roblox data only.',
      top_games: [
        game(101, 'Giant Hangout World', 'Roleplay', 150000),
        game(102, 'Big Battle Arena', 'Fighting', 80000),
        game(103, 'Seed Patch Sim', 'Simulation', 42000),
        game(104, 'Lava Run Obby', 'Obby & Platformer', 21000),
        game(105, 'Ore Digger Tycoon', 'Tycoon', 9000),
      ],
      rising_games: [
        game(1, 'Reef Rod Rush', 'Simulation', 2400, { mechanics: ['fishing', 'simulator'], change: 1.667, evidence: ['Players 900 → 2,400 (+167%) in 24h', 'Up 3 scans in a row', "On Roblox's Up-and-Coming chart"] }),
        game(2, 'Lake Lure Frenzy', 'Simulation', 3500, { mechanics: ['fishing'], evidence: ['New on the charts with 3,500 playing'] }),
        game(3, 'Critter Hatch', 'Simulation', 1600, { mechanics: ['pets'], change: 0.33, evidence: ['Players 1,200 → 1,600 (+33%) in 24h'] }),
      ],
      mechanics: [
        { mechanic: 'fishing', gameCount: 4, change: 1, risingCount: 2, examples: ['Lake Lure Frenzy', 'Reef Rod Rush'] },
        { mechanic: 'pets', gameCount: 6, change: 0, risingCount: 1, examples: ['Critter Hatch'] },
        { mechanic: 'tycoon', gameCount: 5, change: -1, risingCount: 0, examples: ['Ore Digger Tycoon'] },
        { mechanic: 'obby', gameCount: 7, change: 0, risingCount: 0, examples: ['Lava Run Obby'] },
      ],
      sources: { roblox: true, tiktok: false, games_scanned: 312, falling_count: 1 },
    },
    briefs: [
      {
        id: 'demo-1', week_of: today, status: 'pending', complexity: 'Low',
        title: 'Glowfish Lab', theme: 'Glowing deep-sea creatures in an abandoned underwater lab',
        core_loop: 'Cast, reel in glowing fish, sell them, buy a stronger rod',
        twist: 'Fish mutate into rarer colours the longer they sit in your tank',
        templates: ['click-to-gain', 'basic-shop', 'rebirths'],
        ui_theme: { shop_title: 'GLOWFISH SHOP', mascot: 'a lantern fish in a diving helmet', decoration: 'coral and bubbles', accent: 'cyan' },
        evidence: [
          { claim: 'Reef Rod Rush rose 3 days in a row, up 167% at its best', game: 'Reef Rod Rush', url: 'https://www.roblox.com/games/1' },
          { claim: 'Fishing had 2 rising games today', mechanic: 'fishing' },
        ],
      },
      {
        id: 'demo-2', week_of: today, status: 'pending', complexity: 'Low',
        title: 'Moss Pet Pond', theme: 'Tiny moss creatures that hatch from pond stones',
        core_loop: 'Collect pond stones, hatch moss pets, pets gather more stones',
        twist: 'Pets grow flowers on their backs that boost nearby pets',
        templates: ['click-to-gain', 'basic-shop', 'rebirths'],
        ui_theme: { shop_title: 'POND SHOP', mascot: 'a frog gardener with a leaf hat', decoration: 'lily pads and pebbles', accent: 'green' },
        evidence: [
          { claim: 'Critter Hatch up 33% to 1,600 playing', game: 'Critter Hatch', url: 'https://www.roblox.com/games/3' },
          { claim: 'Pets on 6 charted games', mechanic: 'pets' },
        ],
      },
    ],
    report: {
      week_of: today,
      summary: 'Week sample. Mechanics with the most rising games: fishing, pets.',
      big_games: [
        { name: 'Giant Hangout World', genre: 'Roleplay', avgPlaying: 148000 },
        { name: 'Big Battle Arena', genre: 'Fighting', avgPlaying: 79000 },
        { name: 'Seed Patch Sim', genre: 'Simulation', avgPlaying: 40500 },
      ],
    },
  };
}
