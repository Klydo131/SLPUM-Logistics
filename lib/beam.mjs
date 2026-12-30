// Two tools after Open Beam (MIT, see THIRD_PARTY.txt), written again for this app: look at a file before it counts, and check two lists.
// The rules are Open Beam's: count once, never merge a doubt in silence, keep the trail, and explain every number.
import { REACHES, Wrong, begins, columns, line, periodOf } from './rules.mjs';

// Capitals and spaces do not matter. Leading zeros and signs do, so a near match is only pointed out.
export const same = raw => String(raw ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const loose = raw => same(raw).replace(/\b(church|company|mission|conference|sda|adventist)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, '').replace(/^0+(?=\d)/, '');
const whole = raw => { const text = String(raw ?? '').replace(/[\s,]/g, ''); return /^\d{1,9}$/.test(text) ? Number(text) : undefined; };

// Reads a table against a request. places: [{ id, name, status, version }]. One line for each row, with what is wrong with it.
// Nothing is guessed: a row that is not clear is not sent.
export function review(table, fields, places, period) {
  const all = columns(fields), heads = table.columns.map(same), at = name => heads.indexOf(same(name));
  const who = ['organization', 'place', 'church', 'name'].map(at).find(i => i >= 0) ?? 0, when = at('period');
  const found = all.map(c => ({ ...c, at: at(c.label) })).filter(c => c.at >= 0), used = new Set([who, when, ...found.map(c => c.at)]);
  if (!found.length) throw new Wrong('No column in this file has the name of a figure in this request. Start from the empty list, or name the columns: ' + all.map(c => c.label).join(', ') + '.');
  const byName = new Map(places.map(p => [same(p.name), p])), near = Map.groupBy(places, p => loose(p.name)), times = new Map();
  for (const row of table.rows) { const p = byName.get(same(row[who])); if (p && !otherPeriod(row)) times.set(p.id, (times.get(p.id) ?? 0) + 1); }
  function otherPeriod(row) { if (when < 0 || row[when] === null) return false; try { return begins(periodOf(row[when])) !== begins(period) || periodOf(row[when]) !== period; } catch { return true; } }
  const rows = table.rows.filter(row => row.some(v => v !== null)).map((row, i) => {
    const name = String(row[who] ?? ''), place = byName.get(same(name)), values = {}, stop = [];
    for (const c of found) { const v = row[c.at]; if (v === null || v === '') continue; const n = whole(v); if (n === undefined) stop.push(c.label + ' is not a whole number: ' + String(v).slice(0, 30)); else values[c.key] = n; }
    if (otherPeriod(row)) return { line: i + 2, name, skip: 'Another period: ' + String(row[when]).slice(0, 20) };
    if (!place) { const like = near.get(loose(name)); stop.unshift(!name ? 'No place is named' : like?.length === 1 ? 'Not found. Is it ' + like[0].name + '?' : 'This place is not in this request'); }
    else if (times.get(place.id) > 1) stop.unshift('This place stands in the file ' + times.get(place.id) + ' times');
    else if (!['none', 'draft', 'returned'].includes(place.status)) return { line: i + 2, name: place.name, skip: 'Already sent' };
    else if (!Object.keys(values).length && !stop.length) return { line: i + 2, name: place.name, skip: 'No figure is filled in' };
    return { line: i + 2, name: place?.name ?? name, org: place?.id, version: place?.version, values, stop };
  });
  return { rows, ready: rows.filter(r => !r.skip && !r.stop.length), found, missing: all.filter(c => at(c.label) < 0).map(c => c.label), unread: table.columns.filter((c, i) => !used.has(i) && !['level', 'parent', 'status', 'reported', 'code'].includes(same(c))) };
}

// The second list of a check: a name and an amount in each row.
export function itemsOf(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Wrong('The second list is empty.');
  if (rows.length > 2000) throw new Wrong('A list can have 2,000 rows at most.');
  return rows.map(([name, amount], i) => {
    name = line(name, 'The name in row ' + (i + 1));
    if (REACHES.test(name)) throw new Wrong('Row ' + (i + 1) + ' seems to hold a phone number, an email address or an ID number. Take it out.');
    if (amount === null || amount === '') return [name, null];
    const n = whole(amount);
    if (n === undefined) throw new Wrong(name + ': write a whole number, such as 0 or 120.');
    return [name, n];
  });
}

const gather = list => {
  const out = new Map();
  for (const [name, amount] of list) { const key = same(name), had = out.get(key); out.set(key, { name: had?.name ?? name, rows: (had?.rows ?? 0) + 1, amount: amount === null ? had?.amount ?? null : (had?.amount ?? 0) + amount }); }
  return out;
};
const total = list => list.reduce((sum, x) => sum + x, 0);
// An item on several rows is added up first. The lines of "why" always lead from the first total to the second.
// decisions: oldest first. One stands only for as long as both amounts stay what they were.
export function compare(first, second, allow = 0, decisions = []) {
  const a = gather(first), b = gather(second), made = Map.groupBy(decisions, d => d.item);
  const items = [...new Set([...a.keys(), ...b.keys()])].map(key => {
    const x = a.get(key), y = b.get(key), one = x?.amount ?? null, two = y?.amount ?? null, gap = (two ?? 0) - (one ?? 0);
    const outcome = !y ? 'first' : !x ? 'second' : (one === null) !== (two === null) || Math.abs(gap) > allow ? 'different' : 'agree';
    const trail = made.get(key) ?? [], last = trail.at(-1), stands = last && last.first === one && last.second === two ? last : null;
    return { key, name: x?.name ?? y.name, one, two, gap, outcome, rows: Math.max(x?.rows ?? 0, y?.rows ?? 0), stands, before: stands ? trail.slice(0, -1) : trail, open: outcome !== 'agree' && (!stands || stands.choice === 'ask') };
  }).sort((p, q) => Math.abs(q.gap) - Math.abs(p.gap) || p.name.localeCompare(q.name));
  const part = (name, pick) => { const list = items.filter(pick); return { name, count: list.length, by: total(list.map(i => i.gap)) }; };
  const alone = items.filter(i => i.outcome === 'first'), other = Map.groupBy(items.filter(i => i.outcome === 'second'), i => loose(i.name));
  return {
    items, from: total([...a.values()].map(x => x.amount ?? 0)), to: total([...b.values()].map(x => x.amount ?? 0)),
    why: [part('Only in the first list', i => i.outcome === 'first'), part('Only in the second list', i => i.outcome === 'second'), part('More in the second list', i => i.outcome === 'different' && i.gap > 0),
      part('Less in the second list', i => i.outcome === 'different' && i.gap < 0), part('Small differences you allow', i => i.outcome === 'agree' && i.gap)].filter(x => x.by || x.count),
    alike: alone.flatMap(i => loose(i.name) && other.get(loose(i.name))?.length === 1 ? [[i.name, other.get(loose(i.name))[0].name]] : []),
  };
}
export const CHOICES = { accept: 'Accept', dispute: 'Dispute', ask: 'Ask' };
