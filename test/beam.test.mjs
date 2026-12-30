import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, itemsOf, review } from '../lib/beam.mjs';
import { parseDelimited, makeTable } from '../lib/knots-tables.mjs';
import { csv, fieldsOf } from '../lib/rules.mjs';

const fields = fieldsOf([['Baptisms', 'people'], ['Chairs', 'things', true]]), places = [['Harbor Church', 'none'], ['Pier Church', 'approved'], ['Palm Church', 'returned']].map(([name, status], i) => ({ id: i + 1, name, status, version: i }));
const read = text => review(makeTable('t', parseDelimited(text)), fields, places, '2026 Q3');

test('a file is read by the names of its columns, and nothing is guessed', () => {
  const r = read('Organization,Level,Baptisms,chairs needed,Pastor\n harbor  CHURCH ,Church,4,"1,000",Someone\nHarbor,Church,1,1,\nPier Church,Church,9,9,\nPalm Church,Church,two,1,\nCoral Church,,1,1,');
  assert.deepEqual(r.ready.map(x => [x.org, x.version, x.values]), [[1, 0, { baptisms: 4, chairs_needed: 1000 }]]);
  assert.deepEqual(r.rows.map(x => x.skip ?? x.stop.join()), ['', 'Not found. Is it Harbor Church?', 'Already sent', 'Baptisms is not a whole number: two', 'This place is not in this request']);
  assert.deepEqual([r.missing, r.unread], [['Chairs'], ['Pastor']]);
});
test('a place that stands in a file twice is never added up or chosen', () => assert.equal(read('Church,Baptisms\nHarbor Church,4\nHarbor Church,5').ready.length, 0));
test('rows of another period are left out', () => assert.deepEqual(read('Period,Church,Baptisms\n2026 Q2,Harbor Church,4\n2026-Q3,Palm Church,5').ready.map(x => x.org), [3]));
test('a file without any known column is refused', () => assert.throws(() => read('Church,Goats\nHarbor Church,4'), /No column/));
test('the file this app writes can be read by it again', () => {
  const orgs = new Map([[9, { id: 9, name: 'East Mission', level: 'mission', parent_id: null }], [1, { id: 1, name: 'Harbor Church', level: 'church', parent_id: 9 }]]);
  assert.deepEqual(read(csv(orgs, { fields }, '2026 Q3', [{ org_id: 1, at: '2026-10-08T00:00:00Z', values: { baptisms: 0, chairs: 7 } }])).ready[0].values, { baptisms: 0, chairs: 7 });
});

test('the reasons always lead from the first total to the second', () => {
  const r = compare([['A', 10], ['B', 5], ['C', 7], ['D', 4], ['0012', 3]], [['a ', 6], ['A', 4], ['B', 9], ['D', 3], ['12', 3]], 1);
  assert.equal(r.from + r.why.reduce((n, w) => n + w.by, 0), r.to);
  assert.deepEqual(Object.fromEntries(r.items.map(i => [i.name, i.outcome])), { C: 'first', B: 'different', '0012': 'first', 12: 'second', D: 'agree', A: 'agree' });
  assert.deepEqual(r.alike, [['0012', '12']]);
  // The same for a thousand made-up lists.
  for (let n = 0; n < 1000; n++) { const list = () => Array.from({ length: 6 }, () => ['x' + Math.floor(Math.random() * 6), Math.random() < .1 ? null : Math.floor(Math.random() * 20)]), t = compare(list(), list(), n % 5); assert.equal(t.from + t.why.reduce((a, w) => a + w.by, 0), t.to); }
});
test('blank is not zero', () => assert.equal(compare([['A', 0]], [['A', null]]).items[0].outcome, 'different'));
test('a second list holds names of things and whole numbers', () => { assert.deepEqual(itemsOf([['Harbor', '1,200']]), [['Harbor', 1200]]); for (const bad of [[], [['=1+1', 1]], [['A', -1]], [['a@b.co', 1]]]) assert.throws(() => itemsOf(bad)); });
