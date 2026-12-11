// Where the Tower gets its data. supabaseStore is the real one; memoryStore powers
// the tests and `npm run tower -- --demo` (no accounts needed).

export const FACTORIES = [
  { id: 'idea', name: 'Idea factory' },
  { id: 'template_depot', name: 'Template depot' },
  { id: 'build', name: 'Build factory' },
  { id: 'art', name: 'Art factory' },
  { id: 'qa', name: 'QA factory' },
  { id: 'publish', name: 'Publish factory' },
  { id: 'analytics', name: 'Analytics factory' },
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
