// Every page. They only show: what a person may do is decided in rules.mjs and enforced in store.mjs.
import { h, data } from './html.mjs';
import { bars, columnsOver } from './charts.mjs';
import { KINDS, LEVELS, PARENTS, ROLES, STATUS, STEPS, TEMPLATES, atLeast, columns, headline, inside, mayGrant, periodName, questions, refuses, say, sumUp } from './rules.mjs';

const day = iso => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Manila' }).format(new Date(iso.length === 10 ? iso + 'T04:00:00Z' : iso));
const time = iso => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Manila' }).format(new Date(iso));
const many = (n, one, more = one + 's') => say(n) + ' ' + (n === 1 ? one : more);
const chip = status => h`<span class="chip ${status}">${STATUS[status]}</span>`;
const options = (list, chosen) => list.map(([value, name]) => h`<option value="${value}"${value === chosen ? h` selected` : ''}>${name}</option>`);
const mark = h`<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 5c9 0 9 11 15 11M3 16h15M3 27c9 0 9-11 15-11"/><path class="gold" d="M18 16h11"/></svg>`;

export function page({ title, user, path = '', wide, message, demo, scripts = [] }, body) {
  const link = (to, name) => h`<a href="${to}"${path === to || (to !== '/' && path.startsWith(to + '/')) ? h` aria-current="page"` : ''}>${name}</a>`;
  return h`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · SLPUM Logistics</title>
    <meta name="color-scheme" content="light dark"><link rel="icon" href="/web/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/web/styles.css"><script type="module" src="/web/app.mjs"></script>${scripts.map(s => h`<script defer src="${s}"></script>`)}</head>
    <body${wide ? h` class="wide"` : ''}><a class="skip" href="#main">Skip to the page</a>
    ${demo ? h`<p class="demo">Practice copy. Every place, person and figure is made up, and all of it is gone when the program stops.</p>` : ''}
    <header class="top"><a class="brand" href="/">${mark}<span>SLPUM Logistics</span></a>
      ${user ? h`<nav aria-label="Main">${link('/', 'Home')}${link('/requests', 'Reports')}${link('/presentations', 'Presentations')}${atLeast(user, 'admin') ? link('/people', 'People') : ''}${atLeast(user, 'high') ? [link('/places', 'Places'), link('/log', 'Activity')] : ''}</nav>
      <details class="me"><summary>${user.name}</summary><div><p><strong>${ROLES[user.role].name}</strong><br>${user.place}</p><a href="/account">Your account</a><a href="/privacy">Privacy</a><form method="post" action="/signout"><button class="plain">Sign out</button></form></div></details>`
      : h`<nav aria-label="Main">${link('/privacy', 'Privacy')}${path === '/signin' ? '' : link('/signin', 'Sign in')}</nav>`}
    </header>
    <main id="main" tabindex="-1">${message ? h`<p class="message ${message.bad ? 'bad' : ''}" role="${message.bad ? 'alert' : 'status'}">${message.text}</p>` : ''}${body}</main></body></html>`;
}

// The road every figure takes. It is the same drawing everywhere, so people learn it once.
const ROAD = [['Gathered', ['submitted', 'validated', 'approved']], ['Checked', ['validated', 'approved']], ['Approved', ['approved']]];
const road = (reports, all) => h`<ol class="road">${ROAD.map(([name, states]) => {
  const n = reports.filter(r => states.includes(r.status)).length;
  return h`<li${all && n === all ? h` class="done"` : ''}><strong>${say(n)}<small> of ${say(all)}</small></strong><span>${name}</span><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="6"/><rect class="fill" width="${all ? n / all * 100 : 0}" height="6"/></svg></li>`;
})}</ol>`;

const place = (deck, only) => h`${deck.place}<span> · ${periodName(deck.period)}</span>${only}`;
const cards = list => h`<ul class="cards">${list.map(d => h`<li><a href="/p/${d.token}"><small>${d.deck.about}</small><strong>${d.deck.title}</strong><span>${place(d.deck)}</span><em>${many(d.deck.slides.length, 'figure')}, published ${day(d.published)}</em></a></li>`)}</ul>`;

