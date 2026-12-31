// Asks the running practice copy for things it must refuse: node tools/web.mjs
import assert from 'node:assert/strict';
import { PASSWORD } from '../lib/demo.mjs';
const AT = process.env.AT ?? 'http://localhost:4880', get = (path, as) => fetch(AT + path, { redirect: 'manual', headers: as ? { cookie: 'session=practice-' + as } : {} });
// The forms work without a script. This fills one in the way a browser would.
async function send(path, as, values, headers = {}, pick = 0) {
  const page = await (await get(path, as)).text(), form = page.split('<form').slice(1).map(x => x.split('</form>')[0]).filter(x => Object.keys(values).every(k => x.includes('name="' + k + '"')))[pick], body = new FormData();
  assert.ok(form, 'no form on ' + path);
  for (const [tag] of form.matchAll(/<input type="hidden"[^>]*>/g)) body.append(/name="([^"]*)"/.exec(tag)[1], (/value="([^"]*)"/.exec(tag)?.[1] ?? '').replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
  for (const [k, v] of Object.entries(values)) body.set(k, v);
  return fetch(AT + path, { method: 'POST', body, redirect: 'manual', headers: { origin: AT, ...(as && { cookie: 'session=practice-' + as }), ...headers } });
}
const all = (as, status, paths) => Promise.all(paths.map(async path => assert.equal((await get(path, as)).status, status, as + ' ' + path)));

await Promise.all([
  all('shepherd', 404, ['/requests/99/table.csv', '/requests/99/empty.csv']),
  all(undefined, 307, ['/requests', '/requests/5', '/requests/5/table.csv', '/requests/5/import', '/checks/1', '/people', '/presentations/1', '/presentations/1/show', '/account', '/account/second', '/log', '/moves', '/moves/1', '/moves/new?request=5', '/shared', '/shared/1', '/shared/new', '/shared/1/table.csv?part=1']),
  all('gatherer', 404, ['/people', '/places', '/log', '/requests/new', '/presentations/1', '/presentations/1/show', '/checks/1', '/checks/new?request=5', '/requests/5/table.csv', '/requests/5/7', '/moves/1', '/moves/1/paper', '/moves/new?request=5', '/moves/x', '/requests/x', '/requests/99999999999', '/p/undefined', '/join/undefined']),
  all('shepherd', 404, ['/people', '/places', '/log', '/presentations/1', '/requests/new']),
  all('admin2', 404, ['/places', '/log', '/shared/1', '/shared/2', '/shared/new?from=1', '/shared/2/table.csv?part=0']),
  all('shepherd', 200, ['/shared/1', '/shared/2', '/shared/new?from=2', '/shared/new?request=5', '/shared/2/table.csv?part=0']), all('shepherd', 404, ['/shared/2/table.csv?part=1', '/shared/2/table.csv?part=__proto__']),
  all('gatherer', 200, ['/', '/moves', '/requests', '/requests/5', '/presentations', '/account']),
  all('admin', 200, ['/', '/people', '/places', '/log', '/requests/5?figure=blankets', '/requests/5/table.csv', '/requests/5/empty.csv', '/checks/1', '/moves', '/moves/1', '/moves/1/paper', '/moves/new?request=5', '/presentations/1', '/studio.html']),
]);
const mine = await (await get('/requests/5/table.csv', 'shepherd')).text();
assert.match(mine, /Pier Church/); assert.doesNotMatch(mine, /Cedar Church/);
const policy = (await get('/')).headers.get('content-security-policy');
assert.match(policy, /script-src 'self' 'nonce-[^']+' 'strict-dynamic';/); assert.match(policy, /frame-ancestors 'none'/); assert.doesNotMatch(policy, /unsafe/);
assert.equal((await get('/requests')).headers.get('cache-control'), 'no-store');

// Another site cannot act for a signed-in person, and without a script the forms still work.
for (const origin of ['https://evil.example', 'null']) assert.equal((await send('/account', 'admin2', { name: 'Taken over' }, { origin })).status, 403);
assert.doesNotMatch(await (await get('/account', 'admin2')).text(), /Taken over/);
// An address that only looks like a file is checked like any page.
for (const path of ['/join/x.woff2', '/signin/x.woff2', '/iconXsvg']) {
  assert.equal((await fetch(AT + path, { method: 'POST', headers: { origin: 'https://evil.example', 'next-action': '00' } })).status, 403, path);
  assert.ok((await get(path)).headers.get('content-security-policy'), path);
}
// Over https a sign-in counts only under the name that other sites on the domain cannot set.
assert.equal((await fetch(AT + '/account', { redirect: 'manual', headers: { cookie: 'session=practice-admin2', 'x-forwarded-proto': 'https' } })).status, 307);
assert.equal((await fetch(AT + '/account', { redirect: 'manual', headers: { cookie: '__Host-session=practice-admin2', 'x-forwarded-proto': 'https' } })).status, 200);
const bad = await send('/signin', undefined, { username: 'admin', password: 'wrong' });
assert.equal(bad.headers.get('set-cookie'), null); assert.match(await bad.text(), /not right/);
const good = await send('/signin', undefined, { username: 'shepherd', password: PASSWORD });
assert.equal(good.status, 303); assert.match(good.headers.get('set-cookie'), /^session=practice-shepherd; Path=\/;.*HttpOnly; SameSite=lax/i);
const safe = await send('/signin', undefined, { username: 'shepherd', password: PASSWORD }, { 'x-forwarded-proto': 'https' });
assert.match(safe.headers.get('set-cookie'), /^__Host-session=[^;]+; Path=\/;.*Secure; HttpOnly/i);
// Tries are counted by network address too, so one address cannot lock a name for the others.
const from = async ip => (await send('/signin', undefined, { username: 'nobody.' + run, password: 'wrong' }, { 'x-real-ip': ip })).text();
const run = Date.now();
for (let i = 0; i < 10; i++) await from('192.0.2.1');
assert.match(await from('192.0.2.1'), /Too many tries/); assert.match(await from('192.0.2.2'), /not right/);
// What people type stays text.
await send('/account', 'admin2', { name: 'A <script>alert(1)</script>' });
assert.doesNotMatch(await (await get('/account', 'admin2')).text(), /<script>alert/);
await send('/account', 'admin2', { name: 'Secretary, Union' });
// The box under a report works without a script, keeps what people write as text, and is closed to other places.
const report = await (await get('/requests/5', 'gatherer')).text(), at = /href="(\/requests\/5\/\d+)"/.exec(report)[1];
await send(at, 'gatherer', { words: 'Is <script>alert(2)</script> right?' });
const talk = await (await get(at, 'shepherd')).text();
assert.match(talk, /Is &lt;script&gt;alert\(2\)/); assert.doesNotMatch(talk, /<script>alert/);
console.log('Everything that must be refused was refused.');
