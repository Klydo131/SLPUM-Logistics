// Everything that is kept: one SQLite file. Permission is checked here and not in the pages, so no page can forget it.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import {
  LEVELS, PARENTS, ROLES, STEPS, Wrong, atLeast, begins, buildDeck, fieldsOf, inside, line, mayGrant, mayManage, noteOf, periodOf, publicDeck, refuses, targets, valuesOf,
} from './rules.mjs';

const SCHEMA = `
  PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS orgs (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, level TEXT NOT NULL, parent_id INTEGER REFERENCES orgs, closed INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, role TEXT NOT NULL, org_id INTEGER NOT NULL REFERENCES orgs,
    password TEXT, state TEXT NOT NULL DEFAULT 'invited' CHECK (state IN ('invited','active','suspended','removed'))) STRICT;
  CREATE TABLE IF NOT EXISTS keys (digest TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('session','invite')), user_id INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS forms (id INTEGER PRIMARY KEY, org_id INTEGER NOT NULL REFERENCES orgs, title TEXT NOT NULL, about TEXT NOT NULL, level TEXT NOT NULL CHECK (level IN ('church','mission')), fields TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS rounds (id INTEGER PRIMARY KEY, form_id INTEGER NOT NULL REFERENCES forms, period TEXT NOT NULL, due TEXT NOT NULL, closed INTEGER NOT NULL DEFAULT 0, UNIQUE (form_id, period)) STRICT;
  CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY, round_id INTEGER NOT NULL REFERENCES rounds, org_id INTEGER NOT NULL REFERENCES orgs, status TEXT NOT NULL, version INTEGER NOT NULL,
    vals TEXT NOT NULL, note TEXT NOT NULL, author_id INTEGER NOT NULL REFERENCES users, at TEXT NOT NULL, UNIQUE (round_id, org_id)) STRICT;
  CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY, report_id INTEGER NOT NULL REFERENCES reports, at TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users, step TEXT NOT NULL, vals TEXT NOT NULL, why TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS decks (id INTEGER PRIMARY KEY, org_id INTEGER NOT NULL REFERENCES orgs, round_id INTEGER NOT NULL REFERENCES rounds, title TEXT NOT NULL, fields TEXT NOT NULL, places INTEGER NOT NULL,
    token TEXT UNIQUE, snapshot TEXT, published TEXT) STRICT;
  CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY, at TEXT NOT NULL, user_id INTEGER REFERENCES users, org_id INTEGER NOT NULL REFERENCES orgs, about_id INTEGER REFERENCES users, what TEXT NOT NULL) STRICT;
  CREATE INDEX IF NOT EXISTS history_report ON history (report_id);
  CREATE TRIGGER IF NOT EXISTS history_kept BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT, 'history is never changed'); END;
  CREATE TRIGGER IF NOT EXISTS history_stays BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT, 'history is never deleted'); END;
  CREATE TRIGGER IF NOT EXISTS log_kept BEFORE UPDATE ON log BEGIN SELECT RAISE(ABORT, 'the log is never changed'); END;
  CREATE TRIGGER IF NOT EXISTS log_stays BEFORE DELETE ON log BEGIN SELECT RAISE(ABORT, 'the log is never deleted'); END;
`;
const HOUR = 3600e3, SESSION = 12 * HOUR, INVITE = 7 * 24 * HOUR;
const digest = secret => createHash('sha256').update(String(secret)).digest('hex');
const token = () => randomBytes(32).toString('base64url');

// scrypt at a strength that OWASP lists (N=2^15, r=8, p=3). It takes 32 MB, so only a few run at the same time.
const slow = promisify(scrypt), COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
let waiting = 0;
async function derive(password, salt) {
  if (waiting >= 20) throw new Wrong('Many people are signing in. Try again in a minute.', 503);
  waiting++;
  try { return await slow(password.normalize('NFKC'), salt, 32, COST); } finally { waiting--; }
}
async function hash(password) {
  const salt = randomBytes(16);
  return salt.toString('hex') + ':' + (await derive(password, salt)).toString('hex');
}
const NOBODY = '00'.repeat(16) + ':' + '00'.repeat(32);
async function matches(password, stored) {
  const [salt, key] = (stored ?? NOBODY).split(':').map(s => Buffer.from(s, 'hex'));
  return timingSafeEqual(await derive(password, salt), key) && stored !== null;
}

