'use client';
import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

// Drawn with one line each, like the sign of the app.
const ICONS = { '/': 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', '/requests': 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', '/moves': 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8', '/shared': 'M4 12v8h16v-8M12 15V3M8 7l4-4 4 4', '/presentations': 'M3 5h18v11H3zM8 21l4-5 4 5', '/people': 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 14c2 1 3 3 3 6', '/places': 'M12 21c5-6 7-8.500 7-12a7 7 0 10-14 0c0 3.500 2 6 7 12zM12 11.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z' };
export function Nav({ links }) {
  const path = usePathname();
  // Pages open without loading again, so the open menu has to be closed here.
  useEffect(() => { document.querySelector('.me[open]')?.removeAttribute('open'); }, [path]);
  // A mistake is marked only after someone typed, for the eye and for a screen reader at the same moment.
  useEffect(() => {
    const off = new AbortController();
    const mark = event => { const box = event.target; if (!box.matches?.('input, textarea, select')) return; if (box.matches(':user-invalid')) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid'); };
    document.addEventListener('blur', mark, { capture: true, signal: off.signal });
    document.addEventListener('input', event => { if (event.target.hasAttribute?.('aria-invalid')) mark(event); }, { signal: off.signal });
    return () => off.abort();
  }, []);
  return <nav aria-label="Main" className={links.length > 2 ? 'tabs' : undefined}>{links.map(([to, name]) => <Link key={to} href={to} aria-label={name} aria-current={path === to || (to !== '/' && path.startsWith(to + '/')) ? 'page' : undefined}>{ICONS[to] && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[to]} /></svg>}<span>{name}</span></Link>)}</nav>;
}

const SAID = { saved: 'Saved.', asked: 'The request is out. Every place can fill it in now.', submit: 'Sent. A Shepherd checks it next.', many: 'All of them are sent. Someone else has to check them now.', validate: 'Checked. An Admin approves it next.', approve: 'Approved. The figures count now.',
  return: 'Sent back.', correct: 'Corrected. Someone else has to check it now.', reopen: 'Reopened. Its figures do not count until it is approved again.', public: 'This presentation is public now.', private: 'This presentation is private now.', suspended: 'Suspended, and signed out everywhere.', removed: 'The account is erased.', decided: 'Your decision is kept, with the reason.', arranged: 'Arranged. The sending place counts what leaves.', sent: 'On the way. The other place counts what arrives.', counted: 'Your count is kept.', backup: 'You signed in with a backup code. It is used up now. If your phone is gone, move the second step to your new phone here.', alone: 'The second step is off.', shared: 'It is sent. You can see here who has opened it.', taken: 'It is taken back. What it said is erased.', explained: 'Your reason is kept.' };
function Words() {
  const said = useSearchParams().get('said');
  return Object.hasOwn(SAID, said ?? '') ? <p className="message">{SAID[said]}</p> : null;
}
export const Said = () => <div className="said" role="status"><Suspense><Words /></Suspense></div>;
