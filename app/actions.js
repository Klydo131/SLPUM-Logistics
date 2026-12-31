'use server';
// Everything a page can change. Each one only passes on what was typed: the store decides who may do it.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Wrong } from '../lib/rules.mjs';
import { encode } from 'uqr';
import { address, app, caller, demo, device, keep, keepDevice, me, practiceKey, secret, store } from '../lib/session.js';

// A mistake that a person can put right comes back as words beside the form.
async function attempt(work) {
  let to;
  try { to = await work(await store()); }
  catch (error) {
    if (!(error instanceof Wrong)) throw error;
    if (error.status === 409) revalidatePath('/', 'layout');
    return { error: error.message, ...(error.ask && { ask: error.ask }) };
  }
  if (typeof to === 'string') { revalidatePath('/', 'layout'); redirect(to); }
  return to;
}
const asMember = (work, settingUp) => attempt(async s => {
  const user = await me();
  if (!user) throw new Wrong('You were signed out. Sign in and try again.', 401);
  if (user.unready && !settingUp) throw new Wrong('Set up your second step first: open Your account.', 403);
  return work(s, user);
});
const chosen = f => ({ roundId: f.get('request'), title: f.get('title'), fields: f.getAll('fields'), places: f.has('places') });

export async function signIn(_, f) {
  return attempt(async s => {
    const username = String(f.get('username') ?? ''), key = await s.signIn(username, f.get('password'), { code: f.get('code'), device: await device(), from: await caller() });
    const shared = demo && (await app()).accounts.some(a => a.username === username);
    await keep(shared ? practiceKey(username) : key);
    if (f.has('remember') && f.get('code')) await keepDevice(await s.remember(await s.user(key)));
    // A backup code is longer than the 6 numbers of the app.
    return String(f.get('code') ?? '').replace(/\s/g, '').length > 6 ? '/account/second?said=backup' : '/';
  });
}
export async function signOut() {
  return attempt(async s => { const key = await secret(); if (key && !demo) await s.leave(key); await keep('', 0); return '/'; });
}
export async function join(link, _, f) { return attempt(async s => { await keep(await s.join(link, f.get('password'))); return '/'; }); }

export async function ask(_, f) {
  return asMember(async (s, user) => {
    const fields = [];
    for (let i = 0; i < 40; i++) if (f.get('label' + i)?.trim()) fields.push([f.get('label' + i), f.get('kind' + i), f.has('need' + i)]);
    return '/requests/' + await s.ask(user, { title: f.get('title'), about: f.get('about'), level: f.get('level'), fields, period: f.get('period'), due: f.get('due') }) + '?said=asked';
  });
}
export async function askAgain(id, _, f) { return asMember(async (s, user) => '/requests/' + await s.askAgain(user, (await s.round(user, id)).form_id, f.get('period'), f.get('due')) + '?said=asked'); }
export async function setClosed(id, closed) { return asMember(async (s, user) => { await s.setClosed(user, id, Boolean(closed)); return '/requests/' + Number(id); }); }
export async function act(id, org, _, f) {
  return asMember(async (s, user) => {
    const { step, ...form } = Object.fromEntries(f);
    await s.act(user, id, org, step, form);
    return '/requests/' + Number(id) + '/' + Number(org) + '?said=' + (step === 'save' ? 'saved' : step);
  });
}
// While a person types. It answers with the new version and leaves the page alone.
export async function autosave(id, org, f) {
  const { step, ...form } = Object.fromEntries(f);
  return asMember(async (s, user) => ({ version: await s.act(user, id, org, 'save', form) }));
}
export async function sendMany(id, rows) { return asMember(async (s, user) => { await s.sendMany(user, id, rows); return '/requests/' + Number(id) + '?said=many'; }); }

export async function arrange(id, _, f) { return asMember(async (s, user) => '/moves/' + await s.arrange(user, id, Object.fromEntries(f)) + '?said=arranged'); }
export async function moveOn(id, _, f) {
  return asMember(async (s, user) => { const { step, ...form } = Object.fromEntries(f); await s.moveOn(user, id, step, form); return '/moves/' + Number(id) + '?said=' + ({ send: 'sent', receive: 'counted' }[step] ?? 'explained'); });
}

export async function share(_, f) {
  return asMember(async (s, user) => {
    let parts; try { parts = JSON.parse(f.get('parts')); } catch { throw new Wrong('The page could not be read. Open it again.'); }
    return '/shared/' + await s.share(user, { title: f.get('title'), parts, to: f.getAll('to'), sure: f.has('sure') }) + '?said=shared';
  });
}
export async function seeShare(id) { return asMember(async (s, user) => { await s.seeShare(user, id); }); }
export async function takeBack(id) { return asMember(async (s, user) => { await s.takeBack(user, id); return '/shared?said=taken'; }); }

