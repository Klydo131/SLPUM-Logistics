// The practice copy: made-up places, people and figures, kept in memory only and reachable from this computer only.
import { TEMPLATES } from './rules.mjs';
import { openStore } from './store.mjs';
import { makeServer } from './server.mjs';

export const PASSWORD = 'practice only password';
const MISSIONS = { 'Example Coast Mission': ['Harbor', 'Lighthouse', 'Mangrove', 'Pier'], 'Example Hills Conference': ['Bamboo Grove', 'Cedar', 'Highland', 'Spring', 'Terrace'], 'Example Island Mission': ['Coral', 'Lagoon', 'Palm'] };

export async function fill(store) {
  store.begin({ name: 'Example Union Mission', level: 'union', parts: Object.entries(MISSIONS).map(([name, churches]) => ({ name, level: name.split(' ').at(-1).toLowerCase(), parts: churches.map(c => ({ name: c + ' Church', level: 'church' })) })) });
  const idOf = name => [...store.orgs().values()].find(o => o.name === name).id;
  const enter = async secret => store.user(await store.join(secret, PASSWORD));
  const high = await enter(store.rescue()), accounts = [];
  const add = async (username, name, role, place) => { accounts.push({ username, password: PASSWORD, role, place }); return enter(store.addPerson(high, { username, name, role, org: idOf(place) }).link); };
  const gatherer = await add('gatherer', 'Clerk of Harbor Church', 'gatherer', 'Harbor Church');
  const shepherd = await add('shepherd', 'Secretariat, Coast', 'shepherd', 'Example Coast Mission');
  const admin = await add('admin2', 'Secretary, Union', 'admin', 'Example Union Mission');
  accounts.push({ username: 'admin', password: PASSWORD, role: 'high', place: 'Example Union Mission' });
  store.rename(high, 'Office of the Union');

  const year = Number(store.today().slice(0, 4)) - 1, churches = [...store.orgs().values()].filter(o => o.level === 'church');
  const ask = (key, period, due) => store.ask(admin, { ...TEMPLATES[key], period, due });
  const send = (id, org, values, step = 'approve') => {
    let version = 0;
    for (const s of ['submit', 'validate', 'approve']) { version = store.act(s === 'submit' ? high : admin, id, org, s, { version, ...values }); if (s === step) break; }
  };
  const figures = (i, q) => ({ membership: 84 + i * 37 % 210 + q * 3, baptisms: (i * 5 + q * 7) % 13, professions_of_faith: (i + q) % 3, transfers_in: (i * 2 + q) % 5, transfers_out: (i + q * 2) % 4, church_attendance: 52 + i * 23 % 130 + q * 2, sabbath_school_attendance: 41 + i * 19 % 100 + q, visitors: 3 + (i * 4 + q * 3) % 17, care_groups: 2 + (i + q) % 6 });
  let quarter = ask('quarter', year + ' Q1', year + '-04-10');
  const form = store.round(high, quarter).form_id;
  for (let q = 0; q < 4; q++) {
    if (q) quarter = store.askAgain(admin, form, year + ' Q' + (q + 1), q === 3 ? year + 1 + '-12-31' : year + '-' + String(q * 3 + 4).padStart(2, '0') + '-10');
    churches.forEach((o, i) => {
      if (q < 3 || i % 4 === 1) return send(quarter, o.id, figures(i, q));
      if (o.name === 'Pier Church') send(quarter, o.id, { ...figures(i, q), church_attendance: 640 }, 'submit');
      else if (o.name === 'Mangrove Church') send(quarter, o.id, figures(i, q), 'submit');
      else if (i % 4 === 2) send(quarter, o.id, figures(i, q), 'validate');
    });
  }
  const storm = ask('relief', store.today(), store.today());
  churches.forEach((o, i) => { if (o.name !== 'Harbor Church') send(storm, o.id, { families_who_need_help: 8 + i * 17 % 60, people_sheltered: i * 31 % 90, food_packs: 20 + i * 47 % 140, food_packs_needed: 30 + i * 29 % 120, drinking_water_liters: 100 + i * 130 % 700, drinking_water_liters_needed: 200 + i * 90 % 600, hygiene_kits: i * 13 % 50, hygiene_kits_needed: 10 + i * 11 % 50, blankets: 15 + i * 21 % 80, blankets_needed: 20 + i * 17 % 70, shelter_spaces: 40 + i * 33 % 100, shelter_spaces_needed: 30 + i * 31 % 90 }); });
  const union = store.saveDeck(admin, null, { roundId: storm, title: 'Relief: what is ready and what is short', fields: ['families_who_need_help', 'food_packs', 'drinking_water_liters', 'hygiene_kits', 'blankets'], places: true });
  const third = store.roundsOf(form)[2], growth = store.saveDeck(admin, null, { roundId: third.id, title: 'A quarter in our churches', fields: ['baptisms', 'church_attendance', 'visitors', 'care_groups'], places: false });
  store.publish(admin, growth, store.publicCopy(store.deck(admin, growth)).seal);
  return { accounts, quarter, storm, union, growth, gatherer, shepherd, admin, high };
}

if (import.meta.filename === process.argv[1]) {
  const port = Number(process.env.PORT ?? 4880), store = openStore();
  const { accounts } = await fill(store);
  makeServer(store, { origin: 'http://localhost:' + port, accounts }).listen(port, '127.0.0.1', () => console.log('The practice copy is ready at http://localhost:' + port));
}
