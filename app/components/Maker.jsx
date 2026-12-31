'use client';
// Builds a shared page: tables that are typed, pasted or opened, and words between them. Nothing leaves the device before Send.
import { useEffect, useRef, useState } from 'react';
import { LOOKS, MOST, fromCells, overTime, partsOf } from '../../lib/share.mjs';
import { share } from '../actions.js';
import { Form } from './forms.jsx';
import { Part } from './Shared.jsx';
import { readTable } from './tools.jsx';

let next = 0;
const row = heads => ['', ...heads.map(() => '')];
const blank = () => ({ id: ++next, kind: 'figures', title: '', look: 'bars', first: 'Place', heads: ['Number'], rows: [row([0]), row([0]), row([0])] });
const open = p => p.kind === 'words' ? { id: ++next, ...p } : { id: ++next, ...p, rows: p.rows.map(r => r.map(v => v === null ? '' : String(v))) };
const bare = ({ id, picked, ...p }) => p;

function Table({ p, set }) {
  const [said, setSaid] = useState(null), box = useRef(null);
  const take = cells => {
    try { const { left, look, ...t } = fromCells(cells); set({ ...t, rows: t.rows.length < 3 ? [...t.rows, row(t.heads)] : t.rows, ...(!p.picked && { look }) }); setSaid({ ok: t.rows.length + (t.rows.length === 1 ? ' row is' : ' rows are') + ' in.' + (left.length ? ' Left out: ' + left.join(', ') + '.' : '') }); }
    catch (e) { setSaid({ bad: e.message }); }
  };
  const paste = async event => {
    const text = event.clipboardData.getData('text/plain').replace(/\s+$/, '');
    if (!/[\t\n]/.test(text)) return;
    event.preventDefault(); const { parseDelimited } = await import('../../lib/knots-tables.mjs'); take(parseDelimited(text));
  };
  const file = async event => { const f = event.target.files[0]; event.target.value = ''; if (f) try { const t = await readTable(f); take([t.columns, ...t.rows]); } catch (e) { setSaid({ bad: e.message }); } };
  const cell = (r, c, v) => { const rows = p.rows.map((x, i) => i === r ? x.map((y, j) => j === c ? v : y) : x); set({ rows, ...(!p.picked && c === 0 && { look: overTime(rows.filter(x => x[0].trim())) ? 'time' : 'bars' }) }); };
  const more = () => { set({ rows: [...p.rows, row(p.heads)] }); setTimeout(() => box.current?.querySelector('tbody tr:last-child input')?.focus()); };
  const down = event => { if (event.key !== 'Enter') return; event.preventDefault(); const at = event.target.closest('td, th'), below = at.parentElement.nextElementSibling?.children[at.cellIndex]?.querySelector('input'); below ? below.focus() : at.closest('tbody') ? p.rows.length < MOST.rows && more() : box.current.querySelector('tbody input')?.focus(); };
  return <><label>What do these figures show?<input value={p.title} onChange={e => set({ title: e.target.value })} maxLength={80} placeholder="Food packs we gave out" autoComplete="off" /></label>
    <div><p className="tip"><strong>Type below, or copy a table in Excel or Google Sheets and paste it into any box.</strong></p>
      <div className="scroll grid" ref={box} onPaste={paste} onKeyDown={down}><table><thead><tr><th><input aria-label="Heading of the names" value={p.first} onChange={e => set({ first: e.target.value })} maxLength={40} /></th>{p.heads.map((h, i) => <th key={i}><input aria-label={'Heading of number ' + (i + 1)} value={h} onChange={e => set({ heads: p.heads.map((x, j) => j === i ? e.target.value : x) })} maxLength={40} /></th>)}</tr></thead>
        <tbody>{p.rows.map((r, i) => <tr key={i}>{r.map((v, c) => c ? <td key={c}><input aria-label={(p.heads[c - 1] || 'Number') + ', row ' + (i + 1)} value={v} onChange={e => cell(i, c, e.target.value)} inputMode="decimal" autoComplete="off" /></td> : <th key={c}><input aria-label={(p.first || 'Name') + ', row ' + (i + 1)} value={v} onChange={e => cell(i, c, e.target.value)} maxLength={60} autoComplete="off" /></th>)}</tr>)}</tbody></table></div>
      <p className="row">{p.rows.length < MOST.rows && <button type="button" className="plain" onClick={more}>Add a row</button>}{p.heads.length < MOST.heads && <button type="button" className="plain" onClick={() => set({ heads: [...p.heads, ''], rows: p.rows.map(r => [...r, '']) })}>Add a column</button>}{p.heads.length > 1 && <button type="button" className="plain" onClick={() => set({ heads: p.heads.slice(0, -1), rows: p.rows.map(r => r.slice(0, -1)) })}>Remove the last column</button>}<label className="opens"><span>Open an Excel file</span><input type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={file} /></label></p>
      <div role="status">{said && <p className={said.bad ? 'message bad' : 'quiet'}>{said.bad ?? said.ok}</p>}</div></div>
    <fieldset className="looks"><legend>How should it look?</legend>{Object.entries(LOOKS).map(([key, name]) => <label key={key}><input type="radio" name={'look' + p.id} checked={p.look === key} onChange={() => set({ look: key, picked: true })} />{name}</label>)}</fieldset></>;
}
function Preview({ p }) {
  let part, wrong; try { [part] = partsOf([bare(p)]); } catch (e) { wrong = e.message; }
  return part ? <Part p={part} /> : <p className="quiet">{p.kind === 'words' && !p.text.trim() ? 'Your words appear here.' : wrong}</p>;
}

