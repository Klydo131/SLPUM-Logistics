// The rules for shared pages: what may stand on one, who may get it, and the sentence that says what the figures show.
// A page is a list of parts: { kind: 'words', text } or { kind: 'figures', title, look, first, heads: ['2026'], rows: [['Harbor Church', 120]] }.
import { PERSONAL, REACHES, Wrong, atLeast, inside, line, noteOf, say } from './rules.mjs';

export const LOOKS = { bars: 'Bars', time: 'Over time', big: 'Big numbers', table: 'Table' };
export const MOST = { parts: 8, rows: 60, heads: 3 };

// Everyone writes to their own place and the one above. A Shepherd also writes to the places directly below, and an Admin to every place inside theirs.
export const mayGet = (orgs, user) => [...orgs.values()].filter(o => !o.closed && (o.id === user.org_id || o.id === orgs.get(user.org_id)?.parent_id ||
  (atLeast(user, 'shepherd') && o.parent_id === user.org_id) || (atLeast(user, 'admin') && inside(orgs, user.org_id, o.id))));
// Only who made it and the places it was sent to. Being above one of them is not enough.
export const reads = (user, share, to) => share.user_id === user.id || to.includes(user.org_id);

const PLACE = /\b(church|company|mission|conference|union|place|group|district|item|thing|month|quarter|year)\b/i;
// The heading of a column about single people stops the whole table. A name in a row cannot be noticed, so the sender has to say there is none.
export function heading(raw, what, first) {
  const text = line(raw, what, 40);
  if (PERSONAL.test(text) && !(first && PLACE.test(text))) throw new Wrong('“' + text + '” looks like it is about single people. Share how many, never who. If it names places or things, write that instead, such as Church.');
  if (REACHES.test(text)) throw new Wrong(what + ' seems to hold a phone number, an email address or an ID number. Take it out.');
  return text;
}
export function amount(raw, where) {
  const text = String(raw ?? '').replace(/[\s,]/g, '');
  if (!text) return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) throw new Wrong(where + ': “' + String(raw).slice(0, 20) + '” is not a number the page can draw. Write it like 120 or 12.5, and put signs such as % in the heading.');
  return Number(text);
}
function figures({ title, look, first, heads, rows }) {
  title = noteOf(line(title, 'The name of a table'), 'The name of a table');
  if (!Object.hasOwn(LOOKS, look)) throw new Wrong('Choose how “' + title + '” looks.');
  if (!Array.isArray(heads) || !heads.length || heads.length > MOST.heads || !Array.isArray(rows)) throw new Wrong('“' + title + '” needs 1 to ' + MOST.heads + ' columns of numbers.');
  first = heading(first, 'The first heading in “' + title + '”', true);
  heads = heads.map((h, i) => heading(h, 'Heading ' + (i + 2) + ' in “' + title + '”'));
  const seen = new Set();
  // A row that nobody filled in is left out in silence.
  rows = rows.filter(r => Array.isArray(r) && r.some(v => String(v ?? '').trim())).map((r, i) => {
    const name = line(r[0], 'The first box of row ' + (i + 1) + ' in “' + title + '”', 60), key = name.toLowerCase();
    if (REACHES.test(name)) throw new Wrong('“' + title + '”, row ' + (i + 1) + ' seems to hold a phone number, an email address or an ID number. Take it out.');
    if (seen.has(key)) throw new Wrong('“' + name + '” stands in “' + title + '” twice. Add the two rows up, or give them different names.');
    seen.add(key);
    return [name, ...heads.map((_, n) => amount(r[n + 1], name))];
  });
  if (!rows.some(r => r.slice(1).some(v => v !== null))) throw new Wrong('“' + title + '” has no numbers yet.');
  if (rows.length > MOST.rows) throw new Wrong('“' + title + '” has more than ' + MOST.rows + ' rows. Send totals, so that people can take it in.');
  return { kind: 'figures', title, look, first, heads, rows };
}
export function partsOf(raw) {
  if (!Array.isArray(raw)) throw new Wrong('Put something on the page first.');
  if (raw.length > MOST.parts) throw new Wrong('A page can have ' + MOST.parts + ' parts at most.');
  const parts = raw.map(p => p?.kind === 'figures' ? figures(p) : { kind: 'words', text: noteOf(p?.text, 'One of the texts') }).filter(p => p.kind === 'figures' || p.text);
  if (!parts.length) throw new Wrong('Put something on the page first.');
  return parts;
}