export async function talk(topic, _, f) {
  return asMember(async (s, user) => {
    const step = f.get('step');
    if (step === 'take') await s.takeWords(user, f.get('id'));
    else if (step === 'remove') await s.removeWords(user, f.get('id'), f.get('why'));
    else await s.sayAt(user, topic, f.get('words'));
    return { list: (await s.talk(user, topic)).list, said: !step };
  });
}
// An open page asks this now and then. What it shows counts as read.
export async function news(topic) { return asMember(async (s, user) => ({ list: (await s.talk(user, topic, true)).list })); }

export async function saveCheck(id, _, f) {
  return asMember(async (s, user) => {
    let items; try { items = JSON.parse(f.get('items')); } catch { throw new Wrong('Open or paste the second list first.'); }
    return '/checks/' + await s.saveCheck(user, id, { key: f.get('key'), title: f.get('title'), allow: f.get('allow'), items });
  });
}
export async function decide(id, _, f) { return asMember(async (s, user) => { await s.decide(user, id, f.getAll('item'), f.get('choice'), f.get('why')); return '/checks/' + Number(id) + '?said=decided'; }); }
export async function deleteCheck(id, round) { return asMember(async (s, user) => { await s.deleteCheck(user, id); return '/requests/' + Number(round); }); }

export async function newDeck(_, f) { return asMember(async (s, user) => '/presentations/' + await s.saveDeck(user, null, chosen(f))); }
export async function saveDeck(id, _, f) { return asMember(async (s, user) => { await s.saveDeck(user, id, chosen(f)); return '/presentations/' + Number(id) + '?said=saved'; }); }
export async function publish(id, _, f) { return asMember(async (s, user) => { await s.publish(user, id, f.get('seal')); return '/presentations/' + Number(id) + '?said=public'; }); }
export async function unpublish(id) { return asMember(async (s, user) => { await s.unpublish(user, id); return '/presentations/' + Number(id) + '?said=private'; }); }
export async function deleteDeck(id) { return asMember(async (s, user) => { await s.deleteDeck(user, id); return '/presentations'; }); }

const given = async ({ username, link }) => { revalidatePath('/people'); return { given: { username, link: (await address()).origin + '/join/' + link } }; };
export async function addPerson(_, f) { return asMember(async (s, user) => given(await s.addPerson(user, { username: f.get('username'), name: f.get('name'), role: f.get('role'), org: f.get('org') }))); }
export async function newLink(id) { return asMember(async (s, user) => given(await s.newLink(user, id))); }
export async function setRole(id, _, f) { return asMember(async (s, user) => { await s.setRole(user, id, f.get('role')); return '/people?said=saved'; }); }
export async function suspend(id, _, f) { return asMember(async (s, user) => { await s.suspend(user, id, f.get('why')); return '/people?said=suspended'; }); }
export async function restore(id) { return asMember(async (s, user) => { await s.restore(user, id); return '/people?said=saved'; }); }
export async function removePerson(id) { return asMember(async (s, user) => { await s.removePerson(user, id); return '/people?said=removed'; }); }

export async function addPlace(_, f) { return asMember(async (s, user) => { await s.addPlace(user, f.get('name'), f.get('level'), f.get('parent')); return '/places?said=saved'; }); }
export async function changePlace(id, _, f) { return asMember(async (s, user) => { await s.changePlace(user, id, f.get('name'), f.has('closed')); return '/places?said=saved'; }); }
export async function rename(_, f) { return asMember(async (s, user) => { await s.rename(user, f.get('name')); return '/account?said=saved'; }); }
const alone = user => { if (user.practice) throw new Wrong('The practice accounts are shared, so they have no second step.'); };
// The picture is drawn here, on our own server. The secret goes to nobody else.
function picture(user, secret) {
  const address = 'otpauth://totp/' + encodeURIComponent('SLPUM Logistics:' + user.username) + '?secret=' + secret + '&issuer=' + encodeURIComponent('SLPUM Logistics'), { data, size } = encode(address, { border: 4 });
  return { address, size, path: data.flatMap((row, y) => row.flatMap((dark, x) => dark ? ['M' + x + ' ' + y + 'h1v1h-1z'] : [])).join('') };
}
export async function setSecond(_, f) {
  return asMember(async (s, user) => {
    alone(user);
    const secret = f.get('secret'), password = f.get('password');
    if (!secret) { const made = await s.startSecond(user, password); return { secret: made, picture: picture(user, made) }; }
    let done;
    // A wrong code keeps the same picture, so nobody has to scan again.
    try { done = await s.setSecond(user, { password, secret, code: f.get('code'), old: f.get('old') }); }
    catch (error) { if (error instanceof Wrong && /^[A-Z2-7]{32}$/.test(secret)) return { error: error.message, secret, picture: picture(user, secret) }; throw error; }
    await keep(done.session);
    return { codes: done.codes };
  }, true);
}
export async function endSecond(_, f) { return asMember(async (s, user) => { alone(user); await keep(await s.endSecond(user, { password: f.get('password'), code: f.get('code') })); return '/account?said=alone'; }); }
export async function changePassword(_, f) {
  return asMember(async (s, user) => {
    if (demo) throw new Wrong('The practice accounts are shared, so their passwords stay as they are.');
    await keep(await s.changePassword(user, f.get('old'), f.get('password'))); return '/account?said=saved';
  });
}