export const front = list => h`<section class="hero"><h1>From the local church to the union, one road for every report.</h1>
  <p>Churches gather totals. Shepherds check them. Admins approve them. Then they are ready to present, in private or in public.</p>
  <p class="row"><a class="button" href="/signin">Sign in</a><a href="/privacy">How privacy is kept</a></p>
  <ol class="steps"><li><strong>Gather</strong><span>Fill in totals on a phone. Work is saved as you type.</span></li><li><strong>Check</strong><span>Unusual figures are pointed out before anyone says yes.</span></li><li><strong>Approve</strong><span>Nobody approves figures they wrote.</span></li><li><strong>Present</strong><span>Show slides live, or download them for PowerPoint.</span></li></ol></section>
  <section><h2>Shared with the public</h2>${list.length ? cards(list) : h`<p class="quiet">Nothing is published yet.</p>`}</section>`;

export const signIn = (username, accounts) => h`<section class="narrow"><h1>Sign in</h1>
  <form method="post" action="/signin" class="stack"><label>Username<input name="username" value="${username}" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
  <label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="button">Sign in</button></form>
  <p class="quiet">No account, or no password any more? Ask the Admin of your church or mission for a sign-in link.</p>
  ${accounts ? h`<h2>Try each account</h2><ul class="try">${accounts.map(a => h`<li><form method="post" action="/signin"><input type="hidden" name="username" value="${a.username}"><input type="hidden" name="password" value="${a.password}"><button><strong>${ROLES[a.role].name}</strong><span>${a.place}</span><small>${ROLES[a.role].does}</small></button></form></li>`)}</ul>` : ''}</section>`;

export const join = person => h`<section class="narrow"><h1>Welcome, ${person.name}</h1><p>Your username is <strong>${person.username}</strong>. You are a ${ROLES[person.role].name}: ${ROLES[person.role].does.toLowerCase()}</p>
  <form method="post" class="stack"><input type="hidden" name="username" value="${person.username}" autocomplete="username"><label>Choose a password<small id="rule">12 characters or more. A few words together are easy to remember.</small><input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="200" aria-describedby="rule" required></label><button class="button">Start</button></form></section>`;

export function home(user, rounds, today) {
  const open = rounds.filter(r => !r.closed), mineWrote = r => r.author_id === user.id, job = [];
  for (const r of open) for (const o of r.places) {
    const now = r.reports.find(x => x.org_id === o.id), status = now?.status ?? 'none', where = { r, o, status };
    if (['none', 'draft', 'returned'].includes(status)) { if (user.role === 'gatherer' || (user.level === 'church' && !atLeast(user, 'admin'))) job.push({ ...where, say: status === 'returned' ? 'Correct and send again' : status === 'draft' ? 'Finish and send' : 'Fill in', order: status === 'returned' ? 0 : 1 }); }
    else if (status === 'submitted' && atLeast(user, 'shepherd') && !mineWrote(now)) job.push({ ...where, say: 'Check', order: 2 });
    else if (status === 'validated' && atLeast(user, 'admin') && !mineWrote(now)) job.push({ ...where, say: 'Approve', order: 0 });
  }
  const going = open.filter(r => !finished(r));
  job.sort((a, b) => a.order - b.order || a.r.due.localeCompare(b.r.due));
  return h`<h1>${job.length ? many(job.length, 'report') + (job.length === 1 ? ' waits' : ' wait') + ' for you' : 'Nothing waits for you'}</h1>
  ${job.length ? h`<ul class="jobs">${job.slice(0, 12).map(j => h`<li><a href="/requests/${j.r.id}/${j.o.id}"><strong>${j.o.name}</strong><span>${j.r.title}, ${periodName(j.r.period)}</span>${due(j.r, today)}<b>${j.say}</b></a></li>`)}</ul>${job.length > 12 ? h`<p class="quiet">and ${job.length - 12} more, in <a href="/requests">Reports</a>.</p>` : ''}` : h`<p class="quiet">${rounds.length ? 'You are up to date.' : atLeast(user, 'admin') ? h`Start by <a href="/requests/new">asking for a report</a>.` : 'A report appears here as soon as an Admin asks for one.'}</p>`}
  ${going.length ? h`<h2>How far each report is</h2><ul class="list">${going.slice(0, 6).map(r => roundRow(r, today))}</ul>` : ''}`;
}
const due = (r, today) => r.closed ? h`<em>Closed</em>` : h`<em class="${r.due < today && !finished(r) ? 'late' : ''}">${finished(r) ? 'Complete, due' : r.due < today ? 'Was due' : 'Due'} ${day(r.due)}</em>`;
const finished = r => r.places.length > 0 && r.reports?.filter(x => x.status === 'approved').length === r.places.length;
const roundRow = (r, today) => h`<li><a class="title" href="/requests/${r.id}"><strong>${r.title}</strong><span>${periodName(r.period)} · asked by ${r.from}</span>${due(r, today)}</a>${road(r.reports, r.places.length)}</li>`;

