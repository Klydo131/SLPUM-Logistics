import Link from 'next/link';
import { MOVE_STEPS, refusesMove } from '../../../lib/goods.mjs';
import { inside, periodName, say } from '../../../lib/rules.mjs';
import { member, show } from '../../../lib/session.js';
import { moveOn, talk as reply } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { State } from '../../components/goods.jsx';
import { Talk } from '../../components/Talk.jsx';
import { Main, time } from '../../components/parts.jsx';

export default async function Page({ params }) {
  const user = await member(), { id } = await params, m = await show(s => s.move(user, id)), talk = await show(s => s.talk(user, 'move:' + m.id)), may = step => !refusesMove(m.orgs, user, step, m), send = moveOn.bind(null, m.id);
  const version = <input type="hidden" name="version" value={m.version} />, n = x => x === undefined ? '' : say(x);
  const Count = ({ step, title, children }) => may(step) && <section><h2>{title}</h2><p>{children}</p><Form key={m.version} action={send} className="stack">{version}<div className="figures">{m.things.map(t => <label key={t.key}>{t.label}<input name={t.key} inputMode="numeric" pattern="[0-9 ,]{1,12}" autoComplete="off" required /></label>)}</div><button className="button" name="step" value={step}>{step === 'send' ? 'It is on the way' : 'This is what arrived'}</button></Form></section>;
  const Reason = ({ step, label, hint }) => <Form key={step + m.version} action={send} className="stack">{version}<label>{hint}<textarea name="why" maxLength={500} rows={2} required /></label><button className="button quieter" name="step" value={step}>{label}</button></Form>;
  const waits = { planned: m.from + ' has to count it and send it.', sent: m.to + ' has to count it when it arrives.', differs: 'Someone who did not count it has to write down why the counts differ.' }[m.state], able = ['send', 'receive', 'settle'].some(may);
  const counted = !able && ['sent', 'differs'].includes(m.state) && m.steps.some(x => x.user_id === user.id && x.step !== 'arrange');
  return <Main title="Goods on the way"><p className="crumb"><Link href="/moves">Goods</Link></p><div className="head"><div><h1>From {m.from} to {m.to}</h1><p className="quiet">Number {m.id} · {inside(m.orgs, user.org_id, m.from_id) && inside(m.orgs, user.org_id, m.to_id) ? <Link href={'/requests/' + m.round_id}>{m.title}, {periodName(m.period)}</Link> : m.title + ', ' + periodName(m.period)}</p></div><State of={m.state} /></div>
    {m.note && <p className="note"><strong>How it travels:</strong> {m.note}</p>}
    <div className="scroll"><table><thead><tr><th>What</th><th className="n">Planned</th><th className="n">Sent</th><th className="n">Received</th></tr></thead><tbody>{m.things.map(t => { const i = m.items[t.key]; return <tr key={t.key}><th>{t.label}</th><td className="n">{n(i.planned)}</td><td className="n">{n(i.sent)}</td><td className="n">{i.received !== undefined && i.received !== i.sent ? <span className="short">{n(i.received)}</span> : n(i.received)}</td></tr>; })}</tbody></table></div>
    {!able && waits && <p className="message">{counted ? 'You counted these goods. ' : ''}{waits}</p>}
    {Count({ step: 'send', title: 'Count what leaves', children: 'Write what you really load, also when it is not what was planned.' })}
    {Count({ step: 'receive', title: 'Count what arrived', children: 'Count it yourself before you look at the paper. Write 0 if nothing of it came.' })}
    {may('settle') && <section className="asks"><h2>The counts differ</h2>{Reason({ step: 'settle', label: 'Keep this explanation', hint: 'What did you find out? No names of people.' })}</section>}
    {['planned', 'sent'].includes(m.state) && <p><Link href={'/moves/' + m.id + '/paper'}>A sheet to print and send along</Link></p>}
    <Talk key={m.id} topic={'move:' + m.id} action={reply.bind(null, 'move:' + m.id)} {...talk} />
    <section><h2>What happened</h2><ol className="trail">{m.steps.map(x => <li key={x.id}><strong>{MOVE_STEPS[x.step].did}</strong> by {x.who} <time dateTime={x.at}>{time(x.at)}</time>{x.why && <q>{x.why}</q>}</li>)}</ol></section>
    {may('cancel') && <section className="tools"><details><summary>Cancel this</summary>{Reason({ step: 'cancel', label: 'Cancel this', hint: 'Why is it not sent?' })}</details></section>}</Main>;
}
