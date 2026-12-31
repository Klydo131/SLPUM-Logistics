# Security

Found a hole? Please report it in private, with **Report a vulnerability** on the Security page of this repository, and not in a public issue. Do not test on a copy that holds real data.

## What is in place

Permission checks beside the data, an exact match of place and role, a second person for every approval, scrypt passwords, a second step that every Admin must use (codes of RFC 6238 that work once, ten wrong ones a day at most, the secret locked with the person's own password, backup codes), sessions of 12 hours kept as digests, sign-in links that work once, a limit on guesses, forms accepted only from our own pages, a strict content security policy, a database that browsers cannot reach, a login for the app that reaches its own tables only, an encrypted connection that checks whom it talks to, and a history that the database refuses to change.

## What is not

- The second step is a code that a person types. A false page that looks like ours could ask for it and use it at once. Passkeys would stop that. They are tied to the web address, so they have to wait until the final address is chosen.
- Gatherers and Shepherds may leave the second step off. People shows who has none.
- An Admin can give someone a new sign-in link, which also takes the second step away. So whoever asks for one has to be known, by voice or in person.
- Guesses are counted: 10 for a username from one network address, 50 for a username from everywhere, and 100 from one address. So several addresses together can still lock a username for 15 minutes. People who are signed in stay in.
- The host writes the network address (Vercel does). If you run the app elsewhere, put it behind a proxy that writes `x-real-ip` itself.
- The app does not encrypt single figures. Backups you make have to be kept locked.
- Whoever holds the Vercel or Supabase account, or `DATABASE_URL`, can read and change everything. The history protects against people in the app, not against them.
- Open Knots runs on the same address as the app. Its policy lets it send nothing anywhere, but a mistake in it would count here too.
- No outside expert has tested it.
