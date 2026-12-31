import Link from 'next/link';
import { ROLES } from '../../lib/rules.mjs';
import { member } from '../../lib/session.js';
import { changePassword, rename } from '../actions.js';
import { Form } from '../components/forms.jsx';
import { Main } from '../components/parts.jsx';

export default async function Page() {
  const user = await member();
  return <Main title="Your account"><section className="narrow"><h1>Your account</h1><p><strong>{ROLES[user.role].name}</strong> for {user.place}. {ROLES[user.role].does}</p>
    <Form action={rename} className="stack"><label>Name others see<small id="shown">A position is enough, such as Clerk of Example Church.</small><input name="name" defaultValue={user.name} maxLength={60} aria-describedby="shown" required /></label><button className="button quieter">Save</button></Form>
    <h2>Second step when signing in</h2><p>{user.practice ? 'The practice accounts are shared, so they have none.' : user.second ? 'It is on. Your password alone opens nothing.' : 'It is off. Whoever learns your password can sign in as you.'}</p>{!user.practice && <p><Link className="button quieter" href="/account/second">{user.second ? 'Move it to another phone' : 'Turn it on'}</Link></p>}
    <h2>Change your password</h2><Form action={changePassword} className="stack"><input type="hidden" name="username" value={user.username} autoComplete="username" /><label>Current password<input name="old" type="password" autoComplete="current-password" required /></label><label>New password<small id="rule">12 characters or more.</small><input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} aria-describedby="rule" required /></label><button className="button quieter">Change and sign out everywhere else</button></Form></section></Main>;
}
