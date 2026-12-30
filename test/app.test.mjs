import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { openStore } from '../store.mjs';
import { makeServer } from '../server.mjs';
import { PASSWORD, fill } from '../demo.mjs';

let now = Date.now(), store, made, server, port;
const jars = {};
before(async () => {
  store = openStore(':memory:', () => now); made = await fill(store);
  // The address holds the port, so the server is made once the port is known.
  const probe = makeServer(store, { origin: 'http://localhost:1' });
  await new Promise(done => probe.listen(0, '127.0.0.1', done)); port = probe.address().port; await new Promise(done => probe.close(done));
  server = makeServer(store, { origin: 'http://localhost:' + port });
  await new Promise(done => server.listen(port, '127.0.0.1', done));
  for (const a of made.accounts) jars[a.username] = (await ask('/signin', { form: a })).headers['set-cookie'][0].split(';')[0];
});
after(() => server.close());
const ask = (path, { as, form, headers = {}, method = form ? 'POST' : 'GET' } = {}) => new Promise((done, fail) => {
  const r = request({ port, host: '127.0.0.1', path, method, headers: { Host: 'localhost:' + port, ...(as && { Cookie: jars[as] }), ...(form && { Origin: 'http://localhost:' + port, 'Content-Type': 'application/x-www-form-urlencoded' }), ...headers } }, answer => {
    let text = ''; answer.setEncoding('utf8').on('data', x => { text += x; }).on('end', () => done({ status: answer.statusCode, headers: answer.headers, text }));
  });
  r.on('error', fail); r.end(form && new URLSearchParams(form).toString());
});
const org = name => [...store.orgs().values()].find(o => o.name === name).id;
const said = (work, pattern) => assert.throws(work, error => pattern.test(error.message));

test('a report goes from the church to an approved total', async () => {
  const path = '/requests/' + made.storm + '/' + org('Harbor Church'), total = () => store.reportsIn(made.storm, true).length, start = total();
  assert.equal((await ask(path, { as: 'gatherer', form: { step: 'submit', version: 0, food_packs: '1,000', food_packs_needed: '40' } })).headers.location, path + '?said=submit');
  assert.equal((await ask(path, { as: 'gatherer', form: { step: 'validate', version: 1 } })).status, 403);
  assert.equal((await ask(path, { as: 'shepherd', form: { step: 'return', version: 1, why: '' } })).status, 400);
  assert.equal((await ask(path, { as: 'shepherd', form: { step: 'return', version: 1, why: 'Is it 100?' } })).status, 303);
  assert.match((await ask(path, { as: 'gatherer' })).text, /sent this back: Is it 100\?/);
  await ask(path, { as: 'gatherer', form: { step: 'submit', version: 2, food_packs: '100', food_packs_needed: '40' } });
  assert.equal((await ask(path, { as: 'shepherd', form: { step: 'validate', version: 3 } })).status, 303);
  assert.equal((await ask(path, { as: 'shepherd', form: { step: 'approve', version: 4 } })).status, 403);
  assert.equal(total(), start);
  assert.equal((await ask(path, { as: 'admin2', form: { step: 'approve', version: 4 } })).status, 303);
  assert.equal(total(), start + 1);
  const trail = store.history(store.report(made.high, made.storm, org('Harbor Church')).id);
  assert.deepEqual(trail.map(x => x.step), ['submit', 'return', 'submit', 'validate', 'approve']);
  assert.equal(trail[0].values.food_packs, 1000);
});
test('approving works only on the figures that were on the screen', async () => {
  const id = org('Mangrove Church'), path = '/requests/' + made.quarter + '/' + id, r = store.report(made.high, made.quarter, id);
  assert.equal((await ask(path, { as: 'admin2', form: { step: 'validate', version: r.version - 1 } })).status, 409);
  await ask(path, { as: 'shepherd', form: { step: 'correct', version: r.version, why: 'Typed wrong', membership: 100 } });
  assert.match((await ask(path, { as: 'shepherd', form: { step: 'validate', version: r.version + 1 } })).text, /someone else has to check/);
});
test('saving while typing keeps the version, and a mistake keeps what was typed', async () => {
  const path = '/requests/' + made.quarter + '/' + org('Harbor Church'), json = { Accept: 'application/json' };
  assert.deepEqual(JSON.parse((await ask(path, { as: 'gatherer', headers: json, form: { step: 'save', version: 0, membership: 5 } })).text), { version: 1 });
  assert.equal((await ask(path, { as: 'gatherer', headers: json, form: { step: 'save', version: 0, membership: 6 } })).status, 409);
  const wrong = await ask(path, { as: 'gatherer', form: { step: 'submit', version: 1, membership: 'many', visitors: '77' } });
  assert.equal(wrong.status, 400); assert.match(wrong.text, /value="77"/);
  assert.equal(store.report(made.high, made.quarter, org('Harbor Church')).values.visitors, undefined);
});

