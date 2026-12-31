import Link from 'next/link';
import { STEPS, atLeast, columns, periodName, questions, refuses, say } from '../../../../lib/rules.mjs';
import { member, show } from '../../../../lib/session.js';
import { act, autosave, talk as reply } from '../../../actions.js';
import { Form, ReportForm } from '../../../components/forms.jsx';
import { Talk } from '../../../components/Talk.jsx';
import { Chip, Main, time } from '../../../components/parts.jsx';

const Inputs = ({ fields, values, before }) => <div className="figures">{columns(fields).map(c => { const was = before?.[c.key]; return <label key={c.key}>{c.label}{c.kind === 'money' && <small>in pesos</small>}<input name={c.key} defaultValue={values[c.key]} inputMode="numeric" pattern="[0-9 ,]{0,12}" autoComplete="off" aria-describedby={was === undefined ? undefined : 'was-' + c.key} />{was !== undefined && <small id={'was-' + c.key}>Last time: {say(was)}</small>}</label>; })}</div>;

export default async function Page({ params }) {
  const user = await member(), { id, org: place } = await params;
  const { r, history, others, talk } = await show(async s => {
    const r = await s.report(user, id, place), all = await s.reportsIn(r.round.id);
    return { r, talk: await s.talk(user, 'report:' + r.round.id + ':' + r.org_id), history: await s.history(r.id), others: all.filter(x => x.org_id !== r.org_id && x.status !== 'draft' && r.round.places.some(o => o.id === x.org_id)).map(x => ({ ...x, name: r.round.orgs.get(x.org_id).name })) };
  });
  const { org, round } = r, fields = round.form.fields, all = columns(fields), may = step => !refuses(round.orgs, user, step, r), send = act.bind(null, round.id, org.id), back = history.findLast(x => ['return', 'reopen'].includes(x.step));
  // After someone else's step the form starts anew, from the figures that are true now.
  const fresh = <input type="hidden" name="version" value={r.version} />;
  const One = ({ step, children }) => may(step) && <Form key={step + r.version} action={send}>{fresh}<button className="button" name="step" value={step}>{children}</button></Form>;
  const Reason = ({ step, label, hint, children }) => may(step) && <details key={step + r.version}><summary>{label}</summary><Form action={send} className="stack">{fresh}{children}<label>{hint}<textarea name="why" maxLength={500} rows={2} required /></label><button className="button quieter" name="step" value={step}>{label}</button></Form></details>;
  const head = <><p className="crumb"><Link href={'/requests/' + round.id}>{round.form.title}, {periodName(round.period)}</Link></p><div className="head"><h1>{org.name}</h1><Chip status={r.status} /></div></>;
  const trail = history.length > 0 && <section><h2>What happened</h2><ol className="trail">{history.map(x => <li key={x.id}><strong>{STEPS[x.step].did}</strong> by {x.who} <time dateTime={x.at}>{time(x.at)}</time>{x.why && <q>{x.why}</q>}</li>)}</ol></section>;
  const topic = 'report:' + round.id + ':' + org.id, box = <Talk key={topic} topic={topic} action={reply.bind(null, topic)} {...talk} />;
  if (may('save') && !round.closed) return <Main title={org.name}>{head}
    {r.status === 'returned' && back ? <p className="message bad">{back.who} sent this back: {back.why}</p> : <p className="quiet">{round.form.about}</p>}
    <ReportForm key={r.version} version={r.version} action={send} save={autosave.bind(null, round.id, org.id)}>{fresh}<Inputs fields={fields} values={r.values} before={r.before} /><p className="quiet">Leave a box empty if nobody counted. Write 0 if the count was zero.</p>
      <label>Anything the Shepherd should know?<small id="note">Never write names, phone numbers or anything about one person. This note is never public.</small><textarea name="note" maxLength={500} rows={3} aria-describedby="note" defaultValue={r.note} /></label></ReportForm>{box}{trail}</Main>;
  const waits = ['submitted', 'validated'].includes(r.status) && atLeast(user, 'shepherd'), asks = waits ? questions(fields, r.values, r.before, others) : [];
  return <Main title={org.name}>{head}
    {asks.length > 0 && <section className="asks"><h2>Look at this first</h2><ul>{asks.map(x => <li key={x}>{x}</li>)}</ul></section>}
    {r.status === 'none' ? <p className="quiet">Nobody has started this report.</p> : <div className="scroll"><table><thead><tr><th>Figure</th><th className="n">{periodName(round.period)}</th>{r.before && <th className="n">Last time</th>}</tr></thead><tbody>{all.map(c => <tr key={c.key}><th>{c.label}</th><td className="n">{r.values[c.key] === undefined ? <span className="quiet">Blank</span> : say(r.values[c.key])}</td>{r.before && <td className="n quiet">{r.before[c.key] === undefined ? 'Blank' : say(r.before[c.key])}</td>}</tr>)}</tbody></table></div>}
    {r.note && <p className="note"><strong>Note:</strong> {r.note}</p>}
    {waits && r.author_id === user.id && <p className="message">You wrote these figures, so someone else has to check them.</p>}
    <div className="actions">{One({ step: 'validate', children: 'The figures are right' })}{One({ step: 'approve', children: 'Approve' })}{Reason({ step: 'return', label: 'Send back', hint: 'What has to change?' })}{Reason({ step: 'correct', label: 'Correct a figure', hint: 'Why do you change it? Someone else has to check it after you.', children: <Inputs fields={fields} values={r.values} /> })}{Reason({ step: 'reopen', label: 'Reopen', hint: 'Why does it have to be reopened?' })}</div>{box}{trail}</Main>;
}
