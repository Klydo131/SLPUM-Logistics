import Link from 'next/link';
import { periodName } from '../../../../lib/rules.mjs';
import { member, show } from '../../../../lib/session.js';
import { Main } from '../../../components/parts.jsx';
import { ImportFile } from '../../../components/tools.jsx';

export default async function Page({ params }) {
  const user = await member(), { id } = await params;
  const { r, reports } = await show(async s => { const r = await s.round(user, id); return { r, reports: await s.reportsIn(r.id) }; });
  const places = r.places.map(o => { const now = reports.find(x => x.org_id === o.id); return { id: o.id, name: o.name, status: now?.status ?? 'none', version: now?.version ?? 0 }; });
  return <Main title="Fill in many from one file"><p className="crumb"><Link href={'/requests/' + r.id}>{r.form.title}, {periodName(r.period)}</Link></p><h1>Fill in many from one file</h1>
    {r.closed ? <p>This request is closed.</p> : <><p>One row for each place, one column for each figure. <a href={'/requests/' + r.id + '/empty.csv'} download>Download the empty list</a>, with the places and columns already in it. A file from Open Knots works too.</p>
      <ImportFile id={r.id} fields={r.form.fields} places={places} period={r.period} /></>}</Main>;
}
