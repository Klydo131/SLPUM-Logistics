import { notFound } from 'next/navigation';
import { ROLES } from '../../../lib/rules.mjs';
import { store } from '../../../lib/session.js';
import { join } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { Main } from '../../components/parts.jsx';

export default async function Page({ params }) {
  const { token } = await params, person = await (await store()).invited(token);
  if (!person) notFound();
  return <Main title="Welcome"><section className="narrow"><h1>Welcome, {person.name}</h1><p>Your username is <strong>{person.username}</strong>. You are a {ROLES[person.role].name}: {ROLES[person.role].does.toLowerCase()}</p>
    <Form action={join.bind(null, token)} className="stack"><input type="hidden" name="username" value={person.username} autoComplete="username" /><label>Choose a password<small id="rule">12 characters or more. A few words together are easy to remember.</small><input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} aria-describedby="rule" required /></label><button className="button">Start</button></Form></section></Main>;
}
