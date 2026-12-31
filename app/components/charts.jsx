// Charts as SVG. Every bar has its value written beside it, so nothing is said by length or color alone.
import { periodName, say } from '../../lib/rules.mjs';

const top = values => Math.max(1, ...values);
const cut = (text, most) => text.length > most ? text.slice(0, most - 1).trimEnd() + '…' : text;
const words = r => (r.hidden ? 'hidden' : r.value === null ? 'no report' : say(r.value)) + (r.needed != null ? ' of ' + say(r.needed) + ' needed' : '');

// One bar for each place, the largest first. Past "most", the rest are counted in words and stay in the table.
export function Bars({ rows, most = 8, label }) {
  const list = [...rows].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)), shown = list.slice(0, most), left = list.length - shown.length;
  const max = top(shown.flatMap(r => [r.value ?? 0, r.needed ?? 0])), step = 46, from = 340, room = 240;
  return <><svg className="chart" viewBox={`0 0 750 ${shown.length * step + (left ? 30 : 0)}`} role="img" aria-label={label + ': ' + shown.map(r => r.name + ' ' + words(r)).join(', ')}>
    {shown.map((r, i) => {
      const y = i * step + 11, w = r.value ? Math.max(4, r.value / max * room) : 0, need = r.needed != null ? from + r.needed / max * room : null;
      return <g key={r.name}><title>{r.name + ': ' + words(r)}</title>
        <text className="name" x={from - 14} y={y + 17} textAnchor="end">{cut(r.name, 32)}</text>
        {w > 0 && <path className="bar" d={`M${from} ${y}h${w - 4}a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h${4 - w}z`} />}
        {need !== null && <rect className="need" x={need - 1.5} y={y - 5} width="3" height="32" />}
        <text className={r.value === null ? 'quiet' : 'value'} x={Math.max(from + w, need ?? 0) + 10} y={y + 17}>{r.hidden ? 'Hidden' : r.value === null ? 'No report' : say(r.value) + (r.needed != null ? ' of ' + say(r.needed) : '')}</text></g>;
    })}
    {left > 0 && <text className="quiet" x={from} y={shown.length * step + 20}>and {left} more</text>}
  </svg>{shown.some(r => r.needed != null) && <p className="key"><svg viewBox="0 0 12 12" aria-hidden="true"><rect className="need" x="5" y="0" width="3" height="12" /></svg> The upright line is what is needed.</p>}</>;
}

// The same figure over the last periods. A pale column means that not every report was in.
const whenOf = p => p.name ?? periodName(p.period);
export function Over({ trend, label }) {
  const max = top(trend.map(p => p.value ?? 0)), slot = 110, high = 170, wide = trend.length * slot;
  return <><svg className="chart over" viewBox={`0 0 ${wide} ${high + 66}`} role="img" aria-label={label + ': ' + trend.map(p => whenOf(p) + ' ' + (p.hidden ? 'hidden' : p.value ?? 'no report') + (p.full ? '' : ', not every report is in')).join(', ')}>
    {trend.map((p, i) => {
      const x = i * slot + slot / 2, t = p.value ? Math.max(4, p.value / max * high) : 0, y = high + 26 - t;
      return <g key={whenOf(p)}><title>{whenOf(p) + ': ' + (p.hidden ? 'hidden' : p.value === null ? 'no report' : say(p.value))}</title>
        {t > 0 && <path className={p.full ? 'bar' : 'bar part'} d={`M${x - 12} ${high + 26}v${4 - t}a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v${t - 4}z`} />}
        <text className={p.value === null ? 'quiet' : 'value'} x={x} y={y - 9} textAnchor="middle">{p.hidden ? 'Hidden' : p.value === null ? 'None' : say(p.value)}</text>
        <text className="name" x={x} y={high + 50} textAnchor="middle">{p.name ? cut(p.name, 12) : shortPeriod(p.period)}</text></g>;
    })}
    <rect className="track" x="0" y={high + 26} width={wide} height="1" />
  </svg>{trend.some(p => !p.full) && <p className="key">Pale: not every report was in.</p>}</>;
}
const shortPeriod = p => /^\d{4}-/.test(p) ? periodName(p).replace(/([A-Z][a-z]{2})[a-z]*/, '$1') : p;
