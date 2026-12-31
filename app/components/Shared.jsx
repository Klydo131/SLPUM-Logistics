// What stands on a shared page. The maker shows the same pieces while someone builds, so what they see is what the others get.
import { say } from '../../lib/rules.mjs';
import { sentence } from '../../lib/share.mjs';
import { Bars, Over } from './charts.jsx';

const Table = ({ p }) => <div className="scroll" tabIndex={0} role="region" aria-label={p.title}><table><thead><tr><th>{p.first}</th>{p.heads.map((h, i) => <th className="n" key={i}>{h}</th>)}</tr></thead><tbody>{p.rows.map(r => <tr key={r[0]}><th>{r[0]}</th>{r.slice(1).map((v, i) => <td className="n" key={i}>{v === null ? <span className="quiet">Blank</span> : say(v)}</td>)}</tr>)}</tbody></table></div>;
function Drawing({ p, n }) {
  const list = p.rows.map(r => ({ name: r[0], value: r[n + 1] })).filter(r => r.value !== null), label = p.title + ', ' + p.heads[n];
  if (!list.length) return null;
  if (p.look === 'big') return <ul className="bigs">{list.slice(0, 8).map(r => <li key={r.name}><strong>{say(r.value)}</strong><span>{r.name}</span></li>)}</ul>;
  if (p.look === 'time') return <><div className="scroll"><Over trend={list.slice(-10).map(r => ({ ...r, full: true }))} label={label} /></div>{list.length > 10 && <p className="key">The last 10 of {list.length}.</p>}</>;
  return <Bars rows={list} most={10} label={label} />;
}
export const Part = ({ p, children }) => p.kind === 'words' ? <section className="part words">{p.text.split(/\n+/).map((t, i) => <p key={i}>{t}</p>)}</section> : <section className="part"><h2>{p.title}</h2>
  {p.look === 'table' ? <Table p={p} /> : <>{p.heads.map((h, n) => <div key={n} className="drawn">{p.heads.length > 1 && <h3>{h}</h3>}{sentence(p, n) && <p className="lead-in">{sentence(p, n)}</p>}<Drawing p={p} n={n} />{p.look !== 'big' && p.heads.length === 1 && !/^number$/i.test(h) && <p className="key">{h}</p>}</div>)}<details><summary>Show as a table</summary><Table p={p} /></details></>}{children}</section>;
