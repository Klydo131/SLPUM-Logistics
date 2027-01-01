// Everything that is kept, in PostgreSQL. Permission is checked here and not in the pages, so no page can forget it.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { CHOICES, compare, itemsOf } from './beam.mjs';
import { backupOf, isSecret, lock, newCodes, newSecret, stepOf, tidy, unlock } from './second.mjs';
import { mayGet, partsOf, reads } from './share.mjs';
import { MOVE_STEPS, countsOf, differs, goodsAt, holdsBoth, refusesMove, seesMove, thingsOf } from './goods.mjs';
import {
  LEVELS, PARENTS, ROLES, STEPS, Wrong, atLeast, begins, buildDeck, columns, fieldsOf, inside, line, mayGrant, mayManage, needsSecond, noteOf, periodOf, publicDeck, refuses, sumUp, targets, valuesOf,
} from './rules.mjs';
import { MOST_IN_TEN_MINUTES, near, topicOf, upFrom } from './talk.mjs';

const HOUR = 3600e3, SESSION = 12 * HOUR, DEVICE = 30 * 24 * HOUR, YEAR = 365 * 24 * HOUR, INVITE = 7 * 24 * HOUR;
const digest = secret => createHash('sha256').update(String(secret)).digest('hex');
const token = () => randomBytes(32).toString('base64url');

// scrypt at a strength that OWASP lists (N=2^15, r=8, p=3). It takes 32 MB, so only a few run at the same time.
const slow = promisify(scrypt), COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
let waiting = 0;
// 64 bytes: the first half is kept to check the password, the second half is never kept and locks the second step.
async function derive(password, salt) {
  if (waiting >= 20) throw new Wrong('Many people are signing in. Try again in a minute.', 503);
  waiting++;
  try { return await slow(password.normalize('NFKC'), salt, 64, COST); } finally { waiting--; }
}
async function hash(password) {
  const salt = randomBytes(16);
  const made = await derive(password, salt);
  return { stored: salt.toString('hex') + ':' + made.toString('hex', 0, 32), key: made.subarray(32) };
}
// Every username is one of these. Anything else is nobody: the database would read some letters, such as İ, as other letters.
const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/;
const NOBODY = '00'.repeat(16) + ':' + '00'.repeat(32);
// Returns the key for the second step when the password is right, or null.
async function matches(password, stored) {
  const [salt, key] = (stored ?? NOBODY).split(':').map(s => Buffer.from(s, 'hex'));
  const made = await derive(String(password ?? '').slice(0, 200), salt);
  return timingSafeEqual(made.subarray(0, 32), key) && stored !== null ? made.subarray(32) : null;
}

const denied = () => new Wrong('Your account cannot do this.', 403);
const missing = () => new Wrong('This page does not exist, or it is not shared with your account.', 404);
// The name others see. No phone number or email address, the same as everywhere else.
const personName = raw => noteOf(line(raw, 'The name', 60), 'The name');
const today = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(now);

// ? stands for a value. PostgreSQL wants them numbered.
const numbered = new Map();
const number = sql => { if (!numbered.has(sql)) { let n = 0; numbered.set(sql, sql.replace(/\?/g, () => '$' + ++n)); } return numbered.get(sql); };

