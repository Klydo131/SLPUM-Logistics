// The pieces that pages share. They only show: rules.mjs decides who may do what, and store.mjs enforces it.
import Link from 'next/link';
import { STATUS, periodName, say } from '../../lib/rules.mjs';

const format = more => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Manila', ...more });
const DAY = format({ year: 'numeric' }), TIME = format({ hour: 'numeric', minute: '2-digit', hour12: true });
export const day = iso => DAY.format(new Date(iso.length === 10 ? iso + 'T04:00:00Z' : iso));
export const time = iso => TIME.format(new Date(iso));
export const many = (n, one, more = one + 's') => say(n) + ' ' + (n === 1 ? one : more);

export const Main = ({ wide, title, children }) => <main id="main" tabIndex={-1} className={wide ? 'wide' : undefined}><title>{title + ' · SLPUM Logistics'}</title>{children}</main>;
export const Chip = ({ status, children }) => <span className={'chip ' + (status ?? '')}>{children ?? STATUS[status]}</span>;
export const Mark = () => <svg className="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 5c9 0 9 11 15 11M3 16h15M3 27c9 0 9-11 15-11" /><path className="gold" d="M18 16h11" /></svg>;
export const Options = ({ list }) => list.map(([value, name]) => <option key={value} value={value}>{name}</option>);
export const PeriodFields = () => <><label>For which period?<small id="period">Write 2026, 2026 Q3, 2026-10 or 2026-10-03.</small><input name="period" aria-describedby="period" autoComplete="off" required /></label><label>Due on<input name="due" type="date" required /></label></>;

// The road every figure takes. It is the same drawing everywhere, so people learn it once.
const ROAD = [['Gathered', ['submitted', 'validated', 'approved']], ['Checked', ['validated', 'approved']], ['Approved', ['approved']]];
export const Road = ({ reports, all }) => <ol className="road">{ROAD.map(([name, states]) => {
  const n = reports.filter(r => states.includes(r.status)).length;
  return <li key={name} className={all && n === all ? 'done' : undefined}><strong>{say(n)}<small> of {say(all)}</small></strong><span>{name}</span><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect className="track" width="100" height="6" /><rect className="fill" width={all ? n / all * 100 : 0} height="6" /></svg></li>;
})}</ol>;

export const finished = r => r.places.length > 0 && r.reports.filter(x => x.status === 'approved').length === r.places.length;
export const Due = ({ r, today }) => r.closed ? <em>Closed</em> : <em className={r.due < today && !finished(r) ? 'late' : undefined}>{finished(r) ? 'Complete, due' : r.due < today ? 'Was due' : 'Due'} {day(r.due)}</em>;
export const RoundRow = ({ r, today }) => <li><Link className="title" href={'/requests/' + r.id}><strong>{r.title}</strong><span>{periodName(r.period)} · asked by {r.from}</span><Due r={r} today={today} /></Link><Road reports={r.reports} all={r.places.length} /></li>;
