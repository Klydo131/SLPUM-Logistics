'use client';
// The box under a report, a move of goods or a shared page. Only the box renews itself, so a half-filled form is never disturbed.
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { news } from '../actions.js';
import { time } from './parts.jsx';

const EVERY = 20_000;
// action comes from the page, already tied to its topic. Tying it here would make a new one at every draw, and a send without a script would never finish.
export function Talk({ topic, action, readers, list: first, title = 'Ask or answer', id = 'talk' }) {
  const [list, setList] = useState(first), [lost, setLost] = useState(''), [state, send, busy] = useActionState(action, null), writing = useRef(null);
  useEffect(() => setList(first), [first]);
  useEffect(() => { if (state?.list) setList(state.list); if (state?.said) writing.current?.reset(); }, [state]);
  useEffect(() => {
    let over = false, timer;
    const look = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      // Without a connection it simply tries again.
      const got = await news(topic).catch(() => null);
      if (over) return;
      if (got?.error) return setLost(got.error);
      if (got) setList(got.list);
      clearTimeout(timer); timer = setTimeout(look, EVERY);
    };
    look();
    document.addEventListener('visibilitychange', look);
    return () => { over = true; clearTimeout(timer); document.removeEventListener('visibilitychange', look); };
  }, [topic]);
  const submit = event => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget, event.nativeEvent.submitter);
    startTransition(() => send(form));
  };
  return <section id={id} className="talk"><h2>{title}</h2>
    <p className="quiet">Read by: {readers.join(', ')}. Erased after a year. Never write names of people, phone numbers or anything private.</p>
    {list.length > 0 && <ol className="trail">{list.map(m => <li key={m.id}><strong>{m.mine ? 'You' : m.who}</strong> <time dateTime={m.at}>{time(m.at)}</time>
      {m.taken ? <p className="quiet">{m.taken === 'writer' ? 'Taken back by the writer.' : 'Removed by an Admin.'}</p> : <p className="words">{m.words}</p>}
      {m.mine && !m.taken && <form action={send} onSubmit={submit}><input type="hidden" name="id" value={m.id} /><button className="plain" name="step" value="take">Take back</button></form>}
      {m.mayRemove && <details><summary>Remove</summary><form action={send} onSubmit={submit} className="stack"><input type="hidden" name="id" value={m.id} /><label>Why is it removed?<input name="why" maxLength={500} required /></label><button className="button quieter" name="step" value="remove">Remove this message</button></form></details>}</li>)}</ol>}
    {(state?.error || lost) && <p className="message bad" role="alert">{state?.error || lost}</p>}
    <form action={send} onSubmit={submit} ref={writing} className="stack" aria-busy={busy || undefined}><label>Your message<textarea name="words" maxLength={500} rows={2} required /></label><button className="button quieter">Send message</button></form></section>;
}
