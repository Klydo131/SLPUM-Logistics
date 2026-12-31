import Link from 'next/link';
import { periodName, say } from '../../../lib/rules.mjs';
import { member, show, store } from '../../../lib/session.js';
import { Maker } from '../../components/Maker.jsx';
import { Main, many } from '../../components/parts.jsx';

export default async function Page({ searchParams }) {
  const user = await member(), { from, request } = await searchParams, s = await store(), places = (await s.mayGet(user)).map(({ id, name }) => ({ id, name }));
  let title, start, note;
  if (from) { const x = await show(() => s.readShare(user, from)); title = x.title; start = x.parts; note = 'This starts as a copy of a page from ' + x.place + '. The page itself stays as it is.'; }
  if (request) {
    const t = await show(() => s.totals(user, request)); title = t.title + ', ' + periodName(t.period);
    if (t.rows.length) start = [{ kind: 'figures', title: 'Totals', look: t.rows.length > 8 ? 'table' : 'big', first: 'Item', heads: ['Total'], rows: t.rows }, { kind: 'words', text: 'From ' + say(t.counted) + ' of ' + many(t.expected, 'approved report') + '.' }];
    note = t.rows.length ? 'These are the approved totals of ' + user.place + '. No church is named.' : 'No report is approved yet, so there are no totals to start from.';
  }
  return <Main wide title="Make a page"><p className="crumb"><Link href="/shared">Shared</Link></p><h1>Make a page</h1>{note && <p>{note}</p>}<noscript><p className="message">This page needs JavaScript.</p></noscript><Maker start={start} title={title} places={places} /></Main>;
}