export const requests = (user, rounds, today) => h`<div class="head"><h1>Reports</h1>${atLeast(user, 'admin') ? h`<a class="button" href="/requests/new">Ask for a report</a>` : ''}</div>
  ${rounds.length ? h`<ul class="list">${rounds.map(r => roundRow(r, today))}</ul>` : h`<p class="quiet">No report was asked for yet.</p>`}`;

const periodFields = h`<label>For which period?<small id="period">Write 2026, 2026 Q3, 2026-10 or 2026-10-03.</small><input name="period" aria-describedby="period" autocomplete="off" required></label><label>Due on<input name="due" type="date" required></label>`;
export function ask(user, chosen) {
  const t = Object.hasOwn(TEMPLATES, chosen ?? '') ? TEMPLATES[chosen] : null;
  if (!t && chosen !== 'own') return h`<h1>Ask for a report</h1><p>Start from a ready list. You can change every line of it.</p><ul class="cards">${Object.entries(TEMPLATES).map(([key, x]) => h`<li><a href="/requests/new?from=${key}"><strong>${x.title}</strong><span>${x.about}</span><em>${many(x.fields.length, 'figure')}</em></a></li>`)}<li><a href="/requests/new?from=own"><strong>Your own list</strong><span>Start with an empty list.</span></a></li></ul>`;
  const rows = [...(t?.fields ?? []), ...Array(t ? 3 : 8).fill(['', 'people'])];
  return h`<h1>${t ? t.title : 'Your own list'}</h1><form method="post" action="/requests/new" class="stack">
    <label>Title<input name="title" value="${t?.title}" maxlength="80" required></label><label>What it is for<input name="about" value="${t?.about}" maxlength="500"></label>
    <fieldset><legend>Who fills it in?</legend><label class="tick"><input type="radio" name="level" value="church" checked> Each church</label><label class="tick"><input type="radio" name="level" value="mission"> Each mission and conference</label></fieldset>
    ${periodFields}
    <fieldset><legend>What to count</legend><p class="quiet">Ask for totals, never about one person. People: counts of 1 to 4 are hidden from the public. Money is never public.</p>
      <ol class="fields">${rows.map(([label, kind, need], i) => h`<li><input name="label${i}" value="${label}" maxlength="60" aria-label="Figure ${i + 1}" placeholder="${label ? '' : 'Another figure'}"><select name="kind${i}" aria-label="What figure ${i + 1} counts">${options(Object.entries(KINDS), kind)}</select><label class="tick"><input type="checkbox" name="need${i}"${need ? h` checked` : ''}> Also ask how many are needed <small>(things only)</small></label></li>`)}</ol></fieldset>
    <button class="button">Send this request</button></form>`;
}

