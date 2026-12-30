import Link from 'next/link';
import { atLeast } from '../../lib/rules.mjs';
import { member, store } from '../../lib/session.js';
import { Main, RoundRow } from '../components/parts.jsx';

export default async function Page() {
  const user = await member(), s = await store(), rounds = await s.rounds(user);
  return <Main title="Reports"><div className="head"><h1>Reports</h1>{atLeast(user, 'admin') && <Link className="button" href="/requests/new">Ask for a report</Link>}</div>
    {rounds.length ? <ul className="list">{rounds.map(r => <RoundRow key={r.id} r={r} today={s.today()} />)}</ul> : <p className="quiet">No report was asked for yet.</p>}</Main>;
}
