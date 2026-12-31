import { ROLES, inside, mayGrant } from '../../lib/rules.mjs';
import { member, show } from '../../lib/session.js';
import { addPerson, newLink, removePerson, restore, setRole, suspend } from '../actions.js';
import { Form } from '../components/forms.jsx';
import { Chip, Main, Options } from '../components/parts.jsx';

export default async function Page() {
  const user = await member('admin'), { list, orgs } = await show(async s => ({ list: await s.people(user), orgs: await s.orgs() }));
  const roles = org => Object.entries(ROLES).filter(([key]) => mayGrant(orgs, user, key, org));
  return <Main title="People"><h1>People</h1>
    <details className="new"><summary>Add someone</summary><Form action={addPerson} className="stack">
      <label>Name to show<small id="shown">A position is enough, such as Clerk of Example Church.</small><input name="name" maxLength={60} aria-describedby="shown" autoComplete="off" required /></label>
      <label>Username<small id="uname">3 to 40 letters, numbers, dots or dashes. No email address or phone number.</small><input name="username" pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,39}" aria-describedby="uname" autoCapitalize="none" autoComplete="off" required /></label>
      <label>Account<select name="role" defaultValue="gatherer"><Options list={roles(user.org_id).map(([key, x]) => [key, x.name + ': ' + x.does])} /></select></label>
      <label>Place<small id="where">They see this place and everything inside it.</small><select name="org" aria-describedby="where" defaultValue={user.org_id}><Options list={[...orgs.values()].filter(o => !o.closed && inside(orgs, user.org_id, o.id)).map(o => [o.id, o.name])} /></select></label><button className="button">Add and make a sign-in link</button></Form></details>
    <ul className="people">{list.map(u => <li key={u.id}><div><strong>{u.name}</strong><span>{u.username} · {u.place}</span></div><Chip>{ROLES[u.role].name}</Chip>{u.state === 'active' && !u.second && <Chip status="none">No second step</Chip>}{u.state !== 'active' && <Chip status={u.state}>{u.state === 'invited' ? 'Has not signed in' : 'Suspended'}</Chip>}
      {u.mine && <details><summary>Manage</summary><div className="manage">
        {u.state === 'suspended' ? <Form action={restore.bind(null, u.id)}><button className="button quieter">Restore the account</button></Form> : <>
          <Form key={u.role} action={setRole.bind(null, u.id)} className="inline"><label>Account<select name="role" defaultValue={u.role}><Options list={roles(u.org_id).map(([key, x]) => [key, x.name])} /></select></label><button className="button quieter">Change</button></Form>
          <Form action={newLink.bind(null, u.id)}><button className="button quieter">Make a new sign-in link</button> <small>The old password and the second step stop working. Be sure that it is really them who ask.</small></Form>
          <Form action={suspend.bind(null, u.id)} className="inline"><label>Reason to suspend<input name="why" maxLength={500} required /></label><button className="button quieter">Suspend</button></Form></>}
        <Form action={removePerson.bind(null, u.id)} className="inline"><label className="tick"><input type="checkbox" required /> Erase the name and username for good. Their reports stay.</label><button className="button quieter">Remove</button></Form></div></details>}</li>)}</ul></Main>;
}
