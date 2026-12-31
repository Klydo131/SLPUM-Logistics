import test from 'node:test';
import assert from 'node:assert/strict';
import { countsOf, differs, goodsAt, refusesMove, seesMove, suggest, thingsOf } from '../lib/goods.mjs';
import { fieldsOf } from '../lib/rules.mjs';

const list = [[1, 'Union', null], [2, 'East', 1], [3, 'West', 1], [4, 'A', 2], [5, 'B', 2], [6, 'C', 3]], orgs = new Map(list.map(([id, name, parent_id]) => [id, { id, name, parent_id }]));
const who = (id, role, org_id) => ({ id, role, org_id }), move = (state, steps = [], from_id = 4, to_id = 5) => ({ from_id, to_id, state, steps });
const form = { fields: fieldsOf([['Chairs', 'things', true], ['Tents', 'things', true], ['Shelter spaces', 'things', true], ['Care groups', 'things'], ['Visitors', 'people']]) };
const report = (org_id, have, need) => ({ org_id, values: { ...(have !== null && { chairs: have }), ...(need !== null && { chairs_needed: need }) } });

test('only things that can be carried, and that are asked for, are moved', () => assert.deepEqual(thingsOf(form).map(t => t.key), ['chairs', 'tents']));
test('each end counts for itself, and only a place that holds both ends arranges', () => {
  const may = (user, step, m) => !refusesMove(orgs, user, step, m);
  assert.ok(may(who(1, 'gatherer', 4), 'send', move('planned'))); assert.ok(!may(who(1, 'high', 5), 'send', move('planned')));
  assert.ok(may(who(2, 'gatherer', 5), 'receive', move('sent'))); assert.ok(!may(who(2, 'high', 4), 'receive', move('sent')));
  assert.ok(may(who(3, 'shepherd', 2), 'cancel', move('planned'))); assert.ok(!may(who(3, 'gatherer', 2), 'cancel', move('planned'))); assert.ok(!may(who(3, 'high', 2), 'cancel', move('planned', [], 4, 6)));
  for (const step of ['arrange', 'constructor', '']) assert.ok(!may(who(9, 'high', 1), step, move('planned')));
});
test('who counted the goods neither receives them nor explains the difference', () => {
  const sent = [{ step: 'send', user_id: 7 }];
  assert.match(refusesMove(orgs, who(7, 'high', 1), 'receive', move('sent', sent)), /You counted/);
  assert.match(refusesMove(orgs, who(7, 'high', 1), 'settle', move('differs', sent)), /You counted/);
  assert.equal(refusesMove(orgs, who(8, 'high', 1), 'settle', move('differs', sent)), '');
  assert.match(refusesMove(orgs, who(8, 'high', 1), 'send', move('received')), /moved on/);
});
test('a place sees its own goods only', () => { assert.ok(seesMove(orgs, who(1, 'gatherer', 5), move('sent'))); assert.ok(!seesMove(orgs, who(1, 'high', 6), move('sent'))); assert.ok(!seesMove(orgs, who(1, 'high', 3), move('sent'))); });
test('what is promised is not there to give a second time', () => {
  const m = (state, chairs) => ({ from_id: 4, to_id: 5, state, items: { chairs } }), at = moves => goodsAt(form, [report(4, 50, 20), report(5, 10, 40)], moves);
  const pick = (moves, id) => { const { left, gap, spare } = at(moves).get(id).chairs; return [left, gap, spare]; };
  assert.deepEqual([pick([], 4), pick([], 5)], [[50, 0, 30], [10, 30, 0]]);
  assert.deepEqual([pick([m('planned', { planned: 25 })], 4), pick([m('planned', { planned: 25 })], 5)], [[25, 0, 5], [10, 5, 0]]);
  const lost = [m('settled', { planned: 25, sent: 24, received: 20 })];
  assert.deepEqual([pick(lost, 4), pick(lost, 5)], [[26, 0, 6], [10, 10, 0]]);
  assert.deepEqual(pick([m('cancelled', { planned: 25 })], 4), [50, 0, 30]);
});
test('a blank is not zero: nothing is suggested for it', () => { const at = goodsAt(form, [report(4, 50, null), report(5, null, 40)], []); assert.deepEqual(suggest(form, at), []); assert.equal(at.get(5).chairs.left, 0); });
test('an idea never gives more than there is to spare, nor more than is missing', () => {
  for (let n = 0; n < 500; n++) {
    const r = () => Math.floor(Math.random() * 40), at = goodsAt(form, [4, 5, 6, 3, 2].map(id => ({ org_id: id, values: { chairs: r(), chairs_needed: r(), tents: r(), tents_needed: r() } })), []), roads = suggest(form, at);
    for (const key of ['chairs', 'tents']) {
      const sum = (end, id) => roads.filter(x => x[end] === id).reduce((a, x) => a + (x.items[key] ?? 0), 0);
      for (const [id, x] of at) { assert.ok(sum('from', id) <= x[key].spare); assert.ok(sum('to', id) <= x[key].gap); }
      const total = pick => [...at.values()].reduce((a, x) => a + x[key][pick], 0);
      assert.equal(roads.reduce((a, x) => a + (x.items[key] ?? 0), 0), Math.min(total('spare'), total('gap')));
    }
    assert.ok(roads.every(x => x.from !== x.to));
  }
});
test('every thing is counted, and 0 is a count', () => {
  const things = thingsOf(form);
  assert.deepEqual(countsOf(things, { chairs: '1,000', tents: '0' }, true), { chairs: 1000, tents: 0 }); assert.throws(() => countsOf(things, { chairs: 1 }, true), /Tents: write how many/); assert.throws(() => countsOf(things, { chairs: '-1' }), /whole number/);
  assert.deepEqual(countsOf(things, { chairs: '3', tents: '0' }), { chairs: 3 });
  assert.ok(differs({ a: { sent: 1, received: 0 } })); assert.ok(!differs({ a: { sent: 0, received: 0 } }));
});