const denied = () => new Wrong('Your account cannot do this.', 403);
const missing = () => new Wrong('This page does not exist, or it is not shared with your account.', 404);
const today = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(now);

export function openStore(file = ':memory:', clock = Date.now) {
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  const cache = new Map();
  const q = sql => cache.get(sql) ?? cache.set(sql, db.prepare(sql)).get(sql);
  const one = (sql, ...values) => q(sql).get(...values), all = (sql, ...values) => q(sql).all(...values), run = (sql, ...values) => q(sql).run(...values);
  const at = () => new Date(clock()).toISOString();
  const together = work => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); db.exec('COMMIT'); return result; } catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  const orgs = () => new Map(all('SELECT * FROM orgs ORDER BY name COLLATE NOCASE').map(o => [o.id, o]));
  // about: the account a line is about. It is kept as a link, so erasing the account erases the name here too.
  const note = (user, org, what, about = null) => run('INSERT INTO log (at, user_id, org_id, about_id, what) VALUES (?, ?, ?, ?, ?)', at(), user?.id ?? null, org, about, what);
  const taken = (work, message) => { try { return work(); } catch (error) { if (/UNIQUE/.test(error.message)) throw new Wrong(message, 409); throw error; } };
  const dateOf = raw => { const text = periodOf(raw); if (text.length !== 10) throw new Wrong('Choose the day the reports are due.'); return text; };

  function invite(userId) {
    const secret = token();
    run("DELETE FROM keys WHERE user_id = ? AND kind = 'invite'", userId);
    run("INSERT INTO keys VALUES (?, 'invite', ?, ?)", digest(secret), userId, clock() + INVITE);
    return secret;
  }
  const signOut = userId => run("DELETE FROM keys WHERE user_id = ? AND kind = 'session'", userId);
  function session(user) {
    const secret = token();
    run('DELETE FROM keys WHERE expires < ?', clock());
    run("INSERT INTO keys VALUES (?, 'session', ?, ?)", digest(secret), user.id, clock() + SESSION);
    return secret;
  }
  const invited = secret => one(`SELECT u.* FROM keys k JOIN users u ON u.id = k.user_id WHERE k.digest = ? AND k.kind = 'invite' AND k.expires > ? AND u.state IN ('invited','active')`, digest(secret), clock());
  function goodPassword(password) {
    if (typeof password !== 'string' || password.length < 12) throw new Wrong('Use a password of 12 characters or more. A few words together are easy to remember.');
    if (password.length > 200) throw new Wrong('This password is too long.');
  }

  const tries = new Map();
  function limit(username) {
    if (tries.size > 10_000) tries.clear();
    const key = digest(username.toLowerCase()), entry = tries.get(key), now = clock();
    if (!entry || entry.until < now) tries.set(key, { count: 1, until: now + HOUR / 4 });
    else if (++entry.count > 10) throw new Wrong('Too many tries for this username. Wait 15 minutes and try again.', 429);
    return () => tries.delete(key);
  }

  const readForm = row => ({ ...row, fields: JSON.parse(row.fields) });
  const readReport = row => ({ ...row, values: JSON.parse(row.vals) });
  function round(user, id) {
    const row = one('SELECT * FROM rounds WHERE id = ?', id);
    if (!row) throw missing();
    const form = readForm(one('SELECT * FROM forms WHERE id = ?', row.form_id)), map = orgs(), places = targets(map, form, user.org_id);
    if (!places.length && !inside(map, user.org_id, form.org_id)) throw missing();
    return { ...row, form, orgs: map, places };
  }
  const reportsIn = (roundId, approved = false) => all('SELECT * FROM reports WHERE round_id = ?' + (approved ? " AND status = 'approved'" : ''), roundId).map(readReport);
  const roundsOf = formId => all('SELECT * FROM rounds WHERE form_id = ?', formId).sort((a, b) => begins(a.period).localeCompare(begins(b.period)));
  function upTo(r) {
    const list = roundsOf(r.form_id);
    return list.slice(0, list.findIndex(x => x.id === r.id) + 1);
  }
  function report(user, roundId, orgId) {
    const r = round(user, roundId), org = r.places.find(o => o.id === orgId);
    const found = one('SELECT * FROM reports WHERE round_id = ? AND org_id = ?', roundId, orgId);
    if (!org && !(found && inside(r.orgs, user.org_id, orgId))) throw missing();
    const before = upTo(r).slice(0, -1).reverse().map(x => one("SELECT vals FROM reports WHERE round_id = ? AND org_id = ? AND status = 'approved'", x.id, orgId)).find(Boolean);
    return {
      ...(found ? readReport(found) : { id: null, round_id: roundId, org_id: orgId, status: 'none', version: 0, values: {}, note: '', author_id: null }),
      round: r, org: r.orgs.get(orgId), before: before ? JSON.parse(before.vals) : null,
    };
  }
  function deck(user, id) {
    const row = one('SELECT * FROM decks WHERE id = ?', id);
    if (!row || !inside(orgs(), user.org_id, row.org_id)) throw missing();
    return { ...row, fields: JSON.parse(row.fields) };
  }
  function figures(row) {
    const r = one('SELECT * FROM rounds WHERE id = ?', row.round_id), form = readForm(one('SELECT * FROM forms WHERE id = ?', r.form_id));
    return buildDeck({ orgs: orgs(), root: row.org_id, form, title: row.title, fields: row.fields, places: Boolean(row.places),
      rounds: upTo(r).map(x => ({ period: x.period, reports: reportsIn(x.id, true) })) });
  }
  const person = (actor, id) => {
    const target = one("SELECT * FROM users WHERE id = ? AND state != 'removed'", id);
    if (!target) throw missing();
    if (!mayManage(orgs(), actor, target)) throw denied();
    return target;
  };
  function newRound(user, form, period, due) {
    const r = taken(() => run('INSERT INTO rounds (form_id, period, due) VALUES (?, ?, ?)', form.id, periodOf(period), dateOf(due)), 'This report was already asked for in that period.');
    note(user, form.org_id, 'Asked for “' + form.title + '”, ' + periodOf(period));
    return Number(r.lastInsertRowid);
  }
  function ownForm(user, id) {
    const form = one('SELECT * FROM forms WHERE id = ?', id);
    if (!form || !inside(orgs(), user.org_id, form.org_id)) throw missing();
    if (!atLeast(user, 'admin')) throw denied();
    return readForm(form);
  }

  return {
    db, orgs, invited, round, report, reportsIn, roundsOf, deck, figures,
    close: () => db.close(),
    today: () => today(clock()),
    empty: () => !one('SELECT 1 FROM users'),

    // The first start: the places, and a first High Admin who still has to choose a password.
    begin(places, username = 'admin') {
      return together(() => {
        const put = (place, parent) => {
          const id = Number(run('INSERT INTO orgs (name, level, parent_id) VALUES (?, ?, ?)', line(place.name, 'The name'), place.level, parent).lastInsertRowid);
          for (const part of place.parts ?? []) put(part, id);
          return id;
        };
        const root = put(places, null);
        run("INSERT INTO users (username, name, role, org_id) VALUES (?, 'First High Admin', 'high', ?)", username, root);
        note(null, root, 'Set up');
        return root;
      });
    },
    // For the person at the server: a new link for the first account, or for a High Admin who lost the way in.
    rescue(username = 'admin') {
      const user = one("SELECT * FROM users WHERE username = ? AND state != 'removed'", username);
      return user && invite(user.id);
    },
    waitsForFirst: () => Boolean(one("SELECT 1 FROM users WHERE username = 'admin' AND state = 'invited'") && !one("SELECT 1 FROM users WHERE state = 'active'")),

    user: secret => secret ? one(`SELECT u.id, u.username, u.name, u.role, u.org_id, o.name AS place, o.level FROM keys k JOIN users u ON u.id = k.user_id JOIN orgs o ON o.id = u.org_id
      WHERE k.digest = ? AND k.kind = 'session' AND k.expires > ? AND u.state = 'active'`, digest(secret), clock()) : undefined,
    async signIn(username, password) {
      username = String(username ?? '').trim().slice(0, 60);
      const clear = limit(username), user = one('SELECT * FROM users WHERE username = ?', username);
      const ok = await matches(String(password ?? '').slice(0, 200), user?.password ?? null);
      const still = ok && one("SELECT * FROM users WHERE id = ? AND state = 'active' AND password = ?", user.id, user.password);
      if (!still) throw new Wrong('The username or the password is not right.', 401);
      clear();
      return session(still);
    },
    leave: secret => run('DELETE FROM keys WHERE digest = ?', digest(secret)),
    async join(secret, password) {
      if (!invited(secret)) throw missing();
      goodPassword(password);
      const stored = await hash(password);
      return together(() => {
        const user = invited(secret);
        if (!user) throw missing();
        run("UPDATE users SET password = ?, state = 'active' WHERE id = ?", stored, user.id);
        run('DELETE FROM keys WHERE user_id = ?', user.id);
        return session(user);
      });
    },
    async changePassword(user, old, password) {
      const clear = limit(user.username);
      if (!await matches(String(old ?? '').slice(0, 200), one('SELECT password FROM users WHERE id = ?', user.id).password)) throw new Wrong('The current password is not right.');
      clear();
      goodPassword(password);
      const stored = await hash(password);
      return together(() => { run("UPDATE users SET password = ? WHERE id = ? AND state = 'active'", stored, user.id); signOut(user.id); return session(user); });
    },
    rename: (user, name) => run('UPDATE users SET name = ? WHERE id = ?', line(name, 'The name', 60), user.id),

    people(user) {
      if (!atLeast(user, 'admin')) throw denied();
      const map = orgs();
      return all("SELECT id, username, name, role, org_id, state FROM users WHERE state != 'removed' ORDER BY name COLLATE NOCASE").filter(u => inside(map, user.org_id, u.org_id))
        .map(u => ({ ...u, place: map.get(u.org_id).name, mine: mayManage(map, user, u) }));
    },
    addPerson(user, { username, name, role, org }) {
      if (!mayGrant(orgs(), user, role, org)) throw denied();
      username = String(username ?? '').trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/.test(username)) throw new Wrong('A username has 3 to 40 letters, numbers, dots or dashes. Do not use an email address or a phone number.');
      name = line(name, 'The name', 60);
      return together(() => {
        const id = Number(taken(() => run('INSERT INTO users (username, name, role, org_id) VALUES (?, ?, ?, ?)', username, name, role, org), 'Someone already has this username.').lastInsertRowid);
        note(user, org, 'Invited as ' + ROLES[role].name, id);
        return { username, link: invite(id) };
      });
    },
    newLink(user, id) {
      return together(() => {
        const target = person(user, id);
        if (target.state === 'suspended') throw new Wrong('This account is suspended. Restore it first.');
        signOut(id);
        run("UPDATE users SET password = NULL, state = 'invited' WHERE id = ?", id);
        note(user, target.org_id, 'Made a new sign-in link', id);
        return { username: target.username, link: invite(id) };
      });
    },
    suspend(user, id, why) {
      together(() => {
        const target = person(user, id);
        why = noteOf(why, 'The reason');
        if (!why) throw new Wrong('Write a reason. It is kept in the activity log.');
        run("UPDATE users SET state = 'suspended' WHERE id = ?", id);
        run('DELETE FROM keys WHERE user_id = ?', id);
        note(user, target.org_id, 'Suspended: ' + why, id);
      });
    },
    restore(user, id) {
      together(() => {
        const target = person(user, id);
        if (target.state !== 'suspended') throw new Wrong('This account is not suspended.');
        run("UPDATE users SET state = CASE WHEN password IS NULL THEN 'invited' ELSE 'active' END WHERE id = ?", id);
        note(user, target.org_id, 'Restored', id);
      });
    },
    setRole(user, id, role) {
      together(() => {
        const target = person(user, id);
        if (!mayGrant(orgs(), user, role, target.org_id)) throw denied();
        run('UPDATE users SET role = ? WHERE id = ?', role, id);
        note(user, target.org_id, 'Changed to ' + ROLES[role].name, id);
      });
    },
    // Reports keep a link to the account, so the row stays and everything that says who it was goes.
    removePerson(user, id) {
      together(() => {
        const target = person(user, id);
        run("UPDATE users SET username = ?, name = 'Removed account', password = NULL, state = 'removed' WHERE id = ?", 'removed ' + id, id);
        run('DELETE FROM keys WHERE user_id = ?', id);
        note(user, target.org_id, 'Erased the account', id);
      });
    },

    addPlace(user, name, level, parent) {
      const map = orgs(), above = map.get(parent);
      if (!atLeast(user, 'high') || !above || !inside(map, user.org_id, parent)) throw denied();
      if (!PARENTS[level]?.includes(above.level)) throw new Wrong('A ' + (LEVELS[level] ?? 'place').toLowerCase() + ' cannot belong to a ' + LEVELS[above.level].toLowerCase() + '.');
      name = line(name, 'The name');
      together(() => {
        const id = Number(taken(() => run('INSERT INTO orgs (name, level, parent_id) VALUES (?, ?, ?)', name, level, parent), 'A place with this name already exists.').lastInsertRowid);
        note(user, id, 'Added ' + name);
      });
    },
    changePlace(user, id, name, closed) {
      const map = orgs(), org = map.get(id);
      if (!atLeast(user, 'high') || !org || !inside(map, user.org_id, id)) throw denied();
      name = line(name, 'The name');
      if (closed && [...map.values()].some(o => o.parent_id === id && !o.closed)) throw new Wrong('Close the places inside ' + org.name + ' first.');
      if (closed && id === user.org_id) throw new Wrong('You cannot close the place your own account belongs to.');
      together(() => {
        taken(() => run('UPDATE orgs SET name = ?, closed = ? WHERE id = ?', name, Number(Boolean(closed)), id), 'A place with this name already exists.');
        note(user, id, (closed ? 'Closed ' : 'Changed ') + org.name + (name === org.name ? '' : ' to ' + name));
      });
    },
    log(user) {
      if (!atLeast(user, 'high')) throw denied();
      const map = orgs();
      // shortcut: reads the newest 2,000 lines and keeps those of this place. Add pages once a union passes that often.
      return all('SELECT l.*, u.name AS who, a.username AS about FROM log l LEFT JOIN users u ON u.id = l.user_id LEFT JOIN users a ON a.id = l.about_id ORDER BY l.id DESC LIMIT 2000').filter(l => inside(map, user.org_id, l.org_id)).slice(0, 300);
    },

    ask(user, { title, about, level, fields, period, due }) {
      if (!atLeast(user, 'admin')) throw denied();
      title = noteOf(line(title, 'The title'), 'The title');
      about = noteOf(about, 'The explanation');
      if (!['church', 'mission'].includes(level)) throw new Wrong('Choose who fills this in.');
      const form = { org_id: user.org_id, title, level, fields: fieldsOf(fields) };
      if (!targets(orgs(), form).length) throw new Wrong('There is no ' + level + ' in ' + user.place + ' yet, so nobody could answer.');
      return together(() => newRound(user, { ...form, id: Number(run('INSERT INTO forms (org_id, title, about, level, fields) VALUES (?, ?, ?, ?, ?)', form.org_id, title, about, level, JSON.stringify(form.fields)).lastInsertRowid) }, period, due));
    },
    askAgain: (user, formId, period, due) => together(() => newRound(user, ownForm(user, formId), period, due)),
    setClosed(user, roundId, closed) {
      const r = round(user, roundId), form = ownForm(user, r.form_id);
      together(() => { run('UPDATE rounds SET closed = ? WHERE id = ?', Number(closed), roundId); note(user, form.org_id, (closed ? 'Closed “' : 'Opened “') + form.title + '”, ' + r.period); });
    },
    rounds(user) {
      const map = orgs();
      return all('SELECT r.*, f.title, f.org_id, f.level FROM rounds r JOIN forms f ON f.id = r.form_id ORDER BY r.due DESC, r.id DESC').map(r => {
        const places = targets(map, r, user.org_id), ids = new Set(places.map(o => o.id));
        const reports = all('SELECT org_id, status, author_id, at FROM reports WHERE round_id = ?', r.id).filter(x => ids.has(x.org_id));
        return { ...r, places, reports, from: map.get(r.org_id).name, mine: inside(map, user.org_id, r.org_id) };
      }).filter(r => r.places.length || r.mine);
    },

    // One step of one report. version is the one the person was looking at, so nobody approves figures they have not seen.
    act(user, roundId, orgId, step, { version, why = '', ...form }) {
      return together(() => {
        const now = report(user, roundId, orgId), rule = STEPS[step], no = refuses(now.round.orgs, user, step, now);
        if (no) throw new Wrong(no, 403);
        if (now.version !== version) throw new Wrong('Someone changed this report while you had it open. Look at it again.', 409);
        if (['save', 'submit'].includes(step) && now.round.closed) throw new Wrong('This request is closed.');
        why = noteOf(why, 'The reason');
        if (rule.why && !why) throw new Wrong('Write a reason, so the others know what to do.');
        const values = rule.writes ? valuesOf(now.round.form.fields, form) : now.values;
        const text = rule.writes && form.note !== undefined ? noteOf(form.note) : now.note;
        if (step === 'submit' && !Object.keys(values).length) throw new Wrong('Fill in at least one figure first.');
        const status = rule.to ?? (now.status === 'none' ? 'draft' : now.status), author = rule.writes ? user.id : now.author_id, vals = JSON.stringify(values), when = at();
        const id = now.id ?? Number(run('INSERT INTO reports (round_id, org_id, status, version, vals, note, author_id, at) VALUES (?, ?, ?, 0, ?, ?, ?, ?)', roundId, orgId, status, vals, text, author, when).lastInsertRowid);
        run('UPDATE reports SET status = ?, version = version + 1, vals = ?, note = ?, author_id = ?, at = ? WHERE id = ?', status, vals, text, author, when, id);
        if (step !== 'save') run('INSERT INTO history (report_id, at, user_id, step, vals, why) VALUES (?, ?, ?, ?, ?, ?)', id, when, user.id, step, vals, why);
        return version + 1;
      });
    },
    history: id => id ? all('SELECT h.*, u.name AS who FROM history h JOIN users u ON u.id = h.user_id WHERE report_id = ? ORDER BY h.id', id).map(readReport) : [],

    decks(user) {
      const map = orgs();
      return all('SELECT d.*, r.period, f.title AS form FROM decks d JOIN rounds r ON r.id = d.round_id JOIN forms f ON f.id = r.form_id ORDER BY d.id DESC').filter(d => inside(map, user.org_id, d.org_id)).map(d => ({ ...d, place: map.get(d.org_id).name }));
    },
    saveDeck(user, id, { roundId, title, fields, places }) {
      if (!atLeast(user, 'shepherd')) throw denied();
      const r = round(user, id ? deck(user, id).round_id : roundId), known = r.form.fields.map(f => f.key);
      title = noteOf(line(title, 'The title'), 'The title');
      fields = known.filter(k => fields.includes(k));
      if (!fields.length) throw new Wrong('Choose at least one figure.');
      const values = [title, JSON.stringify(fields), Number(Boolean(places))];
      if (id) { run('UPDATE decks SET title = ?, fields = ?, places = ? WHERE id = ?', ...values, id); return id; }
      // Someone in a mission presents the mission's figures, even when the union asked for them.
      return Number(run('INSERT INTO decks (title, fields, places, org_id, round_id) VALUES (?, ?, ?, ?, ?)', ...values, user.org_id, roundId).lastInsertRowid);
    },
    // The public gets a copy that was made on that day. Later changes stay private until someone publishes again.
    publish(user, id, seen) {
      if (!atLeast(user, 'admin')) throw denied();
      return together(() => {
        const row = deck(user, id), copy = publicDeck(figures(row));
        if (!copy.approved) throw new Wrong('No report is approved yet, so there is nothing to publish.');
        if (!copy.slides.length) throw new Wrong('Amounts of money are never public, and this presentation has nothing else.');
        const snapshot = JSON.stringify(copy);
        if (seen !== digest(snapshot)) throw new Wrong('The figures changed while you were looking. Look at the public copy again before you publish.', 409);
        run('UPDATE decks SET token = COALESCE(token, ?), snapshot = ?, published = ? WHERE id = ?', randomBytes(12).toString('base64url'), snapshot, at(), id);
        note(user, row.org_id, 'Published “' + row.title + '”');
      });
    },
    unpublish(user, id) {
      if (!atLeast(user, 'admin')) throw denied();
      together(() => { const row = deck(user, id); run('UPDATE decks SET token = NULL, snapshot = NULL, published = NULL WHERE id = ?', id); note(user, row.org_id, 'Took “' + row.title + '” off the public page'); });
    },
    deleteDeck(user, id) {
      if (!atLeast(user, 'shepherd')) throw denied();
      const row = deck(user, id);
      if (row.token) throw new Wrong('Take this presentation off the public page first.');
      run('DELETE FROM decks WHERE id = ?', id);
    },
    publicCopy(row) { const copy = publicDeck(figures(row)); return { copy, seal: digest(JSON.stringify(copy)), stale: Boolean(row.snapshot) && row.snapshot !== JSON.stringify(copy) }; },
    published: () => all('SELECT token, snapshot, published FROM decks WHERE token IS NOT NULL ORDER BY published DESC').map(d => ({ ...d, deck: JSON.parse(d.snapshot) })),
    shared(secret) {
      const row = one('SELECT snapshot, published FROM decks WHERE token = ?', secret);
      if (!row) throw missing();
      return { deck: JSON.parse(row.snapshot), published: row.published };
    },
  };
}
