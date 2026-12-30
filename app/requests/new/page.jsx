import Link from 'next/link';
import { KINDS, TEMPLATES } from '../../../lib/rules.mjs';
import { member } from '../../../lib/session.js';
import { ask } from '../../actions.js';
import { Form } from '../../components/forms.jsx';
import { Main, Options, PeriodFields, many } from '../../components/parts.jsx';

export default async function Page({ searchParams }) {
  await member('admin');
  const { from } = await searchParams, t = Object.hasOwn(TEMPLATES, from ?? '') ? TEMPLATES[from] : null;
  if (!t && from !== 'own') return <Main title="Ask for a report"><h1>Ask for a report</h1><p>Start from a ready list. You can change every line of it.</p><ul className="cards">{Object.entries(TEMPLATES).map(([key, x]) => <li key={key}><Link href={'/requests/new?from=' + key}><strong>{x.title}</strong><span>{x.about}</span><em>{many(x.fields.length, 'figure')}</em></Link></li>)}<li><Link href="/requests/new?from=own"><strong>Your own list</strong><span>Start with an empty list.</span></Link></li></ul></Main>;
  const rows = [...(t?.fields ?? []), ...Array(t ? 3 : 8).fill(['', 'people'])];
  return <Main title="Ask for a report"><h1>{t ? t.title : 'Your own list'}</h1><Form action={ask} className="stack">
    <label>Title<input name="title" defaultValue={t?.title} maxLength={80} required /></label><label>What it is for<input name="about" defaultValue={t?.about} maxLength={500} /></label>
    <fieldset><legend>Who fills it in?</legend><label className="tick"><input type="radio" name="level" value="church" defaultChecked /> Each church</label><label className="tick"><input type="radio" name="level" value="mission" /> Each mission and conference</label></fieldset>
    <PeriodFields />
    <fieldset><legend>What to count</legend><p className="quiet">Ask for totals, never about one person. People: counts of 1 to 4 are hidden from the public. Money is never public.</p>
      <ol className="fields">{rows.map(([label, kind, need], i) => <li key={i}><input name={'label' + i} defaultValue={label} maxLength={60} aria-label={'Figure ' + (i + 1)} placeholder={label ? '' : 'Another figure'} /><select name={'kind' + i} defaultValue={kind} aria-label={'What figure ' + (i + 1) + ' counts'}><Options list={Object.entries(KINDS)} /></select><label className="tick"><input type="checkbox" name={'need' + i} defaultChecked={need} /> Also ask how many are needed <small>(things only)</small></label></li>)}</ol></fieldset>
    <button className="button">Send this request</button></Form></Main>;
}
