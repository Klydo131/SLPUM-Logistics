// The store on PostgreSQL. Without TEST_DATABASE_URL it runs inside this program. With it, on a real server, in a database that may be emptied.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connect, inMemory, migrations } from '../lib/db.mjs';
import { PASSWORD, fill } from '../lib/demo.mjs';
import { codeAt, stepAt } from '../lib/second.mjs';
import { openStore } from '../lib/store.mjs';

let now = Date.now(), db, owner, s, made, org;
const real = process.env.TEST_DATABASE_URL;
// Some checks are about the owner of the database. Inside this program there is one connection, so it changes hats.
const asOwner = async work => {
  if (real) return work(owner);
  await owner.exec('reset role');
  try { return await work(owner); } finally { await owner.exec('set role slpum_app'); }
};
before(async () => {
  owner = real ? await connect(real) : await inMemory();
  await owner.exec('drop schema if exists slpum cascade');
  for (const sql of migrations()) await owner.exec(sql);
  // The store is used through the app's own login, as it is for real, so a right that it lacks shows up here.
  if (real) {
    await owner.exec("alter role slpum_app with login password 'only for tests'");
    const address = new URL(real); address.username = 'slpum_app'; address.password = 'only for tests';
    db = await connect(address.href);
  } else { db = owner; await db.exec('set role slpum_app'); }
  s = openStore(db, () => now); made = await fill(s);
  const orgs = [...(await s.orgs()).values()]; org = name => orgs.find(o => o.name === name).id;
});
after(async () => {
  if (real) { await db.close(); await owner.exec('alter role slpum_app with nologin password null'); }
  await owner.close();
});
const no = (work, pattern) => assert.rejects(work, error => { assert.match(error.message, pattern); return true; });
const inn = async name => s.user(await s.signIn(name, PASSWORD));

test('a report goes from the church to an approved total', async () => {
  const harbor = org('Harbor Church'), go = (who, step, more) => s.act(who, made.storm, harbor, step, more), total = async () => (await s.reportsIn(made.storm, true)).length, start = await total();
  assert.equal(await go(made.gatherer, 'submit', { version: 0, food_packs: '1,000', food_packs_needed: '40' }), 1);
  await no(go(made.gatherer, 'validate', { version: 1 }), /cannot do/);
  await no(go(made.shepherd, 'return', { version: 1, why: '' }), /Write a reason/);
  await go(made.shepherd, 'return', { version: 1, why: 'Is it 100?' });
  await go(made.gatherer, 'submit', { version: 2, food_packs: '100', food_packs_needed: '40' });
  await go(made.shepherd, 'validate', { version: 3 });
  await no(go(made.shepherd, 'approve', { version: 4 }), /cannot do/);
  assert.equal(await total(), start);
  await go(made.admin, 'approve', { version: 4 });
  assert.equal(await total(), start + 1);
  const trail = await s.history((await s.report(made.high, made.storm, harbor)).id);
  assert.deepEqual(trail.map(x => x.step), ['submit', 'return', 'submit', 'validate', 'approve']);
  assert.equal(trail[0].values.food_packs, 1000);
  await no(go(made.high, 'constructor', { version: 5 }), /cannot do/);
});
test('approving works only on the figures that were on the screen, and never by who wrote them', async () => {
  const id = org('Mangrove Church'), r = await s.report(made.high, made.quarter, id);
  await no(s.act(made.admin, made.quarter, id, 'validate', { version: r.version - 1 }), /Someone changed/);
  await s.act(made.shepherd, made.quarter, id, 'correct', { version: r.version, why: 'Typed wrong', membership: 100 });
  await no(s.act(made.shepherd, made.quarter, id, 'validate', { version: r.version + 1 }), /someone else has to check/);
});
test('two people who press at the same moment never both win', async () => {
  const id = org('Pier Church'), { version } = await s.report(made.high, made.quarter, id);
  const both = await Promise.allSettled([s.act(made.shepherd, made.quarter, id, 'validate', { version }), s.act(made.admin, made.quarter, id, 'return', { version, why: 'Look again' })]);
  assert.deepEqual(both.map(x => x.status).sort(), ['fulfilled', 'rejected']);
});
test('saving while typing keeps the version, and a mistake changes nothing', async () => {
  const id = org('Harbor Church'), go = (step, more) => s.act(made.gatherer, made.quarter, id, step, more);
  assert.equal(await go('save', { version: 0, membership: 5 }), 1);
  await no(go('save', { version: 0, membership: 6 }), /Someone changed/);
  await no(go('submit', { version: 1, membership: 'many', visitors: '77' }), /whole number/);
  assert.deepEqual((await s.report(made.high, made.quarter, id)).values, { membership: 5 });
});
test('nobody reaches a place beside or above their own', async () => {
  const cedar = org('Cedar Church'), { gatherer: g, shepherd: p, admin: a } = made;
  await no(s.report(g, made.storm, org('Pier Church')), /does not exist/); await no(s.report(p, made.storm, cedar), /does not exist/);
  await no(s.deck(p, made.union), /does not exist/); await no(s.deck(g, made.union), /does not exist/);
  for (const work of [s.people(p), s.log(a), s.checks(g, made.storm), s.check(g, made.check), s.saveDeck(g, null, { roundId: made.storm, title: 'A', fields: ['blankets'] }), s.ask(p, {}), s.addPlace(a, 'New', 'church', org('Example Coast Mission')), s.addPerson(p, { role: 'gatherer', org: org('Pier Church') }), s.addPerson(a, { username: 'boss', name: 'Boss', role: 'high', org: org('Pier Church') })]) await no(work, /cannot do/);
  assert.deepEqual((await s.round(p, made.storm)).places.map(o => o.name), ['Harbor Church', 'Lighthouse Church', 'Mangrove Church', 'Pier Church']);
  await no(s.sendMany(g, made.storm, [{ org: cedar, version: 0, values: { blankets: 1 } }]), /does not exist/);
  for (const id of ['1; drop table slpum.orgs', '0', '', undefined, '99999999999']) await no(s.round(made.high, id), /does not exist/);
});

