import { headline, periodName, say } from '../../lib/rules.mjs';
import { Bars, Over } from './charts.jsx';
import { Mark, many } from './parts.jsx';
import { Show } from './Show.jsx';
import { Southern } from './Southern.jsx';

const drawing = s => s.rows.some(x => x.value !== null) ? <Bars rows={s.rows} label={s.label} /> : s.trend.length ? <Over trend={s.trend} label={s.label} /> :
  s.needed != null && s.total !== null ? <Bars rows={[{ name: 'Ready', value: s.total }, { name: 'Needed', value: s.needed }]} label={s.label} /> : null;
const Head = ({ deck }) => <header><span>{deck.place}</span><span>{periodName(deck.period)}</span></header>;
function Slide({ s, deck }) {
  const draw = drawing(s);
  return <section className={'slide' + (draw ? '' : ' alone')} aria-roledescription="slide" aria-label={s.label}><Head deck={deck} />
    <div className="slide-body"><div className="lead"><h2>{s.label}</h2><p className={'big' + (s.total === null ? ' small' : '')}>{s.hidden ? 'Fewer than 5' : s.total === null ? 'Not counted' : say(s.total)}</p>{!s.hidden && <p className="say">{headline(s)}</p>}{s.needed != null && <p className="say quiet">{say(s.needed)} needed</p>}</div>
      {draw && <div className="draw">{draw}</div>}</div>
    <footer><span>{deck.title}</span><span>{s.counted < deck.expected ? 'From ' + say(s.counted) + ' of ' + many(deck.expected, 'place') + ', not the full total' : 'All ' + many(deck.expected, 'place') + ' counted'}</span></footer></section>;
}
export const Slides = ({ deck }) => <div className="slides">{deck.slides.map(s => <Slide key={s.label} s={s} deck={deck} />)}</div>;
export const Presentation = ({ deck, back }) => <Show back={back} count={deck.slides.length + 1}>
  <section className="slide first sea" aria-roledescription="slide" aria-label="Title"><Head deck={deck} /><div className="slide-body"><div className="lead"><Mark /><h1>{deck.title}</h1><p className="say">{deck.about}</p></div><Southern names={false} /></div><footer><span>{deck.approved < deck.expected ? say(deck.approved) + ' of ' + many(deck.expected, 'report') + ' approved so far' : 'Every report is approved'}</span></footer></section>
  {deck.slides.map(s => <Slide key={s.label} s={s} deck={deck} />)}</Show>;
