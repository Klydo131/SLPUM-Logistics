import Link from 'next/link';
import { CHOICES } from '../../../lib/beam.mjs';
import { periodName, say } from '../../../lib/rules.mjs';
import { member, show } from '../../../lib/session.js';
import { decide, deleteCheck } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { Main, day, many, time } from '../../components/parts.jsx';

const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + say(Math.abs(n)), amount = n => n === null ? 'Blank' : say(n), DID = { accept: 'Accepted', dispute: 'Disputed', ask: 'Asked' };
export default async function Page({ params }) {
  const user = await member('shepherd'), { id } = await params, c = await show(s => s.check(user, id)), { items, why, from, to, alike } = c.result;
  const open = items.filter(i => i.open), done = items.filter(i => i.outcome !== 'agree' && !i.open), agree = items.filter(i => i.outcome === 'agree').length;
  const Rows = ({ list, pick }) => <div className="scroll" tabIndex={0} role="region" aria-label={pick ? 'To look into' : 'Decided'}><table><thead><tr>{pick && <th><span className="hide">Choose</span></th>}<th>Item</th><th className="n">{c.field.label}</th><th className="n">{c.title}</th><th className="n">Difference</th></tr></thead><tbody>{list.map(i => <tr key={i.key}>
    {pick && <td><input type="checkbox" name="item" value={JSON.stringify({ key: i.key, one: i.one, two: i.two })} aria-label={i.name} /></td>}
    <th>{i.name}{(i.stands ? [i.stands] : i.before.slice(-1)).map(d => <small className="was" key={d.id}>{!i.stands && 'Before the amounts changed: '}{DID[d.choice]} by {d.who}, {time(d.at)}: {d.why}</small>)}{i.rows > 1 && <small className="was">Added up from {i.rows} rows</small>}</th>
    <td className="n">{i.outcome === 'second' ? <span className="quiet">Not there</span> : amount(i.one)}</td><td className="n">{i.outcome === 'first' ? <span className="quiet">Not there</span> : amount(i.two)}</td><td className="n">{signed(i.gap)}</td></tr>)}</tbody></table></div>;
  return <Main title={c.title}><p className="crumb"><Link href={'/requests/' + c.round.id}>{c.round.form.title}, {periodName(c.round.period)}</Link></p>
    <h1>{open.length ? many(open.length, 'difference') + ' to look into' : 'Every difference is decided'}</h1>
    <p className="quiet">{c.field.label} in the approved reports of {c.place}, beside “{c.title}”, taken in on {day(c.at)}. {many(agree, 'item')} {agree === 1 ? 'agrees' : 'agree'}{c.allow > 0 && ', where up to ' + say(c.allow) + ' does not matter'}.</p>
    <section><h2>Why the totals differ</h2><table className="why"><tbody><tr><th>{c.field.label}, approved reports</th><td className="n">{say(from)}</td></tr>{why.map(w => <tr key={w.name}><th>{w.name} <span className="quiet">({say(w.count)})</span></th><td className="n">{signed(w.by)}</td></tr>)}<tr className="sum"><th>{c.title}</th><td className="n">{say(to)}</td></tr></tbody></table></section>
    {alike.length > 0 && <section className="asks"><h2>Perhaps the same, written differently</h2><ul>{alike.map(([a, b]) => <li key={a}>{a} and {b}</li>)}</ul><p className="quiet">They count as missing until the names match. Whether they are the same is yours to decide.</p></section>}
    {open.length > 0 && <section><h2>To look into</h2><Form key={c.result.items.map(i => i.stands?.id).join()} action={decide.bind(null, c.id)}><Rows list={open} pick />
      <div className="stack"><fieldset><legend>What did you decide about the ticked ones?</legend>{Object.entries({ accept: 'The difference is fine', dispute: 'The other side has to correct it', ask: 'Someone has to find out. It stays in this list' }).map(([key, words]) => <label className="tick" key={key}><input type="radio" name="choice" value={key} required /> <span><strong>{CHOICES[key]}</strong> {words}</span></label>)}</fieldset>
        <label>Why?<small id="why">The next person reads this. Never write names.</small><textarea name="why" rows={2} maxLength={500} aria-describedby="why" required /></label><button className="button">Keep this decision</button></div></Form></section>}
    {done.length > 0 && <section><h2>Decided</h2><Rows list={done} /></section>}
    <section className="tools"><Form action={deleteCheck.bind(null, c.id, c.round.id)}><button className="plain">Delete this check and its decisions</button></Form></section></Main>;
}
