import Link from 'next/link';
import { atLeast, begins, inside, periodName, say, sumUp } from '../../../lib/rules.mjs';
import { member, show } from '../../../lib/session.js';
import { askAgain, setClosed } from '../../actions.js';
import { Bars } from '../../components/charts.jsx';
import { Form } from '../../components/forms.jsx';
import { Chip, Due, Main, PeriodFields, Road, many } from '../../components/parts.jsx';
import { ToKnots } from '../../components/tools.jsx';
import { MoveList } from '../../components/goods.jsx';
import { thingsOf } from '../../../lib/goods.mjs';

const ORDER = ['returned', 'none', 'draft', 'submitted', 'validated', 'approved'];
export default async function Page({ params, searchParams }) {
  const user = await member(), { id } = await params, { figure } = await searchParams, leads = atLeast(user, 'shepherd');
  const { r, reports, rounds, checks, moves, today } = await show(async s => { const r = await s.round(user, id); return { r, reports: await s.reportsIn(r.id), rounds: await s.roundsOf(r.form_id), checks: leads ? await s.checks(user, r.id) : [], moves: (await s.moves(user)).filter(m => m.round_id === r.id), today: s.today() }; });
  const expected = r.places.length, ids = new Set(r.places.map(o => o.id)), near = reports.filter(x => ids.has(x.org_id)), approved = near.filter(x => x.status === 'approved');
  const field = r.form.fields.find(f => f.key === figure) ?? r.form.fields[0], mine = atLeast(user, 'admin') && inside(r.orgs, user.org_id, r.form.org_id);
  const sum = sumUp(r.orgs, user.org_id, approved, field.key), needed = field.need && sumUp(r.orgs, user.org_id, approved, field.key + '_needed');
  const rows = sum.rows.map((row, i) => ({ ...row, ...(needed && { needed: needed.rows[i].value }) })), at = '/requests/' + r.id;
  const waiting = !r.closed && r.places.filter(o => ['none', 'draft', 'returned'].includes(near.find(x => x.org_id === o.id)?.status ?? 'none')).length;
  const list = r.places.map(o => ({ o, status: near.find(x => x.org_id === o.id)?.status ?? 'none' })).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  return <Main title={r.form.title}><p className="crumb"><Link href="/requests">Reports</Link></p><div className="head"><div><h1>{r.form.title}</h1><p className="quiet">{periodName(r.period)} · <Due r={{ ...r, reports: near }} today={today} /></p></div>
    {leads && <Link className="button" href={'/presentations/new?request=' + r.id}>Make a presentation</Link>}</div>
    <Road reports={near} all={expected} />
    <section><h2>Approved figures</h2>{!approved.length ? <p className="quiet">No report is approved yet. Totals appear here once the first one is.</p> : <>
      <nav className="pills" aria-label="Figure">{r.form.fields.map(f => <Link key={f.key} href={'?figure=' + f.key} scroll={false} aria-current={f === field || undefined}>{f.label}</Link>)}</nav>
      <div className="figure"><p className="total"><strong>{sum.total === null ? 'Not counted' : say(sum.total)}</strong><span>{field.label}{needed && needed.total !== null && ', and ' + say(needed.total) + ' needed'}</span><small>From {say(sum.counted)} of {many(expected, 'place')}.{sum.counted < expected && ' This is not the full total yet.'}</small></p>
        {rows.length > 0 && <div className="scroll"><Bars rows={rows} most={12} label={field.label} /></div>}</div>
      {rows.length > 0 && <details><summary>Show as a table</summary><div className="scroll" tabIndex={0} role="region" aria-label={field.label}><table><thead><tr><th>Place</th><th className="n">{field.label}</th>{needed && <><th className="n">Needed</th><th className="n">Difference</th></>}</tr></thead><tbody>{rows.map(x => <tr key={x.name}><th>{x.name}</th><td className="n">{x.value === null ? 'No report' : say(x.value)}</td>{needed && <><td className="n">{x.needed !== null && say(x.needed)}</td><td className="n">{x.value === null || x.needed === null ? '' : x.value < x.needed ? say(x.needed - x.value) + ' short' : x.value > x.needed ? say(x.value - x.needed) + ' to share' : 'Enough'}</td></>}</tr>)}</tbody></table></div></details>}
      {leads && <p className="row"><ToKnots href={at + '/table.csv?slides'} name={r.form.title + ' ' + begins(r.period)} /><a href={at + '/table.csv'} download>Download the approved reports</a><Link href={'/shared/new?request=' + r.id}>Share the totals</Link></p>}</>}</section>
    {(moves.length > 0 || (leads && expected > 1 && approved.length > 0 && thingsOf(r.form).length > 0)) && <section><div className="head"><h2>Goods on the way</h2>{leads && expected > 1 && <Link className="button quieter" href={'/moves/new?request=' + r.id}>Move goods</Link>}</div>{moves.length ? <MoveList list={moves} /> : <p className="quiet">Nothing is on the way. See who is short, who can share, and send it.</p>}</section>}
    {leads && approved.length > 0 && <section><h2>Check two lists</h2><p className="quiet">Lay another list beside these figures, such as what a warehouse gave out, and see why the totals differ.</p>
      <ul className="plainlist">{checks.map(c => <li key={c.id}><Link href={'/checks/' + c.id}>{c.title}</Link></li>)}<li><Link href={'/checks/new?request=' + r.id}>Check another list</Link></li></ul></section>}
    <section><div className="head"><h2>Each place</h2>{waiting > 1 && <Link href={at + '/import'}>Fill in many from one file</Link>}</div><ul className="places">{list.map(({ o, status }) => <li key={o.id}><Link href={at + '/' + o.id}><strong>{o.name}</strong>{o.parent_id !== user.org_id && r.orgs.get(o.parent_id) && o.id !== user.org_id && <span>{r.orgs.get(o.parent_id).name}</span>}<Chip status={status} /></Link></li>)}</ul></section>
    {rounds.length > 1 && <section><h2>Other periods</h2><nav className="pills" aria-label="Period">{rounds.map(x => <Link key={x.id} href={'/requests/' + x.id} aria-current={x.id === r.id || undefined}>{periodName(x.period)}</Link>)}</nav></section>}
    {mine && <section className="tools"><details><summary>Ask the same for another period</summary><Form action={askAgain.bind(null, r.id)} className="stack"><PeriodFields /><button className="button">Send this request</button></Form></details>
      <Form action={setClosed.bind(null, r.id, !r.closed)}><button className="plain">{r.closed ? 'Open this request again' : 'Close this request'}</button><small className="quiet">{!r.closed && ' Nobody can send figures after this. Reports that were sent can still be approved.'}</small></Form></section>}</Main>;
}
