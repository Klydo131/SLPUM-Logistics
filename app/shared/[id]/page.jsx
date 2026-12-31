import Link from 'next/link';
import { member, show } from '../../../lib/session.js';
import { takeBack, talk } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { Seen } from '../../components/Seen.jsx';
import { Talk } from '../../components/Talk.jsx';
import { Part } from '../../components/Shared.jsx';
import { Main, day } from '../../components/parts.jsx';
import { ToKnots } from '../../components/tools.jsx';

export default async function Page({ params }) {
  const user = await member(), { id } = await params, x = await show(s => s.readShare(user, id)), file = i => '/shared/' + x.id + '/table.csv?part=' + i;
  const threads = await show(async s => Promise.all((await s.threads(user, x.id)).map(async t => ({ ...t, ...await s.talk(user, t.topic) }))));
  return <Main title={x.title}>{!x.mine && !x.taken && <Seen id={x.id} />}<p className="crumb"><Link href="/shared">Shared</Link></p><h1>{x.title}</h1><p className="quiet">From {x.who}, {x.place}, {day(x.at)}. Nobody approved these figures: ask {x.mine ? 'for a report' : 'the sender'} when they have to be sure.</p>
    {x.taken ? <p className="message">This page was taken back. What it said is erased.</p> : <>{x.parts.map((p, i) => <Part key={i} p={p}>{p.kind === 'figures' && <details><summary>Use these figures</summary><p className="row"><ToKnots href={file(i)} name={p.title} /><a href={file(i)} download>Download for Excel</a></p></details>}</Part>)}
      <p className="row"><Link className="button quieter" href={'/shared/new?from=' + x.id}>Make my own page from this</Link></p></>}
    {threads.map(({ place, ...t }, i) => <Talk key={t.topic} id={i ? undefined : 'talk'} title={x.mine ? 'Questions from ' + place : 'Ask the sender'} action={talk.bind(null, t.topic)} {...t} />)}
    <section><h2>Who can read it</h2><ul className="plainlist">{x.to.map(o => <li key={o.id}>{o.name}{x.mine && !x.taken && <span className="quiet">{o.seen ? ', opened' : o.id === user.org_id ? '' : ', not opened yet'}</span>}</li>)}</ul></section>
    {x.mayTake && <section className="tools"><details><summary>{x.mine ? 'Take this page back' : 'Take this page away'}</summary><p>What it says is erased for everyone. This cannot be undone.</p><Form action={takeBack.bind(null, x.id)}><button className="button quieter">Erase it now</button></Form></details></section>}</Main>;
}
