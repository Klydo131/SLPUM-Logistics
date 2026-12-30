// Starts the app. Settings come from the environment: ORIGIN, PORT, HOST, DATA and PRIVACY_CONTACT. The README explains each.
import { chmodSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { openStore } from './store.mjs';
import { makeServer } from './server.mjs';

const { PORT = '4880', HOST = '127.0.0.1', ORIGIN = 'http://localhost:' + PORT, DATA = 'data/slpum.sqlite', PRIVACY_CONTACT = '' } = process.env;
process.umask(0o077);
mkdirSync(dirname(DATA), { recursive: true, mode: 0o700 });
const store = openStore(DATA);
chmodSync(DATA, 0o600);
if (store.empty()) store.begin(JSON.parse(readFileSync(new URL('./places.json', import.meta.url), 'utf8')));
if (process.argv[2] === 'link') {
  const secret = store.rescue(process.argv[3]);
  console.log(secret ? 'A new sign-in link, for 7 days: ' + ORIGIN + '/join/' + secret : 'There is no account with this username.');
  store.close();
} else {
  if (store.waitsForFirst()) console.log('Open this link to become the first High Admin: ' + ORIGIN + '/join/' + store.rescue());
  const server = makeServer(store, { origin: ORIGIN, contact: PRIVACY_CONTACT });
  server.listen(Number(PORT), HOST, () => console.log('SLPUM Logistics is ready at ' + ORIGIN));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(() => { store.close(); process.exit(0); }); server.closeIdleConnections(); });
}
