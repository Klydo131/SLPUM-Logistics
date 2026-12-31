import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as rules from '../lib/rules.mjs';

const { hideSmall, publicDeck, buildDeck, headline, mayGrant, mayManage, refuses, sumUp, targets, questions, fieldsOf, valuesOf, noteOf, line, periodOf, csv, cell } = rules;
const list = [[1, 'Union', 'union', null], [2, 'East Mission', 'mission', 1], [3, 'West Conference', 'conference', 1], [4, 'Church A', 'church', 2], [5, 'Church B', 'church', 2], [6, 'Church C', 'church', 3]];
const orgs = new Map(list.map(([id, name, level, parent_id]) => [id, { id, name, level, parent_id, closed: 0 }]));
const who = (id, role, org_id) => ({ id, role, org_id });
const people = (total, values) => ({ kind: 'people', label: 'X', total, trend: [], rows: values.map((value, i) => ({ name: 'P' + i, value })) });

test('each account does its own work and what the accounts below it do', () => {
  const steps = { submit: 'draft', validate: 'submitted', return: 'submitted', correct: 'submitted', approve: 'validated', reopen: 'approved' };
  const allowed = role => Object.keys(steps).filter(step => !refuses(orgs, who(1, role, 1), step, { org_id: 4, status: steps[step], author_id: 9 }));
  assert.deepEqual(allowed('gatherer'), ['submit']);
  assert.deepEqual(allowed('shepherd'), ['submit', 'validate', 'return', 'correct']);
  assert.deepEqual(allowed('admin'), Object.keys(steps));
  assert.deepEqual(allowed('high'), Object.keys(steps));
});
test('nobody reaches a place outside their own', () => {
  assert.ok(refuses(orgs, who(1, 'high', 2), 'approve', { org_id: 6, status: 'validated', author_id: 9 }));
  assert.ok(refuses(orgs, who(1, 'gatherer', 4), 'submit', { org_id: 5, status: 'none', author_id: null }));
});
test('nobody checks or approves figures they wrote, not even a High Admin', () => {
  for (const [step, status] of [['validate', 'submitted'], ['approve', 'validated']]) assert.match(refuses(orgs, who(9, 'high', 1), step, { org_id: 4, status, author_id: 9 }), /someone else/);
});
test('a step cannot be skipped', () => {
  for (const status of ['none', 'draft', 'returned', 'submitted', 'approved']) assert.ok(refuses(orgs, who(1, 'high', 1), 'approve', { org_id: 4, status, author_id: 9 }), status);
});
test('accounts are managed from above only', () => {
  const admin = who(1, 'admin', 2), high = who(2, 'high', 1), local = who(3, 'high', 2);
  assert.ok(mayManage(orgs, admin, who(5, 'shepherd', 4)));
  for (const other of [who(5, 'admin', 4), who(5, 'gatherer', 6), local]) assert.ok(!mayManage(orgs, admin, other));
  assert.ok(mayManage(orgs, high, local) && !mayManage(orgs, local, high) && !mayManage(orgs, high, who(8, 'high', 1)) && !mayManage(orgs, high, high));
  assert.ok(!mayGrant(orgs, admin, 'admin', 2) && !mayGrant(orgs, admin, 'gatherer', 6) && mayGrant(orgs, high, 'high', 2) && !mayGrant(orgs, high, 'constructor', 1));
  assert.ok(!mayGrant(orgs, who(1, 'shepherd', 1), 'gatherer', 4));
});

test('a blank is not a zero, and nothing is counted twice', () => {
  const reports = [{ org_id: 4, values: { a: 3 } }, { org_id: 5, values: {} }, { org_id: 6, values: { a: 0 } }];
  const sum = sumUp(orgs, 1, reports, 'a');
  assert.deepEqual([sum.total, sum.counted], [3, 2]);
  assert.deepEqual(sum.rows.map(r => r.value), [3, 0]);
  assert.deepEqual(sumUp(orgs, 2, reports, 'a').rows.map(r => r.value), [3, null]);
  assert.equal(sumUp(orgs, 1, [], 'a').total, null);
});
test('a mission is asked only for its own churches', () => {
  assert.deepEqual(targets(orgs, { org_id: 1, level: 'church' }, 2).map(o => o.id), [4, 5]);
  assert.deepEqual(targets(orgs, { org_id: 1, level: 'mission' }).map(o => o.id), [2, 3]);
});