test('no page opens for an account that may not see it', async () => {
  const gathererNo = ['/people', '/places', '/log', '/requests/new', '/presentations/' + made.union, '/presentations/' + made.union + '/show', '/requests/' + made.storm + '/table.csv', '/requests/' + made.storm + '/' + org('Pier Church')];
  for (const path of gathererNo) assert.ok([403, 404].includes((await ask(path, { as: 'gatherer' })).status), path);
  for (const path of ['/people', '/log', '/presentations/' + made.union, '/requests/' + made.storm + '/' + org('Cedar Church')]) assert.ok([403, 404].includes((await ask(path, { as: 'shepherd' })).status), path);
  for (const path of ['/places', '/log']) assert.equal((await ask(path, { as: 'admin2' })).status, 403);
  for (const path of ['/requests', '/people', '/presentations', '/account', '/requests/' + made.storm]) assert.equal((await ask(path)).headers.location, '/signin', path);
  for (const as of Object.keys(jars)) for (const path of ['/', '/requests', '/presentations', '/account', '/requests/' + made.quarter]) assert.equal((await ask(path, { as })).status, 200, as + path);
  for (const path of ['/people', '/places', '/log', '/requests/new?from=relief', '/requests/' + made.storm + '?figure=blankets', '/presentations/' + made.union, '/presentations/new?request=' + made.storm]) assert.equal((await ask(path, { as: 'admin' })).status, 200, path);
});
test('a mission sees and downloads its own churches only', async () => {
  const text = (await ask('/requests/' + made.storm, { as: 'shepherd' })).text;
  assert.match(text, /Pier Church/); assert.doesNotMatch(text, /Cedar Church/);
  const file = (await ask('/requests/' + made.storm + '/table.csv', { as: 'shepherd' })).text;
  assert.match(file, /Pier Church/); assert.doesNotMatch(file, /Cedar Church/);
});
test('another site cannot act for a signed-in person', async () => {
  for (const Origin of ['https://evil.example', 'null', '']) assert.equal((await ask('/signout', { as: 'admin', form: {}, headers: { Origin } })).status, 403);
  assert.equal((await ask('/', { headers: { Host: 'evil.example' } })).status, 421);
  assert.equal((await ask('/account', { as: 'admin' })).status, 200);
});
test('what people type stays text', async () => {
  const path = '/requests/' + made.quarter + '/' + org('Harbor Church'), r = store.report(made.high, made.quarter, org('Harbor Church'));
  await ask(path, { as: 'gatherer', form: { step: 'save', version: r.version, note: '</textarea><script>alert(1)</script>' } });
  const { text, headers } = await ask(path, { as: 'gatherer' });
  assert.doesNotMatch(text, /<script>alert/); assert.match(headers['content-security-policy'], /script-src 'self'/);
  const id = store.saveDeck(made.admin, null, { roundId: made.storm, title: 'A </script><b>', fields: ['blankets'], places: true });
  assert.doesNotMatch((await ask('/presentations/' + id, { as: 'admin' })).text, /<\/script><b>/);
});

test('the public sees a frozen copy, without notes, accounts or small counts', async () => {
  const row = store.deck(made.admin, made.growth), path = '/p/' + row.token, first = await ask(path);
  assert.equal(first.status, 200);
  assert.doesNotMatch(row.snapshot, /note|author|Clerk|"value":[1-4][,}]/);
  store.saveDeck(made.admin, made.growth, { title: 'Changed', fields: ['visitors'], places: true });
  assert.equal((await ask(path)).text, first.text);
  assert.ok(store.publicCopy(store.deck(made.admin, made.growth)).stale);
  said(() => store.publish(made.shepherd, made.growth, 'x'), /cannot do/);
  said(() => store.publish(made.admin, made.growth, 'x'), /figures changed/);
  store.unpublish(made.admin, made.growth);
  assert.equal((await ask(path)).status, 404);
  assert.equal((await ask('/p/' + 'A'.repeat(16))).status, 404);
});

