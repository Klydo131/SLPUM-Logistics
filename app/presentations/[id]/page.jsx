import Link from 'next/link';
import { atLeast, begins, periodName, say } from '../../../lib/rules.mjs';
import { address, member, show } from '../../../lib/session.js';
import { deleteDeck, publish, saveDeck, unpublish } from '../../actions.js';
import { DeckFields } from '../../components/DeckFields.jsx';
import { Form } from '../../components/forms.jsx';
import { Main, day, many } from '../../components/parts.jsx';
import { Slides } from '../../components/slides.jsx';
import { Download, ToKnots } from '../../components/tools.jsx';

export default async function Page({ params }) {
  const user = await member(), { id } = await params, admin = atLeast(user, 'admin'), leads = atLeast(user, 'shepherd'), { origin } = await address();
  const { d, r, shown, open } = await show(async s => { const d = await s.deck(user, id); return { d, r: await s.round(user, d.round_id), shown: await s.figures(d), open: await s.publicCopy(d) }; });
  return <Main title={d.title} wide><p className="crumb"><Link href="/presentations">Presentations</Link></p><div className="head"><div><h1>{d.title}</h1><p className="quiet">{shown.place} · {periodName(shown.period)} · {say(shown.approved)} of {many(shown.expected, 'report')} approved</p></div><Link className="button" href={'/presentations/' + d.id + '/show'}>Present</Link></div>
    <p className="row"><Download deck={shown} />{leads && <ToKnots href={'/requests/' + r.id + '/table.csv?slides'} name={r.form.title + ' ' + begins(r.period)} />}</p>
    <Slides deck={shown} />
    {leads && <section className="tools"><details><summary>Change this presentation</summary><Form action={saveDeck.bind(null, d.id)} className="stack"><DeckFields form={r.form} deck={d} place={shown.place} places={d.places} /><button className="button quieter">Save</button></Form></details>{!d.token && <Form action={deleteDeck.bind(null, d.id)}><button className="plain">Delete this presentation</button></Form>}</section>}
    <section className="publish"><h2>{d.token ? 'This presentation is public' : 'Only people with an account can see this'}</h2>
      {d.token ? <p>Anyone can open <Link href={'/p/' + d.token}>{origin}/p/{d.token}</Link>. They see the copy made on {day(d.published)}.{open.stale && ' The figures or the settings changed since then.'}</p> : <p>{admin ? 'Look at the public copy before you share it.' : 'An Admin can make it public.'}</p>}
      {admin && <><details><summary>See what the public would see</summary>
        <p className="quiet">Notes and names of accounts are never in it. Money is left out. Counts of 1 to 4 people are hidden, with others when they could be worked out.</p>
        {open.copy.slides.length ? <Slides deck={open.copy} /> : <p>Nothing is left to show.</p>}
        {(!d.token || open.stale) && <Form key={open.seal} action={publish.bind(null, d.id)} className="stack"><input type="hidden" name="seal" value={open.seal} /><button className="button">{d.token ? 'Replace the public copy' : 'Make this public'}</button></Form>}</details>
        {d.token && <Form action={unpublish.bind(null, d.id)}><button className="plain">Take it off the public page</button></Form>}</>}</section></Main>;
}
