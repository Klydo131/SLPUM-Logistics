// Every rule of the app: who may do what, how a report moves, how figures add up, and what the public may see.
// Plain functions with no page, no network and no database, so each rule can be tested and reused on its own.

export const ROLES = {
  gatherer: { rank: 1, name: 'Gatherer', does: 'Fills in reports and sends them for checking.' },
  shepherd: { rank: 2, name: 'Shepherd', does: 'Checks reports, sends back mistakes, and prepares presentations.' },
  admin: { rank: 3, name: 'Admin', does: 'Gives the final approval, publishes, asks for reports, and manages Gatherers and Shepherds.' },
  high: { rank: 4, name: 'High Admin', does: 'Everything an Admin does, and also manages Admins, places and the activity log.' },
};
export const atLeast = (user, role) => ROLES[user.role].rank >= ROLES[role].rank;

export const LEVELS = { union: 'Union', mission: 'Mission', conference: 'Conference', church: 'Church' };
export const PARENTS = { mission: ['union'], conference: ['union'], church: ['mission', 'conference'] };

// orgs is a Map of id to { id, name, level, parent_id, closed }.
export function inside(orgs, root, id) {
  for (let at = orgs.get(id); at; at = orgs.get(at.parent_id)) if (at.id === root) return true;
  return false;
}
export const targets = (orgs, form, root = form.org_id) => [...orgs.values()].filter(o => !o.closed &&
  (form.level === 'church' ? o.level === 'church' : o.level === 'mission' || o.level === 'conference') &&
  inside(orgs, form.org_id, o.id) && inside(orgs, root, o.id));

// Who can open accounts or publish always proves it in two steps. Everyone else may.
export const needsSecond = role => ROLES[role].rank >= ROLES.admin.rank;

export const mayGrant = (orgs, actor, role, org) => atLeast(actor, 'admin') && Object.hasOwn(ROLES, role) && inside(orgs, actor.org_id, org) &&
  (ROLES[role].rank < ROLES[actor.role].rank || (actor.role === 'high' && role === 'high'));
// Nobody manages themselves, and equals in the same place do not manage each other.
export const mayManage = (orgs, actor, target) => atLeast(actor, 'admin') && actor.id !== target.id && inside(orgs, actor.org_id, target.org_id) &&
  (ROLES[target.role].rank < ROLES[actor.role].rank || (actor.role === 'high' && target.org_id !== actor.org_id));

export const STATUS = {
  none: 'Not started', draft: 'Draft', returned: 'Sent back', submitted: 'Waiting for a check', validated: 'Waiting for approval', approved: 'Approved',
};
// fresh: the person who last wrote the figures may not take this step. why: a reason is required.
export const STEPS = {
  save: { from: ['none', 'draft', 'returned'], role: 'gatherer', writes: true },
  submit: { from: ['none', 'draft', 'returned'], to: 'submitted', role: 'gatherer', writes: true, did: 'Sent for checking' },
  correct: { from: ['submitted'], to: 'submitted', role: 'shepherd', writes: true, why: true, did: 'Corrected' },
  validate: { from: ['submitted'], to: 'validated', role: 'shepherd', fresh: true, did: 'Checked' },
  return: { from: ['submitted', 'validated'], to: 'returned', role: 'shepherd', why: true, did: 'Sent back' },
  approve: { from: ['validated'], to: 'approved', role: 'admin', fresh: true, did: 'Approved' },
  reopen: { from: ['approved'], to: 'returned', role: 'admin', why: true, did: 'Reopened' },
};
// Returns the reason a step is refused, or an empty string.
export function refuses(orgs, user, step, report) {
  const rule = STEPS[step];
  if (!rule || !inside(orgs, user.org_id, report.org_id) || !atLeast(user, rule.role)) return 'Your account cannot do this.';
  if (!rule.from.includes(report.status)) return 'This report has moved on. It is now: ' + STATUS[report.status].toLowerCase() + '.';
  if (rule.fresh && report.author_id === user.id) return 'You wrote these figures, so someone else has to check them.';
  return '';
}

