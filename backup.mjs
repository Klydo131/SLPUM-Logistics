// Makes one safe copy of the data, also while the app is running: npm run backup
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const from = process.env.DATA ?? 'data/slpum.sqlite', to = 'backups/slpum-' + new Date().toISOString().replace(/[:.]/g, '-') + '.sqlite';
if (!existsSync(from)) throw new Error('There is no data at ' + from);
mkdirSync('backups', { recursive: true, mode: 0o700 });
new DatabaseSync(from).prepare('VACUUM INTO ?').run(to);
chmodSync(to, 0o600);
const copy = new DatabaseSync(to, { readOnly: true }), check = copy.prepare('PRAGMA integrity_check').get().integrity_check;
if (check !== 'ok') throw new Error('The copy is damaged: ' + check);
console.log('Saved ' + to + '. Keep it somewhere locked: it holds usernames and every report.');