test('a small count cannot be worked out from what is left', () => {
  // Every table of up to four places with counts of 0 to 12: whatever is hidden has at least two places in it and adds up to 10 or more.
  const go = values => {
    if (values.length > 1) {
      const total = values.reduce((a, b) => a + b, 0), s = hideSmall(people(total, values)), hidden = s.rows.flatMap((r, i) => r.hidden ? [values[i]] : []);
      assert.ok(!(s.total > 0 && s.total < 5));
      for (const r of s.rows) assert.ok(!(r.value > 0 && r.value < 5), String(values));
      if (hidden.length) assert.ok(hidden.length > 1 && hidden.reduce((a, b) => a + b, 0) >= 10, String(values));
    }
    if (values.length < 4) for (let v = values.at(-1) ?? 0; v < 13; v++) go([...values, v]);
  };
  go([]);
  assert.deepEqual(hideSmall(people(3, [1, 2])).rows, []);
  assert.deepEqual(hideSmall({ ...people(50, []), trend: [{ period: '2026', value: 2 }] }).trend[0], { period: '2026', value: null, hidden: true });
});
test('the public copy has no money', () => {
  assert.deepEqual(publicDeck({ slides: [{ ...people(9, []), kind: 'money' }, { ...people(2, []), kind: 'things' }] }).slides.map(s => s.total), [2]);
});
test('a slide speaks of a change only when both periods are complete', () => {
  const rounds = [{ period: '2026 Q1', reports: [4, 5, 6].map(org_id => ({ org_id, values: { a: 10 } })) }, { period: '2026 Q2', reports: [4, 5, 6].map(org_id => ({ org_id, values: { a: 12 } })) }];
  const make = rounds => buildDeck({ orgs, root: 1, form: { org_id: 1, level: 'church', title: 'F', fields: [{ key: 'a', label: 'A', kind: 'people' }] }, rounds, title: 'T', fields: ['a'], places: true }).slides[0];
  assert.equal(headline(make(rounds)), '6 more than in 2026 Q1');
  assert.equal(headline(make([rounds[0], { ...rounds[1], reports: rounds[1].reports.slice(1) }])), '');
});

test('a list cannot ask about one person', () => {
  for (const label of ['Name of the member', 'Phone', 'E-mail address', 'Birthdays', 'Membership number', 'TIN no.', 'Home addresses']) assert.throws(() => fieldsOf([[label, 'people']]), /one person/, label);
  for (const label of ['Membership', 'Baptisms', 'People who need a bed', 'Contacted homes']) assert.equal(fieldsOf([[label, 'people']])[0].label, label);
  assert.throws(() => fieldsOf([['Chairs', 'things', true], ['Chairs needed', 'things']]), /same name/);
  for (const t of Object.values(rules.TEMPLATES)) assert.ok(fieldsOf(t.fields).length);
});
test('a note cannot hold a phone number, an email address or an ID number', () => {
  for (const text of ['Call 0917 000 0000', 'write to someone@example.org', '+63 917-000-0000', 'ID 1234-5678-9']) assert.throws(() => noteOf(text), /totals only/, text);
  assert.equal(noteOf('Rain on 3 October, 40 chairs were wet.'), 'Rain on 3 October, 40 chairs were wet.');
});
test('figures are whole numbers', () => {
  const fields = fieldsOf([['Chairs', 'things', true]]);
  assert.deepEqual(valuesOf(fields, { chairs: '1,200', chairs_needed: ' 0 ', other: '5' }), { chairs: 1200, chairs_needed: 0 });
  for (const bad of ['-1', '1.5', '1e3', 'ten', '9999999999']) assert.throws(() => valuesOf(fields, { chairs: bad }), /whole number/);
});
test('periods follow the Open Knots data standard', () => {
  assert.deepEqual(['2026', '2026-q3', '2026-10', '2026-10-03'].map(periodOf), ['2026', '2026 Q3', '2026-10', '2026-10-03']);
  for (const bad of ['', '10/3/2026', '2026-13', '2026-02-30', '2026 Q5']) assert.throws(() => periodOf(bad));
});
test('the questions point at blanks, jumps and copies', () => {
  const fields = fieldsOf([['A', 'people'], ['B', 'people'], ['C', 'people']]), values = { a: 640, b: 5, c: 9 };
  assert.deepEqual(questions(fields, { a: 1 }, null, []).length, 1);
  assert.match(questions(fields, values, { a: 90, b: 4, c: 9 }, []).join(), /^A went from 90 to 640/);
  assert.match(questions(fields, values, null, [{ name: 'Church B', values: { ...values } }]).join(), /same as in the report of Church B/);
});
test('a table can never hold a formula', () => {
  for (const bad of ['=1+1', '+1', '-1', '@x', '\t=1']) assert.throws(() => line(bad, 'The name'));
  const form = { fields: fieldsOf([['Chairs, folding', 'things']]) };
  assert.equal(csv(orgs, form, '2026 Q3', [{ org_id: 4, at: '2026-10-08T00:00:00Z', values: { chairs_folding: 7 } }]), '\ufeffPeriod,Organization,Level,Parent,Status,Reported,"Chairs, folding"\r\n2026 Q3,Church A,Church,East Mission,Approved,2026-10-08,7');
});
test('nothing in the repository looks like a real person’s contact details', () => {
  for (const file of ['lib/demo.mjs', 'places.json', 'README.md', 'docs/plan.md', 'docs/needs.md', 'docs/privacy.md']) {
    const text = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.(com|org|ph)\b|(\+63|\b09)\d{2}[ -]?\d{3}/, file);
  }
});

test('a zero byte is dropped, and a CSV cell never splits into a new one', () => {
  assert.equal(line('Pier\0 Church', 'The name'), 'Pier Church');
  assert.equal(noteOf('all\0 counted'), 'all counted');
  for (const v of ['A;=1+1', 'A\t=1+1', 'A,=1+1', 'A\r=1+1']) assert.equal(cell(v), '"' + v + '"');
  assert.equal(cell('Harbor Church'), 'Harbor Church');
});