export function Maker({ start, title = '', places }) {
  const [parts, setParts] = useState(() => start?.length ? start.map(open) : [blank()]), changed = useRef(false), end = useRef(null);
  const change = next => { changed.current = true; setParts(next); };
  const set = (id, more) => change(list => list.map(p => p.id === id ? { ...p, ...more } : p));
  const swap = (i, j) => change(list => { const out = [...list]; [out[i], out[j]] = [out[j], out[i]]; return out; });
  const add = p => { change(list => [...list, p]); setTimeout(() => end.current?.previousElementSibling?.querySelector('input, textarea')?.focus()); };
  useEffect(() => { const leaving = e => { if (changed.current) e.preventDefault(); }; addEventListener('beforeunload', leaving); return () => removeEventListener('beforeunload', leaving); }, []);
  return <Form action={share} className="maker">
    <section><h2>1. Make the page</h2><label>Title<input name="title" defaultValue={title} maxLength={80} autoComplete="off" required /></label>
      {parts.map((p, i) => <article className="making" key={p.id} aria-label={'Part ' + (i + 1)}><div className="edit">
        {p.kind === 'words' ? <label>Your words<small>Such as what happened, or what you ask for.</small><textarea rows={4} maxLength={500} value={p.text} onChange={e => set(p.id, { text: e.target.value })} /></label> : <Table p={p} set={more => set(p.id, more)} />}
        {parts.length > 1 && <p className="row">{i > 0 && <button type="button" className="plain" onClick={() => swap(i, i - 1)}>Move up</button>}{i < parts.length - 1 && <button type="button" className="plain" onClick={() => swap(i, i + 1)}>Move down</button>}<button type="button" className="plain" onClick={() => change(list => list.filter(x => x.id !== p.id))}>Remove this part</button></p>}</div>
        <div className="seen"><p className="quiet">What the others see</p><Preview p={p} /></div></article>)}
      {parts.length < MOST.parts && <p className="row" ref={end}><button type="button" className="button quieter" onClick={() => add({ id: ++next, kind: 'words', text: '' })}>Add words</button><button type="button" className="button quieter" onClick={() => add(blank())}>Add another table</button></p>}</section>
    <section><h2>2. Choose who gets it</h2><p className="quiet">Everyone with an account in these places can read it, and nobody else in the app.</p><div className="to">{places.map(o => <label className="tick" key={o.id}><input type="checkbox" name="to" value={o.id} />{o.name}</label>)}</div></section>
    <section><h2>3. Send it</h2><label className="tick"><input type="checkbox" name="sure" required />It holds no names of members and nothing about single people.</label>
      <input type="hidden" name="parts" value={JSON.stringify(parts.map(bare))} /><p><button className="button">Send this page</button></p></section></Form>;
}
