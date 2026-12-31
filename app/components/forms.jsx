'use client';
import { createContext, startTransition, use, useActionState, useEffect, useRef, useState } from 'react';

const Answer = createContext(null);
// Every form. It works before its script has loaded, keeps what was typed after a mistake, and is sent once.
export function Form({ action, children, className, once }) {
  const [state, send, busy] = useActionState(action, null), words = useRef(null);
  useEffect(() => { if (state && !state.ask) words.current?.focus(); }, [state]);
  const submit = event => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget, event.nativeEvent.submitter);
    startTransition(() => send(form));
  };
  return <form action={send} onSubmit={submit} className={className} aria-busy={busy || undefined}>
    {state?.error && <p className={state.ask === 'code' ? 'message' : 'message bad'} role="alert" tabIndex={-1} ref={words}>{state.error}</p>}
    {state?.given && <section className="given" tabIndex={-1} ref={words}><h2>A sign-in link for {state.given.username}</h2><p>Give it to them yourself, in person or in a private message. It works once, for 7 days, and is shown only now.</p><input readOnly value={state.given.link} aria-label="Sign-in link" /></section>}
    <Answer value={state}>{!(once && state?.given) && children}</Answer>
  </form>;
}
// Appears on the sign-in page once the password is right and the account has a second step.
export function SecondStep() {
  return Boolean(use(Answer)?.ask) && <><label>Code from your authenticator app<small id="code">6 numbers. No phone at hand? Write one of your backup codes.</small><input name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={40} aria-describedby="code" autoFocus required /></label>
    <label className="tick"><input type="checkbox" name="remember" />Do not ask for a code on this device for 30 days. Only tick this on your own phone or computer.</label></>;
}

// Saves a report while it is being filled in, one save at a time.
export function ReportForm({ version, action, save, children }) {
  const [state, send, busy] = useActionState(action, null), form = useRef(null), work = useRef(null), [saved, setSaved] = useState('');
  useEffect(() => {
    const el = form.current, w = work.current = { version, changed: false, saving: null, stopped: false, timer: 0 };
    w.save = async () => {
      if (w.saving || w.stopped || !w.changed) return;
      if (!el.checkValidity()) return setSaved('Not saved yet: one figure is not a whole number.');
      w.changed = false; setSaved('Saving…');
      const body = new FormData(el); body.set('version', w.version);
      w.saving = save(body).then(answer => {
        if (answer.version) { w.version = answer.version; return setSaved('Saved'); }
        // A person has to look at this one. Trying again would not help.
        w.stopped = true; w.changed = true; setSaved('Not saved. ' + answer.error);
      }, () => { w.changed = true; setSaved('Not saved yet. Check the connection.'); }).finally(() => { w.saving = null; });
      await w.saving;
      if (w.changed && !w.stopped) w.timer = setTimeout(w.save, 3000);
    };
    const leaving = event => { if (w.changed) event.preventDefault(); };
    addEventListener('beforeunload', leaving);
    // Another page of this app opens without leaving, so the last letters are saved on the way out.
    return () => { clearTimeout(w.timer); removeEventListener('beforeunload', leaving); w.save(); };
  }, [version, save]);
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    const w = work.current, button = event.nativeEvent.submitter;
    clearTimeout(w.timer);
    // Sending waits for a save that is under way, or it would carry an old version number.
    await w.saving; w.changed = false;
    const body = new FormData(form.current, button); body.set('version', w.version);
    startTransition(() => send(body));
  };
  const typed = () => { const w = work.current; w.changed = true; clearTimeout(w.timer); w.timer = setTimeout(w.save, 900); };
  return <form action={send} onSubmit={submit} onInput={typed} ref={form} className="stack" id="report">
    {state?.error && <p className="message bad" role="alert">{state.error}</p>}{children}
    <div className="send"><button className="button" name="step" value="submit">Send for checking</button><button className="plain" name="step" value="save">Save for later</button><span id="saved" role="status">{saved}</span></div></form>;
}
