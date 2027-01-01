import Link from 'next/link';
import { atLeast, periodName } from '../lib/rules.mjs';
import { redirect } from 'next/navigation';
import { me, store } from '../lib/session.js';
import { namesOf } from './components/goods.jsx';
import { Southern } from './components/Southern.jsx';
import { Due, Main, RoundRow, day, finished, many } from './components/parts.jsx';

export default async function Page() {
  const user = await me(), s = await store();
  if (user?.unready) redirect('/account/second');
  return user ? <Home user={user} rounds={await s.rounds(user)} moves={await s.moves(user)} shares={(await s.shares(user)).filter(x => x.fresh)} answers={await s.unread(user)} record={await s.onTime(user)} today={s.today()} /> : <Front list={await s.published()} />;
}

const STEPS = [['Gather', 'Fill in totals on a phone, or open an Excel file.'], ['Check', 'Unusual figures are pointed out before anyone says yes.'], ['Approve', 'Nobody approves figures they wrote.'], ['Present', 'Show slides live, design them in Open Knots, or download them for PowerPoint.']];
const Front = ({ list }) => <Main title="Reports from the local church to the union"><section className="hero sea"><div className="hero-in"><div className="hero-words"><h1>From the local church to the union, one road for every report.</h1>
  <p>Churches gather totals. Shepherds check them. Admins approve them. Then they are ready to present, in private or in public.</p>
  <p className="row"><Link className="button" href="/signin">Sign in</Link><Link href="/privacy">How privacy is kept</Link></p></div><Southern /></div></section>
    <ol className="steps">{STEPS.map(([name, words]) => <li key={name}><strong>{name}</strong><span>{words}</span></li>)}</ol>
  <section><h2>Shared with the public</h2>{list.length ? <ul className="cards">{list.map(d => <li key={d.token}><Link href={'/p/' + d.token}><small>{d.deck.about}</small><strong>{d.deck.title}</strong><span>{d.deck.place} · {periodName(d.deck.period)}</span><em>{many(d.deck.slides.length, 'figure')}, published {day(d.published)}</em></Link></li>)}</ul> : <p className="quiet">Nothing is published yet.</p>}</section></Main>;

function Home({ user, rounds, moves, shares, answers, record, today }) {
  const open = rounds.filter(r => !r.closed), job = [];
  for (const r of open) for (const o of r.places) {
    const now = r.reports.find(x => x.org_id === o.id), status = now?.status ?? 'none', own = now?.author_id === user.id;
    if (['none', 'draft', 'returned'].includes(status)) { if (user.role === 'gatherer' || (user.level === 'church' && !atLeast(user, 'admin'))) job.push({ r, o, say: status === 'returned' ? 'Correct and send again' : status === 'draft' ? 'Finish and send' : 'Fill in', order: status === 'returned' ? 0 : 1 }); }
    else if (status === 'submitted' && atLeast(user, 'shepherd') && !own) job.push({ r, o, say: 'Check', order: 2 });
    else if (status === 'validated' && atLeast(user, 'admin') && !own) job.push({ r, o, say: 'Approve', order: 0 });
  }
  // Goods wait for the place itself, so a mission is not asked to count for its churches.
  for (const m of moves) {
    const here = end => user.org_id === m[end] || user.role === 'gatherer', step = m.may.includes('settle') ? 'Explain' : m.may.includes('receive') && here('to_id') ? 'Count in' : m.may.includes('send') && here('from_id') ? 'Count and send' : '';
    if (step) job.push({ m, say: step, order: step === 'Explain' ? 0 : 1 });
  }
  const going = open.filter(r => !finished(r));
  job.sort((a, b) => a.order - b.order || (a.r?.due ?? '').localeCompare(b.r?.due ?? ''));
  return <Main title="Home"><div className="sea band"><p>{user.place}</p><h1>{job.length ? many(job.length, 'task') + (job.length === 1 ? ' waits' : ' wait') + ' for you' : 'Nothing waits for you'}</h1>{record.of > 1 && <p>Your reports sent on time: {record.on} of the last {record.of}</p>}</div>
    {job.length ? <><ul className="jobs">{job.slice(0, 12).map(j => j.m ? <li key={'m' + j.m.id}><Link href={'/moves/' + j.m.id}><strong>{namesOf(j.m)}</strong><span>From {j.m.from} to {j.m.to}</span><em>{j.m.title}</em><b>{j.say}</b></Link></li> : <li key={j.r.id + '-' + j.o.id}><Link href={'/requests/' + j.r.id + '/' + j.o.id}><strong>{j.o.name}</strong><span>{j.r.title}, {periodName(j.r.period)}</span><Due r={j.r} today={today} /><b>{j.say}</b></Link></li>)}</ul>{job.length > 12 && <p className="quiet">and {job.length - 12} more, in <Link href="/requests">Reports</Link>.</p>}</>
      : <p className="quiet">{rounds.length ? 'You are up to date.' : atLeast(user, 'admin') ? <>Start by <Link href="/requests/new">asking for a report</Link>.</> : 'A report appears here as soon as an Admin asks for one.'}</p>}
    {answers.length > 0 && <><h2>New messages</h2><ul className="places">{answers.map(x => <li key={x.topic}><Link href={x.href}><strong>{x.title}</strong><span>From {x.who}, about {x.place}</span></Link></li>)}</ul></>}
    {shares.length > 0 && <><h2>New for you</h2><ul className="places">{shares.slice(0, 5).map(x => <li key={x.id}><Link href={'/shared/' + x.id}><strong>{x.title}</strong><span>From {x.who}, {x.place}</span></Link></li>)}</ul>{shares.length > 5 && <p className="quiet">and {shares.length - 5} more, in <Link href="/shared">Shared</Link>.</p>}</>}
    {going.length > 0 && <><h2>How far each report is</h2><ul className="list">{going.slice(0, 6).map(r => <RoundRow key={r.id} r={r} today={today} />)}</ul></>}</Main>;
}