export function round(user, r, reports, key, rounds, today) {
  const expected = r.places.length, ids = new Set(r.places.map(o => o.id)), near = reports.filter(x => ids.has(x.org_id)), approved = near.filter(x => x.status === 'approved');
  const field = r.form.fields.find(f => f.key === key) ?? r.form.fields[0], mine = atLeast(user, 'admin') && inside(r.orgs, user.org_id, r.form.org_id);
  const sum = sumUp(r.orgs, user.org_id, approved, field.key), needed = field.need && sumUp(r.orgs, user.org_id, approved, field.key + '_needed');
  const rows = sum.rows.map((row, i) => ({ ...row, ...(needed && { needed: needed.rows[i].value }) }));
  const order = ['returned', 'none', 'draft', 'submitted', 'validated', 'approved'], list = r.places.map(o => ({ o, now: near.find(x => x.org_id === o.id) })).sort((a, b) => order.indexOf(a.now?.status ?? 'none') - order.indexOf(b.now?.status ?? 'none'));
  return h`<p class="crumb"><a href="/requests">Reports</a></p><div class="head"><div><h1>${r.form.title}</h1><p class="quiet">${periodName(r.period)} · ${due({ ...r, reports: near }, today)}</p></div>
    ${atLeast(user, 'shepherd') ? h`<a class="button" href="/presentations/new?request=${r.id}">Make a presentation</a>` : ''}</div>
    ${road(near, expected)}
    <section><h2>Approved figures</h2>${!approved.length ? h`<p class="quiet">No report is approved yet. Totals appear here once the first one is.</p>` : h`
      <nav class="pills" aria-label="Figure">${r.form.fields.map(f => h`<a href="?figure=${f.key}"${f === field ? h` aria-current="true"` : ''}>${f.label}</a>`)}</nav>
      <div class="figure"><p class="total"><strong>${sum.total === null ? 'Not counted' : say(sum.total)}</strong><span>${field.label}${needed && needed.total !== null ? ', and ' + say(needed.total) + ' needed' : ''}</span><small>From ${say(sum.counted)} of ${many(expected, 'place')}.${sum.counted < expected ? ' This is not the full total yet.' : ''}</small></p>
      ${rows.length ? h`<div class="scroll">${bars(rows, { most: 12, label: field.label })}</div>` : ''}</div>
      ${rows.length ? h`<details><summary>Show as a table</summary><div class="scroll" tabindex="0" role="region" aria-label="${field.label}"><table><thead><tr><th>Place</th><th class="n">${field.label}</th>${needed ? h`<th class="n">Needed</th><th class="n">Difference</th>` : ''}</tr></thead><tbody>${rows.map(x => h`<tr><th>${x.name}</th><td class="n">${x.value === null ? 'No report' : say(x.value)}</td>${needed ? h`<td class="n">${x.needed === null ? '' : say(x.needed)}</td><td class="n">${x.value === null || x.needed === null ? '' : x.value < x.needed ? say(x.needed - x.value) + ' short' : x.value > x.needed ? say(x.value - x.needed) + ' to share' : 'Enough'}</td>` : ''}</tr>`)}</tbody></table></div></details>` : ''}
      ${atLeast(user, 'shepherd') ? h`<p><a href="/requests/${r.id}/table.csv" download>Download the approved reports</a> <span class="quiet">as a file for Open Knots, Open Beam or Excel</span></p>` : ''}`}</section>
    <section><h2>Each place</h2><ul class="places">${list.map(({ o, now }) => h`<li><a href="/requests/${r.id}/${o.id}"><strong>${o.name}</strong>${o.parent_id !== user.org_id && r.orgs.get(o.parent_id) && o.id !== user.org_id ? h`<span>${r.orgs.get(o.parent_id).name}</span>` : ''}${chip(now?.status ?? 'none')}</a></li>`)}</ul></section>
    ${rounds.length > 1 ? h`<section><h2>Other periods</h2><nav class="pills" aria-label="Period">${rounds.map(x => h`<a href="/requests/${x.id}"${x.id === r.id ? h` aria-current="true"` : ''}>${periodName(x.period)}</a>`)}</nav></section>` : ''}
    ${mine ? h`<section class="tools"><details><summary>Ask the same for another period</summary><form method="post" action="/requests/${r.id}/again" class="stack">${periodFields}<button class="button">Send this request</button></form></details>
      <form method="post" action="/requests/${r.id}/${r.closed ? 'open' : 'close'}"><button class="plain">${r.closed ? 'Open this request again' : 'Close this request'}</button><small class="quiet">${r.closed ? '' : ' Nobody can send figures after this. Reports that were sent can still be approved.'}</small></form></section>` : ''}`;
}

const inputs = (fields, values, before) => h`<div class="figures">${columns(fields).map(c => h`<label>${c.label}${c.kind === 'money' ? h` <small>in pesos</small>` : ''}<input name="${c.key}" value="${values[c.key]}" inputmode="numeric" pattern="[0-9 ,]{0,12}" autocomplete="off"${before?.[c.key] !== undefined ? h` aria-describedby="was-${c.key}"` : ''}>${before?.[c.key] !== undefined ? h`<small id="was-${c.key}">Last time: ${say(before[c.key])}</small>` : ''}</label>`)}</div>`;

