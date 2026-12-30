import Link from 'next/link';
import { periodName } from '../../../lib/rules.mjs';
import { member, show } from '../../../lib/session.js';
import { Main } from '../../components/parts.jsx';
import { NewCheck } from '../../components/tools.jsx';

export default async function Page({ searchParams }) {
  const user = await member('shepherd'), { request } = await searchParams, r = await show(s => s.round(user, request));
  return <Main title="Check two lists"><p className="crumb"><Link href={'/requests/' + r.id}>{r.form.title}, {periodName(r.period)}</Link></p><h1>Check two lists</h1><p>The first list is one figure from the approved reports of {user.place}. The second is yours. You see what is missing, what differs, and why the totals are not the same.</p><NewCheck id={r.id} fields={r.form.fields} /></Main>;
}
