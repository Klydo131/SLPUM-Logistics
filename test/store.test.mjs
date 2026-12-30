// The store on PostgreSQL. Without TEST_DATABASE_URL it runs inside this program. With it, on a real server, in a database that may be emptied.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { connect, inMemory, migrations } from '../lib/db.mjs';
import { PASSWORD, fill } from '../lib/demo.mjs';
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
test('removing an account erases who it was and keeps the reports', async () => {
  const { id } = made.gatherer; await s.removePerson(made.admin, id);
  assert.deepEqual((await db.query('SELECT username, name, password, state FROM slpum.users WHERE id = $1', [id]))[0], { username: 'removed ' + id, name: 'Removed account', password: null, state: 'removed' });
  assert.doesNotMatch(JSON.stringify(await s.log(made.high)), /"gatherer"|Clerk of Harbor/);
  assert.ok((await s.history((await s.report(made.high, made.storm, org('Harbor Church'))).id)).some(x => x.who === 'Removed account'));
});
test('every check above ran as the app’s own login', async () => assert.equal((await db.query('select current_user as who', []))[0].who, 'slpum_app'));
test('history and the log cannot be changed, not by the app and not by the owner', async () => {
  for (const sql of ["UPDATE slpum.history SET why = ''", 'DELETE FROM slpum.log']) await no(db.query(sql, []), /permission denied/);
  await asOwner(async o => { for (const sql of ["UPDATE slpum.history SET why = ''", 'DELETE FROM slpum.history', "UPDATE slpum.log SET what = ''", 'DELETE FROM slpum.log', 'TRUNCATE slpum.log']) await no(o.query(sql, []), /never changed/); });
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