test('many reports are sent together or not at all, and still need a second person', async () => {
  const round = await s.askAgain(made.admin, (await s.round(made.high, made.quarter)).form_id, '2023 Q1', '2023-04-10'), [one, two] = ['Coral Church', 'Palm Church'].map(org), row = (id, values) => ({ org: id, version: 0, values });
  await no(s.sendMany(made.high, round, [row(one, { baptisms: '4' }), row(two, { baptisms: '-1' })]), /whole number/);
  assert.equal((await s.reportsIn(round)).length, 0);
  await no(s.sendMany(made.high, round, [row(one, { baptisms: 1 }), row(one, { baptisms: 1 })]), /twice/);
  assert.equal(await s.sendMany(made.high, round, [row(one, { baptisms: 4 }), row(two, { baptisms: 0 })]), 2);
  await no(s.act(made.high, round, one, 'validate', { version: 1 }), /someone else has to check/);
  await s.act(made.admin, round, one, 'validate', { version: 1 });
});
test('a decision about a difference stands only for the amounts that were seen', async () => {
  const look = async () => (await s.check(made.shepherd, made.check)).result, pier = (await look()).items.find(i => i.name === 'Pier Church'), pick = JSON.stringify({ key: pier.key, one: pier.one, two: pier.two });
  assert.ok(pier.open);
  await no(s.decide(made.shepherd, made.check, [pick], 'accept', ''), /Say why/);
  await no(s.decide(made.shepherd, made.check, [JSON.stringify({ key: pier.key, one: 1, two: 2 })], 'accept', 'Fine'), /amount changed/);
  await s.decide(made.shepherd, made.check, [pick], 'dispute', 'The truck list says 23');
  assert.ok(!(await look()).items.find(i => i.name === 'Pier Church').open);
  const { version } = await s.report(made.high, made.storm, org('Pier Church'));
  await s.act(made.admin, made.storm, org('Pier Church'), 'reopen', { version, why: 'Count again' });
  const after = (await look()).items.find(i => i.name === 'Pier Church');
  assert.ok(after.open && after.before.length === 1 && !after.stands);
  const above = await s.saveCheck(made.admin, made.storm, { key: 'blankets', title: 'Union list', items: [['A', 1]] });
  await no(s.check(made.shepherd, above), /does not exist/); await no(s.deleteCheck(made.shepherd, above), /does not exist/);
  assert.ok(!(await s.checks(made.shepherd, made.storm)).some(c => c.id === above));
  await no(s.saveCheck(made.shepherd, made.storm, { key: 'blankets', title: 'List', items: [['Juan 0917 123 4567', 1]] }), /phone number/);
});

