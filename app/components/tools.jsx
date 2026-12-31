'use client';
// Files in and out: Excel and CSV through the reader of Open Knots, PowerPoint, and the way into Open Knots itself.
import { useState, useTransition } from 'react';
import { itemsOf, review } from '../../lib/beam.mjs';
import { columns, say } from '../../lib/rules.mjs';
import { saveCheck, sendMany } from '../actions.js';
import { Form } from './forms.jsx';

let library;
const office = () => library ??= new Promise((done, fail) => { document.head.append(Object.assign(document.createElement('script'), { src: '/powerpoint.js', onload: done, onerror: () => { library = null; fail(new Error('A part of the app did not load. Check the connection and try again.')); } })); });
export async function readTable(file) {
  const { headingRow, makeTable, parseDelimited, readWorkbook } = await import('../../lib/knots-tables.mjs');
  if (file.size > 5e6) throw new Error('A file can be 5 MB at most.');
  if (/\.xlsx$/i.test(file.name)) { await office(); return (await readWorkbook(await file.arrayBuffer()))[0]; }
  if (!/\.(csv|tsv|txt)$/i.test(file.name)) throw new Error('Open an Excel (.xlsx) or CSV file.');
  let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); } catch { throw new Error('Save this file as “CSV UTF-8” and open it again.'); }
  return fromText(text, { headingRow, makeTable, parseDelimited });
}
const fromText = (text, { headingRow, makeTable, parseDelimited }) => { const grid = parseDelimited(text); return makeTable('List', grid.slice(headingRow(grid))); };

export function Download({ deck }) {
  const [words, setWords] = useState('');
  const make = async () => {
    setWords('Making the file…');
    try { await office(); const { makeDeck } = await import('./makeDeck.mjs'); await makeDeck(deck); setWords('Look in your downloads.'); }
    catch { setWords('The file could not be made. Try again, or print this page.'); }
  };
  return <><button className="plain" id="powerpoint" onClick={make}>Download for PowerPoint</button><span id="made" role="status">{words}</span></>;
}

export function ToKnots({ href, name }) {
  const [words, setWords] = useState('');
  const open = async () => {
    setWords('Opening…');
    try {
      const answer = await fetch(href);
      if (!answer.ok) throw new Error();
      sessionStorage.setItem('slpum-figures', JSON.stringify({ name: name + '.csv', text: await answer.text() }));
      location.href = '/studio.html';
    } catch { setWords('The figures could not be opened. Try again.'); }
  };
  return <><button className="button quieter" onClick={open}>Design slides in Open Knots</button><span role="status">{words}</span></>;
}

export function ImportFile({ id, fields, places, period }) {
  const [look, setLook] = useState(null), [error, setError] = useState(''), [busy, begin] = useTransition();
  const read = async event => {
    const file = event.target.files[0]; event.target.value = ''; setError(''); setLook(null);
    if (file) try { setLook({ file: file.name, ...review(await readTable(file), fields, places, period) }); } catch (e) { setError(e.message); }
  };
  const send = () => begin(async () => { const answer = await sendMany(id, look.ready.map(({ org, version, values }) => ({ org, version, values }))); if (answer?.error) setError(answer.error); });
  const stopped = look?.rows.filter(r => r.stop?.length), skipped = look?.rows.filter(r => r.skip);
  return <><label className="file">Open an Excel or CSV file<small>It is read on this device. Nothing is sent until you press Send.</small><input type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={read} /></label>
    {error && <p className="message bad" role="alert">{error}</p>}
    {look && <section aria-live="polite"><h2>{look.ready.length ? say(look.ready.length) + (look.ready.length === 1 ? ' report is' : ' reports are') + ' ready' : 'No report is ready'}</h2>
      <p className="quiet">From {look.file}. {look.missing.length > 0 && <>Not in this file: {look.missing.join(', ')}. </>}{look.unread.length > 0 && <>Not used: {look.unread.join(', ')}.</>}</p>
      {stopped.length > 0 && <div className="asks"><h3>Put right in the file, or leave out</h3><ul>{stopped.map(r => <li key={r.line}>Row {r.line}{r.name && ', ' + r.name}: {r.stop.join('. ')}</li>)}</ul></div>}
      {skipped.length > 0 && <details><summary>{say(skipped.length)} left out</summary><ul className="plainlist">{skipped.map(r => <li key={r.line}>Row {r.line}{r.name && ', ' + r.name}: {r.skip}</li>)}</ul></details>}
      {look.ready.length > 0 && <><div className="scroll" tabIndex={0} role="region" aria-label="What will be sent"><table><thead><tr><th>Place</th>{look.found.map(c => <th className="n" key={c.key}>{c.label}</th>)}</tr></thead>
        <tbody>{look.ready.map(r => <tr key={r.org}><th>{r.name}</th>{look.found.map(c => <td className="n" key={c.key}>{r.values[c.key] === undefined ? <span className="quiet">Blank</span> : say(r.values[c.key])}</td>)}</tr>)}</tbody></table></div>
        <p>You are written down as the one who gave these figures, so someone else has to check them.</p>
        <button className="button" onClick={send} disabled={busy}>Send {say(look.ready.length)} for checking</button></>}</section>}</>;
}

