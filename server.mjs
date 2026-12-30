// The web server: reads a request, asks the store, answers with a page.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { Wrong, atLeast, begins, csv } from './rules.mjs';
import * as views from './views.mjs';

const TYPES = { mjs: 'text/javascript; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2', svg: 'image/svg+xml' };
const files = new Map(readdirSync(new URL('./web/', import.meta.url)).map(name => [name, name.split('.').at(-1)]).filter(([, end]) => TYPES[end])
  .map(([name, end]) => ['/web/' + name, [readFileSync(new URL('./web/' + name, import.meta.url)), TYPES[end]]]));
const SECURITY = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const MOST = 64 * 1024;
async function read(request) {
  if (!/^application\/x-www-form-urlencoded\b/.test(request.headers['content-type'] ?? '')) throw new Wrong('This form cannot be read.', 415);
  const parts = []; let size = 0;
  for await (const part of request) { if ((size += part.length) > MOST) throw new Wrong('This form is too large.', 413); parts.push(part); }
  return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
}

// origin: the address people type, such as https://reports.example.org. accounts: only the practice copy has them.
export function makeServer(store, { origin, contact = '', accounts = null }) {
  const home = new URL(origin), secure = home.protocol === 'https:';
  if (!secure && !['localhost', '127.0.0.1'].includes(home.hostname)) throw new Error('ORIGIN must start with https://. Passwords would travel in the open.');
  const COOKIE = secure ? '__Host-session' : 'session';
  const cookie = (secret, age) => COOKIE + '=' + secret + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (secure ? '; Secure' : '');

  // Each handler returns a page, or { to } for another address. member: the lowest account that may ask; the store checks again.
  const routes = [];
  const on = (method, path, member, work) => routes.push({ method, path: new RegExp('^' + path.replaceAll(':id', '(\\d{1,12})').replaceAll(':token', '([\\w-]{10,60})') + '$'), member, work });
  const get = (...a) => on('GET', ...a), post = (...a) => on('POST', ...a);
  const signedIn = secret => ({ to: '/', cookie: cookie(secret, 43200) });

  get('/', null, c => c.user ? { title: 'Home', body: views.home(c.user, store.rounds(c.user), store.today()) } : { title: 'Reports from the local church to the union', body: views.front(store.published()) });
  get('/privacy', null, () => ({ title: 'Privacy', body: views.privacy(contact) }));
  get('/signin', null, c => c.user ? { to: '/' } : { title: 'Sign in', body: views.signIn('', accounts) });
  post('/signin', null, async c => {
    try { return signedIn(await store.signIn(c.form.get('username'), c.form.get('password'))); }
    catch (error) { if (!(error instanceof Wrong)) throw error; return { title: 'Sign in', status: error.status, message: { bad: true, text: error.message }, body: views.signIn(c.form.get('username') ?? '', accounts) }; }
  });
  post('/signout', null, c => { store.leave(c.secret); return { to: '/', cookie: cookie('', 0) }; });
  const joining = secret => { const person = store.invited(secret); if (!person) throw new Wrong('This link does not work any more. Ask your Admin for a new one.', 404); return person; };
  get('/join/:token', null, (c, secret) => ({ title: 'Welcome', body: views.join(joining(secret)) }));
  post('/join/:token', null, async (c, secret) => { joining(secret); return signedIn(await store.join(secret, c.form.get('password'))); });
  get('/p/:token', null, (c, secret) => { const { deck } = store.shared(secret); return { title: deck.title, wide: true, body: views.show(deck, '/') }; });

  get('/requests', 'gatherer', c => ({ title: 'Reports', body: views.requests(c.user, store.rounds(c.user), store.today()) }));
  get('/requests/new', 'admin', c => ({ title: 'Ask for a report', body: views.ask(c.user, c.query.get('from')) }));
  post('/requests/new', 'admin', c => {
    const f = c.form, fields = [];
    for (let i = 0; i < 40; i++) if (f.get('label' + i)?.trim()) fields.push([f.get('label' + i), f.get('kind' + i), f.has('need' + i)]);
    return { to: '/requests/' + store.ask(c.user, { title: f.get('title'), about: f.get('about'), level: f.get('level'), fields, period: f.get('period'), due: f.get('due') }), say: 'asked' };
  });
  get('/requests/:id', 'gatherer', (c, id) => {
    const r = store.round(c.user, id);
    return { title: r.form.title, body: views.round(c.user, r, store.reportsIn(id), c.query.get('figure'), store.roundsOf(r.form_id), store.today()) };
  });
  post('/requests/:id/again', 'admin', (c, id) => ({ to: '/requests/' + store.askAgain(c.user, store.round(c.user, id).form_id, c.form.get('period'), c.form.get('due')), say: 'asked' }));
  post('/requests/:id/close', 'admin', (c, id) => { store.setClosed(c.user, id, true); return { to: '/requests/' + id }; });
  post('/requests/:id/open', 'admin', (c, id) => { store.setClosed(c.user, id, false); return { to: '/requests/' + id }; });
  get('/requests/:id/table.csv', 'shepherd', (c, id) => {
    const r = store.round(c.user, id), ids = new Set(r.places.map(o => o.id));
    return { file: 'SLPUM-' + begins(r.period) + '-' + id + '.csv', type: 'text/csv; charset=utf-8', bytes: csv(r.orgs, r.form, r.period, store.reportsIn(id, true).filter(x => ids.has(x.org_id))) };
  });
  const reportPage = (c, id, org, extra = {}, posted) => {
    const r = store.report(c.user, id, org), others = store.reportsIn(id).filter(x => x.org_id !== org && x.status !== 'draft' && r.round.places.some(o => o.id === x.org_id)).map(x => ({ ...x, name: r.round.orgs.get(x.org_id).name }));
    return { title: r.org.name, body: views.report(c.user, r, store.history(r.id), others, posted), ...extra };
  };
  get('/requests/:id/:id', 'gatherer', (c, id, org) => reportPage(c, id, org));
  post('/requests/:id/:id', 'gatherer', (c, id, org) => {
    const { step, version, ...form } = Object.fromEntries(c.form);
    try {
      const next = store.act(c.user, id, org, step, { ...form, version: Number(version) });
      return c.json ? { json: { version: next } } : step === 'save' ? { to: '/requests/' + id + '/' + org, say: 'saved' } : { to: '/requests/' + id + '/' + org, say: step };
    } catch (error) {
      // What the person typed stays on the page. After someone else's change the page starts from the new figures.
      if (!(error instanceof Wrong) || error.status === 409 || c.json || !['save', 'submit'].includes(step)) throw error;
      return reportPage(c, id, org, { status: error.status, message: { bad: true, text: error.message } }, form);
    }
  });

  get('/presentations', 'gatherer', c => ({ title: 'Presentations', body: views.decks(c.user, store.decks(c.user), store.rounds(c.user).filter(r => r.reports.some(x => x.status === 'approved'))) }));
  const chosen = f => ({ roundId: Number(f.get('request')), title: f.get('title'), fields: f.getAll('fields'), places: f.has('places') });
  get('/presentations/new', 'shepherd', c => ({ title: 'Make a presentation', body: views.newDeck(store.round(c.user, Number(c.query.get('request')) || 0), c.user) }));
  post('/presentations/new', 'shepherd', c => ({ to: '/presentations/' + store.saveDeck(c.user, null, chosen(c.form)) }));
  get('/presentations/:id', 'gatherer', (c, id) => {
    const d = store.deck(c.user, id);
    return { title: d.title, wide: true, scripts: ['/web/powerpoint.js'], body: views.deck(c.user, d, store.round(c.user, d.round_id), store.figures(d), store.publicCopy(d), home.origin) };
  });
  post('/presentations/:id', 'shepherd', (c, id) => { store.saveDeck(c.user, id, chosen(c.form)); return { to: '/presentations/' + id, say: 'saved' }; });
  get('/presentations/:id/show', 'gatherer', (c, id) => { const d = store.deck(c.user, id); return { title: d.title, wide: true, body: views.show(store.figures(d), '/presentations/' + id) }; });
  post('/presentations/:id/publish', 'admin', (c, id) => { store.publish(c.user, id, c.form.get('seal')); return { to: '/presentations/' + id, say: 'public' }; });
  post('/presentations/:id/unpublish', 'admin', (c, id) => { store.unpublish(c.user, id); return { to: '/presentations/' + id, say: 'private' }; });
  post('/presentations/:id/delete', 'shepherd', (c, id) => { store.deleteDeck(c.user, id); return { to: '/presentations' }; });

  const peoplePage = (c, given) => ({ title: 'People', body: views.people(c.user, store.people(c.user), store.orgs(), given, home.origin) });
  get('/people', 'admin', c => peoplePage(c));
  post('/people', 'admin', c => peoplePage(c, store.addPerson(c.user, { username: c.form.get('username'), name: c.form.get('name'), role: c.form.get('role'), org: Number(c.form.get('org')) })));
  post('/people/:id/link', 'admin', (c, id) => peoplePage(c, store.newLink(c.user, id)));
  post('/people/:id/role', 'admin', (c, id) => { store.setRole(c.user, id, c.form.get('role')); return { to: '/people', say: 'saved' }; });
  post('/people/:id/suspend', 'admin', (c, id) => { store.suspend(c.user, id, c.form.get('why')); return { to: '/people', say: 'suspended' }; });
  post('/people/:id/restore', 'admin', (c, id) => { store.restore(c.user, id); return { to: '/people', say: 'saved' }; });
  post('/people/:id/remove', 'admin', (c, id) => { store.removePerson(c.user, id); return { to: '/people', say: 'removed' }; });

  get('/places', 'high', c => ({ title: 'Places', body: views.places(c.user, store.orgs()) }));
  post('/places', 'high', c => { store.addPlace(c.user, c.form.get('name'), c.form.get('level'), Number(c.form.get('parent'))); return { to: '/places', say: 'saved' }; });
  post('/places/:id', 'high', (c, id) => { store.changePlace(c.user, id, c.form.get('name'), c.form.has('closed')); return { to: '/places', say: 'saved' }; });
  get('/log', 'high', c => ({ title: 'Activity', body: views.log(store.log(c.user)) }));
  get('/account', 'gatherer', c => ({ title: 'Your account', body: views.account(c.user) }));
  post('/account/name', 'gatherer', c => { store.rename(c.user, c.form.get('name')); return { to: '/account', say: 'saved' }; });
  post('/account/password', 'gatherer', async c => ({ ...signedIn(await store.changePassword(c.user, c.form.get('old'), c.form.get('password'))), to: '/account', say: 'saved' }));

  const SAID = { saved: 'Saved.', asked: 'The request is out. Every place can fill it in now.', submit: 'Sent. A Shepherd checks it next.', validate: 'Checked. An Admin approves it next.', approve: 'Approved. The figures count now.',
    return: 'Sent back.', correct: 'Corrected. Someone else has to check it now.', reopen: 'Reopened. Its figures do not count until it is approved again.', public: 'This presentation is public now.', private: 'This presentation is private now.', suspended: 'Suspended, and signed out everywhere.', removed: 'The account is erased.' };

  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (request, response) => {
    const headers = { ...SECURITY, ...(secure && { 'Strict-Transport-Security': 'max-age=31536000' }), 'Cache-Control': 'no-store' };
    const send = (status, type, body, more) => { response.writeHead(status, { ...headers, ...more, 'Content-Type': type }); response.end(request.method === 'HEAD' ? undefined : body); };
    let user, json = false, url;
    const show = ({ status = 200, body, ...rest }) => send(status, 'text/html; charset=utf-8', String(views.page({ user, path: url?.pathname, demo: Boolean(accounts), ...rest }, body)));
    try {
      if (request.headers.host !== home.host) return send(421, 'text/plain', 'Wrong address');
      if (!URL.canParse(request.url, home)) throw new Wrong('This page does not exist.', 404);
      url = new URL(request.url, home);
      const file = files.get(url.pathname);
      if (file) return send(200, file[1], file[0], { 'Cache-Control': 'no-cache' });
      const method = request.method === 'HEAD' ? 'GET' : request.method, secret = (request.headers.cookie ?? '').split(/; */).find(x => x.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
      json = request.headers.accept === 'application/json';
      user = store.user(secret);
      const found = routes.map(r => ({ ...r, match: r.path.exec(url.pathname) })).filter(r => r.match), route = found.find(r => r.method === method);
      if (!route) throw found.length ? new Wrong('This cannot be done here.', 405) : new Wrong('This page does not exist.', 404);
      // Only our own pages may send a form. This is what stops another site from acting in a signed-in person's name.
      if (method === 'POST' && request.headers.origin !== home.origin) throw new Wrong('This form came from another place, so it was not used.', 403);
      if (route.member && !user) { if (json || method === 'POST') throw new Wrong('You were signed out. Sign in and try again.', 401); return send(303, 'text/plain', '', { Location: '/signin' }); }
      if (route.member && !atLeast(user, route.member)) throw new Wrong('Your account cannot do this.', 403);
      const c = { user, secret, json, query: url.searchParams, form: method === 'POST' ? await read(request) : null };
      const answer = await route.work(c, ...route.match.slice(1).map(x => /^\d+$/.test(x) ? Number(x) : x));
      if (answer.json) return send(200, 'application/json', JSON.stringify(answer.json));
      if (answer.file) return send(200, answer.type, answer.bytes, { 'Content-Disposition': 'attachment; filename="' + answer.file + '"' });
      if (answer.to) return send(303, 'text/plain', '', { Location: answer.to + (answer.say ? '?said=' + answer.say : ''), ...(answer.cookie && { 'Set-Cookie': answer.cookie }) });
      const said = url.searchParams.get('said');
      show({ message: Object.hasOwn(SAID, said ?? '') ? { text: SAID[said] } : null, ...answer });
    } catch (error) {
      const known = error instanceof Wrong;
      if (!known) console.error(new Date().toISOString(), request.method, url?.pathname.replace(/^\/(join|p)\/.*/, '/$1/…'), error);
      if (response.headersSent) return response.destroy();
      const status = known ? error.status : 500, message = known ? error.message : 'Something went wrong here. Your last saved work is safe.';
      if (json) send(status, 'application/json', JSON.stringify({ error: message }));
      else show({ status, title: 'Stop', body: views.stop(message, user) });
    }
  });
  return server;
}
