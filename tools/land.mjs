// Draws public/land.svg, the islands behind the first page: node tools/land.mjs ../Open-Knots
// The outline is Natural Earth's (public domain, naturalearthdata.com), as Open Knots keeps it.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spot, WIDE, HIGH } from '../lib/map.mjs';
const { philippines } = await import(resolve(process.argv[2] ?? '../Open-Knots', 'web/philippines.mjs'));
// Luzon and what lies off it, and Palawan. The other islands belong to other unions.
const mid = (ring, i) => { const all = ring.map(p => p[i]); return (Math.min(...all) + Math.max(...all)) / 2; };
const paths = philippines.flat().filter(ring => { const lon = mid(ring, 0), lat = mid(ring, 1); return lon < 124.6 && lat < 17 && (lat > 11.95 || (lon < 120.5 && lat > 8.2)); })
  .map(ring => 'M' + ring.map(([lon, lat]) => spot(lat, lon).map(n => Math.round(n)).join(' ')).join('L') + 'Z').join('');
writeFileSync(new URL('../public/land.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${HIGH}"><linearGradient id="g" x2="0" y2="110" gradientUnits="userSpaceOnUse"><stop stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDE}" height="${HIGH}"><rect width="${WIDE}" height="${HIGH}" fill="url(#g)"/></mask><path mask="url(#m)" fill="#3f77a5" stroke="#6fa3cc" stroke-linejoin="round" d="${paths}"/></svg>\n`);
