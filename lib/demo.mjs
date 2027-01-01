// The practice copy: made-up places, people and figures, kept in memory only.
import { TEMPLATES } from './rules.mjs';

export const PASSWORD = 'practice only password';
const MISSIONS = { 'Example Coast Mission': ['Harbor', 'Lighthouse', 'Mangrove', 'Pier'], 'Example Hills Conference': ['Bamboo Grove', 'Cedar', 'Highland', 'Spring', 'Terrace'], 'Example Island Mission': ['Coral', 'Lagoon', 'Palm'] };

// back(time) sets the store's clock while the old quarters are filled in, so that they are not all late. back(null) ends it.
export async function fill(store, back = () => {}) {
  await store.begin({ name: 'Example Union Mission', level: 'union', parts: Object.entries(MISSIONS).map(([name, churches]) => ({ name, level: name.split(' ').at(-1).toLowerCase(), parts: churches.map(c => ({ name: c + ' Church', level: 'church' })) })) });
  const all = [...(await store.orgs()).values()], idOf = name => all.find(o => o.name === name).id;
  const enter = async secret => store.user(await store.join(secret, PASSWORD));
  const high = await enter(await store.rescue()), accounts = [];
  const add = async (username, name, role, place) => { accounts.push({ username, password: PASSWORD, role, place }); return enter((await store.addPerson(high, { username, name, role, org: idOf(place) })).link); };
  const gatherer = await add('gatherer', 'Clerk of Harbor Church', 'gatherer', 'Harbor Church');
  const shepherd = await add('shepherd', 'Secretariat, Coast', 'shepherd', 'Example Coast Mission');
  const admin = await add('admin2', 'Secretary, Union', 'admin', 'Example Union Mission');
  accounts.push({ username: 'admin', password: PASSWORD, role: 'high', place: 'Example Union Mission' });
  await store.rename(high, 'Office of the Union');

  const year = Number(store.today().slice(0, 4)) - 1, churches = all.filter(o => o.level === 'church');
  const ask = (key, period, due) => store.ask(admin, { ...TEMPLATES[key], period, due });
  const send = async (id, org, values, step = 'approve') => {
    let version = 0;
    for (const s of ['submit', 'validate', 'approve']) { version = await store.act(s === 'submit' ? high : admin, id, org, s, { version, ...values }); if (s === step) break; }
  };
  const figures = (i, q) => ({ membership: 84 + i * 37 % 210 + q * 3, baptisms: (i * 5 + q * 7) % 13, professions_of_faith: (i + q) % 3, transfers_in: (i * 2 + q) % 5, transfers_out: (i + q * 2) % 4, church_attendance: 52 + i * 23 % 130 + q * 2, sabbath_school_attendance: 41 + i * 19 % 100 + q, visitors: 3 + (i * 4 + q * 3) % 17, care_groups: 2 + (i + q) % 6 });
  let quarter = await ask('quarter', year + ' Q1', year + '-04-10');
  const form = (await store.round(high, quarter)).form_id;
  for (let q = 0; q < 4; q++) {
    if (q) quarter = await store.askAgain(admin, form, year + ' Q' + (q + 1), q === 3 ? year + 1 + '-12-31' : year + '-' + String(q * 3 + 4).padStart(2, '0') + '-10');
    back(q < 3 ? Date.parse(year + '-' + String(q * 3 + 4).padStart(2, '0') + '-07') : null);
    for (const [i, o] of churches.entries()) {
      if (q < 3 || (i % 4 === 1 && o.name !== 'Pier Church')) await send(quarter, o.id, figures(i, q));
      else if (o.name === 'Pier Church') await send(quarter, o.id, { ...figures(i, q), church_attendance: 640 }, 'submit');
      else if (o.name === 'Mangrove Church') await send(quarter, o.id, figures(i, q), 'submit');
      else if (i % 4 === 2) await send(quarter, o.id, figures(i, q), 'validate');
    }
  }
  const storm = await ask('relief', store.today(), store.today());
  for (const [i, o] of churches.entries()) if (o.name !== 'Harbor Church') await send(storm, o.id, { families_who_need_help: 8 + i * 17 % 60, people_sheltered: i * 31 % 90, food_packs: 20 + i * 47 % 140, food_packs_needed: 30 + i * 29 % 120, drinking_water_liters: 100 + i * 130 % 700, drinking_water_liters_needed: 200 + i * 90 % 600, hygiene_kits: i * 13 % 50, hygiene_kits_needed: 10 + i * 11 % 50, blankets: 15 + i * 21 % 80, blankets_needed: 20 + i * 17 % 70, shelter_spaces: 40 + i * 33 % 100, shelter_spaces_needed: 30 + i * 31 % 90 });
  const union = await store.saveDeck(admin, null, { roundId: storm, title: 'Relief: what is ready and what is short', fields: ['families_who_need_help', 'food_packs', 'drinking_water_liters', 'hygiene_kits', 'blankets'], places: true });
  const third = (await store.roundsOf(form))[2], growth = await store.saveDeck(admin, null, { roundId: third.id, title: 'A quarter in our churches', fields: ['baptisms', 'church_attendance', 'visitors', 'care_groups'], places: false });
  await store.publish(admin, growth, (await store.publicCopy(await store.deck(admin, growth))).seal);
  // What a warehouse says it gave out, beside what the churches say they have.
  const have = (await store.reportsIn(storm, true)).map(r => [all.find(o => o.id === r.org_id).name, r.values.food_packs]);
  const check = await store.saveCheck(shepherd, storm, { key: 'food_packs', title: 'What the warehouse gave out', allow: '2', items: [...have.filter(([name]) => /Lighthouse|Pier/.test(name)).map(([name, n], i) => [name, n + i * 24 + 1]), ['Mangrove', 60], ['Example Town Hall', 35]] });
  // Goods between the churches of one mission: one arrived with a different count, one is on the way, one waits to be sent.
  const pier = idOf('Pier Church'), light = idOf('Lighthouse Church'), mangrove = idOf('Mangrove Church'), go = async (from, to, items, note = '') => store.arrange(shepherd, storm, { from, to, note, ...items });
  const first = await go(mangrove, light, { food_packs: 12, blankets: 8 }, 'By van, after Sabbath');
  await store.moveOn(admin, first, 'send', { version: 1, food_packs: 12, blankets: 8 });
  await store.moveOn(high, first, 'receive', { version: 2, food_packs: 11, blankets: 8 });
  const second = await go(pier, light, { drinking_water_liters: 40 });
  await store.moveOn(admin, second, 'send', { version: 1, drinking_water_liters: 40 });
  const last = await go(mangrove, pier, { food_packs: 5 });
  // One page came down from the mission, and one went up from a church.
  const page = await store.share(shepherd, { title: 'Thank you: what your reports made possible', to: churches.filter(o => o.parent_id === idOf('Example Coast Mission')).map(o => o.id), sure: true, parts: [
    { kind: 'words', text: 'Because every church counted its stock, the food packs reached the right places on the same day.' },
    { kind: 'figures', title: 'Food packs given out', look: 'time', first: 'Day', heads: ['Packs'], rows: [['Monday', 40], ['Tuesday', 95], ['Wednesday', 130], ['Thursday', 60]] },
    { kind: 'figures', title: 'What we did together', look: 'big', first: 'Item', heads: ['Total'], rows: [['Families helped', 214], ['Churches that sent goods', 9], ['Volunteers', 87]] }] });
  const up = await store.share(gatherer, { title: 'Our Sabbath afternoon market', to: [idOf('Example Coast Mission')], sure: true, parts: [
    { kind: 'figures', title: 'What was given', look: 'bars', first: 'Item', heads: ['Bags'], rows: [['Rice', 64], ['Clothes', 41], ['School supplies', 28], ['Canned food', 52]] }, { kind: 'words', text: 'Other churches may copy the idea. Two people at each table were enough.' }] });
  // A question and its answer beside one report, and a word about goods.
  await store.sayAt(gatherer, 'report:' + storm + ':' + idOf('Harbor Church'), 'Do we count the families we visited, or only those who asked?');
  await store.sayAt(shepherd, 'report:' + storm + ':' + idOf('Harbor Church'), 'Count every family that needs help, also those who did not ask.');
  await store.sayAt(high, 'move:' + first, 'One food pack was wet. We are looking into it.');
  return { accounts, page, up, moves: [first, second, last], check, quarter, storm, union, growth, gatherer, shepherd, admin, high };
}