// people: counts of people, so small counts are hidden from the public. things: shown as they are. money: never public.
export const KINDS = { people: 'People', things: 'Things', money: 'Money (pesos)' };
export const TEMPLATES = {
  quarter: { title: 'Quarterly church report', about: 'The totals a church sends each quarter. Membership itself stays in ACMS.', level: 'church', fields: [
    ['Membership', 'people'], ['Baptisms', 'people'], ['Professions of faith', 'people'], ['Transfers in', 'people'], ['Transfers out', 'people'],
    ['Church attendance', 'people'], ['Sabbath School attendance', 'people'], ['Visitors', 'people'], ['Care groups', 'things']] },
  event: { title: 'Event headcount and needs', about: 'For a camp meeting, a training or a campaign: how many are coming and what they need.', level: 'church', fields: [
    ['People coming', 'people'], ['Children among them', 'people'], ['People who need a bed', 'people'], ['People who need meals', 'people'],
    ['Seats in vehicles', 'things', true], ['Tents', 'things', true], ['Volunteers', 'people']] },
  equipment: { title: 'Equipment and supplies', about: 'What each church has and what it still needs, so that places can share.', level: 'church', fields: [
    ['Chairs', 'things', true], ['Projectors', 'things', true], ['Sound systems', 'things', true], ['Generators', 'things', true],
    ['Bibles', 'things', true], ['Hymnals', 'things', true], ['Items to repair', 'things'], ['Estimated repair cost', 'money']] },
  relief: { title: 'Relief stock and needs', about: 'After a storm, an eruption or a flood: who needs help and what is in the store.', level: 'church', fields: [
    ['Families who need help', 'people'], ['People sheltered', 'people'], ['Food packs', 'things', true], ['Drinking water (liters)', 'things', true],
    ['Hygiene kits', 'things', true], ['Blankets', 'things', true], ['Shelter spaces', 'things', true]] },
};

// Next.js may load this file twice, once for pages and once for downloads. So a Wrong is known by its mark, and not by which copy made it.
const MARK = Symbol.for('slpum.wrong');
export class Wrong extends Error {
  constructor(message, status = 400) { super(message); this.status = status; this[MARK] = true; }
  static [Symbol.hasInstance](error) { return error?.[MARK] === true; }
}

