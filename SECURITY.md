# Security

Found a hole? Please report it in private, with **Report a vulnerability** on the Security page of this repository, and not in a public issue. Do not test on a copy that holds real data.

## What is in place

Permission checks beside the data, an exact match of place and role, a second person for every approval, scrypt passwords, sessions of 12 hours kept as digests, sign-in links that work once, a limit on guesses, forms accepted only from our own pages, a strict content security policy, a database that browsers cannot reach, a login for the app that reaches its own tables only, an encrypted connection that checks whom it talks to, and a history that the database refuses to change.

## What is not

- No second step when signing in.
- Guesses are counted for each username, so someone can lock a username for 15 minutes. People who are signed in stay in.
- The app does not encrypt single figures. Backups you make have to be kept locked.
- Whoever holds the Vercel or Supabase account, or `DATABASE_URL`, can read and change everything. The history protects against people in the app, not against them.
- Open Knots runs on the same address as the app. Its policy lets it send nothing anywhere, but a mistake in it would count here too.
- No outside expert has tested it.