test('goods are followed from the plan to an explained difference', async () => {
  const { shepherd: p, admin: a, high: h, storm } = made, [pier, light, mangrove, cedar, harbor] = ['Pier Church', 'Lighthouse Church', 'Mangrove Church', 'Cedar Church', 'Harbor Church'].map(org), bare = { version: 1 };
  const blankets = async id => (await s.goods(p, storm)).at.get(id).blankets, had = await blankets(mangrove), id = await s.arrange(p, storm, { from: mangrove, to: harbor, blankets: '3' });
  assert.equal((await blankets(mangrove)).left, had.left - 3);
  const clerk = await s.move(made.gatherer, id);
  assert.deepEqual([clerk.from, clerk.steps.map(x => x.who)], ['Mangrove Church', ['Example Coast Mission']]);
  await no(s.moveOn(made.gatherer, id, 'send', { ...bare, blankets: 3 }), /cannot do/);
  await no(s.moveOn(a, id, 'send', { ...bare, blankets: 0 }), /Nothing leaves/); await no(s.moveOn(a, id, 'send', bare), /write how many/);
  await s.moveOn(a, id, 'send', { ...bare, blankets: 3 });
  await no(s.moveOn(p, id, 'cancel', { version: 2, why: 'Late' }), /moved on/); await no(s.moveOn(a, id, 'receive', { version: 2, blankets: 3 }), /You counted/);
  await no(s.moveOn(made.gatherer, id, 'receive', { version: 1, blankets: 3 }), /Someone changed/);
  await s.moveOn(made.gatherer, id, 'receive', { version: 2, blankets: 2 });
  assert.equal((await s.move(p, id)).state, 'differs');
  await no(s.moveOn(made.gatherer, id, 'settle', { version: 3, why: 'Wet' }), /cannot do/); await no(s.moveOn(p, id, 'settle', { version: 3, why: '' }), /Write a reason/); await no(s.moveOn(p, id, 'settle', { version: 3, why: 'Call 0917 123 4567' }), /phone number/);
  await s.moveOn(p, id, 'settle', { version: 3, why: 'One was wet and left behind' });
  const done = await s.move(p, id);
  assert.deepEqual([done.state, done.items.blankets, done.steps.map(x => x.step)], ['settled', { planned: 3, sent: 3, received: 2 }, ['arrange', 'send', 'receive', 'settle']]);
  assert.ok(!(await s.moves(made.gatherer)).some(m => m.id === made.moves[0])); await no(s.move(made.gatherer, made.moves[0]), /does not exist/);
  // Nobody arranges for a place outside their own, with more than there is, or without a report.
  for (const [user, form, words] of [[p, { from: light, to: cedar, blankets: 1 }, /cannot do/], [made.gatherer, { from: light, to: pier, blankets: 1 }, /cannot do/], [p, { from: pier, to: pier, blankets: 1 }, /two different/], [p, { from: light, to: pier, blankets: 99999 }, /left to give/], [p, { from: light, to: pier }, /at least one/], [p, { from: light, to: pier, shelter_spaces: 1 }, /at least one/]]) await no(s.arrange(user, storm, form), words);
  await no(s.arrange(p, storm, { from: pier, to: light, blankets: 1 }), /not approved/);
  await s.arrange(h, storm, { from: light, to: cedar, blankets: 1 });
});
test('two people cannot promise the same goods at the same moment', async () => {
  const { left } = (await s.goods(made.admin, made.storm)).at.get(org('Coral Church')).food_packs, ask = to => s.arrange(made.admin, made.storm, { from: org('Coral Church'), to: org(to), food_packs: left });
  assert.ok(left > 0);
  assert.deepEqual((await Promise.allSettled([ask('Palm Church'), ask('Lagoon Church')])).map(x => x.status).sort(), ['fulfilled', 'rejected']);
});