// db: what connect or inMemory in db.mjs returns.
export function openStore(db, clock = Date.now) {
  const now = new AsyncLocalStorage();
  const all = (sql, ...values) => (now.getStore() ?? db.query)(number(sql), values), one = async (sql, ...values) => (await all(sql, ...values))[0], run = all;
  const at = (more = 0) => new Date(clock() + more).toISOString();
  // shortcut: changes wait for each other, one at a time for the whole app, so two people can never cross. Lock each report instead once thousands send at the same minute.
  const together = work => now.getStore() ? work() : db.together(ask => now.run(ask, async () => { await ask('select pg_advisory_xact_lock(4880)', []); return work(); }));
  const orgs = async () => new Map((await all('SELECT * FROM slpum.orgs ORDER BY lower(name)')).map(o => [o.id, o]));
  const note = (user, org, what, about = null) => run('INSERT INTO slpum.log (at, user_id, org_id, about_id, what) VALUES (?, ?, ?, ?, ?)', at(), user?.id ?? null, org, about, what);
  const taken = async (work, message) => { try { return await work; } catch (error) { if (error.code === '23505') throw new Wrong(message, 409); throw error; } };
  const dateOf = raw => { const text = periodOf(raw); if (text.length !== 10) throw new Wrong('Choose the day the reports are due.'); return text; };
  // An id from an address or a form. Anything else would make the database complain.
  const idOf = raw => { const id = Number(raw); if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw missing(); return id; };

  async function invite(userId) {
    const secret = token();
    await run("DELETE FROM slpum.keys WHERE user_id = ? AND kind = 'invite'", userId);
    await run("INSERT INTO slpum.keys VALUES (?, 'invite', ?, ?)", digest(secret), userId, at(INVITE));
    return secret;
  }
  async function session(user) {
    const secret = token();
    await run('DELETE FROM slpum.keys WHERE expires < ?', at());
    await run('DELETE FROM slpum.tries WHERE until < ?', at());
    await run("INSERT INTO slpum.keys VALUES (?, 'session', ?, ?)", digest(secret), user.id, at(SESSION));
    return secret;
  }
  const invited = secret => one(`SELECT u.* FROM slpum.keys k JOIN slpum.users u ON u.id = k.user_id WHERE k.digest = ? AND k.kind = 'invite' AND k.expires > ? AND u.state IN ('invited', 'active')`, digest(secret), at());
  function goodPassword(password) {
    if (typeof password !== 'string' || password.length < 12) throw new Wrong('Use a password of 12 characters or more. A few words together are easy to remember.');
    if (password.length > 200) throw new Wrong('This password is too long.');
  }
  // Counted in the database, because a host such as Vercel runs many copies of this program.
  // Each kind of count has its own beginning, so nothing a stranger types can stand for another count.
  async function limit(name, most = 10, span = HOUR / 4, words = 'Too many tries for this username. Wait 15 minutes and try again.') {
    const key = digest(name.toLowerCase());
    const { count } = await one(`INSERT INTO slpum.tries AS t (key, count, until) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN t.until < ? THEN 1 ELSE t.count + 1 END, until = CASE WHEN t.until < ? THEN excluded.until ELSE t.until END RETURNING count`, key, at(span), at(), at());
    if (count > most) throw new Wrong(words, 429);
    return () => run('DELETE FROM slpum.tries WHERE key = ? OR until < ?', key, at());
  }

  // Checks a code of the second step, and uses it up. Runs inside "together", on the row as it is at that moment.
  async function useCode(user, key, raw) {
    const kept = unlock(key, user.second), step = stepOf(kept.secret, raw, clock());
    if (step !== null) {
      if (step <= Number(user.second_used)) throw new Wrong('This code was used already. Wait until the app shows the next one.', 401);
      await run('UPDATE slpum.users SET second_used = ? WHERE id = ?', step, user.id);
      return { kept };
    }
    const at = backupOf(kept.codes, raw);
    if (at < 0) return null;
    kept.codes.splice(at, 1);
    await run('UPDATE slpum.users SET second = ? WHERE id = ?', lock(key, kept), user.id);
    await note(user, user.org_id, 'Used a backup code. ' + kept.codes.length + ' left', user.id);
    return { kept, backup: true };
  }
  // Counted for a whole day and only for who has the right password, so nobody else can lock the account this way.
  const codeLimit = user => limit('code ' + user.id, 10, 24 * HOUR, 'Too many wrong codes. Wait a day, or ask your Admin for a new sign-in link.');
  const wrongCode = () => new Wrong('This code is not right. Look at the app again: a new code comes every 30 seconds.', 401);
  // For a change to the account itself: the password once more, and the second step if there is one.
  async function proved(user, password) {
    const clear = await limit('mine ' + user.id, 10, HOUR / 4, 'Too many wrong passwords. Wait 15 minutes and try again.'), row = await one("SELECT * FROM slpum.users WHERE id = ? AND state = 'active'", user.id), key = row && await matches(password, row.password);
    if (!key) throw new Wrong('The password is not right.');
    await clear();
    return { row, key };
  }
  const unchanged = async row => { const now = await one("SELECT * FROM slpum.users WHERE id = ? AND state = 'active' AND password = ?", row.id, row.password); if (!now) throw denied(); return now; };
  const signOutAll = user => run("DELETE FROM slpum.keys WHERE user_id = ? AND kind IN ('session', 'device')", user.id);

  const readReport = ({ vals, ...row }) => ({ ...row, values: vals });
  async function round(user, id) {
    const row = await one('SELECT * FROM slpum.rounds WHERE id = ?', idOf(id));
    if (!row) throw missing();
    const form = await one('SELECT * FROM slpum.forms WHERE id = ?', row.form_id), map = await orgs(), places = targets(map, form, user.org_id);
    if (!places.length && !inside(map, user.org_id, form.org_id)) throw missing();
    return { ...row, form, orgs: map, places };
  }
  const reportsIn = async (roundId, approved = false) => (await all('SELECT * FROM slpum.reports WHERE round_id = ?' + (approved ? " AND status = 'approved'" : ''), roundId)).map(readReport);
  const roundsOf = async formId => (await all('SELECT * FROM slpum.rounds WHERE form_id = ?', formId)).sort((a, b) => begins(a.period).localeCompare(begins(b.period)));
  async function upTo(r) {
    const list = await roundsOf(r.form_id);
    return list.slice(0, list.findIndex(x => x.id === r.id) + 1);
  }
  async function report(user, roundId, orgId) {
    orgId = idOf(orgId);
    const r = await round(user, roundId), org = r.places.find(o => o.id === orgId);
    const found = await one('SELECT * FROM slpum.reports WHERE round_id = ? AND org_id = ?', r.id, orgId);
    if (!org && !(found && inside(r.orgs, user.org_id, orgId))) throw missing();
    const earlier = (await upTo(r)).slice(0, -1).map(x => x.id).reverse();
    const past = earlier.length ? await all("SELECT round_id, vals FROM slpum.reports WHERE org_id = ? AND round_id = ANY(?::int[]) AND status = 'approved'", orgId, earlier) : [];
    past.sort((a, b) => earlier.indexOf(a.round_id) - earlier.indexOf(b.round_id));
    return {
      ...(found ? readReport(found) : { id: null, round_id: r.id, org_id: orgId, status: 'none', version: 0, values: {}, note: '', author_id: null }),
      round: r, org: r.orgs.get(orgId), before: past[0]?.vals ?? null,
    };
  }
  async function deck(user, id) {
    const row = await one('SELECT * FROM slpum.decks WHERE id = ?', idOf(id));
    if (!row || !inside(await orgs(), user.org_id, row.org_id)) throw missing();
    return row;
  }
  async function figures(row) {
    const r = await one('SELECT * FROM slpum.rounds WHERE id = ?', row.round_id), form = await one('SELECT * FROM slpum.forms WHERE id = ?', r.form_id), list = (await upTo(r)).slice(-6);
    const reports = Map.groupBy(await all("SELECT * FROM slpum.reports WHERE round_id = ANY(?::int[]) AND status = 'approved'", list.map(x => x.id)), x => x.round_id);
    return buildDeck({ orgs: await orgs(), root: row.org_id, form, title: row.title, fields: row.fields, places: row.places,
      rounds: list.map(x => ({ period: x.period, reports: (reports.get(x.id) ?? []).map(readReport) })) });
  }
  async function person(actor, id) {
    const target = await one("SELECT * FROM slpum.users WHERE id = ? AND state != 'removed'", idOf(id));
    if (!target) throw missing();
    if (!mayManage(await orgs(), actor, target)) throw denied();
    return target;
  }
  async function newRound(user, form, period, due) {
    const { id } = (await taken(run('INSERT INTO slpum.rounds (form_id, period, due) VALUES (?, ?, ?) RETURNING id', form.id, periodOf(period), dateOf(due)), 'This report was already asked for in that period.'))[0];
    await note(user, form.org_id, 'Asked for “' + form.title + '”, ' + periodOf(period));
    return id;
  }
  async function ownForm(user, id) {
    const form = await one('SELECT * FROM slpum.forms WHERE id = ?', idOf(id));
    if (!form || !inside(await orgs(), user.org_id, form.org_id)) throw missing();
    if (!atLeast(user, 'admin')) throw denied();
    return form;
  }
  // One step of one report. version is the one the person was looking at, so nobody approves figures they have not seen.
  const act = (user, roundId, orgId, step, { version, why = '', ...form }) => together(async () => {
    const now = await report(user, roundId, orgId), rule = Object.hasOwn(STEPS, step) ? STEPS[step] : null, no = refuses(now.round.orgs, user, rule ? step : '', now);
    if (no) throw new Wrong(no, 403);
    if (now.version !== Number(version)) throw new Wrong('Someone changed this report while you had it open. Look at it again.', 409);
    if (['save', 'submit'].includes(step) && now.round.closed) throw new Wrong('This request is closed.');
    why = noteOf(why, 'The reason');
    if (rule.why && !why) throw new Wrong('Write a reason, so the others know what to do.');
    const values = rule.writes ? valuesOf(now.round.form.fields, form) : now.values;
    const text = rule.writes && form.note !== undefined ? noteOf(form.note) : now.note;
    if (step === 'submit' && !Object.keys(values).length) throw new Wrong('Fill in at least one figure first.');
    const status = rule.to ?? (now.status === 'none' ? 'draft' : now.status), vals = JSON.stringify(values), when = at();
    const { id } = await one(`INSERT INTO slpum.reports (round_id, org_id, status, version, vals, note, author_id, at) VALUES (?, ?, ?, 1, ?, ?, ?, ?)
      ON CONFLICT (round_id, org_id) DO UPDATE SET status = excluded.status, version = reports.version + 1, vals = excluded.vals, note = excluded.note, author_id = excluded.author_id, at = excluded.at RETURNING id`,
      now.round_id, now.org_id, status, vals, text, rule.writes ? user.id : now.author_id, when);
    if (step !== 'save') await run('INSERT INTO slpum.history (report_id, at, user_id, step, vals, why) VALUES (?, ?, ?, ?, ?, ?)', id, when, user.id, step, vals, why);
    return now.version + 1;
  });
  async function oneCheck(user, id) {
    if (!atLeast(user, 'shepherd')) throw denied();
    const row = await one('SELECT * FROM slpum.checks WHERE id = ?', idOf(id));
    if (!row || !inside(await orgs(), user.org_id, row.org_id)) throw missing();
    const r = await round(user, row.round_id), ids = new Set(targets(r.orgs, r.form, row.org_id).map(o => o.id)), field = columns(r.form.fields).find(c => c.key === row.key);
    const first = (await reportsIn(r.id, true)).filter(x => ids.has(x.org_id) && x.values[row.key] !== undefined).map(x => [r.orgs.get(x.org_id).name, x.values[row.key]]);
    const decisions = await all('SELECT d.*, u.name AS who FROM slpum.decisions d JOIN slpum.users u ON u.id = d.user_id WHERE d.check_id = ? ORDER BY d.id', row.id);
    return { ...row, round: r, field, place: r.orgs.get(row.org_id).name, result: compare(first, row.items, row.allow, decisions) };
  }

  const movesOf = (where, ...values) => all('SELECT m.*, r.period, r.due, r.form_id, f.title, f.fields FROM slpum.moves m JOIN slpum.rounds r ON r.id = m.round_id JOIN slpum.forms f ON f.id = r.form_id WHERE ' + where + ' ORDER BY m.at DESC, m.id DESC', ...values);
  async function move(user, id) {
    const map = await orgs(), row = (await movesOf('m.id = ?', idOf(id)))[0];
    if (!row || !seesMove(map, user, row)) throw missing();
    const steps = await all('SELECT s.*, u.name AS who, u.org_id FROM slpum.move_steps s JOIN slpum.users u ON u.id = s.user_id WHERE s.move_id = ? ORDER BY s.id', row.id);
    return { ...row, orgs: map, from: map.get(row.from_id).name, to: map.get(row.to_id).name, things: thingsOf(row).filter(t => row.items[t.key]),
      // The other end is a place and not a person. Only who holds that place sees which account it was.
      steps: steps.map(x => ({ ...x, who: inside(map, user.org_id, x.org_id) ? x.who : map.get(x.org_id).name })) };
  }
  // What the places of this person have, need and are waiting for, by the approved reports of one request.
  async function goods(user, roundId) {
    if (!atLeast(user, 'shepherd')) throw denied();
    const r = await round(user, roundId), ids = new Set(r.places.map(o => o.id));
    return { ...r, things: thingsOf(r.form), at: goodsAt(r.form, (await reportsIn(r.id, true)).filter(x => ids.has(x.org_id)), await movesOf('m.round_id = ?', r.id)) };
  }

  async function shared(user, id) {
    const row = await one('SELECT s.*, u.name AS who FROM slpum.shares s JOIN slpum.users u ON u.id = s.user_id WHERE s.id = ? AND s.at > ?', idOf(id), at(-YEAR));
    if (!row) throw missing();
    const to = (await all('SELECT org_id FROM slpum.share_to WHERE share_id = ?', row.id)).map(x => x.org_id), map = await orgs();
    if (!reads(user, row, to)) throw missing();
    const mine = row.user_id === user.id, seen = mine ? new Set((await all('SELECT DISTINCT u.org_id FROM slpum.share_seen x JOIN slpum.users u ON u.id = x.user_id WHERE x.share_id = ?', row.id)).map(x => x.org_id)) : null;
    return { ...row, mine, place: map.get(row.org_id).name, to: to.map(o => ({ id: o, name: map.get(o).name, ...(mine && { seen: seen.has(o) }) })).sort((a, b) => a.name.localeCompare(b.name)),
      mayTake: !row.taken && (mine || (atLeast(user, 'admin') && inside(map, user.org_id, row.org_id))) };
  }

  const yearAfter = day => new Date(Date.parse(day) + YEAR).toISOString();
  // Who may read and write beside one thing. It asks the same question as the page of that thing.
  async function talkAt(user, raw) {
    const t = topicOf(raw), map = await orgs(), shepherd = atLeast(user, 'shepherd');
    if (!t) throw missing();
    if (t.kind === 'report') {
      const r = await round(user, t.id);
      if (!r.places.some(o => o.id === t.org) && !(inside(map, user.org_id, t.org) && await one('SELECT 1 FROM slpum.reports WHERE round_id = ? AND org_id = ?', r.id, t.org))) throw missing();
      return { map, title: r.form.title, place: map.get(t.org).name, href: '/requests/' + r.id + '/' + t.org, readers: upFrom(map, [t.org]), until: yearAfter(r.due),
        home: user.org_id === t.org || (shepherd && map.get(t.org).parent_id === user.org_id) };
    }
    if (t.kind === 'move') {
      const m = (await movesOf('m.id = ?', t.id))[0];
      if (!m || !seesMove(map, user, m)) throw missing();
      return { map, title: 'Goods number ' + m.id, place: map.get(m.from_id).name + ' to ' + map.get(m.to_id).name, href: '/moves/' + m.id, readers: upFrom(map, [m.from_id, m.to_id]), until: yearAfter(m.due),
        home: user.org_id === m.from_id || user.org_id === m.to_id || (shepherd && map.get(m.from_id).parent_id === user.org_id) };
    }
    // Each place that got a page talks with the sender alone, so no place reads another one's questions.
    const page = await shared(user, t.id);
    if (page.taken || !page.to.some(o => o.id === t.org) || !(page.mine || user.org_id === t.org)) throw missing();
    return { map, title: page.title, place: map.get(t.org).name, href: '/shared/' + page.id, readers: [map.get(t.org).name, page.who + ', who made this page'], until: yearAfter(page.at), home: page.mine };
  }
  const nameFor = (map, user, x) => near(map, user.org_id, x.org_id) ? x.name : map.get(x.org_id).name;
  const seen = (user, topic, id) => run('INSERT INTO slpum.talk_seen AS s VALUES (?, ?, ?) ON CONFLICT (user_id, topic) DO UPDATE SET seen = greatest(s.seen, excluded.seen)', topic, user.id, id);
  // A message, for someone who may still read the thing it stands beside.
  async function message(user, id) {
    const row = await one('SELECT * FROM slpum.talk WHERE id = ? AND until > ? AND taken IS NULL', idOf(id), at());
    if (!row) throw missing();
    const beside = await talkAt(user, row.topic);
    return { ...row, map: beside.map };
  }

  return {
    async talk(user, topic, see = false) {
      const beside = await talkAt(user, topic), map = beside.map;
      const rows = (await all('SELECT m.*, u.name FROM slpum.talk m JOIN slpum.users u ON u.id = m.user_id WHERE m.topic = ? AND m.until > ? ORDER BY m.id DESC LIMIT 200', topic, at())).reverse();
      if (see && rows.length) await seen(user, topic, rows.at(-1).id);
      return {
        readers: beside.readers,
        list: rows.map(x => { const mine = x.user_id === user.id; return { id: x.id, mine, who: nameFor(map, user, x), words: x.body, taken: x.taken, at: x.at, mayRemove: !mine && !x.taken && atLeast(user, 'admin') && inside(map, user.org_id, x.org_id) }; }),
      };
    },
    sayAt: (user, topic, words) => together(async () => {
      const beside = await talkAt(user, topic);
      words = noteOf(words, 'The message');
      if (!words) throw new Wrong('Write something first.');
      if (beside.until <= at()) throw new Wrong('This is more than a year old, so nothing more can be written here.');
      const { count } = await one('SELECT count(*)::int AS count FROM slpum.talk WHERE user_id = ? AND at > ?', user.id, at(-HOUR / 6));
      if (count >= MOST_IN_TEN_MINUTES) throw new Wrong('You wrote ' + MOST_IN_TEN_MINUTES + ' messages in 10 minutes. Wait a little, then send this one.', 429);
      await run('DELETE FROM slpum.talk WHERE until <= ?', at());
      const { id } = await one('INSERT INTO slpum.talk (topic, user_id, org_id, body, at, until) VALUES (?, ?, ?, ?, ?, ?) RETURNING id', topic, user.id, user.org_id, words, at(), beside.until);
      await seen(user, topic, id);
    }),
    // The words go at once. A line stays, so an answer never stands under nothing.
    takeWords: (user, id) => together(async () => {
      const row = await message(user, id);
      if (row.user_id !== user.id) throw denied();
      await run("UPDATE slpum.talk SET body = '', taken = 'writer' WHERE id = ?", row.id);
    }),
    removeWords: (user, id, why) => together(async () => {
      const row = await message(user, id);
      if (!atLeast(user, 'admin') || !inside(row.map, user.org_id, row.org_id) || row.user_id === user.id) throw denied();
      why = noteOf(why, 'The reason');
      if (!why) throw new Wrong('Write a reason. It is kept in the activity log.');
      await run("UPDATE slpum.talk SET body = '', taken = 'admin' WHERE id = ?", row.id);
      await note(user, row.org_id, 'Removed a message: ' + why, row.user_id);
    }),
    // What others wrote where this person wrote, or about what belongs to their own place.
    async unread(user) {
      // shortcut: each unread thing is looked up on its own, newest 200 at most. Keep the places beside each message once thousands write.
      const rows = await all(`SELECT m.topic, max(m.id) AS last FROM slpum.talk m LEFT JOIN slpum.talk_seen s ON s.topic = m.topic AND s.user_id = ?
        WHERE m.until > ? AND m.user_id != ? AND m.taken IS NULL AND m.id > coalesce(s.seen, 0) GROUP BY m.topic ORDER BY last DESC LIMIT 200`, user.id, at(), user.id);
      if (!rows.length) return [];
      const wrote = new Set((await all('SELECT DISTINCT topic FROM slpum.talk WHERE user_id = ?', user.id)).map(x => x.topic)), out = [];
      for (const { topic, last } of rows) {
        const beside = await talkAt(user, topic).catch(error => { if (error instanceof Wrong) return null; throw error; });
        if (!beside || !(beside.home || wrote.has(topic))) continue;
        const x = await one('SELECT m.org_id, u.name FROM slpum.talk m JOIN slpum.users u ON u.id = m.user_id WHERE m.id = ?', last);
        out.push({ topic, href: beside.href + '#talk', title: beside.title, place: beside.place, who: nameFor(beside.map, user, x) });
        if (out.length === 10) break;
      }
      return out;
    },
    // The places that have written to the sender of a shared page.
    async threads(user, id) {
      const page = await shared(user, id);
      const written = new Set((await all('SELECT DISTINCT topic FROM slpum.talk WHERE topic LIKE ? AND until > ?', 'share:' + page.id + ':%', at())).map(x => x.topic));
      return page.taken ? [] : page.to.filter(o => (page.mine ? written.has('share:' + page.id + ':' + o.id) : o.id === user.org_id)).map(o => ({ topic: 'share:' + page.id + ':' + o.id, place: o.name }));
    },
    db, orgs, invited, move, goods, readShare: shared, round, report, reportsIn, roundsOf, deck, figures, act, together, check: oneCheck,
    close: () => db.close(),
    today: () => today(clock()),

    // The first start: the places, and a first High Admin who still has to choose a password.
    begin: (places, username = 'admin') => together(async () => {
      const put = async (place, parent) => {
        const { id } = await one('INSERT INTO slpum.orgs (name, level, parent_id) VALUES (?, ?, ?) RETURNING id', line(place.name, 'The name'), place.level, parent);
        for (const part of place.parts ?? []) await put(part, id);
        return id;
      };
      const root = await put(places, null);
      await run("INSERT INTO slpum.users (username, name, role, org_id) VALUES (?, 'First High Admin', 'high', ?)", username, root);
      await note(null, root, 'Set up');
      return root;
    }),
    // For the person at the server: a new link for the first account, or for a High Admin who lost the way in.
    rescue: (username = 'admin') => together(async () => {
      const user = await one("SELECT * FROM slpum.users WHERE lower(username) = lower(?) AND state != 'removed'", username);
      return user && invite(user.id);
    }),
    empty: async () => !await one('SELECT 1 FROM slpum.orgs LIMIT 1'),

    user: async secret => secret ? one(`SELECT u.id, u.username, u.name, u.role, u.org_id, u.second IS NOT NULL AS second, o.name AS place, o.level FROM slpum.keys k JOIN slpum.users u ON u.id = k.user_id JOIN slpum.orgs o ON o.id = u.org_id
      WHERE k.digest = ? AND k.kind = 'session' AND k.expires > ? AND u.state = 'active'`, digest(secret), at()) : undefined,
    // Without a code, someone who uses the second step is asked for it: error.ask says so.
    async signIn(username, password, { code, device, from = '' } = {}) {
      username = String(username ?? '').replaceAll('\0', '').trim().slice(0, 60);
      // Ten tries for one username from one network address, so a stranger does not lock the owner out.
      // Fifty from everywhere together, and a hundred for all usernames from one address.
      if (from) await limit('from ' + from, 100, HOUR / 4, 'Too many tries from this network. Wait 15 minutes and try again.');
      const here = await limit('here ' + from + ' ' + username), clear = await limit('name ' + username, 50);
      const user = USERNAME.test(username) ? await one('SELECT * FROM slpum.users WHERE lower(username) = lower(?)', username) : undefined, key = await matches(password, user?.password ?? null);
      if (!key || user.state !== 'active') throw new Wrong('The username or the password is not right.', 401);
      await here(); await clear();
      const known = device && await one("SELECT 1 FROM slpum.keys WHERE digest = ? AND kind = 'device' AND user_id = ? AND expires > ?", digest(device), user.id, at());
      const askCode = error => Object.assign(error, { ask: 'code' });
      if (user.second && !known && !tidy(code)) throw askCode(new Wrong('Now the second step: write the code from your authenticator app.', 401));
      const right = user.second && !known ? await codeLimit(user).catch(error => { throw askCode(error); }) : null;
      const secret = await together(async () => {
        const still = await unchanged(user);
        // Looked at again here: it may have been turned on a moment ago.
        if (still.second && !known && !await useCode(still, key, code)) throw wrongCode();
        return session(still);
      }).catch(error => { throw error instanceof Wrong && user.second ? Object.assign(error, { ask: 'again' }) : error; });
      await right?.();
      return secret;
    },
    // For a browser whose owner just passed both steps.
    remember: async user => { const secret = token(); await run("INSERT INTO slpum.keys VALUES (?, 'device', ?, ?)", digest(secret), user.id, at(DEVICE)); return secret; },
    // Turning the second step on, or moving it to a new phone. First the password gives a new secret, then a code from it proves that the app has it.
    async startSecond(user, password) { await proved(user, password); return newSecret(); },
    async setSecond(user, { password, secret, code, old }) {
      if (!isSecret(String(secret))) throw new Wrong('Start again: this page is too old.');
      const { row, key } = await proved(user, password), clear = await codeLimit(row);
      const step = stepOf(secret, code, clock());
      if (step === null) throw wrongCode();
      const made = await together(async () => {
        const now = await unchanged(row);
        if (now.second && !await useCode(now, key, old)) throw new Wrong('The code from the old phone, or the backup code, is not right.');
        const codes = newCodes();
        await run('UPDATE slpum.users SET second = ?, second_used = ? WHERE id = ?', lock(key, { secret, codes }), step, row.id);
        await signOutAll(row);
        await note(row, row.org_id, now.second ? 'Moved the second step to a new app' : 'Turned on the second step', row.id);
        return { codes, session: await session(row) };
      });
      await clear();
      return made;
    },
    async endSecond(user, { password, code }) {
      if (needsSecond(user.role)) throw new Wrong('An Admin always has a second step. You can move it to another phone.');
      const { row, key } = await proved(user, password), clear = await codeLimit(row);
      const made = await together(async () => {
        const now = await unchanged(row);
        if (now.second && !await useCode(now, key, code)) throw wrongCode();
        await run('UPDATE slpum.users SET second = NULL WHERE id = ?', row.id);
        await signOutAll(row); await note(row, row.org_id, 'Turned off the second step', row.id);
        return session(row);
      });
      await clear();
      return made;
    },
    leave: secret => run('DELETE FROM slpum.keys WHERE digest = ?', digest(secret)),
    async join(secret, password) {
      if (!await invited(secret)) throw missing();
      goodPassword(password);
      const { stored } = await hash(password);
      return together(async () => {
        const user = await invited(secret);
        if (!user) throw missing();
        await run("UPDATE slpum.users SET password = ?, state = 'active', second = NULL, second_used = 0 WHERE id = ?", stored, user.id);
        await run('DELETE FROM slpum.keys WHERE user_id = ?', user.id);
        return session(user);
      });
    },
    async changePassword(user, old, password) {
      const { row, key } = await proved(user, old);
      goodPassword(password);
      const fresh = await hash(password);
      return together(async () => {
        const now = await unchanged(row);
        // The second step is locked with the password, so it gets a new lock.
        await run('UPDATE slpum.users SET password = ?, second = ? WHERE id = ?', fresh.stored, now.second && lock(fresh.key, unlock(key, now.second)), row.id);
        await signOutAll(row);
        return session(row);
      });
    },
    rename: async (user, name) => run('UPDATE slpum.users SET name = ? WHERE id = ?', personName(name), user.id),

    async people(user) {
      if (!atLeast(user, 'admin')) throw denied();
      const map = await orgs();
      return (await all("SELECT id, username, name, role, org_id, state, second IS NOT NULL AS second FROM slpum.users WHERE state != 'removed' ORDER BY lower(name)")).filter(u => inside(map, user.org_id, u.org_id))
        .map(u => ({ ...u, place: map.get(u.org_id).name, mine: mayManage(map, user, u) }));
    },
    addPerson: (user, { username, name, role, org }) => together(async () => {
      org = idOf(org);
      if (!mayGrant(await orgs(), user, role, org)) throw denied();
      username = String(username ?? '').trim();
      if (!USERNAME.test(username)) throw new Wrong('A username has 3 to 40 letters, numbers, dots or dashes. Do not use an email address or a phone number.');
      const [{ id }] = await taken(run('INSERT INTO slpum.users (username, name, role, org_id) VALUES (?, ?, ?, ?) RETURNING id', username, personName(name), role, org), 'Someone already has this username.');
      await note(user, org, 'Invited as ' + ROLES[role].name, id);
      return { username, link: await invite(id) };
    }),
    newLink: (user, id) => together(async () => {
      const target = await person(user, id);
      if (target.state === 'suspended') throw new Wrong('This account is suspended. Restore it first.');
      await run('DELETE FROM slpum.keys WHERE user_id = ?', target.id);
      await run("UPDATE slpum.users SET password = NULL, second = NULL, state = 'invited' WHERE id = ?", target.id);
      await note(user, target.org_id, 'Made a new sign-in link', target.id);
      return { username: target.username, link: await invite(target.id) };
    }),
    suspend: (user, id, why) => together(async () => {
      const target = await person(user, id);
      why = noteOf(why, 'The reason');
      if (!why) throw new Wrong('Write a reason. It is kept in the activity log.');
      await run("UPDATE slpum.users SET state = 'suspended' WHERE id = ?", target.id);
      await run('DELETE FROM slpum.keys WHERE user_id = ?', target.id);
      await note(user, target.org_id, 'Suspended: ' + why, target.id);
    }),
    restore: (user, id) => together(async () => {
      const target = await person(user, id);
      if (target.state !== 'suspended') throw new Wrong('This account is not suspended.');
      await run("UPDATE slpum.users SET state = CASE WHEN password IS NULL THEN 'invited' ELSE 'active' END WHERE id = ?", target.id);
      await note(user, target.org_id, 'Restored', target.id);
    }),
    setRole: (user, id, role) => together(async () => {
      const target = await person(user, id);
      if (!mayGrant(await orgs(), user, role, target.org_id)) throw denied();
      await run('UPDATE slpum.users SET role = ? WHERE id = ?', role, target.id);
      await note(user, target.org_id, 'Changed to ' + ROLES[role].name, target.id);
    }),
    // Reports keep a link to the account, so the row stays and everything that says who it was goes.
    removePerson: (user, id) => together(async () => {
      const target = await person(user, id);
      await run("UPDATE slpum.users SET username = ?, name = 'Removed account', password = NULL, second = NULL, state = 'removed' WHERE id = ?", 'removed ' + target.id, target.id);
      await run('DELETE FROM slpum.keys WHERE user_id = ?', target.id);
      await note(user, target.org_id, 'Erased the account', target.id);
    }),

    // One name, or a column pasted from a spreadsheet: one place on each line. All of them are added, or none.
    addPlace: (user, names, level, parent) => together(async () => {
      const map = await orgs(), above = map.get(idOf(parent));
      if (!atLeast(user, 'high') || !above || !inside(map, user.org_id, above.id)) throw denied();
      if (!Object.hasOwn(PARENTS, level) || !PARENTS[level].includes(above.level)) throw new Wrong('This kind of place cannot belong to a ' + LEVELS[above.level].toLowerCase() + '.');
      const lines = String(names ?? '').split(/\r?\n/).filter(x => x.trim());
      if (lines.length > 500) throw new Wrong('Add 500 places at most at a time.');
      if (lines.some(x => x.trim().includes('\t'))) throw new Wrong('Paste one column only: the names.');
      const list = (lines.length ? lines : ['']).map(x => line(x, 'The name'));
      const used = new Set([...map.values()].map(o => o.name.toLowerCase())), twice = [];
      for (const name of list) { if (used.has(name.toLowerCase())) twice.push(name); used.add(name.toLowerCase()); }
      if (twice.length) throw new Wrong((twice.length === 1 ? 'A place with this name already exists: ' : 'These names already exist or stand twice: ') + twice.slice(0, 5).join(', ') + (twice.length > 5 ? ', and ' + (twice.length - 5) + ' more' : '') + '. Nothing was added. Add the town to the name, so each one is different.', 409);
      for (const name of list) {
        const [{ id }] = await taken(run('INSERT INTO slpum.orgs (name, level, parent_id) VALUES (?, ?, ?) RETURNING id', name, level, above.id), 'A place with this name already exists.');
        await note(user, id, 'Added ' + name);
      }
      return list.length;
    }),
    changePlace: (user, id, name, closed) => together(async () => {
      const map = await orgs(), org = map.get(idOf(id));
      if (!atLeast(user, 'high') || !org || !inside(map, user.org_id, org.id)) throw denied();
      name = line(name, 'The name'); closed = Boolean(closed);
      if (closed && [...map.values()].some(o => o.parent_id === org.id && !o.closed)) throw new Wrong('Close the places inside ' + org.name + ' first.');
      if (closed && org.id === user.org_id) throw new Wrong('You cannot close the place your own account belongs to.');
      await taken(run('UPDATE slpum.orgs SET name = ?, closed = ? WHERE id = ?', name, closed, org.id), 'A place with this name already exists.');
      await note(user, org.id, (closed ? 'Closed ' : 'Changed ') + org.name + (name === org.name ? '' : ' to ' + name));
    }),
    async log(user) {
      if (!atLeast(user, 'high')) throw denied();
      return all(`WITH RECURSIVE mine AS (SELECT id FROM slpum.orgs WHERE id = ? UNION ALL SELECT o.id FROM slpum.orgs o JOIN mine m ON o.parent_id = m.id)
        SELECT l.id, l.at, l.what, u.name AS who, a.username AS about FROM slpum.log l JOIN mine m ON m.id = l.org_id LEFT JOIN slpum.users u ON u.id = l.user_id LEFT JOIN slpum.users a ON a.id = l.about_id ORDER BY l.id DESC LIMIT 300`, user.org_id);
    },

    ask: (user, { title, about, level, fields, period, due }) => together(async () => {
      if (!atLeast(user, 'admin')) throw denied();
      title = noteOf(line(title, 'The title'), 'The title');
      about = noteOf(about, 'The explanation');
      if (!['church', 'mission'].includes(level)) throw new Wrong('Choose who fills this in.');
      const form = { org_id: user.org_id, title, level, fields: fieldsOf(fields) };
      if (!targets(await orgs(), form).length) throw new Wrong('There is no ' + level + ' in ' + user.place + ' yet, so nobody could answer.');
      const { id } = await one('INSERT INTO slpum.forms (org_id, title, about, level, fields) VALUES (?, ?, ?, ?, ?) RETURNING id', form.org_id, title, about, level, JSON.stringify(form.fields));
      return newRound(user, { ...form, id }, period, due);
    }),
    askAgain: (user, formId, period, due) => together(async () => newRound(user, await ownForm(user, formId), period, due)),
    setClosed: (user, roundId, closed) => together(async () => {
      const r = await round(user, roundId), form = await ownForm(user, r.form_id);
      await run('UPDATE slpum.rounds SET closed = ? WHERE id = ?', closed, r.id);
      await note(user, form.org_id, (closed ? 'Closed “' : 'Opened “') + form.title + '”, ' + r.period);
    }),
    async rounds(user) {
      const map = await orgs(), list = await all('SELECT r.*, f.title, f.org_id, f.level FROM slpum.rounds r JOIN slpum.forms f ON f.id = r.form_id ORDER BY r.due DESC, r.id DESC');
      const reports = Map.groupBy(await all('SELECT round_id, org_id, status, author_id FROM slpum.reports'), x => x.round_id);
      return list.map(r => {
        const places = targets(map, r, user.org_id), ids = new Set(places.map(o => o.id));
        return { ...r, places, reports: (reports.get(r.id) ?? []).filter(x => ids.has(x.org_id)), from: map.get(r.org_id).name, mine: inside(map, user.org_id, r.org_id) };
      }).filter(r => r.places.length || r.mine);
    },
    // A place's own reports sent by the day they were due, out of the last 6. Rounds from before it first sent anything are
    // left out, so that a place added this year is not marked late for last year.
    onTime: async user => {
      const sent = new Map((await all("SELECT r.round_id, min(h.at) AS at FROM slpum.history h JOIN slpum.reports r ON r.id = h.report_id WHERE r.org_id = ? AND h.step = 'submit' GROUP BY r.round_id", user.org_id)).map(x => [x.round_id, today(new Date(x.at))]));
      const map = await orgs(), list = await all('SELECT r.id, r.due, f.org_id, f.level FROM slpum.rounds r JOIN slpum.forms f ON f.id = r.form_id ORDER BY r.due, r.id');
      const mine = list.filter(r => targets(map, r, user.org_id).some(o => o.id === user.org_id)), first = mine.findIndex(r => sent.has(r.id));
      const last = first < 0 ? [] : mine.slice(first).filter(r => sent.has(r.id) || r.due < today(clock())).slice(-6);
      return { of: last.length, on: last.filter(r => sent.get(r.id) <= r.due).length };
    },
    // Many reports from one file. All of them are sent, or none. They still need the same check and approval as any other.
    sendMany: (user, roundId, rows) => together(async () => {
      if (!Array.isArray(rows) || !rows.length || rows.length > 1000) throw new Wrong('Choose a file with 1 to 1,000 reports.');
      if (new Set(rows.map(r => r.org)).size !== rows.length) throw new Wrong('One place stands in this list twice.');
      for (const r of rows) await act(user, roundId, r.org, 'submit', { ...r.values, version: r.version });
      return rows.length;
    }),
    history: async id => id ? (await all('SELECT h.*, u.name AS who FROM slpum.history h JOIN slpum.users u ON u.id = h.user_id WHERE report_id = ? ORDER BY h.id', id)).map(readReport) : [],

    async checks(user, roundId) {
      if (!atLeast(user, 'shepherd')) throw denied();
      const map = await orgs(), rows = await all('SELECT id, org_id, title FROM slpum.checks WHERE round_id = ? ORDER BY id DESC', idOf(roundId));
      return rows.filter(c => inside(map, user.org_id, c.org_id));
    },
    async saveCheck(user, roundId, { key, title, items, allow }) {
      if (!atLeast(user, 'shepherd')) throw denied();
      const r = await round(user, roundId);
      if (!columns(r.form.fields).some(c => c.key === key)) throw new Wrong('Choose the figure to compare.');
      title = noteOf(line(title, 'The name of the second list'), 'The name of the second list');
      if (!/^\d{1,9}$/.test(allow || '0')) throw new Wrong('Write the difference you allow as a whole number.');
      return (await one('INSERT INTO slpum.checks (org_id, round_id, key, title, items, allow, user_id, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id', user.org_id, r.id, key, title, JSON.stringify(itemsOf(items)), Number(allow || 0), user.id, at())).id;
    },
    // A decision covers the two amounts that were on the screen. When one of them changes, the item is open again.
    decide: (user, id, picked, choice, why) => together(async () => {
      const c = await oneCheck(user, id);
      if (!Object.hasOwn(CHOICES, choice)) throw new Wrong('Choose what you decided.');
      why = noteOf(why, 'The reason');
      if (!why) throw new Wrong('Say why in a few words. The next person needs the reason.');
      if (!picked.length) throw new Wrong('Tick the items that this is about.');
      for (const text of new Set(picked)) {
        const { key, one: first, two: second } = JSON.parse(text), now = c.result.items.find(i => i.key === key);
        if (!now || now.one !== first || now.two !== second) throw new Wrong('An amount changed while you were looking. Look at the list again.', 409);
        await run('INSERT INTO slpum.decisions (check_id, item, first, second, choice, why, user_id, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', c.id, key, first, second, choice, why, user.id, at());
      }
    }),
    deleteCheck: (user, id) => together(async () => { const c = await oneCheck(user, id); await run('DELETE FROM slpum.checks WHERE id = ?', c.id); await note(user, c.org_id, 'Deleted the check “' + c.title + '”'); }),

    async moves(user) {
      const map = await orgs(), rows = (await movesOf('true')).filter(m => seesMove(map, user, m));
      const counted = Map.groupBy(rows.length ? await all("SELECT move_id, user_id, step FROM slpum.move_steps WHERE step IN ('send', 'receive') AND move_id = ANY(?::int[])", rows.map(m => m.id)) : [], x => x.move_id);
      return rows.map(m => ({ ...m, things: thingsOf(m).filter(t => m.items[t.key]), from: map.get(m.from_id).name, to: map.get(m.to_id).name, steps: counted.get(m.id) ?? [], may: Object.keys(MOVE_STEPS).filter(step => !refusesMove(map, user, step, { ...m, steps: counted.get(m.id) ?? [] })) }));
    },
    arrange: (user, roundId, { from, to, note: words, ...form }) => together(async () => {
      const g = await goods(user, roundId), map = g.orgs;
      from = idOf(from); to = idOf(to);
      if (from === to) throw new Wrong('Choose two different places.');
      if (!holdsBoth(map, user, from, to) || ![from, to].every(id => g.places.some(o => o.id === id))) throw denied();
      const counts = countsOf(g.things, form), have = g.at.get(from);
      if (!Object.keys(counts).length) throw new Wrong('Write how many of at least one thing.');
      if (!have) throw new Wrong('The report of ' + map.get(from).name + ' is not approved, so nobody knows what is there.');
      for (const t of g.things) if (counts[t.key] > have[t.key].left) throw new Wrong(map.get(from).name + ' has ' + have[t.key].left + ' left to give of: ' + t.label + '.');
      const items = JSON.stringify(Object.fromEntries(Object.entries(counts).map(([key, planned]) => [key, { planned }]))), when = at();
      const { id } = await one("INSERT INTO slpum.moves (round_id, from_id, to_id, state, version, items, note, at) VALUES (?, ?, ?, 'planned', 1, ?, ?, ?) RETURNING id", g.id, from, to, items, noteOf(words), when);
      await run("INSERT INTO slpum.move_steps (move_id, at, user_id, step, items, why) VALUES (?, ?, ?, 'arrange', ?, '')", id, when, user.id, items);
      return id;
    }),
    // version is what was on the screen, as with a report.
    moveOn: (user, id, step, { version, why = '', ...form }) => together(async () => {
      const m = await move(user, id), no = refusesMove(m.orgs, user, step, m);
      if (no) throw new Wrong(no, 403);
      if (m.version !== Number(version)) throw new Wrong('Someone changed this while you had it open. Look at it again.', 409);
      const rule = MOVE_STEPS[step];
      why = noteOf(why, 'The reason');
      if (rule.why && !why) throw new Wrong('Write a reason, so the others know what happened.');
      const counts = rule.counts ? countsOf(m.things, form, true) : {};
      if (step === 'send' && !Object.values(counts).some(Boolean)) throw new Wrong('Nothing leaves with a count of 0. Ask your Shepherd to cancel this instead.');
      const items = Object.fromEntries(Object.entries(m.items).map(([key, n]) => [key, rule.counts ? { ...n, [rule.counts]: counts[key] } : n]));
      const state = { send: 'sent', receive: differs(items) ? 'differs' : 'received', settle: 'settled', cancel: 'cancelled' }[step], when = at();
      await run('UPDATE slpum.moves SET state = ?, version = version + 1, items = ?, at = ? WHERE id = ?', state, JSON.stringify(items), when, m.id);
      await run('INSERT INTO slpum.move_steps (move_id, at, user_id, step, items, why) VALUES (?, ?, ?, ?, ?, ?)', m.id, when, user.id, step, JSON.stringify(items), why);
    }),

    // What came in, and what this person sent.
    async shares(user) {
      const map = await orgs(), rows = await all(`SELECT s.id, s.org_id, s.user_id, s.title, s.taken, s.at, u.name AS who, x.at AS seen, s.user_id = ? AS mine,
        (SELECT array_agg(t.org_id) FROM slpum.share_to t WHERE t.share_id = s.id) AS places FROM slpum.shares s JOIN slpum.users u ON u.id = s.user_id LEFT JOIN slpum.share_seen x ON x.share_id = s.id AND x.user_id = ?
        WHERE s.at > ? AND (s.user_id = ? OR EXISTS (SELECT FROM slpum.share_to t WHERE t.share_id = s.id AND t.org_id = ?)) ORDER BY s.at DESC, s.id DESC LIMIT 200`, user.id, user.id, at(-YEAR), user.id, user.org_id);
      return rows.map(r => ({ ...r, place: map.get(r.org_id).name, to: r.places.map(o => map.get(o).name).sort(), fresh: !r.mine && !r.seen && !r.taken }));
    },
    mayGet: async user => mayGet(await orgs(), user),
    share: (user, { title, parts, to, sure }) => together(async () => {
      const allowed = new Set(mayGet(await orgs(), user).map(o => o.id)), places = [...new Set(to.map(idOf))];
      title = noteOf(line(title, 'The title'), 'The title'); parts = partsOf(parts);
      if (!places.length) throw new Wrong('Choose who gets this page.');
      if (!places.every(o => allowed.has(o))) throw denied();
      if (!sure) throw new Wrong('Look through the page once more, and tick that it holds nothing about single people.');
      const { count } = await one('SELECT count(*)::int AS count FROM slpum.shares WHERE user_id = ? AND at > ?', user.id, at(-HOUR));
      if (count >= 20) throw new Wrong('You sent 20 pages in the last hour. Wait a little, so that people can read them.', 429);
      await run('DELETE FROM slpum.shares WHERE at < ?', at(-YEAR));
      const { id } = await one('INSERT INTO slpum.shares (org_id, user_id, title, parts, at) VALUES (?, ?, ?, ?, ?) RETURNING id', user.org_id, user.id, title, JSON.stringify(parts), at());
      for (const o of places) await run('INSERT INTO slpum.share_to VALUES (?, ?)', id, o);
      return id;
    }),
    async seeShare(user, id) { const row = await shared(user, id); if (!row.mine) await run('INSERT INTO slpum.share_seen VALUES (?, ?, ?) ON CONFLICT DO NOTHING', row.id, user.id, at()); },
    // The content goes at once. A line stays, so nobody wonders where it went.
    takeBack: (user, id) => together(async () => {
      const row = await shared(user, id);
      if (!row.mayTake) throw denied();
      await run("UPDATE slpum.shares SET title = 'Taken back', parts = '[]', taken = true WHERE id = ?", row.id);
      await run('DELETE FROM slpum.talk WHERE topic LIKE ?', 'share:' + row.id + ':%');
      if (!row.mine) await note(user, row.org_id, 'Took a shared page away');
    }),
    // The totals of a request as the start of a page. Only sums: no place is named, so a church does not see another church.
    async totals(user, roundId) {
      const r = await round(user, roundId), ids = new Set(r.places.map(o => o.id)), list = (await reportsIn(r.id, true)).filter(x => ids.has(x.org_id));
      const rows = r.form.fields.filter(f => f.kind !== 'money').map(f => [f.label, sumUp(r.orgs, user.org_id, list, f.key).total]).filter(x => x[1] !== null);
      return { title: r.form.title, period: r.period, expected: r.places.length, counted: list.length, rows };
    },

    async decks(user) {
      const map = await orgs();
      return (await all('SELECT d.id, d.org_id, d.title, d.token, r.period, f.title AS form FROM slpum.decks d JOIN slpum.rounds r ON r.id = d.round_id JOIN slpum.forms f ON f.id = r.form_id ORDER BY d.id DESC')).filter(d => inside(map, user.org_id, d.org_id)).map(d => ({ ...d, place: map.get(d.org_id).name }));
    },
    async saveDeck(user, id, { roundId, title, fields, places }) {
      if (!atLeast(user, 'shepherd')) throw denied();
      const old = id && await deck(user, id), r = await round(user, old ? old.round_id : roundId);
      title = noteOf(line(title, 'The title'), 'The title');
      fields = r.form.fields.map(f => f.key).filter(k => fields.includes(k));
      if (!fields.length) throw new Wrong('Choose at least one figure.');
      const values = [title, JSON.stringify(fields), Boolean(places)];
      if (old) { await run('UPDATE slpum.decks SET title = ?, fields = ?, places = ? WHERE id = ?', ...values, old.id); return old.id; }
      // Someone in a mission presents the mission's figures, even when the union asked for them.
      return (await one('INSERT INTO slpum.decks (title, fields, places, org_id, round_id) VALUES (?, ?, ?, ?, ?) RETURNING id', ...values, user.org_id, r.id)).id;
    },
    // The public gets a copy that was made on that day. Later changes stay private until someone publishes again.
    publish: (user, id, seen) => together(async () => {
      if (!atLeast(user, 'admin')) throw denied();
      const row = await deck(user, id), copy = publicDeck(await figures(row));
      if (!copy.approved) throw new Wrong('No report is approved yet, so there is nothing to publish.');
      if (!copy.slides.length) throw new Wrong('Amounts of money are never public, and this presentation has nothing else.');
      const snapshot = JSON.stringify(copy);
      if (seen !== digest(snapshot)) throw new Wrong('The figures changed while you were looking. Look at the public copy again before you publish.', 409);
      await run('UPDATE slpum.decks SET token = COALESCE(token, ?), snapshot = ?, published = ? WHERE id = ?', randomBytes(12).toString('base64url'), snapshot, at(), row.id);
      await note(user, row.org_id, 'Published “' + row.title + '”');
    }),
    unpublish: (user, id) => together(async () => {
      if (!atLeast(user, 'admin')) throw denied();
      const row = await deck(user, id);
      await run('UPDATE slpum.decks SET token = NULL, snapshot = NULL, published = NULL WHERE id = ?', row.id);
      await note(user, row.org_id, 'Took “' + row.title + '” off the public page');
    }),
    deleteDeck: (user, id) => together(async () => {
      if (!atLeast(user, 'shepherd')) throw denied();
      const row = await deck(user, id);
      if (row.token) throw new Wrong('Take this presentation off the public page first.');
      await run('DELETE FROM slpum.decks WHERE id = ?', row.id);
    }),
    async publicCopy(row) { const copy = publicDeck(await figures(row)); return { copy, seal: digest(JSON.stringify(copy)), stale: Boolean(row.snapshot) && row.snapshot !== JSON.stringify(copy) }; },
    published: async () => (await all('SELECT token, snapshot, published FROM slpum.decks WHERE token IS NOT NULL ORDER BY published DESC')).map(({ snapshot, ...d }) => ({ ...d, deck: JSON.parse(snapshot) })),
    async shared(secret) {
      const row = await one('SELECT snapshot, published FROM slpum.decks WHERE token = ?', String(secret));
      if (!row) throw missing();
      return { deck: JSON.parse(row.snapshot), published: row.published };
    },
  };
}
