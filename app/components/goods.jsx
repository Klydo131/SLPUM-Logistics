import Link from 'next/link';
import { MOVES } from '../../lib/goods.mjs';
import { say } from '../../lib/rules.mjs';
import { Chip, day } from './parts.jsx';

const LOOK = { planned: 'submitted', sent: 'validated', received: 'approved', settled: 'approved', differs: 'returned', cancelled: 'none' };
export const State = ({ of }) => <Chip status={LOOK[of]}>{MOVES[of]}</Chip>;
const count = n => n.received !== undefined && n.received !== n.sent ? say(n.received) + ' of ' + say(n.sent) : say(n.sent ?? n.planned);
export const namesOf = m => m.things.map(t => t.label + ' ' + count(m.items[t.key])).join(', ');
export const MoveList = ({ list }) => <ul className="places">{list.map(m => <li key={m.id}><Link href={'/moves/' + m.id}><strong>{namesOf(m)}</strong><span>From {m.from} to {m.to}, {day(m.at)}</span><State of={m.state} /></Link></li>)}</ul>;