test('a shared page is read by those who got it, and by nobody else', async () => {
  const { gatherer: g, shepherd: p, admin: a, high: h, page, up } = made, words = [{ kind: 'words', text: 'Only for the mission' }];
  assert.ok((await s.shares(g)).some(x => x.id === page && x.fresh)); await s.seeShare(g, page); await s.seeShare(g, page); assert.ok(!(await s.shares(g)).some(x => x.fresh));
  assert.deepEqual((await s.readShare(p, page)).to.filter(o => o.seen).map(o => o.name), ['Harbor Church']);
  assert.ok((await s.readShare(g, page)).to.every(o => !('seen' in o)));
  for (const user of [a, h]) { await no(s.readShare(user, up), /does not exist/); await no(s.seeShare(user, up), /does not exist/); await no(s.takeBack(user, up), /does not exist/); assert.ok(!(await s.shares(user)).some(x => x.id === up)); }
  await no(s.takeBack(p, up), /cannot do/); assert.ok(!(await s.readShare(p, up)).mayTake);
  const send = more => s.share(g, { title: 'A page', parts: words, to: [org('Example Coast Mission')], sure: true, ...more });
  await no(send({ to: [org('Pier Church')] }), /cannot do/); await no(send({ to: [] }), /who gets/); await no(send({ sure: false }), /tick/); await no(send({ title: 'Call 0917 123 4567' }), /phone number/);
  const id = await send(); await s.takeBack(g, id);
  assert.deepEqual((await db.query('SELECT title, parts, taken FROM slpum.shares WHERE id = $1', [id]))[0], { title: 'Taken back', parts: [], taken: true });
  for (let i = 0; i < 18; i++) await send(); await no(send(), /20 pages/);
  now += 366 * 864e5; try { await no(s.readShare(p, up), /does not exist/); await send(); assert.equal((await db.query('SELECT count(*)::int AS n FROM slpum.shares', []))[0].n, 1); } finally { now -= 366 * 864e5; }
});
test('talk beside a report is read only by those who may open the report', async () => {
  const { gatherer: g, shepherd: h, admin: a, high: top } = made, at = 'report:' + made.storm + ':' + org('Harbor Church'), words = async (u, t = at) => (await s.talk(u, t)).list.map(m => m.words);
  const other = await s.user(await s.join((await s.addPerson(top, { username: 'cedar.clerk', name: 'Clerk of Cedar', role: 'gatherer', org: org('Cedar Church') })).link, PASSWORD));
  assert.deepEqual((await s.talk(g, at)).readers, ['Harbor Church', 'Example Coast Mission', 'Example Union Mission']);
  assert.equal((await words(g)).length, 2); assert.equal((await words(a)).length, 2);
  for (const t of [at, 'move:' + made.moves[0]]) { await no(s.talk(other, t), /does not exist/); await no(s.sayAt(other, t, 'Hello'), /does not exist/); }
  assert.equal((await s.unread(other)).length, 0);
  for (const t of ['report:' + made.storm + ':999', 'report:999:1', 'move:999', 'share:1', 'x', '__proto__']) await no(s.talk(g, t), /does not exist/);
  await no(s.sayAt(g, at, '   '), /Write something/); await no(s.sayAt(g, at, 'Call 0917 123 4567'), /phone number/); await no(s.sayAt(g, at, 'a'.repeat(501)), /500/);
});
test('what is new is told once, and by place when the other side is not in your own line', async () => {
  const { gatherer: g, shepherd: h, admin: a } = made, at = 'report:' + made.storm + ':' + org('Harbor Church');
  await s.sayAt(g, at, 'Thank you');
  assert.ok((await s.unread(h)).some(x => x.topic === at && x.who === 'Clerk of Harbor Church')); await s.talk(h, at); assert.ok((await s.unread(h)).some(x => x.topic === at));
  await s.talk(h, at, true); assert.ok(!(await s.unread(h)).some(x => x.topic === at)); assert.ok(!(await s.unread(a)).some(x => x.topic === at));
});
test('a message can be taken back, or removed by an Admin, and the words are then gone from the database', async () => {
  const { gatherer: g, shepherd: h, admin: a, high: top } = made, at = 'report:' + made.storm + ':' + org('Harbor Church'), last = async () => (await s.talk(g, at)).list.at(-1);
  await s.sayAt(g, at, 'Sent by mistake'); const mine = (await last()).id, row = async id => (await db.query('SELECT body, taken FROM slpum.talk WHERE id = $1', [id]))[0];
  await no(s.takeWords(h, mine), /cannot do/); await no(s.removeWords(h, mine, 'Because'), /cannot do/); await no(s.removeWords(g, mine, 'Because'), /cannot do/);
  await s.takeWords(g, mine); assert.deepEqual(await row(mine), { body: '', taken: 'writer' }); await no(s.takeWords(g, mine), /does not exist/);
  await s.sayAt(g, at, 'Something unkind'); const second = (await last()).id;
  await no(s.removeWords(a, second, ''), /Write a reason/); assert.ok((await s.talk(a, at)).list.at(-1).mayRemove); await s.removeWords(a, second, 'Not kind');
  assert.deepEqual(await row(second), { body: '', taken: 'admin' }); assert.ok((await s.log(top)).some(l => l.what === 'Removed a message: Not kind'));
});
test('each place that got a shared page talks with the sender alone', async () => {
  const { gatherer: g, shepherd: h, admin: a } = made, send = (u, to) => s.share(u, { title: 'A page to talk about', parts: [{ kind: 'words', text: 'Hello' }], to, sure: true });
  now += 2 * 3600e3;
  const page = await send(h, [org('Harbor Church'), org('Pier Church')]), up = await send(g, [g.org_id]), harbor = 'share:' + page + ':' + org('Harbor Church'), pier = 'share:' + page + ':' + org('Pier Church');
  await s.sayAt(g, harbor, 'Which day was the busiest?');
  assert.deepEqual((await s.threads(h, page)).map(t => t.place), ['Harbor Church']); assert.deepEqual((await s.threads(g, page)).map(t => t.topic), [harbor]);
  await no(s.talk(g, pier), /does not exist/); await no(s.sayAt(g, pier, 'Hello'), /does not exist/); await no(s.talk(a, harbor), /does not exist/);
  await no(s.talk(h, 'share:' + page + ':' + org('Cedar Church')), /does not exist/);
  await s.sayAt(h, harbor, 'Wednesday'); assert.ok((await s.unread(g)).some(x => x.topic === harbor));
  await s.sayAt(g, 'share:' + up + ':' + g.org_id, 'For my own place');
  await s.takeBack(h, page); assert.equal((await db.query("SELECT count(*)::int AS n FROM slpum.talk WHERE topic LIKE $1", ['share:' + page + ':%']))[0].n, 0); await no(s.talk(g, harbor), /does not exist/);
});
test('nobody floods a page, and old talk is erased', async () => {
  const { high: top } = made, at = 'move:' + made.moves[1], then = now;
  now += 11 * 60e3; for (let i = 0; i < 10; i++) await s.sayAt(top, at, 'Message ' + i); await no(s.sayAt(top, at, 'One more'), /Wait a little/);
  now += 11 * 60e3; await s.sayAt(top, at, 'Later');
  try {
    now = then + 800 * 864e5; assert.equal((await s.talk(top, at)).list.length, 0); assert.equal((await s.unread(made.admin)).length, 0);
    await no(s.sayAt(top, at, 'Too late'), /more than a year old/);
  } finally { now = then; }
});
test('the totals for a page name no church and hold no money', async () => {
  const { admin: a, high: h, shepherd: p } = made, id = await s.ask(a, { title: 'Repairs', level: 'church', fields: [['Chairs', 'things'], ['Repair cost', 'money']], period: '2026', due: '2027-01-01' }), values = { chairs: 7, repair_cost: 900 };
  for (const [i, [user, step]] of [[p, 'submit'], [a, 'validate'], [h, 'approve']].entries()) await s.act(user, id, org('Pier Church'), step, { version: i, ...values });
  assert.deepEqual(await s.totals(p, id), { title: 'Repairs', period: '2026', expected: 4, counted: 1, rows: [['Chairs', 7]] });
});

