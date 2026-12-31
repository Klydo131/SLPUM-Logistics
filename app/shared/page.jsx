import Link from 'next/link';
import { member, store } from '../../lib/session.js';
import { Chip, Main, day } from '../components/parts.jsx';

const Row = ({ x, children }) => <li><Link href={'/shared/' + x.id}><strong>{x.title}</strong>{children}</Link></li>;
export default async function Page() {
  const user = await member(), list = await (await store()).shares(user), got = list.filter(x => !x.mine), sent = list.filter(x => x.mine);
  return <Main title="Shared"><div className="head"><div><h1>Shared</h1><p className="quiet">Pages with figures and words, sent from one place to another.</p></div><Link className="button" href="/shared/new">Make a page</Link></div>
    <section><h2>For you</h2>{got.length ? <ul className="places">{got.map(x => <Row key={x.id} x={x}><span>From {x.who}, {x.place}, {day(x.at)}</span>{x.fresh && <Chip status="submitted">New</Chip>}</Row>)}</ul> : <p className="quiet">Nothing was sent to {user.place} yet.</p>}</section>
    {sent.length > 0 && <section><h2>Sent by you</h2><ul className="places">{sent.map(x => <Row key={x.id} x={x}><span>To {x.to.length > 3 ? x.to.length + ' places' : x.to.join(', ')}, {day(x.at)}</span></Row>)}</ul></section>}</Main>;
}
