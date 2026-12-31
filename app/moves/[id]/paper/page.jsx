import Link from 'next/link';
import { say } from '../../../../lib/rules.mjs';
import { member, show } from '../../../../lib/session.js';
import { Main, day } from '../../../components/parts.jsx';
import { Print } from '../../../components/Print.jsx';

export default async function Page({ params }) {
  const user = await member(), { id } = await params, m = await show(s => s.move(user, id));
  return <Main title={'Goods ' + m.id}><p className="crumb"><Link href={'/moves/' + m.id}>Back to these goods</Link></p><p className="noprint"><Print /></p>
    <article className="sheet"><h1>Goods, number {m.id}</h1><dl><dt>From</dt><dd>{m.from}</dd><dt>To</dt><dd>{m.to}</dd><dt>Date</dt><dd>{day(m.at)}</dd>{m.note && <><dt>How it travels</dt><dd>{m.note}</dd></>}</dl>
      <table><thead><tr><th>What</th><th className="n">{m.state === 'planned' ? 'Planned' : 'Sent'}</th><th className="n">Loaded</th><th className="n">Arrived</th></tr></thead><tbody>{m.things.map(t => <tr key={t.key}><th>{t.label}</th><td className="n">{say(m.items[t.key].sent ?? m.items[t.key].planned)}</td><td className="fill" /><td className="fill" /></tr>)}</tbody></table>
      <div className="signs"><p>Signature of who sent it, and date</p><p>Signature of who received it, and date</p></div><p className="quiet">Write both counts into SLPUM Logistics as well. If they differ, that is no shame: write down why.</p></article></Main>;
}
