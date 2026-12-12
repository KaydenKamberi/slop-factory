// Where the Tower gets its data. supabaseStore is the real one; memoryStore powers
// the tests and `npm run tower -- --demo` (no accounts needed).

// District 1's factories, in order. `stage`: live = built and running, started = partly
// built, planned = not built yet. `job` is the one-liner shown when you hover it on the map.
export const FACTORIES = [
  {
    id: 'idea', num: 1, name: 'Idea factory', stage: 'live',
    job: 'Watches Roblox for rising games and writes game ideas for you to approve.',
    about: 'Every day at 5pm it scans the Roblox charts, spots rising games and spreading mechanics, and writes the daily note. Every Sunday at 5:30pm it turns the week of notes into 3–5 game briefs and sends them to the Tower for your approval.',
    hands: 'Approved briefs go to the Template depot and the Build factory.',
  },
  {
    id: 'template_depot', num: 2, name: 'Template depot', stage: 'started',
    job: 'Keeps the ready-made game parts every new game starts from.',
    about: 'Stores the reusable pieces: leaderstats, click-to-gain, the standard shop with top-ups, and the house UI kit. Each new game copies the parts its brief asks for.',
    hands: 'Hands a starter kit to the Build factory.',
  },
  {
    id: 'build', num: 3, name: 'Build factory', stage: 'planned',
    job: 'Turns an approved brief into a playable Roblox game.',
    about: 'Writes the game scripts as files in GitHub (synced with Rojo) and uses Roblox Studio for the map, models and UI layout.',
    hands: 'Sends finished builds to the Art and QA factories.',
  },
  {
    id: 'art', num: 4, name: 'Art factory', stage: 'planned',
    job: 'Builds the models and pixel-art icons for each game.',
    about: 'Builds in-game models from Roblox parts and makes the pixel-art UI icons. You make the game icon and thumbnails in Gemini.',
    hands: 'Hands models and icons back to the build.',
  },
  {
    id: 'qa', num: 5, name: 'QA factory', stage: 'planned',
    job: 'Playtests each game and sends bugs back to be fixed.',
    about: 'Playtests every build and checks that currency, purchases, the shop and rewards all work before anything goes live.',
    hands: 'Passes clean builds to the Publish factory.',
  },
  {
    id: 'publish', num: 6, name: 'Publish factory', stage: 'planned',
    job: 'Puts each game live under Slop Factory Games.',
    about: 'Uploads icons and thumbnails, sets up the game page and publishes under the Slop Factory Games group. Needs the group and its Roblox key first.',
    hands: 'Tells the Analytics factory a new game is live.',
  },
  {
    id: 'analytics', num: 7, name: 'Analytics factory', stage: 'planned',
    job: 'Tracks how each game does after launch.',
    about: 'Follows players, retention and Robux for every live game, and feeds what works back to the Idea factory.',
    hands: 'Feeds results back to the Idea factory.',
  },
];

const DECISIONS = ['approved', 'rejected'];

function decisionError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function validateDecision(body) {
  if (!body || !DECISIONS.includes(body.decision)) throw decisionError('decision must be "approved" or "rejected"');
  const feedback = body.feedback === undefined || body.feedback === null ? null : String(body.feedback).trim().slice(0, 2000);
  return { decision: body.decision, feedback: feedback || null };
}

export function supabaseStore(db) {
  const must = ({ data, error }, what) => {
    if (error) throw new Error(`${what} failed: ${error.message}`);
    return data;
  };
  return {
    async state() {
      const [notes, pending, recent, reports, running] = await Promise.all([
        db.from('daily_notes').select('*').order('note_date', { ascending: false }).limit(1),
        db.from('briefs').select('*').eq('status', 'pending').order('created_at'),
        db.from('briefs').select('*').neq('status', 'pending').order('decided_at', { ascending: false }).limit(10),
        db.from('weekly_reports').select('*').order('week_of', { ascending: false }).limit(1),
        db.from('handoffs').select('stage').eq('status', 'running'),
      ]);
      const busy = new Set(must(running, 'Loading factory status').map((h) => h.stage));
      return {
        note: must(notes, 'Loading the daily note')[0] ?? null,
        pending: must(pending, 'Loading pending briefs'),
        recent: must(recent, 'Loading recent decisions'),
        report: must(reports, 'Loading the weekly report')[0] ?? null,
        factories: FACTORIES.map((f) => ({ ...f, working: busy.has(f.id) })),
      };
    },
    async decide(id, { decision, feedback }) {
      const rows = must(
        await db.from('briefs')
          .update({ status: decision, feedback, decided_at: new Date().toISOString() })
          .eq('id', id).eq('status', 'pending').select(),
        'Saving the decision'
      );
      if (!rows.length) throw decisionError('That brief is not waiting for approval (already decided, or not found).', 409);
      return rows[0];
    },
  };
}

export function memoryStore(seed = {}) {
  const data = {
    note: seed.note ?? null,
    briefs: (seed.briefs ?? []).map((b) => ({ ...b })),
    report: seed.report ?? null,
    working: new Set(seed.working ?? []),
  };
  return {
    data,
    async state() {
      return {
        note: data.note,
        pending: data.briefs.filter((b) => b.status === 'pending'),
        recent: data.briefs.filter((b) => b.status !== 'pending').slice(-10).reverse(),
        report: data.report,
        factories: FACTORIES.map((f) => ({ ...f, working: data.working.has(f.id) })),
      };
    },
    async decide(id, { decision, feedback }) {
      const b = data.briefs.find((x) => x.id === id);
      if (!b || b.status !== 'pending') throw decisionError('That brief is not waiting for approval (already decided, or not found).', 409);
      Object.assign(b, { status: decision, feedback, decided_at: new Date().toISOString() });
      return b;
    },
  };
}
