// Brings Open Knots into this app: node tools/knots.mjs ../Open-Knots
// It makes public/studio.html (all of Open Knots in one file) and lib/knots-tables.mjs (its reader for Excel and CSV files).
// Open Knots stays the place where these are improved. Run this again to take its newest version.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const from = resolve(process.argv[2] ?? '../Open-Knots'), here = resolve(import.meta.dirname, '..'), work = mkdtempSync(join(tmpdir(), 'knots-'));
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: from, encoding: 'utf8' }).trim();
if (execFileSync('git', ['status', '--porcelain'], { cwd: from, encoding: 'utf8' })) throw new Error('Open Knots has changes that are not committed.');
cpSync(from, work, { recursive: true, filter: path => !/node_modules|\.git$/.test(path) });
const change = (file, old, now) => { const path = join(work, file), text = readFileSync(path, 'utf8'); if (text.split(old).length !== 2) throw new Error('Open Knots changed: ' + old); writeFileSync(path, text.replace(old, () => now)); };

// The approved figures wait in this tab only, and are taken once.
change('web/app.mjs', "globalThis.launchQueue?.setConsumer(", `const handed = sessionStorage.getItem('slpum-figures');
if (handed) { sessionStorage.removeItem('slpum-figures'); const { name, text } = JSON.parse(handed); restored.then(() => { receiveFiles([new File([text], name)]); view = 'builder'; render(); }); }
globalThis.launchQueue?.setConsumer(`);
// This copy always comes from the server, so an old one can never stay behind.
change('web/app.mjs', "if (location.protocol !== 'file:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});", '');
change('web/index.html', '<nav aria-label="Workspace">', '<nav aria-label="Workspace">\n        <a class="slpum-back" href="/">SLPUM Logistics</a>');
writeFileSync(join(work, 'web/styles.css'), readFileSync(join(work, 'web/styles.css'), 'utf8') + '\n.slpum-back { white-space: nowrap; font-weight: 600; min-height: 44px; display: inline-flex; align-items: center; padding: 0 .6rem; color: inherit; }\n');
execFileSync('npm', ['ci', '--ignore-scripts=false'], { cwd: join(work, 'tools'), stdio: 'inherit' });
execFileSync('python3', ['tools/build.py'], { cwd: work, stdio: 'inherit' });
writeFileSync(join(here, 'public/studio.html'), readFileSync(join(work, 'dist/Open_Knots_Studio_RC1.html')));

writeFileSync(join(work, 'web/reader.mjs'), "export { parseDelimited, headingRow, makeTable } from './table.mjs';\nexport { readWorkbook } from './office.mjs';\n");
execFileSync(join(work, 'tools/node_modules/.bin/esbuild'), ['web/reader.mjs', '--bundle', '--format=esm', '--tree-shaking=true', '--outfile=' + join(here, 'lib/knots-tables.mjs'), '--banner:js=// Made by tools/knots.mjs from Open Knots ' + commit + ' (MIT). Do not edit it here.'], { cwd: work, stdio: 'inherit' });
rmSync(work, { recursive: true });
console.log('Open Knots ' + commit.slice(0, 7) + ' is in.');