export function report(user, r, history, others, posted) {
  const { org, round } = r, may = step => !refuses(round.orgs, user, step, r), fields = round.form.fields, all = columns(fields), values = posted ?? r.values, back = history.findLast(x => ['return', 'reopen'].includes(x.step));
  const hidden = h`<input type="hidden" name="version" value="${r.version}">`;
  const act = (step, label, kind = 'button') => may(step) ? h`<form method="post">${hidden}<button class="${kind}" name="step" value="${step}">${label}</button></form>` : '';
  const withReason = (step, label, hint, more = '') => may(step) ? h`<details><summary>${label}</summary><form method="post" class="stack">${hidden}${more}<label>${hint}<textarea name="why" maxlength="500" rows="2" required></textarea></label><button class="button quieter" name="step" value="${step}">${label}</button></form></details>` : '';
  const head = h`<p class="crumb"><a href="/requests/${round.id}">${round.form.title}, ${periodName(round.period)}</a></p><div class="head"><h1>${org.name}</h1>${chip(r.status)}</div>`;
  const trail = history.length ? h`<section><h2>What happened</h2><ol class="trail">${history.map(x => h`<li><strong>${STEPS[x.step].did}</strong> by ${x.who} <time datetime="${x.at}">${time(x.at)}</time>${x.why ? h`<q>${x.why}</q>` : ''}</li>`)}</ol></section>` : '';
  if (may('save') && !round.closed) return h`${head}
    ${r.status === 'returned' && back ? h`<p class="message bad">${back.who} sent this back: ${back.why}</p>` : h`<p class="quiet">${round.form.about}</p>`}
    <form method="post" class="stack" id="report">${hidden}${inputs(fields, values, r.before)}<p class="quiet">Leave a box empty if nobody counted. Write 0 if the count was zero.</p>
      <label>Anything the Shepherd should know?<small id="note">Never write names, phone numbers or anything about one person. This note is never public.</small><textarea name="note" maxlength="500" rows="3" aria-describedby="note">${r.note}</textarea></label>
      <div class="send"><button class="button" name="step" value="submit">Send for checking</button><button class="plain" name="step" value="save">Save for later</button><span id="saved" role="status"></span></div></form>${trail}`;
  const asks = atLeast(user, 'shepherd') && ['submitted', 'validated'].includes(r.status) ? questions(fields, r.values, r.before, others) : [];
  const own = ['submitted', 'validated'].includes(r.status) && r.author_id === user.id && atLeast(user, 'shepherd');
  return h`${head}
    ${asks.length ? h`<section class="asks"><h2>Look at this first</h2><ul>${asks.map(x => h`<li>${x}</li>`)}</ul></section>` : ''}
    ${r.status === 'none' ? h`<p class="quiet">Nobody has started this report.</p>` : h`<div class="scroll"><table><thead><tr><th>Figure</th><th class="n">${periodName(round.period)}</th>${r.before ? h`<th class="n">Last time</th>` : ''}</tr></thead><tbody>${all.map(c => h`<tr><th>${c.label}</th><td class="n">${r.values[c.key] === undefined ? h`<span class="quiet">Blank</span>` : say(r.values[c.key])}</td>${r.before ? h`<td class="n quiet">${r.before[c.key] === undefined ? 'Blank' : say(r.before[c.key])}</td>` : ''}</tr>`)}</tbody></table></div>`}
    ${r.note ? h`<p class="note"><strong>Note:</strong> ${r.note}</p>` : ''}
    ${own ? h`<p class="message">You wrote these figures, so someone else has to check them.</p>` : ''}
    <div class="actions">${act('validate', 'The figures are right')}${act('approve', 'Approve')}${withReason('return', 'Send back', 'What has to change?')}${withReason('correct', 'Correct a figure', 'Why do you change it? Someone else has to check it after you.', h`${inputs(fields, r.values)}`)}${withReason('reopen', 'Reopen', 'Why does it have to be reopened?')}</div>${trail}`;
}

export const decks = (user, list, rounds) => h`<div class="head"><h1>Presentations</h1></div>
  ${list.length ? h`<ul class="cards">${list.map(d => h`<li><a href="/presentations/${d.id}"><small>${d.form}</small><strong>${d.title}</strong><span>${d.place} · ${periodName(d.period)}</span><em class="${d.token ? 'public' : ''}">${d.token ? 'Public' : 'Private'}</em></a></li>`)}</ul>` : h`<p class="quiet">No presentation was made yet.</p>`}
  ${atLeast(user, 'shepherd') && rounds.length ? h`<section><h2>Make one from a report</h2><ul class="plainlist">${rounds.slice(0, 8).map(r => h`<li><a href="/presentations/new?request=${r.id}">${r.title}, ${periodName(r.period)}</a></li>`)}</ul></section>` : ''}`;