export const PERSONAL = /\b(names?|surname|birth ?(day|date)?s?|address(es)?|phones?|mobiles?|cell ?phones?|e-?mails?|contacts?|passports?|signatures?|photos?|(id|member(ship)?|tin|sss|philhealth|account|card) (no\.?|numbers?|#))\b/i;
export const REACHES = /[\w.+-]+@[\w-]+\.\w+|(\+?\d[\s().-]?){7,}/;
// One line of ordinary text. It may start only with a letter or a number, so a spreadsheet never reads it as a formula.
export function line(raw, what, most = 80) {
  const text = String(raw ?? '').replaceAll('\0', '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!text) throw new Wrong(what + ' is empty.');
  if (text.length > most) throw new Wrong(what + ' is longer than ' + most + ' characters.');
  if (!/^[\p{L}\p{N}]/u.test(text)) throw new Wrong(what + ' must start with a letter or a number.');
  return text;
}
export function noteOf(raw, what = 'The note') {
  const text = String(raw ?? '').replaceAll('\0', '').trim();
  if (text.length > 500) throw new Wrong(what + ' is longer than 500 characters.');
  if (REACHES.test(text)) throw new Wrong(what + ' seems to hold a phone number, an email address or an ID number. Take it out: reports hold totals only.');
  return text;
}
export function fieldsOf(rows) {
  const fields = rows.map(([label, kind, need]) => {
    label = line(label, 'The name of a figure', 60);
    if (PERSONAL.test(label)) throw new Wrong('“' + label + '” looks like it asks about one person. Ask for a count instead.');
    if (!Object.hasOwn(KINDS, kind)) throw new Wrong('Choose what “' + label + '” counts.');
    const key = label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
    return { key, label, kind, ...(need && kind === 'things' && { need: true }) };
  });
  if (!fields.length) throw new Wrong('Add at least one figure.');
  if (fields.length > 30) throw new Wrong('A report can ask for 30 figures at most.');
  const keys = columns(fields).map(c => c.key);
  if (new Set(keys).size !== keys.length) throw new Wrong('Two figures have the same name.');
  return fields;
}
// A figure that also asks what is needed fills two columns.
export const columns = fields => fields.flatMap(f => f.need ?
  [{ ...f }, { key: f.key + '_needed', label: f.label + ' needed', kind: f.kind }] : [f]);

export function valuesOf(fields, form) {
  const values = {};
  for (const { key, label } of columns(fields)) {
    const raw = String(form[key] ?? '').replace(/[\s,]/g, '');
    if (!raw) continue;
    if (!/^\d{1,9}$/.test(raw)) throw new Wrong(label + ': write a whole number, such as 0 or 120.');
    values[key] = Number(raw);
  }
  return values;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// The same ways of writing a period as the Open Knots data standard: 2026, 2026 Q3, 2026-10 or 2026-10-03.
export function periodOf(raw) {
  const text = String(raw ?? '').trim().toUpperCase().replace(/^(\d{4})[- ]?(Q[1-4])$/, '$1 $2');
  if (/^20\d\d( Q[1-4]|-(0[1-9]|1[0-2]))?$/.test(text)) return text;
  const day = /^20\d\d-\d\d-\d\d$/.test(text) && new Date(text + 'T00:00:00Z');
  if (day && !isNaN(day) && day.toISOString().startsWith(text)) return text;
  throw new Wrong('Write the period as 2026, 2026 Q3, 2026-10 or 2026-10-03.');
}
export function begins(period) {
  const [, year, quarter] = /^(\d{4})(?: Q(\d))?/.exec(period);
  return quarter ? year + '-' + String(quarter * 3 - 2).padStart(2, '0') : period.length === 4 ? year + '-01' : period;
}
export function periodName(period) {
  const [year, month, day] = period.split('-');
  return month ? (day ? Number(day) + ' ' : '') + MONTHS[month - 1] + ' ' + year : period;
}

export const say = n => n.toLocaleString('en');

// What a Shepherd should look at before saying yes. These are questions, never verdicts.
export function questions(fields, values, before, others) {
  const all = columns(fields), out = [], blank = all.filter(c => values[c.key] === undefined);
  if (blank.length) out.push('Left blank: ' + blank.map(c => c.label).join(', ') + '. Blank means nobody counted. Zero has to be written as 0.');
  if (before) for (const { key, label } of all) {
    const now = values[key], then = before[key];
    if (now === undefined || then === undefined || Math.abs(now - then) < 10 || Math.abs(now - then) < then / 2) continue;
    out.push(label + ' went from ' + say(then) + ' to ' + say(now) + '. Is that right?');
  }
  const mark = v => JSON.stringify(all.map(c => v[c.key] ?? null)), real = Object.values(values).filter(Boolean).length > 2;
  const twin = real && others.find(o => mark(o.values) === mark(values));
  if (twin) out.push('Every figure is the same as in the report of ' + twin.name + '. Was one group counted twice?');
  return out;
}

const add = list => list.length ? list.reduce((a, b) => a + b, 0) : null;
// reports: approved ones only, as { org_id, values }. A blank is left out and never read as zero.
export function sumUp(orgs, root, reports, key) {
  const counted = reports.filter(r => r.values[key] !== undefined && inside(orgs, root, r.org_id));
  const parts = [...orgs.values()].filter(o => o.parent_id === root && (!o.closed || counted.some(r => inside(orgs, o.id, r.org_id))));
  return {
    total: add(counted.map(r => r.values[key])), counted: counted.length,
    rows: parts.map(o => ({ name: o.name, value: add(counted.filter(r => inside(orgs, o.id, r.org_id)).map(r => r.values[key])) })),
  };
}

// The figures of a presentation. The private view and the public copy are both drawn from what this returns.
// rounds: this form's requests up to the one shown, oldest first, each as { period, reports }.
export function buildDeck({ orgs, root, form, rounds, title, fields, places }) {
  const expected = targets(orgs, form, root).length, now = rounds.at(-1);
  const near = now.reports.filter(r => inside(orgs, root, r.org_id));
  // shortcut: every period is compared with today's number of places. Keep the number with each request once places often open or close.
  const full = round => round.reports.filter(r => inside(orgs, root, r.org_id)).length >= expected;
  const slides = form.fields.filter(f => fields.includes(f.key)).map(({ key, label, kind, need }) => {
    const { total, counted, rows } = sumUp(orgs, root, now.reports, key), needed = need ? sumUp(orgs, root, now.reports, key + '_needed') : null;
    return {
      label, kind, total, counted,
      ...(needed && { needed: needed.total }),
      rows: places && rows.length > 1 ? rows.map((row, i) => ({ ...row, ...(needed && { needed: needed.rows[i].value }) })) : [],
      trend: rounds.length > 1 ? rounds.slice(-6).map(r => ({ period: r.period, value: sumUp(orgs, root, r.reports, key).total, full: full(r) })) : [],
    };
  });
  return { title, place: orgs.get(root).name, about: form.title, period: now.period, approved: near.length, expected, slides };
}

export const FEW = 5;
const few = n => n > 0 && n < FEW;
// Hides counts of 1 to 4 people. One hidden count could be worked out from the total, so larger ones are hidden with it
// until at least two are hidden and they add up to 10 or more. When that is not possible, no place is shown.
export function hideSmall(slide) {
  const trend = slide.trend.map(p => few(p.value) ? { ...p, value: null, hidden: true } : p);
  if (few(slide.total)) return { ...slide, total: null, hidden: true, rows: [], trend };
  const hide = new Set(slide.rows.filter(r => few(r.value)));
  if (!hide.size) return { ...slide, trend };
  const next = slide.rows.filter(r => r.value >= FEW).sort((a, b) => a.value - b.value);
  while (hide.size < 2 || add([...hide].map(r => r.value)) < 10) {
    if (!next.length) return { ...slide, rows: [], trend };
    hide.add(next.shift());
  }
  return { ...slide, trend, rows: slide.rows.map(r => hide.has(r) ? { ...r, value: null, hidden: true } : r) };
}
export const publicDeck = deck => ({ ...deck, slides: deck.slides.filter(s => s.kind !== 'money').map(s => s.kind === 'people' ? hideSmall(s) : s) });

// One sentence for each slide, and only what the figures can carry.
export function headline(slide) {
  if (slide.hidden) return 'Fewer than ' + FEW + ', so the count is not shown';
  if (slide.total === null) return 'Nobody has counted this yet';
  if (slide.needed != null) {
    const gap = slide.needed - slide.total;
    return gap > 0 ? say(gap) + ' more needed' : gap < 0 ? say(-gap) + ' more than needed' : 'Exactly what is needed';
  }
  const [then, now] = slide.trend.slice(-2);
  if (!now || then.value === null || !then.full || !now.full) return '';
  const change = now.value - then.value;
  return change ? say(Math.abs(change)) + (change > 0 ? ' more' : ' fewer') + ' than in ' + periodName(then.period) : 'The same as in ' + periodName(then.period);
}

// Quoted also for ; and tabs: where Excel separates cells with those, a name could otherwise begin a new cell, and a formula.
export const cell = v => /[",;\t\r\n]/.test(v) ? '"' + String(v).replaceAll('"', '""') + '"' : String(v ?? '');
// Approved reports as the Open Knots data standard. Open Knots and Open Beam both open this file.
export function csv(orgs, form, period, reports, status = 'Approved') {
  const all = columns(form.fields);
  return '\ufeff' + [['Period', 'Organization', 'Level', 'Parent', 'Status', 'Reported', ...all.map(c => c.label)],
    ...reports.map(r => {
      const org = orgs.get(r.org_id);
      return [period, org.name, LEVELS[org.level], orgs.get(org.parent_id)?.name ?? '', status, r.at.slice(0, 10), ...all.map(c => r.values[c.key] ?? '')];
    })].map(row => row.map(cell).join(',')).join('\r\n');
}

// Only the places and their figures: the table that slides are made from.
export const slidesCsv = (orgs, form, reports) => '\ufeff' + [[form.level === 'church' ? 'Church' : 'Mission or conference', ...columns(form.fields).map(c => c.label)],
  ...reports.map(r => [orgs.get(r.org_id).name, ...columns(form.fields).map(c => r.values[c.key] ?? '')])].map(row => row.map(cell).join(',')).join('\r\n');
