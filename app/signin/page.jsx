import { redirect } from 'next/navigation';
import { ROLES } from '../../lib/rules.mjs';
import { app, me } from '../../lib/session.js';
import { signIn } from '../actions.js';
import { Form, SecondStep } from '../components/forms.jsx';
import { Main } from '../components/parts.jsx';
import { Southern } from '../components/Southern.jsx';

export default async function Page() {
  if (await me()) redirect('/');
  const { accounts } = await app();
  return <Main title="Sign in"><div className="split"><section className="narrow"><h1>Sign in</h1>
    <Form action={signIn} className="stack"><label>Username<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label><SecondStep /><button className="button">Sign in</button></Form>
    <p className="quiet">No account, or no password any more? Ask the Admin of your church or mission for a sign-in link.</p>
    {accounts && <><h2>Try each account</h2><ul className="try">{accounts.map(a => <li key={a.username}><Form action={signIn}><input type="hidden" name="username" value={a.username} /><input type="hidden" name="password" value={a.password} /><button><strong>{ROLES[a.role].name}</strong><span>{a.place}</span><small>{ROLES[a.role].does}</small></button></Form></li>)}</ul></>}</section><div className="sea side"><Southern /></div></div></Main>;
}
