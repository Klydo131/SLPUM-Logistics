// Who is asking, and the store they may ask. Only the server reads this file.
import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { connect, inMemory, migrations } from './db.mjs';
import { fill } from './demo.mjs';
import { Wrong, atLeast } from './rules.mjs';
import { openStore } from './store.mjs';

// A real database always wins, so the practice accounts can never open real data.
export const demo = !process.env.DATABASE_URL && process.env.DEMO === '1';
const HOUR = 3600e3;
async function practice() {
  const db = await inMemory();
  for (const sql of migrations()) await db.exec(sql);
  const store = openStore(db), { accounts } = await fill(store);
  // A host may run several copies of this program. The same sign-in has to work in each of them.
  for (const a of accounts) await db.query("INSERT INTO slpum.keys SELECT encode(sha256(convert_to($1, 'UTF8')), 'hex'), 'session', id, now() + interval '1 day' FROM slpum.users WHERE username = $2", [practiceKey(a.username), a.username]);
  return { store, accounts, until: Date.now() + HOUR };
}
export const practiceKey = username => 'practice-' + username;

export async function app() {
  const kept = globalThis.slpum;
  if (kept && (!demo || (await kept).until > Date.now())) return kept;
  if (!demo && !process.env.DATABASE_URL) throw new Wrong('This app is not connected to a database yet. The person who runs it has to set DATABASE_URL.', 503);
  const made = demo ? practice() : connect(process.env.DATABASE_URL).then(db => ({ store: openStore(db) }));
  globalThis.slpum = made;
  made.catch(() => { if (globalThis.slpum === made) globalThis.slpum = undefined; });
  return made;
}
export const store = async () => (await app()).store;

export async function address() {
  const h = await headers(), host = h.get('x-forwarded-host') ?? h.get('host') ?? '', secure = (h.get('x-forwarded-proto') ?? 'http').split(',')[0] === 'https';
  if (!secure && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) throw new Wrong('This address is not safe for passwords. It has to start with https://.');
  return { origin: (secure ? 'https://' : 'http://') + host, secure, cookie: secure ? '__Host-session' : 'session' };
}
export const secret = async () => { const jar = await cookies(); return (jar.get('__Host-session') ?? jar.get('session'))?.value; };
export async function keep(value, age = 43200) {
  const { cookie, secure } = await address();
  (await cookies()).set(cookie, value, { path: '/', httpOnly: true, sameSite: 'lax', secure, maxAge: age });
}
export const me = cache(async () => (await store()).user(await secret()));

// For pages. Who may not see something is told the same as when it does not exist.
export async function member(role = 'gatherer') {
  const user = await me();
  if (!user) redirect('/signin');
  if (!atLeast(user, role)) notFound();
  return user;
}
export async function show(work) {
  try { return await work(await store()); } catch (error) { if (error instanceof Wrong) notFound(); throw error; }
}
