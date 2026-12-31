// The rules for goods on the way: who may do what, what a place can still give, and what to move where.
// Plain functions, like rules.mjs. A move is { id, from_id, to_id, state, version, items: { key: { planned, sent, received } }, steps: [{ step, user_id }] }.
import { Wrong, atLeast, inside } from './rules.mjs';

export const MOVES = { planned: 'To be sent', sent: 'On the way', received: 'Received', differs: 'Count differs', settled: 'Explained', cancelled: 'Cancelled' };
// end: who stands there may take this step. both: only a place that holds both ends may. fresh: not the person who counted before. counts: which number is written.
export const MOVE_STEPS = {
  arrange: { did: 'Arranged' },
  send: { from: ['planned'], end: 'from_id', counts: 'sent', did: 'Sent' },
  receive: { from: ['sent'], end: 'to_id', counts: 'received', fresh: true, did: 'Received' },
  settle: { from: ['differs'], both: true, fresh: true, why: true, did: 'Explained the difference' },
  cancel: { from: ['planned'], both: true, why: true, did: 'Cancelled' },
};
// A mission holds its churches, and a union its missions. So nobody arranges anything for a place that they cannot see.
export const holdsBoth = (orgs, user, from, to) => atLeast(user, 'shepherd') && inside(orgs, user.org_id, from) && inside(orgs, user.org_id, to);
export const seesMove = (orgs, user, move) => inside(orgs, user.org_id, move.from_id) || inside(orgs, user.org_id, move.to_id);

// Returns the reason a step is refused, or an empty string.
export function refusesMove(orgs, user, step, move) {
  const rule = Object.hasOwn(MOVE_STEPS, step) && MOVE_STEPS[step];
  if (!rule?.from || !(rule.both ? holdsBoth(orgs, user, move.from_id, move.to_id) : inside(orgs, user.org_id, move[rule.end]))) return 'Your account cannot do this.';
  if (!rule.from.includes(move.state)) return 'These goods have moved on. They are now: ' + MOVES[move.state].toLowerCase() + '.';
  if (rule.fresh && move.steps.some(s => s.user_id === user.id && ['send', 'receive'].includes(s.step))) return 'You counted these goods, so someone else has to do this.';
  return '';
}

// Only what a request asks "how many are needed" of can be moved.
// shortcut: seats and spaces are told apart by their name, because they cannot be carried. Ask for it in the request once people name their own lists.
export const thingsOf = form => form.fields.filter(f => f.kind === 'things' && f.need && !/\b(seats?|spaces?|rooms?)\b/i.test(f.label));
// What each place has, needs, gave away and gets, from its approved report and every move that began from the same request.
// left: what is still there to give. gap: what is still missing, once everything on the way has arrived. A blank stays unknown.
export function goodsAt(form, reports, moves) {
  const out = new Map(reports.map(r => [r.org_id, {}])), real = moves.filter(m => m.state !== 'cancelled');
  for (const { org_id, values } of reports) for (const { key } of thingsOf(form)) {
    let gone = 0, coming = 0;
    for (const m of real) {
      const n = m.items[key]; if (!n) continue;
      if (m.from_id === org_id) gone += n.sent ?? n.planned;
      if (m.to_id === org_id) coming += n.received ?? n.sent ?? n.planned;
    }
    const have = values[key] ?? null, needs = values[key + '_needed'] ?? null, after = have === null || needs === null ? null : have + coming - gone - needs;
    out.get(org_id)[key] = { have, needs, gone, coming, left: have === null ? 0 : Math.max(0, have - gone), gap: after === null ? 0 : Math.max(0, -after), spare: after === null ? 0 : Math.min(Math.max(0, after), Math.max(0, have - gone)) };
  }
  return out;
}
// A first idea for a Shepherd: the largest gap is filled from the place with the most to spare. Goods for the same road go together.
export function suggest(form, at) {
  const roads = new Map();
  for (const { key } of thingsOf(form)) {
    const give = [...at].map(([id, x]) => ({ id, n: x[key].spare })).filter(x => x.n), take = [...at].map(([id, x]) => ({ id, n: x[key].gap })).filter(x => x.n).sort((a, b) => b.n - a.n || a.id - b.id);
    for (const t of take) while (t.n) {
      give.sort((a, b) => b.n - a.n || a.id - b.id);
      const g = give[0]; if (!g?.n) break;
      const n = Math.min(g.n, t.n), road = g.id + ' ' + t.id;
      g.n -= n; t.n -= n;
      if (!roads.has(road)) roads.set(road, { from: g.id, to: t.id, items: {} });
      roads.get(road).items[key] = n;
    }
  }
  const size = r => Object.values(r.items).reduce((a, b) => a + b, 0);
  return [...roads.values()].sort((a, b) => size(b) - size(a));
}

// Counts from a form. Every thing of the move has to be counted; 0 is a count too.
export function countsOf(things, form, all) {
  const out = {};
  for (const { key, label } of things) {
    const raw = String(form[key] ?? '').replace(/[\s,]/g, '');
    if (!raw) { if (all) throw new Wrong(label + ': write how many you counted. Write 0 if there were none.'); continue; }
    if (!/^\d{1,9}$/.test(raw)) throw new Wrong(label + ': write a whole number, such as 0 or 120.');
    if (all || Number(raw)) out[key] = Number(raw);
  }
  return out;
}
export const differs = items => Object.values(items).some(n => n.sent !== n.received);