const Pick = ({ label, value, set, list }) => <label>{label}<select value={value} onChange={e => set(Number(e.target.value))}>{list.map((c, i) => <option key={c} value={i}>{c}</option>)}</select></label>;
export function NewCheck({ id, fields }) {
  const [table, setTable] = useState(null), [who, setWho] = useState(0), [amount, setAmount] = useState(1), [error, setError] = useState('');
  const take = async work => {
    setError(''); setTable(null);
    try {
      const t = await work();
      if (t.columns.length < 2) throw new Error('The list needs two columns: a name and an amount.');
      const numbers = t.columns.map((_, i) => t.rows.filter(r => typeof r[i] === 'number').length), best = numbers.indexOf(Math.max(...numbers));
      setTable(t); setAmount(best); setWho(t.columns.findIndex((_, i) => i !== best && !numbers[i]) === -1 ? (best ? 0 : 1) : t.columns.findIndex((_, i) => i !== best && !numbers[i]));
    } catch (e) { setError(e.message); }
  };
  const rows = table?.rows.filter(r => r[who] !== null || r[amount] !== null).map(r => [String(r[who] ?? ''), r[amount]]) ?? [];
  let wrong = ''; if (table) try { itemsOf(rows); } catch (e) { wrong = e.message; }
  return <Form action={saveCheck.bind(null, id)} className="stack">
    <label>Figure from the approved reports<select name="key">{columns(fields).map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
    <label>What is the second list?<small id="second">Such as: What the warehouse gave out.</small><input name="title" maxLength={80} aria-describedby="second" autoComplete="off" required /></label>
    <label className="file">Open the second list<small>An Excel or CSV file with a name and an amount in each row. Totals only, never people.</small><input type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={e => { const f = e.target.files[0]; if (f) take(() => readTable(f)); }} /></label>
    <label>Or paste it here<small id="paste">Copy the cells in Excel or Google Sheets, with the headings.</small><textarea rows={4} aria-describedby="paste" onChange={e => { const text = e.target.value; if (text.trim()) take(async () => fromText(text, await import('../../lib/knots-tables.mjs'))); }} /></label>
    {error && <p className="message bad" role="alert">{error}</p>}
    {table && <><div className="figures"><Pick label="Names are in" value={who} set={setWho} list={table.columns} /><Pick label="Amounts are in" value={amount} set={setAmount} list={table.columns} /></div>
      {wrong ? <p className="message bad" role="alert">{wrong}</p> : <p className="quiet">{say(rows.length)} rows. The first: {rows.slice(0, 3).map(r => r[0] + ' ' + (r[1] ?? 'blank')).join(', ')}.</p>}</>}
    <input type="hidden" name="items" value={wrong || !table ? '' : JSON.stringify(rows)} />
    <label>Difference that does not matter<small id="allow">0 means that every difference counts.</small><input name="allow" inputMode="numeric" pattern="[0-9]{0,9}" defaultValue="0" aria-describedby="allow" /></label>
    <button className="button">Check the two lists</button></Form>;
}
