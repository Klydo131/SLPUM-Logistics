import test from 'node:test';
import assert from 'node:assert/strict';
import { fromCells, mayGet, overTime, partCsv, partsOf, reads, sentence } from '../lib/share.mjs';

const list = [[1, 'Union', null], [2, 'East', 1], [3, 'West', 1], [4, 'A', 2], [5, 'B', 2], [6, 'C', 3]], orgs = new Map(list.map(([id, name, parent_id]) => [id, { id, name, parent_id, closed: id === 5 && false }]));
const table = more => ({ kind: 'figures', title: 'Given', look: 'bars', first: 'Church', heads: ['Bags'], rows: [['A', '1,200'], ['B', '3.5'], ['', ''], ['C', '']], ...more }), one = more => partsOf([table(more)])[0];

test('people write up, down and to their own place, never sideways', () => {
  const to = (role, org_id) => mayGet(orgs, { role, org_id }).map(o => o.id).join();
  assert.equal(to('gatherer', 4), '2,4'); assert.equal(to('admin', 4), '2,4'); assert.equal(to('gatherer', 2), '1,2'); assert.equal(to('shepherd', 2), '1,2,4,5'); assert.equal(to('shepherd', 1), '1,2,3'); assert.equal(to('admin', 1), '1,2,3,4,5,6');
  assert.ok(!mayGet(new Map([...orgs, [5, { ...orgs.get(5), closed: true }]]), { role: 'admin', org_id: 1 }).some(o => o.id === 5));
});
test('being above a place is not enough to read what it got', () => { assert.ok(!reads({ id: 9, org_id: 1 }, { user_id: 8 }, [2])); assert.ok(reads({ id: 9, org_id: 2 }, { user_id: 8 }, [2])); assert.ok(reads({ id: 8, org_id: 4 }, { user_id: 8 }, [2])); });
test('a table keeps numbers, blanks stay blank, and empty rows go', () => assert.deepEqual(one().rows, [['A', 1200], ['B', 3.5], ['C', null]]));
test('figures about single people are refused', () => {
  for (const first of ['Name', 'Member name', 'Phone', 'Address']) assert.throws(() => one({ first }), /single people/);
  for (const first of ['Name of church', 'Church Name', 'Item']) assert.ok(one({ first }));
  assert.throws(() => one({ heads: ['Birthday'] }), /single people/); assert.throws(() => one({ rows: [['0917 123 4567', 1]] }), /phone number/); assert.throws(() => partsOf([{ kind: 'words', text: 'Write to a@b.ph' }]), /phone number/);
  assert.throws(() => fromCells([['Church', 'Birthdate', 'Bags'], ['A', 'x', '2']]), /single people/);
});
test('what cannot be drawn is explained', () => {
  assert.throws(() => one({ rows: [['A', '40%']] }), /signs such as %/); assert.throws(() => one({ rows: [['A', '-1']] }), /not a number/); assert.throws(() => one({ rows: [['A', 1], ['a', 2]] }), /twice/); assert.throws(() => one({ rows: [['A', '']] }), /no numbers yet/);
  assert.throws(() => one({ rows: [['=1+1', 1]] }), /start with a letter/); assert.throws(() => one({ look: 'constructor' }), /how/); assert.throws(() => one({ heads: ['a', 'b', 'c', 'd'] }), /1 to 3/); assert.throws(() => one({ rows: Array.from({ length: 61 }, (_, i) => ['R' + i, i]) }), /more than 60/);
  for (const bad of [null, 'x', [], [{ kind: 'words', text: ' ' }]]) assert.throws(() => partsOf(bad), /Put something/); assert.throws(() => partsOf(Array(9).fill(table())), /8 parts/);
});
test('a pasted table finds its own names, numbers and headings', () => {
  const t = fromCells([['Relief of October'], ['No', 'Church', 'Note', 'Bags', 'Boxes'], ['1', 'A', 'wet', '1,000', '2'], ['2', 'B', '', '30', '']]);
  assert.equal(t.first, 'Church'); assert.deepEqual(t.left, ['Note']); assert.deepEqual(t.heads, ['No', 'Bags', 'Boxes']); assert.deepEqual(t.rows[0], ['A', '1', '1,000', '2']);
  assert.deepEqual(fromCells([['A', '3'], ['B', '5']]).rows.length, 2); assert.deepEqual(fromCells([['Church', '2025', '2026'], ['A', '3', '4']]).heads, ['2025', '2026']);
  assert.equal(fromCells([['January', '3'], ['February', '4']]).look, 'time'); assert.throws(() => fromCells([['A', 'x'], ['B', 'y']]), /No column of numbers/); assert.throws(() => fromCells([['', '']]), /nothing/);
});
test('the sentence says only what the figures say', () => {
  const say = (look, ...rows) => sentence({ look, rows });
  assert.equal(say('bars', ['A', 5], ['B', 9], ['C', null]), 'The most is B, with 9. The least is A, with 5.'); assert.equal(say('bars', ['A', 5], ['B', 5]), 'All the same: 5.'); assert.equal(say('bars', ['A', 5], ['B', 5], ['C', 1]), 'The most is 5, in 2 rows. The least is C, with 1.');
  assert.equal(say('time', ['May', 5], ['June', 2]), 'Down from 5 (May) to 2 (June).'); assert.equal(say('time', ['May', 0.1], ['June', 0.3]), 'Up from 0.1 (May) to 0.3 (June).');
  assert.equal(say('time', ['May', 5], ['June', 9], ['July', 6]), 'Up from 5 (May) to 6 (July). The most was 9 (June).'); assert.equal(say('time', ['May', 5], ['June', 5]), 'The same at the start and at the end: 5.'); for (const look of ['big', 'table']) assert.equal(say(look, ['Liters', 5], ['Families', 9]), ''); assert.equal(say('bars', ['A', 5]), '');
  assert.ok(overTime([['Q1 2026'], ['Q2 2026']])); assert.ok(!overTime([['May'], ['Harbor']])); assert.ok(!overTime([['March for Jesus'], ['May']]));
});
test('the file for Excel keeps commas inside a name', () => assert.equal(partCsv(one({ rows: [['Rice, white', 2]] })), '\ufeffChurch,Bags\r\n"Rice, white",2'));
