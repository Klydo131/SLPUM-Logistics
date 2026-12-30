import { periodName } from '../../../lib/rules.mjs';
import { member, show } from '../../../lib/session.js';
import { newDeck } from '../../actions.js';
import { DeckFields } from '../../components/DeckFields.jsx';
import { Form } from '../../components/forms.jsx';
import { Main } from '../../components/parts.jsx';

export default async function Page({ searchParams }) {
  const user = await member('shepherd'), { request } = await searchParams, r = await show(s => s.round(user, request));
  return <Main title="Make a presentation"><h1>Make a presentation</h1><p className="quiet">{r.form.title}, {periodName(r.period)}, for {user.place}. It starts private.</p><Form action={newDeck} className="stack"><input type="hidden" name="request" value={r.id} /><DeckFields form={r.form} place={user.place} places={user.level === 'union'} /><button className="button">Make it</button></Form></Main>;
}