test('the public sees a frozen copy, without notes, accounts or small counts', async () => {
  const row = await s.deck(made.admin, made.growth), first = await s.shared(row.token);
  assert.doesNotMatch(row.snapshot, /note|author|Clerk|"value":[1-4][,}]/);
  await s.saveDeck(made.admin, made.growth, { title: 'Changed', fields: ['visitors'], places: true });
  assert.deepEqual(await s.shared(row.token), first);
  assert.ok((await s.publicCopy(await s.deck(made.admin, made.growth))).stale);
  await no(s.publish(made.shepherd, made.growth, 'x'), /cannot do/);
  await no(s.publish(made.admin, made.growth, 'x'), /figures changed/);
  await s.unpublish(made.admin, made.growth);
  await no(s.shared(row.token), /does not exist/); await no(s.shared('null'), /does not exist/);
});

test('a suspended person is out at once, and an equal cannot suspend an equal', async () => {
  const key = await s.signIn('gatherer', PASSWORD);
  await s.suspend(made.admin, made.gatherer.id, 'Sent made-up figures twice');
  assert.equal(await s.user(key), undefined);
  await no(s.signIn('gatherer', PASSWORD), /not right/);
  await s.restore(made.admin, made.gatherer.id);
  assert.ok(await inn('Gatherer'));
  await no(s.suspend(made.admin, made.high.id, 'No'), /cannot do/); await no(s.suspend(made.admin, made.admin.id, 'No'), /cannot do/);
  assert.ok((await s.log(made.high)).some(l => l.about === 'gatherer' && l.what === 'Suspended: Sent made-up figures twice'));
});
test('a link works once and for 7 days, and a new one ends the old password', async () => {
  const late = await s.addPerson(made.admin, { username: 'late', name: 'Clerk', role: 'gatherer', org: org('Palm Church') }), id = (await s.people(made.admin)).find(u => u.username === 'late').id;
  await no(s.addPerson(made.admin, { username: 'LATE', name: 'Clerk', role: 'gatherer', org: org('Palm Church') }), /already has this username/);
  now += 8 * 24 * 3600e3;
  await no(s.join(late.link, PASSWORD), /does not exist/);
  const { link } = await s.newLink(made.admin, id);
  await no(s.join(link, 'short'), /12 characters/);
  assert.equal((await s.user(await s.join(link, PASSWORD))).username, 'late');
  await no(s.join(link, PASSWORD), /does not exist/);
  await s.newLink(made.admin, id);
  await no(s.signIn('late', PASSWORD), /not right/);
});
test('sessions end after 12 hours', async () => { const key = await s.signIn('shepherd', PASSWORD); assert.ok(await s.user(key)); now += 13 * 3600e3; assert.equal(await s.user(key), undefined); });
test('guessing a password is stopped after ten tries, and starts again after 15 minutes', async () => {
  for (let i = 0; i < 10; i++) await no(s.signIn('Nobody', 'x'), /not right/);
  await no(s.signIn('nobody', 'x'), /Too many tries/); now += 16 * 60e3; await no(s.signIn('nobody', 'x'), /not right/);
});
test('the second step: a password alone, an old code and a guess open nothing', async () => {
  const { admin: a, high: h } = made, code = (secret, more = 0) => codeAt(secret, stepAt(now) + more), later = () => { now += 60e3; }, ask = e => e.ask;
  const { link } = await s.addPerson(h, { username: 'twostep', name: 'Second Admin', role: 'admin', org: h.org_id }), key = await s.join(link, PASSWORD), user = await s.user(key), other = await s.signIn('twostep', PASSWORD);
  assert.equal(user.second, false);
  await no(s.startSecond(user, 'wrong password'), /not right/); const secret = await s.startSecond(user, PASSWORD);
  await no(s.setSecond(user, { password: PASSWORD, secret, code: '000000' === code(secret) ? '111111' : '000000' }), /code is not right/); await no(s.setSecond(user, { password: PASSWORD, secret: 'short', code: '1' }), /Start again/);
  const on = await s.setSecond(user, { password: PASSWORD, secret, code: code(secret) });
  assert.equal(on.codes.length, 8); assert.equal(await s.user(key), undefined); assert.equal(await s.user(other), undefined); assert.ok((await s.user(on.session)).second);
  // Nothing in the table gives the secret or the backup codes away.
  const [row] = await db.query("SELECT * FROM slpum.users WHERE username = 'twostep'", []); assert.ok(![secret, ...on.codes].some(x => JSON.stringify(row).includes(x)));
  await assert.rejects(s.signIn('twostep', PASSWORD), e => e.ask === 'code' && /second step/.test(e.message)); await assert.rejects(s.signIn('twostep', 'wrong password'), e => !ask(e));
  await no(s.signIn('twostep', PASSWORD, { code: code(secret) }), /used already/); later();
  const fine = code(secret); assert.ok(await s.signIn('twostep', PASSWORD, { code: fine.slice(0, 3) + ' ' + fine.slice(3) })); await no(s.signIn('twostep', PASSWORD, { code: fine }), /used already/); await no(s.signIn('twostep', PASSWORD, { code: code(secret, 5) }), /not right/);
  // A backup code works once. A remembered device skips the code, not the password, and only for its own account.
  assert.ok(await s.signIn('twostep', PASSWORD, { code: on.codes[2].toLowerCase() })); await no(s.signIn('twostep', PASSWORD, { code: on.codes[2] }), /not right/);
  const device = await s.remember(user), strange = await s.remember(a); assert.ok(await s.signIn('twostep', PASSWORD, { device })); await no(s.signIn('twostep', 'wrong password', { device }), /not right/); await no(s.signIn('twostep', PASSWORD, { device: strange }), /second step/); assert.equal(await s.user(device), undefined);
  now += 31 * 864e5; try { await no(s.signIn('twostep', PASSWORD, { device }), /second step/); } finally { now -= 31 * 864e5; }
  // A new password keeps the second step and forgets the devices.
  later(); await s.changePassword(user, PASSWORD, 'another long password'); await no(s.signIn('twostep', 'another long password', { device }), /second step/); assert.ok(await s.signIn('twostep', 'another long password', { code: code(secret) })); assert.ok(await s.signIn('twostep', 'another long password', { code: on.codes[0] }));
  // Moving it needs the old one, and an Admin cannot turn it off.
  const password = 'another long password', next = await s.startSecond(user, password); await no(s.setSecond(user, { password, secret: next, code: code(next) }), /old phone/); later(); await s.setSecond(user, { password, secret: next, code: code(next), old: on.codes[1] }); later();
  await no(s.signIn('twostep', password, { code: code(secret) }), /not right/); await no(s.endSecond(user, { password, code: code(next) }), /always has/);
  for (let i = 0; i < 9; i++) await no(s.signIn('twostep', password, { code: 'AAAA' }), /not right/); await no(s.signIn('twostep', password, { code: code(next) }), /Wait a day/);
  // The way back in for someone who lost everything: from the server, and from an Admin.
  assert.equal((await s.user(await s.join(await s.rescue('twostep'), PASSWORD))).second, false); assert.ok(await s.signIn('twostep', PASSWORD));
  const back = await s.newLink(h, user.id); assert.equal((await s.user(await s.join(back.link, PASSWORD))).second, false);
  await s.removePerson(h, user.id);
});
test('one code cannot open two doors at the same moment', async () => {
  const g = made.gatherer, secret = await s.startSecond(g, PASSWORD), { codes } = await s.setSecond(g, { password: PASSWORD, secret, code: codeAt(secret, stepAt(now)) }); now += 60e3;
  for (const code of [codeAt(secret, stepAt(now)), codes[0]]) assert.deepEqual((await Promise.allSettled([1, 2, 3].map(() => s.signIn('gatherer', PASSWORD, { code })))).map(x => x.status).sort(), ['fulfilled', 'rejected', 'rejected']);
  await no(s.endSecond(g, { password: PASSWORD, code: '1' }), /not right/); await s.endSecond(g, { password: PASSWORD, code: codes[1] }); assert.ok(await s.signIn('gatherer', PASSWORD));
});
test('removing an account erases who it was and keeps the reports', async () => {
  const { id } = made.gatherer; await s.removePerson(made.admin, id);
  assert.deepEqual((await db.query('SELECT username, name, password, state FROM slpum.users WHERE id = $1', [id]))[0], { username: 'removed ' + id, name: 'Removed account', password: null, state: 'removed' });
  assert.doesNotMatch(JSON.stringify(await s.log(made.high)), /"gatherer"|Clerk of Harbor/);
  assert.ok((await s.history((await s.report(made.high, made.storm, org('Harbor Church'))).id)).some(x => x.who === 'Removed account'));
});
test('every check above ran as the app’s own login', async () => assert.equal((await db.query('select current_user as who', []))[0].who, 'slpum_app'));
test('history and the log cannot be changed, not by the app and not by the owner', async () => {
  for (const sql of ["UPDATE slpum.history SET why = ''", 'DELETE FROM slpum.log', "UPDATE slpum.move_steps SET why = ''", 'DELETE FROM slpum.moves']) await no(db.query(sql, []), /permission denied/);
  await asOwner(async o => { for (const sql of ["UPDATE slpum.history SET why = ''", 'DELETE FROM slpum.history', "UPDATE slpum.log SET what = ''", 'DELETE FROM slpum.log', 'TRUNCATE slpum.log', 'DELETE FROM slpum.move_steps']) await no(o.query(sql, []), /never changed/); });
});
test('the app’s login reaches nothing beside its own tables', async () => {
  await asOwner(o => o.exec('drop table if exists public.neighbor; create table public.neighbor (secret text)'));
  await no(db.query('select * from public.neighbor', []), /permission denied/);
  await asOwner(o => o.exec('drop table public.neighbor'));
});
test('nothing but the app’s own server can read a table', () => asOwner(async o => {
  const open = await o.query("select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'slpum' and c.relkind = 'r' and not c.relrowsecurity", []);
  assert.deepEqual(open, []);
  await o.exec('drop role if exists slpum_stranger; create role slpum_stranger');
  await no(o.together(async ask => { await ask('set local role slpum_stranger', []); return ask('select * from slpum.users', []); }), /permission denied/);
  await o.exec('drop role slpum_stranger');
}));