const deckForm = (r, d, user) => h`<label>Title<input name="title" value="${d?.title ?? r.form.title}" maxlength="80" required></label>
  <fieldset><legend>Figures to show, one on each slide</legend>${r.form.fields.map(f => h`<label class="tick"><input type="checkbox" name="fields" value="${f.key}"${!d || d.fields.includes(f.key) ? h` checked` : ''}> ${f.label}${f.kind === 'money' ? h` <small>never public</small>` : ''}</label>`)}</fieldset>
  <label class="tick"><input type="checkbox" name="places"${(d ? d.places : user.level === 'union') ? h` checked` : ''}> Show each part of ${user.place} by name</label><p class="quiet">Leave this off if churches are listed with their equipment and it will be public: such a list also tells a thief where to go.</p>`;
export const newDeck = (r, user) => h`<h1>Make a presentation</h1><p class="quiet">${r.form.title}, ${periodName(r.period)}, for ${user.place}. It starts private.</p><form method="post" action="/presentations/new" class="stack"><input type="hidden" name="request" value="${r.id}">${deckForm(r, null, user)}<button class="button">Make it</button></form>`;

export function deck(user, d, r, shown, open, origin) {
  const admin = atLeast(user, 'admin');
  return h`<p class="crumb"><a href="/presentations">Presentations</a></p><div class="head"><div><h1>${d.title}</h1><p class="quiet">${shown.place} · ${periodName(shown.period)} · ${say(shown.approved)} of ${many(shown.expected, 'report')} approved</p></div><a class="button" href="/presentations/${d.id}/show">Present</a></div>
    <p class="row"><button class="plain" id="powerpoint" hidden>Download for PowerPoint</button><span id="made" role="status"></span></p>
    ${slides(shown)}
    ${atLeast(user, 'shepherd') ? h`<section class="tools"><details><summary>Change this presentation</summary><form method="post" class="stack">${deckForm(r, d, { place: shown.place })}<button class="button quieter">Save</button></form></details>${d.token ? '' : h`<form method="post" action="/presentations/${d.id}/delete"><button class="plain">Delete this presentation</button></form>`}</section>` : ''}
    <section class="publish"><h2>${d.token ? 'This presentation is public' : 'Only people with an account can see this'}</h2>
      ${d.token ? h`<p>Anyone can open <a href="/p/${d.token}">${origin}/p/${d.token}</a>. They see the copy made on ${day(d.published)}.${open.stale ? ' The figures or the settings changed since then.' : ''}</p>` : h`<p>${admin ? 'Look at the public copy before you share it.' : 'An Admin can make it public.'}</p>`}
      ${admin ? h`<details><summary>See what the public would see</summary>
        <p class="quiet">Notes and names of accounts are never in it. Money is left out. Counts of 1 to 4 people are hidden, with others when they could be worked out.</p>
        ${open.copy.slides.length ? slides(open.copy) : h`<p>Nothing is left to show.</p>`}
        ${!d.token || open.stale ? h`<form method="post" action="/presentations/${d.id}/publish" class="stack"><input type="hidden" name="seal" value="${open.seal}"><button class="button">${d.token ? 'Replace the public copy' : 'Make this public'}</button></form>` : ''}</details>
        ${d.token ? h`<form method="post" action="/presentations/${d.id}/unpublish"><button class="plain">Take it off the public page</button></form>` : ''}` : ''}</section>${data('deck', { ...shown, period: periodName(shown.period) })}`;
}

const drawing = s => s.rows.some(x => x.value !== null) ? bars(s.rows, { label: s.label }) : s.trend.length ? columnsOver(s.trend, s.label) :
  s.needed != null && s.total !== null ? bars([{ name: 'Ready', value: s.total }, { name: 'Needed', value: s.needed }], { label: s.label }) : null;
