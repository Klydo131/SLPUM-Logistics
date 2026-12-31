import Link from 'next/link';
import { needsSecond } from '../../../lib/rules.mjs';
import { member } from '../../../lib/session.js';
import { endSecond } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { Main } from '../../components/parts.jsx';
import { SetSecond } from '../../components/Second.jsx';

export default async function Page() {
  const user = await member('gatherer', true);
  return <Main title="Second step"><section className="narrow">{!user.unready && <p className="crumb"><Link href="/account">Your account</Link></p>}<h1>Second step when signing in</h1>
    {user.practice ? <p>The practice accounts are shared, so they have none. To try it, let an Admin add a new account and open its sign-in link.</p> : <>
      <p>After your password, you write 6 numbers from an app on your phone. Someone who learns your password still cannot get in.</p>{user.unready && <p>As an Admin you can open accounts and publish figures, so you need it before you go on. It takes about three minutes.</p>}
      <noscript><p className="message">This page needs JavaScript.</p></noscript><SetSecond username={user.username} moving={user.second} />
      {user.second && !needsSecond(user.role) && <section className="tools"><details><summary>Turn it off</summary><Form action={endSecond} className="stack"><label>Password<input name="password" type="password" autoComplete="current-password" required /></label><label>Code from your app, or a backup code<input name="code" autoComplete="one-time-code" maxLength={40} required /></label><button className="button quieter">Turn it off</button></Form></details></section>}</>}</section></Main>;
}