// An account of its own, which no other test has touched.
const fresh = async username => {
  const high = await s.user(await s.signIn('admin', PASSWORD));
  await s.join((await s.addPerson(high, { username, name: 'Test Person', role: 'gatherer', org: org('Harbor Church') })).link, PASSWORD);
};
test('a stranger who guesses does not lock the owner out', async () => {
  now += 16 * 60e3;
  await fresh('owner.one');
  const guess = from => s.signIn('owner.one', 'x', { from });
  for (let i = 0; i < 10; i++) await no(guess('192.0.2.1'), /not right/);
  await no(guess('192.0.2.1'), /Too many tries/);
  assert.ok(await s.signIn('owner.one', PASSWORD, { from: '192.0.2.2' }), 'the owner still gets in from another network');
  await no(s.signIn('owner.one', PASSWORD, { from: '192.0.2.1' }), /Too many tries/);
  now += 16 * 60e3;
  for (let i = 0; i < 100; i++) await s.signIn('someone' + i, 'x', { from: '192.0.2.3' }).catch(() => {});
  await no(s.signIn('owner.one', PASSWORD, { from: '192.0.2.3' }), /from this network/);
  now += 16 * 60e3;
});
test('a username with a look-alike letter is nobody', async () => {
  await no(s.signIn('adm\u0130n', PASSWORD), /not right/);
});
test('what a stranger types as a username cannot reach the count of wrong codes', async () => {
  now += 25 * 3600e3;
  const id = (await db.query("SELECT id FROM slpum.users WHERE username = 'shepherd'", []))[0].id;
  await no(s.signIn('code ' + id, 'x'), /not right/);
  const { n } = (await db.query("SELECT count(*)::int AS n FROM slpum.tries WHERE key = encode(sha256(convert_to($1, 'UTF8')), 'hex')", ['code ' + id]))[0];
  assert.equal(n, 0);
  now += 25 * 3600e3;
});
test('names hold no phone number or email address, and a zero byte is no crash', async () => {
  await fresh('owner.two');
  const me = await inn('owner.two');
  await no(s.rename(me, 'Ana 0917 123 4567'), /phone number/);
  await no(s.rename(me, 'Ana ana@example.org'), /email/);
  await s.rename(me, 'Practice\0 Gatherer');
  assert.equal((await inn('owner.two')).name, 'Practice Gatherer');
});

