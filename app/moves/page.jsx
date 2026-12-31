import Link from 'next/link';
import { atLeast, periodName } from '../../lib/rules.mjs';
import { thingsOf } from '../../lib/goods.mjs';
import { member, store } from '../../lib/session.js';
import { MoveList } from '../components/goods.jsx';
import { Main } from '../components/parts.jsx';

export default async function Page() {
  const user = await member(), s = await store(), list = await s.moves(user), open = list.filter(m => ['planned', 'sent', 'differs'].includes(m.state)), done = list.filter(m => !open.includes(m));
  const from = atLeast(user, 'shepherd') ? (await s.rounds(user)).filter(r => r.places.length > 1 && r.reports.some(x => x.status === 'approved')).slice(0, 30) : [], ready = [];
  for (const r of from) if (ready.length < 5 && thingsOf((await s.round(user, r.id)).form).length) ready.push(r);
  return <Main title="Goods"><h1>Goods</h1><p className="quiet">What goes from one place to another, counted when it leaves and when it arrives. Only the two places and those above them see it. It is never public.</p>
    {open.length ? <MoveList list={open} /> : <p>Nothing is on the way.</p>}
    {ready.length > 0 && <section><h2>Move goods, by the reports of</h2><ul className="plainlist">{ready.map(r => <li key={r.id}><Link href={'/moves/new?request=' + r.id}>{r.title}, {periodName(r.period)}</Link></li>)}</ul></section>}
    {done.length > 0 && <section><h2>Finished</h2><MoveList list={done.slice(0, 50)} />{done.length > 50 && <p className="quiet">The newest 50 of {done.length}. Older ones are on the page of their request.</p>}</section>}</Main>;
}
