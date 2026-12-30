// Charts as SVG. Every bar has its value written beside it, so nothing is said by length or color alone.
import { h } from './html.mjs';
import { periodName, say } from './rules.mjs';

const top = values => Math.max(1, ...values);
const cut = (text, most) => text.length > most ? text.slice(0, most - 1).trimEnd() + '…' : text;

// One bar for each place, the largest first. Past "most", the rest are counted in words and stay in the table.
export function bars(rows, { most = 8, label }) {
  const list = [...rows].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)), shown = list.slice(0, most), left = list.length - shown.length;
  const max = top(shown.flatMap(r => [r.value ?? 0, r.needed ?? 0])), step = 46, wide = 750, from = 340, room = 240;
  return h`<svg class="chart" viewBox="0 0 ${wide} ${shown.length * step + (left ? 30 : 0)}" role="img" aria-label="${label + ': ' + shown.map(r => r.name + ' ' + words(r)).join(', ')}">
    ${shown.map((r, i) => {
      const y = i * step + 11, w = r.value ? Math.max(4, r.value / max * room) : 0, need = r.needed != null ? from + r.needed / max * room : null;
      return h`<g><title>${r.name}: ${words(r)}</title>
        <text class="name" x="${from - 14}" y="${y + 17}" text-anchor="end">${cut(r.name, 32)}</text>
        ${w ? h`<path class="bar" d="M${from} ${y}h${w - 4}a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h${4 - w}z"/>` : ''}
        ${need !== null && h`<rect class="need" x="${need - 1.5}" y="${y - 5}" width="3" height="32"/>`}
        <text class="${r.value === null ? 'quiet' : 'value'}" x="${Math.max(from + w, need ?? 0) + 10}" y="${y + 17}">${r.hidden ? 'Hidden' : r.value === null ? 'No report' : say(r.value) + (r.needed != null ? ' of ' + say(r.needed) : '')}</text></g>`;
    })}
    ${left ? h`<text class="quiet" x="${from}" y="${shown.length * step + 20}">and ${left} more</text>` : ''}
  </svg>${shown.some(r => r.needed != null) ? h`<p class="key"><svg viewBox="0 0 12 12" aria-hidden="true"><rect class="need" x="5" y="0" width="3" height="12"/></svg> The upright line is what is needed.</p>` : ''}`;
}
const words = r => (r.hidden ? 'hidden' : r.value === null ? 'no report' : say(r.value)) + (r.needed != null ? ' of ' + say(r.needed) + ' needed' : '');

// The same figure over the last periods. A pale column means that not every report was in.
export function columnsOver(trend, label) {
  const max = top(trend.map(p => p.value ?? 0)), slot = 110, high = 170, wide = trend.length * slot;
  return h`<svg class="chart over" viewBox="0 0 ${wide} ${high + 66}" role="img" aria-label="${label + ': ' + trend.map(p => periodName(p.period) + ' ' + (p.hidden ? 'hidden' : p.value ?? 'no report') + (p.full ? '' : ', not every report is in')).join(', ')}">
    ${trend.map((p, i) => {
      const x = i * slot + slot / 2, t = p.value ? Math.max(4, p.value / max * high) : 0, y = high + 26 - t;
      return h`<g><title>${periodName(p.period)}: ${p.hidden ? 'hidden' : p.value === null ? 'no report' : say(p.value)}</title>
        ${t ? h`<path class="${p.full ? 'bar' : 'bar part'}" d="M${x - 12} ${high + 26}v${4 - t}a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v${t - 4}z"/>` : ''}
        <text class="${p.value === null ? 'quiet' : 'value'}" x="${x}" y="${y - 9}" text-anchor="middle">${p.hidden ? 'Hidden' : p.value === null ? 'None' : say(p.value)}</text>
        <text class="name" x="${x}" y="${high + 50}" text-anchor="middle">${shortPeriod(p.period)}</text></g>`;
    })}
    <rect class="track" x="0" y="${high + 26}" width="${wide}" height="1"/>
  </svg>${trend.some(p => !p.full) ? h`<p class="key">Pale: not every report was in.</p>` : ''}`;
}
const shortPeriod = p => /^\d{4}-/.test(p) ? periodName(p).replace(/([A-Z][a-z]{2})[a-z]*/, '$1') : p;
