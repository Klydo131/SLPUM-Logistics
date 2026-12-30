import { member, show } from '../../../../lib/session.js';
import { Main } from '../../../components/parts.jsx';
import { Presentation } from '../../../components/slides.jsx';

export default async function Page({ params }) {
  const user = await member(), { id } = await params, deck = await show(async s => s.figures(await s.deck(user, id)));
  return <Main title={deck.title} wide><Presentation deck={deck} back={'/presentations/' + id} /></Main>;
}