const slide = (s, deck, draw = drawing(s)) => h`<section class="slide${draw ? '' : ' alone'}" aria-roledescription="slide" aria-label="${s.label}"><header><span>${deck.place}</span><span>${periodName(deck.period)}</span></header>
  <div class="slide-body"><div class="lead"><h2>${s.label}</h2><p class="big${s.total === null ? ' small' : ''}">${s.hidden ? 'Fewer than 5' : s.total === null ? 'Not counted' : say(s.total)}</p>${s.hidden ? '' : h`<p class="say">${headline(s)}</p>`}${s.needed != null ? h`<p class="say quiet">${say(s.needed)} needed</p>` : ''}</div>
  ${draw && h`<div class="draw">${draw}</div>`}</div>
  <footer><span>${deck.title}</span><span>${s.counted < deck.expected ? 'From ' + say(s.counted) + ' of ' + many(deck.expected, 'place') + ', not the full total' : 'All ' + many(deck.expected, 'place') + ' counted'}</span></footer></section>`;
const slides = deck => h`<div class="slides">${deck.slides.map(s => slide(s, deck))}</div>`;
export const show = (deck, back) => h`<div id="show" data-back="${back}">
  <section class="slide first" aria-roledescription="slide" aria-label="Title"><header><span>${deck.place}</span><span>${periodName(deck.period)}</span></header><div class="slide-body"><div class="lead">${mark}<h1>${deck.title}</h1><p class="say">${deck.about}</p></div></div><footer><span>${deck.approved < deck.expected ? say(deck.approved) + ' of ' + many(deck.expected, 'report') + ' approved so far' : 'Every report is approved'}</span></footer></section>
  ${deck.slides.map(s => slide(s, deck))}</div>
  <div class="bar" id="bar" hidden><button id="back" aria-label="Previous slide">Back</button><output id="where"></output><button id="next" aria-label="Next slide">Next</button><button id="full">Full screen</button><a href="${back}">Close</a></div>`;

export const people = (user, list, orgs, given, origin) => h`<h1>People</h1>
  ${given ? h`<section class="given"><h2>A sign-in link for ${given.username}</h2><p>Give it to them yourself, in person or in a private message. It works once, for 7 days, and is shown only now.</p><input readonly value="${origin}/join/${given.link}" aria-label="Sign-in link"></section>` : ''}
  <details class="new"><summary>Add someone</summary><form method="post" action="/people" class="stack">
    <label>Name to show<small id="shown">A position is enough, such as Clerk of Example Church.</small><input name="name" maxlength="60" aria-describedby="shown" autocomplete="off" required></label>
    <label>Username<small id="uname">3 to 40 letters, numbers, dots or dashes. No email address or phone number.</small><input name="username" pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{2,39}" aria-describedby="uname" autocapitalize="none" autocomplete="off" required></label>
    <label>Account<select name="role">${options(Object.entries(ROLES).filter(([key]) => mayGrant(orgs, user, key, user.org_id)).map(([key, x]) => [key, x.name + ': ' + x.does]), 'gatherer')}</select></label>
    <label>Place<small id="where">They see this place and everything inside it.</small><select name="org" aria-describedby="where">${options([...orgs.values()].filter(o => !o.closed && inside(orgs, user.org_id, o.id)).map(o => [o.id, o.name]), user.org_id)}</select></label><button class="button">Add and make a sign-in link</button></form></details>
  <ul class="people">${list.map(u => h`<li><div><strong>${u.name}</strong><span>${u.username} · ${u.place}</span></div><span class="chip">${ROLES[u.role].name}</span>${u.state === 'active' ? '' : h`<span class="chip ${u.state}">${u.state === 'invited' ? 'Has not signed in' : 'Suspended'}</span>`}
    ${u.mine ? h`<details><summary>Manage</summary><div class="manage">
      ${u.state === 'suspended' ? h`<form method="post" action="/people/${u.id}/restore"><button class="button quieter">Restore the account</button></form>` : h`
      <form method="post" action="/people/${u.id}/role" class="inline"><label>Account<select name="role">${options(Object.entries(ROLES).filter(([key]) => mayGrant(orgs, user, key, u.org_id)).map(([key, x]) => [key, x.name]), u.role)}</select></label><button class="button quieter">Change</button></form>
      <form method="post" action="/people/${u.id}/link"><button class="button quieter">Make a new sign-in link</button><small>The old password stops working.</small></form>
      <form method="post" action="/people/${u.id}/suspend" class="inline"><label>Reason to suspend<input name="why" maxlength="500" required></label><button class="button quieter">Suspend</button></form>`}
      <form method="post" action="/people/${u.id}/remove" class="inline"><label class="tick"><input type="checkbox" required> Erase the name and username for good. Their reports stay.</label><button class="button quieter">Remove</button></form></div></details>` : ''}</li>`)}</ul>`;