const TIME = /^(20\d\d\b.*|q[1-4]\b.*|week \d+|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?( \d{1,4})?|(mon|tues|wednes|thurs|fri|satur|sun)day|sabbath)$/i;
export const overTime = rows => rows.length > 1 && rows.every(r => TIME.test(String(r[0]).trim()));
// What a person would say first about these figures. Only what is certain: a total could be wrong, because not every figure may be added up.
export function sentence({ look, rows }, n = 0) {
  const list = rows.map(r => ({ name: r[0], value: r[n + 1] })).filter(r => r.value !== null);
  // Big numbers and plain tables often hold different things side by side, such as liters and families. Those are not compared.
  if (list.length < 2 || !['bars', 'time'].includes(look)) return '';
  if (look === 'time') {
    const [a, b] = [list[0], list.at(-1)], at = x => say(x.value) + ' (' + x.name + ')', top = list.reduce((m, x) => x.value > m.value ? x : m);
    return (a.value === b.value ? 'The same at the start and at the end: ' + say(a.value) : (b.value > a.value ? 'Up' : 'Down') + ' from ' + at(a) + ' to ' + at(b)) + '.' + (top.value > Math.max(a.value, b.value) ? ' The most was ' + at(top) + '.' : '');
  }
  const order = [...list].sort((a, b) => b.value - a.value), [high, low] = [order[0], order.at(-1)];
  if (high.value === low.value) return 'All the same: ' + say(high.value) + '.';
  const part = (x, word) => { const same = list.filter(r => r.value === x.value).length; return same > 1 ? word + ' is ' + say(x.value) + ', in ' + same + ' rows' : word + ' is ' + x.name + ', with ' + say(x.value); };
  return part(high, 'The most') + '. ' + part(low, 'The least') + '.';
}

const isNumber = v => /^\d[\d\s,]*(\.\d+)?$/.test(String(v ?? '').trim());
// Cells from Excel, as they come. It finds the names, the numbers and the headings by itself, and says what it left out.
export function fromCells(cells) {
  let grid = cells.map(r => r.map(v => String(v ?? '').trim())).filter(r => r.some(Boolean));
  if (!grid.length) throw new Wrong('There is nothing in that table.');
  // A title above the table stands alone in its row.
  while (grid.length > 1 && grid[0].filter(Boolean).length === 1 && grid[1].filter(Boolean).length > 1) grid = grid.slice(1);
  const wide = Math.max(...grid.map(r => r.length)), top = Array.from({ length: wide }, (_, i) => grid[0][i] ?? '');
  const headed = grid.length > 1 && (!top[0] || top.slice(1).every(v => !isNumber(v) || /^20\d\d$/.test(v))), body = headed ? grid.slice(1) : grid;
  const share = i => { const full = body.map(r => r[i]).filter(Boolean); return full.length ? full.filter(isNumber).length / full.length : 0; }, all = top.map((_, i) => i);
  const about = headed && top.find(h => PERSONAL.test(h) && !PLACE.test(h));
  if (about) throw new Wrong('This table has a column “' + about + '”, so it looks like it is about single people. Share how many, never who. If it names places or things, change that heading first.');
  const names = all.find(i => body.some(r => r[i]) && share(i) < .5) ?? 0, numbers = all.filter(i => i !== names && share(i) >= .5), used = numbers.slice(0, MOST.heads);
  if (!used.length) throw new Wrong('No column of numbers was found. The table needs names in one column and numbers beside them.');
  const rows = body.filter(r => r[names] || used.some(i => r[i])).map(r => [r[names] ?? '', ...used.map(i => r[i] ?? '')]);
  if (rows.length > MOST.rows) throw new Wrong('This table has ' + say(rows.length) + ' rows. A page holds ' + MOST.rows + ' at most: share the totals.');
  return { first: (headed && top[names]) || 'Place', heads: used.map((i, n) => (headed && top[i]) || (used.length > 1 ? 'Number ' + (n + 1) : 'Number')), rows, look: overTime(rows) ? 'time' : 'bars', left: headed ? all.filter(i => i !== names && !used.includes(i) && top[i]).map(i => top[i]) : [] };
}
const cell = v => /[",\n]/.test(v) ? '"' + String(v).replaceAll('"', '""') + '"' : String(v ?? '');
export const partCsv = p => '\ufeff' + [[p.first, ...p.heads], ...p.rows].map(r => r.map(cell).join(',')).join('\r\n');
