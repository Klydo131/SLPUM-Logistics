// Gets a database ready, and prints the link for the first High Admin. It changes nothing in a database that is ready already.
//   DATABASE_URL=… ORIGIN=https://… npm run setup            the first time
//   DATABASE_URL=… ORIGIN=https://… npm run setup -- link admin    a new sign-in link for someone who lost the way in
import { readFileSync } from 'node:fs';
import { connect, migrations } from '../lib/db.mjs';
import { openStore } from '../lib/store.mjs';

const { DATABASE_URL, ORIGIN = 'http://localhost:4880' } = process.env, [task, username = 'admin'] = process.argv.slice(2);
if (!DATABASE_URL) { console.error('Set DATABASE_URL to the address of your PostgreSQL database.'); process.exit(1); }
const db = await connect(DATABASE_URL), store = openStore(db);
try {
  if (!(await db.query("SELECT to_regclass('slpum.orgs') AS found", []))[0].found) { for (const sql of migrations()) await db.exec('begin;\n' + sql + '\ncommit;'); console.log('The tables are made.'); }
  if (await store.empty()) { await store.begin(JSON.parse(readFileSync(new URL('../places.json', import.meta.url), 'utf8'))); console.log('The places are in.'); }
  const fresh = !(await db.query("SELECT 1 FROM slpum.users WHERE state <> 'invited' LIMIT 1", [])).length;
  if (task === 'link' || fresh) { const secret = await store.rescue(username); console.log(secret ? 'Open this link within 7 days: ' + ORIGIN + '/join/' + secret : 'There is no account with this username.'); }
  else console.log('This database is ready. For a new sign-in link: npm run setup -- link admin');
} finally { await db.close(); }
