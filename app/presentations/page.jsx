import Link from 'next/link';
import { atLeast, periodName } from '../../lib/rules.mjs';
import { member, store } from '../../lib/session.js';
import { Main } from '../components/parts.jsx';

export default async function Page() {
  const user = await member(), s = await store(), list = await s.decks(user), rounds = atLeast(user, 'shepherd') ? (await s.rounds(user)).filter(r => r.reports.some(x => x.status === 'approved')) : [];
  return <Main title="Presentations"><h1>Presentations</h1>
    {list.length ? <ul className="cards">{list.map(d => <li key={d.id}><Link href={'/presentations/' + d.id}><small>{d.form}</small><strong>{d.title}</strong><span>{d.place} · {periodName(d.period)}</span><em className={d.token ? 'public' : ''}>{d.token ? 'Public' : 'Private'}</em></Link></li>)}</ul> : <p className="quiet">No presentation was made yet.</p>}
    {rounds.length > 0 && <section><h2>Make one from a report</h2><ul className="plainlist">{rounds.slice(0, 8).map(r => <li key={r.id}><Link href={'/presentations/new?request=' + r.id}>{r.title}, {periodName(r.period)}</Link></li>)}</ul></section>}</Main>;
}
