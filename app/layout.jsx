import './styles.css';
import Link from 'next/link';
import { connection } from 'next/server';
import { signOut } from './actions.js';
import { Mark } from './components/parts.jsx';
import { Nav, Said } from './components/Top.jsx';
import { ROLES, Wrong, atLeast } from '../lib/rules.mjs';
import { demo, me } from '../lib/session.js';

export const metadata = { icons: { icon: '/icon.svg' }, robots: { index: false } };
export const viewport = { colorScheme: 'light dark', themeColor: '#0f3150' };

export default async function Layout({ children }) {
  await connection();
  let user, closed;
  // Without a database no page can open, so this says what is missing.
  try { user = await me(); } catch (error) {
    if (error instanceof Wrong) closed = error.message;
    else if (['3F000', '42P01'].includes(error.code)) closed = 'The database is empty. The person who runs this app has to run the setup first.';
    else { console.error(error); closed = 'The database does not answer. Try again in a minute.'; }
  }
  const links = user?.unready ? [] : user ? [['/', 'Home'], ['/requests', 'Reports'], ['/moves', 'Goods'], ['/shared', 'Shared'], ['/presentations', 'Presentations'], ...(atLeast(user, 'admin') ? [['/people', 'People']] : []), ...(atLeast(user, 'high') ? [['/places', 'Places']] : [])] : [['/privacy', 'Privacy'], ['/signin', 'Sign in']];
  return <html lang="en"><body>
    <a className="skip" href="#main">Skip to the page</a>
    {demo && <p className="demo">Practice copy: all made up, shared by everyone, new every hour. Never type real data.</p>}
    <header className="top sea"><Link className="brand" href="/"><Mark /><span>SLPUM Logistics</span></Link>
      <Nav links={closed ? [] : links} />
      {user && <details className="me"><summary>{user.name}</summary><div><p><strong>{ROLES[user.role].name}</strong><br />{user.place}</p><Link href="/account">Your account</Link>{atLeast(user, 'high') && <Link href="/log">Activity</Link>}<Link href="/privacy">Privacy</Link><form action={signOut}><button className="plain">Sign out</button></form></div></details>}
    </header>
    {closed ? <main id="main" className="narrow"><h1>{closed}</h1></main> : <><Said />{children}</>}
    <footer className="foot">Not an official product of the Seventh-day Adventist Church. Free software under the AGPL-3.0. <a href={process.env.SOURCE_URL ?? 'https://github.com/Klydo131/SLPUM-Logistics'}>Source code</a></footer>
  </body></html>;
}