test('a suspended person is out at once, and an equal cannot suspend an equal', async () => {
  assert.equal((await ask('/people/' + made.gatherer.id + '/suspend', { as: 'admin2', form: { why: 'Sent made-up figures twice' } })).status, 303);
  assert.equal((await ask('/account', { as: 'gatherer' })).status, 303);
  await assert.rejects(store.signIn('gatherer', PASSWORD), /not right/);
  store.restore(made.admin, made.gatherer.id);
  assert.ok(store.user(await store.signIn('gatherer', PASSWORD)));
  said(() => store.suspend(made.admin, made.high.id, 'No'), /cannot do/);
  said(() => store.suspend(made.admin, made.admin.id, 'No'), /cannot do/);
  assert.ok(store.log(made.high).some(l => l.about === 'gatherer' && l.what === 'Suspended: Sent made-up figures twice'));
});
test('a link works once and for 7 days, and a new one ends the old password', async () => {
  const late = store.addPerson(made.admin, { username: 'late', name: 'Clerk', role: 'gatherer', org: org('Palm Church') });
  now += 8 * 24 * 3600e3;
  await assert.rejects(store.join(late.link, PASSWORD), /does not exist/);
  const { link } = store.newLink(made.admin, store.people(made.admin).find(u => u.username === 'late').id);
  await assert.rejects(store.join(link, 'short'), /12 characters/);
  assert.equal(store.user(await store.join(link, PASSWORD)).username, 'late');
  await assert.rejects(store.join(link, PASSWORD), /does not exist/);
  store.newLink(made.admin, store.people(made.admin).find(u => u.username === 'late').id);
  await assert.rejects(store.signIn('late', PASSWORD), /not right/);
});
test('sessions end after 12 hours', async () => {
  const secret = await store.signIn('shepherd', PASSWORD);
  assert.ok(store.user(secret)); now += 13 * 3600e3; assert.equal(store.user(secret), undefined);
});
test('guessing a password is stopped after ten tries', async () => {
  for (let i = 0; i < 10; i++) await assert.rejects(store.signIn('Nobody', 'x'), /not right/);
  await assert.rejects(store.signIn('nobody', 'x'), /Too many tries/);
});
test('removing an account erases who it was and keeps the reports', () => {
  const { id } = made.gatherer; store.removePerson(made.admin, id);
  assert.deepEqual({ ...store.db.prepare('SELECT username, name, password, state FROM users WHERE id = ?').get(id) }, { username: 'removed ' + id, name: 'Removed account', password: null, state: 'removed' });
  assert.doesNotMatch(JSON.stringify(store.log(made.high)), /"gatherer"|Clerk of Harbor/);
  assert.ok(store.history(store.report(made.high, made.storm, org('Harbor Church')).id).some(x => x.who === 'Removed account'));
});
test('history and the log cannot be changed', () => {
  for (const sql of ["UPDATE history SET why = ''", 'DELETE FROM history', "UPDATE log SET what = ''", 'DELETE FROM log']) assert.throws(() => store.db.exec(sql), /never/);
});
test('passwords never travel in the open', () => assert.throws(() => makeServer(store, { origin: 'http://reports.example.org' }), /https/));
test('a secure address gets a secure cookie', async () => {
  const s = makeServer(store, { origin: 'https://reports.example.org' }); await new Promise(done => s.listen(0, '127.0.0.1', done));
  const answer = await new Promise(done => { const r = request({ port: s.address().port, host: '127.0.0.1', path: '/signin', method: 'POST', headers: { Host: 'reports.example.org', Origin: 'https://reports.example.org', 'Content-Type': 'application/x-www-form-urlencoded' } }, done); r.end(new URLSearchParams({ username: 'shepherd', password: PASSWORD }).toString()); });
  assert.match(answer.headers['set-cookie'][0], /^__Host-session=[^;]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=43200; Secure$/); s.close();
});