test('a pasted column adds every place, or none of them', async () => {
  const high = await s.user(await s.signIn('admin', PASSWORD)), mission = org('Example Coast Mission'), count = async () => (await s.orgs()).size, before = await count();
  assert.equal(await s.addPlace(high, 'North Church\r\n\n  South Church  \nEast Church\n', 'church', mission), 3);
  assert.equal(await count(), before + 3);
  await no(s.addPlace(high, 'West Church\nharbor church', 'church', mission), /already exists: harbor church/);
  await no(s.addPlace(high, 'West Church\nWest Church', 'church', mission), /already exists/);
  await no(s.addPlace(high, 'West Church\tHill Church', 'church', mission), /one column/);
  await no(s.addPlace(high, 'West Church\n=1+1', 'church', mission), /start with a letter/);
  await no(s.addPlace(high, ' \n ', 'church', mission), /is empty/);
  await no(s.addPlace(high, Array.from({ length: 501 }, (_, i) => 'Church ' + i).join('\n'), 'church', mission), /500/);
  assert.equal(await count(), before + 3, 'nothing was half added');
});
test('a place sees how many of its own reports it sent on time', async () => {
  const back = Date.now(), fresh = await inMemory(); for (const sql of migrations()) await fresh.exec(sql);
  let past = null; const t = openStore(fresh, () => past ?? back), { accounts } = await fill(t, x => { past = x; });
  const of = async username => t.onTime(await t.user(await t.signIn(username, accounts[0].password)));
  assert.deepEqual(await of('gatherer'), { of: 3, on: 3 }, 'three past quarters, all before their day');
  assert.deepEqual(await of('shepherd'), { of: 0, on: 0 }, 'a mission that was asked for nothing has no record');
  await fresh.query("UPDATE slpum.rounds SET due = '2000-01-01' WHERE period LIKE '% Q2'", []);
  assert.deepEqual(await of('gatherer'), { of: 3, on: 2 });
  await fresh.close();
});
test('the SQL for a first link, pasted by the owner, gives one that works once and only before anyone joined', async () => {
  const sql = readFileSync(new URL('../tools/first-link.sql', import.meta.url), 'utf8');
  now = Date.now(); // the database counts the days by its own clock
  await asOwner(async o => {
    const ask = () => o.query(sql, []);
    assert.deepEqual(await ask(), [], 'an account that is in use gets no new link this way');
    await o.query("UPDATE slpum.users SET state = 'invited', password = NULL, second = NULL WHERE username = 'admin'", []);
    const [{ open_this_link }] = await ask();
    const token = open_this_link.split('/join/')[1];
    assert.equal((await s.invited(token)).username, 'admin');
    await s.join(token, PASSWORD);
    assert.equal(await s.invited(token), undefined);
  });
});

