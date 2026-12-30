# Security

Found a hole? Please report it in private, with **Report a vulnerability** on the Security page of this repository, and not in a public issue. Do not test on a copy that holds real data.

## What is in place

Permission checks beside the data, an exact match of place and role, a second person for every approval, scrypt passwords, sessions of 12 hours kept as digests, sign-in links that work once, a limit on guesses, forms accepted only from our own pages, a strict content security policy, and a history that the app cannot change.

## What is not

- No second step when signing in.
- Guesses are counted for each username, so someone can lock a username for 15 minutes. People who are signed in stay in.
- The data file is not encrypted. Encrypt the disk and the backups.
- Whoever holds the server can change the file. The history protects against people in the app, not against them.
- No outside expert has tested it.
