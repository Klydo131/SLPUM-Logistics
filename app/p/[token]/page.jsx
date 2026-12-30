import { show } from '../../../lib/session.js';
import { Main } from '../../components/parts.jsx';
import { Presentation } from '../../components/slides.jsx';

export default async function Page({ params }) {
  const { token } = await params, { deck } = await show(s => s.shared(token));
  return <Main title={deck.title} wide><Presentation deck={deck} back="/" /></Main>;
}
