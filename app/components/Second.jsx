'use client';
import { startTransition, useActionState } from 'react';
import { setSecond } from '../actions.js';

const Code = ({ name, label, hint }) => <label>{label}{hint && <small id={name}>{hint}</small>}<input name={name} autoComplete={name === 'code' ? 'one-time-code' : 'off'} inputMode={name === 'code' ? 'numeric' : undefined} spellCheck={false} maxLength={40} aria-describedby={hint && name} required /></label>;
// The password, then the picture and a code from the app, then the backup codes. One form, so the password is typed once.
export function SetSecond({ username, moving }) {
  const [state, send, busy] = useActionState(setSecond, null);
  const submit = event => { event.preventDefault(); const form = new FormData(event.currentTarget); if (!busy) startTransition(() => send(form)); };
  if (state?.codes) return <section aria-live="polite"><h2>3. Keep these backup codes</h2><p>The second step is on. If your phone is lost or broken, one of these lets you in. Each works once, and they are shown <strong>only now</strong>.</p>
    <ul className="codes">{state.codes.map(c => <li key={c}>{c}</li>)}</ul><p>Write them on paper or print this page. Keep it away from your phone, and never in a chat.</p>
    <p className="row noprint"><button type="button" className="button quieter" onClick={() => print()}>Print</button><a className="button" href="/">I have kept them</a></p></section>;
  return <form action={send} onSubmit={submit} className="stack" aria-busy={busy || undefined}>
    {state?.error && <p className="message bad" role="alert">{state.error}</p>}
    <input type="hidden" name="username" value={username} autoComplete="username" />
    <section hidden={Boolean(state?.secret)}><h2>1. Your password</h2><label>Password<input name="password" type="password" autoComplete="current-password" required /></label></section>
    {state?.secret ? <><section><h2>2. Connect your phone</h2><p>Install an authenticator app, such as Google Authenticator or Microsoft Authenticator. They are free, and work without internet or signal.</p>
      <p>In that app, press <strong>+</strong> and scan this picture.</p><svg className="qr" viewBox={`0 0 ${state.picture.size} ${state.picture.size}`} role="img" aria-label="Picture to scan with your authenticator app"><path className="paper" d={`M0 0h${state.picture.size}v${state.picture.size}h-${state.picture.size}z`} /><path d={state.picture.path} /></svg>
      <p><a href={state.picture.address}>On this phone? Open the app here</a></p><details><summary>Type it in by hand</summary><p>Choose “time based”, and write this key:</p><p className="key-text">{state.secret.match(/.{4}/g).join(' ')}</p></details></section>
      <input type="hidden" name="secret" value={state.secret} /><Code name="code" label="The 6 numbers that the app shows now" />{moving && <Code name="old" label="A code from your old phone, or a backup code" hint="This proves that it is you who moves it." />}<button className="button">Turn it on</button></> : <button className="button">Go on</button>}</form>;
}