export function places(user, orgs) {
  const branch = id => { const o = orgs.get(id), parts = [...orgs.values()].filter(x => x.parent_id === id);
    return h`<li${o.closed ? h` class="closed"` : ''}><details><summary><strong>${o.name}</strong> <span class="quiet">${LEVELS[o.level]}${o.closed ? ', closed' : ''}${parts.length ? ', ' + many(parts.length, 'place') + ' inside' : ''}</span></summary>
      <form method="post" action="/places/${id}" class="inline"><label>Name<input name="name" value="${o.name}" maxlength="80" required></label><label class="tick"><input type="checkbox" name="closed"${o.closed ? h` checked` : ''}> Closed</label><button class="button quieter">Save</button></form></details>${parts.length ? h`<ul>${parts.map(p => branch(p.id))}</ul>` : ''}</li>`; };
  const levels = Object.entries(PARENTS), above = [...orgs.values()].filter(o => !o.closed && o.level !== 'church' && inside(orgs, user.org_id, o.id));
  return h`<h1>Places</h1>${above.length ? h`<details class="new"><summary>Add a place</summary><form method="post" action="/places" class="stack"><label>Name<input name="name" maxlength="80" required></label><label>Kind<select name="level">${options(levels.map(([key]) => [key, LEVELS[key]]), 'church')}</select></label><label>Belongs to<select name="parent">${options(above.map(o => [o.id, o.name]), null)}</select></label><button class="button">Add</button></form></details>` : ''}
    <ul class="tree">${branch(user.org_id)}</ul>`;
}

export const log = list => h`<h1>Activity</h1><p class="quiet">Accounts, places, requests and publishing. What happened to a report is on the page of that report. Nobody can change or delete these lines in the app.</p>
  ${list.length ? h`<ol class="trail">${list.map(l => h`<li>${l.about ? h`<strong>${l.about}</strong> ` : ''}${l.what} <span class="quiet">by ${l.who ?? 'the server'}</span> <time datetime="${l.at}">${time(l.at)}</time></li>`)}</ol>` : ''}`;

export const account = user => h`<section class="narrow"><h1>Your account</h1><p><strong>${ROLES[user.role].name}</strong> for ${user.place}. ${ROLES[user.role].does}</p>
  <form method="post" action="/account/name" class="stack"><label>Name others see<small id="shown">A position is enough, such as Clerk of Example Church.</small><input name="name" value="${user.name}" maxlength="60" aria-describedby="shown" required></label><button class="button quieter">Save</button></form>
  <h2>Change your password</h2><form method="post" action="/account/password" class="stack"><input type="hidden" name="username" value="${user.username}" autocomplete="username"><label>Current password<input name="old" type="password" autocomplete="current-password" required></label><label>New password<small id="rule">12 characters or more.</small><input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="200" aria-describedby="rule" required></label><button class="button quieter">Change and sign out everywhere else</button></form></section>`;

export const privacy = contact => h`<section class="read"><h1>Privacy</h1><p>This app is for totals: how many, never who. It is not a place for member records. Those stay in the church’s own membership system.</p>
  <h2>What is kept about you</h2><p>If you have an account: the name you show, a username, your place and role, a scrambled form of your password, and what you did with reports. No email address, phone number or location. If you only read public presentations, the app keeps nothing about you.</p>
  <p>One cookie keeps you signed in, for 12 hours at most. There are no trackers, and nothing is sent to another company.</p>
  <h2>What the public can see</h2><p>Only presentations that an Admin published. They never hold notes, names of accounts or amounts of money. Counts of 1 to 4 people are hidden.</p>
  <h2>Your rights</h2><p>Under the Data Privacy Act of 2012 you can ask to see, correct or erase what is kept about you. An Admin can erase an account. Your reports stay, without your name.</p>
  <p>${contact ? 'Questions about privacy: ' + contact : 'The organization that runs this app has not written down whom to ask yet. Ask the Admin of your church or mission.'}</p></section>`;

export const stop = (message, user) => h`<section class="narrow"><h1>${message}</h1><p><a href="/">${user ? 'Go to your home page' : 'Go to the first page'}</a></p></section>`;
