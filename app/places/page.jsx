import { LEVELS, PARENTS, inside } from '../../lib/rules.mjs';
import { member, store } from '../../lib/session.js';
import { addPlace, changePlace } from '../actions.js';
import { Form } from '../components/forms.jsx';
import { Main, Options, many } from '../components/parts.jsx';

export default async function Page() {
  const user = await member('high'), orgs = await (await store()).orgs(), above = [...orgs.values()].filter(o => !o.closed && o.level !== 'church' && inside(orgs, user.org_id, o.id));
  const Branch = ({ id }) => { const o = orgs.get(id), parts = [...orgs.values()].filter(x => x.parent_id === id);
    return <li className={o.closed ? 'closed' : undefined}><details><summary><strong>{o.name}</strong> <span className="quiet">{LEVELS[o.level]}{o.closed && ', closed'}{parts.length > 0 && ', ' + many(parts.length, 'place') + ' inside'}</span></summary>
      <Form key={o.name + o.closed} action={changePlace.bind(null, id)} className="inline"><label>Name<input name="name" defaultValue={o.name} maxLength={80} required /></label><label className="tick"><input type="checkbox" name="closed" defaultChecked={o.closed} /> Closed</label><button className="button quieter">Save</button></Form></details>{parts.length > 0 && <ul>{parts.map(p => <Branch key={p.id} id={p.id} />)}</ul>}</li>; };
  return <Main title="Places"><h1>Places</h1>{above.length > 0 && <details className="new"><summary>Add a place</summary><Form action={addPlace} className="stack"><label>Name<small id="names">To add many, paste them from a spreadsheet: one name on each line.</small><textarea name="name" rows={4} maxLength={40000} aria-describedby="names" required /></label><label>Kind<select name="level" defaultValue="church"><Options list={Object.keys(PARENTS).map(key => [key, LEVELS[key]])} /></select></label><label>Belongs to<select name="parent" defaultValue={above.find(o => o.level !== 'union')?.id}><Options list={above.map(o => [o.id, o.name])} /></select></label><button className="button">Add</button></Form></details>}
    <ul className="tree"><Branch id={user.org_id} /></ul></Main>;
}
