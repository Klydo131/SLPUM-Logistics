import { member, show } from '../../lib/session.js';
import { Main, time } from '../components/parts.jsx';

export default async function Page() {
  const user = await member('high'), list = await show(s => s.log(user));
  return <Main title="Activity"><h1>Activity</h1><p className="quiet">Accounts, places, requests and publishing. What happened to a report is on the page of that report. Nobody can change or delete these lines in the app.</p>
    <ol className="trail">{list.map(l => <li key={l.id}>{l.about && <strong>{l.about} </strong>}{l.what} <span className="quiet">by {l.who ?? 'the server'}</span> <time dateTime={l.at}>{time(l.at)}</time></li>)}</ol></Main>;
}
