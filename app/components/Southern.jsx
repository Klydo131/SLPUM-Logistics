import { FIELDS, HIGH, HUB, WIDE } from '../../lib/map.mjs';

// Southern Luzon, with the road of every field to the union office.
export function Southern({ names = true }) {
  const [x, y] = HUB.at;
  return <svg className="southern" viewBox={`0 0 ${WIDE} ${HIGH}`} role="img" aria-label="Map of Southern Luzon, Mindoro and Palawan. The five missions and conference all lead to the union in Lipa City.">
    <image href="/land.svg" width={WIDE} height={HIGH} />
    {FIELDS.map(f => { const [a, b] = f.at; return <path key={f.name} className="way" d={`M${a} ${b}Q${(a + x) / 2 + (b - y) * .18} ${(b + y) / 2 - (a - x) * .18} ${x} ${y}`} />; })}
    {FIELDS.map(f => <g key={f.name}><circle className="stop" cx={f.at[0]} cy={f.at[1]} r="7" />{names && <text x={f.at[0] + f.text[0]} y={f.at[1] + f.text[1]} textAnchor={f.text[2]}>{f.name}</text>}</g>)}
    <circle className="ring" cx={x} cy={y} r="17" /><circle className="hub" cx={x} cy={y} r="9" />
  </svg>;
}
