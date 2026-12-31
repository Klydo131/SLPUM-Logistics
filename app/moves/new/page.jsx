import Link from 'next/link';
import { suggest } from '../../../lib/goods.mjs';
import { periodName, say } from '../../../lib/rules.mjs';
import { member, show } from '../../../lib/session.js';
import { arrange } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { Main, Options } from '../../components/parts.jsx';

export default async function Page({ searchParams }) {
  const user = await member('shepherd'), { request } = await searchParams, g = await show(s => s.goods(user, request));
  const name = id => g.orgs.get(id).name, ideas = suggest(g.form, g.at).slice(0, 8), places = g.places.map(o => [o.id, o.name]), giving = places.filter(([id]) => g.at.has(id));
  const Amounts = ({ things, items = {} }) => <div className="figures">{things.map(t => <label key={t.key}>{t.label}<input name={t.key} defaultValue={items[t.key]} inputMode="numeric" pattern="[0-9 ,]{0,12}" autoComplete="off" /></label>)}</div>;
  const Note = () => <label>How does it travel?<small>Such as: by van, after Sabbath. No names and no phone numbers.</small><input name="note" maxLength={200} autoComplete="off" /></label>;
  return <Main title="Move goods"><p className="crumb"><Link href={'/requests/' + g.id}>{g.form.title}, {periodName(g.period)}</Link></p><h1>Move goods</h1>
    {!g.things.length ? <p>This request does not ask how many things are needed, so there is nothing to compare.</p> : <><p>By the approved reports of {user.place}. What is already on the way is counted in.</p>
      {ideas.length > 0 && <section><h2>What could go where</h2><p className="quiet">The largest gap is filled from the place with the most to spare. It is an idea: you know the roads. Change any number, or leave it out.</p>
        {ideas.map(i => <Form key={i.from + '-' + i.to} action={arrange.bind(null, g.id)} className="idea"><h3>From {name(i.from)} to {name(i.to)}</h3><input type="hidden" name="from" value={i.from} /><input type="hidden" name="to" value={i.to} /><Amounts things={g.things.filter(t => i.items[t.key])} items={i.items} /><Note /><p><button className="button">Arrange this</button></p></Form>)}</section>}
      <section><h2>Who is short, and who can share</h2>{g.things.map(t => <details key={t.key}><summary>{t.label}</summary><div className="scroll" tabIndex={0} role="region" aria-label={t.label}><table><thead><tr><th>Place</th><th className="n">Has</th><th className="n">Needs</th><th className="n">Coming</th><th className="n">Given</th><th className="n">In the end</th></tr></thead><tbody>
        {g.places.map(o => { const x = g.at.get(o.id)?.[t.key]; return <tr key={o.id}><th>{o.name}</th>{!x ? <td className="n quiet" colSpan={5}>No approved report</td> : <><td className="n">{x.have === null ? 'Blank' : say(x.have)}</td><td className="n">{x.needs === null ? 'Blank' : say(x.needs)}</td><td className="n">{x.coming ? say(x.coming) : ''}</td><td className="n">{x.gone ? say(x.gone) : ''}</td><td className="n">{x.gap ? <span className="short">{say(x.gap)} short</span> : x.spare ? say(x.spare) + ' to share' : x.have === null || x.needs === null ? '' : 'Enough'}</td></>}</tr>; })}</tbody></table></div></details>)}</section>
      <section className="tools"><details><summary>Arrange something else</summary><Form action={arrange.bind(null, g.id)} className="stack"><label>From<select name="from"><Options list={giving} /></select></label><label>To<select name="to" defaultValue={places.at(-1)?.[0]}><Options list={places} /></select></label><Amounts things={g.things} /><Note /><button className="button">Arrange this</button></Form></details></section></>}</Main>;
}
