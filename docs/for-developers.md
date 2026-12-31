# How it is built

| Place | What is there |
| --- | --- |
| `lib/rules.mjs` | Every rule: who may do what, the steps of a report, the sums, what the public may see. Plain functions. **Start here.** |
| `lib/share.mjs` | Shared pages: what may stand on one, who may get it, how a pasted table is read, and the sentence above a picture. |
| `lib/second.mjs` | The second step when signing in: codes, backup codes, and the lock around them. |
| `lib/goods.mjs` | Goods on the way: who may count, what is left to give, and the first idea of what goes where. |
| `lib/talk.mjs` | Questions and answers: what a message can stand beside, and whose name is shown. |
| `lib/beam.mjs` | Looking at a file, and checking two lists. Plain functions, after Open Beam. |
| `lib/store.mjs` | Accounts, reports and every change, in SQL. Each one asks `rules.mjs` first. |
| `lib/db.mjs` | The way to PostgreSQL: a real server, or the one inside the practice copy ([PGlite](https://pglite.dev)). |
| `lib/session.js`, `proxy.js` | Who is asking, the cookie, and which scripts and forms are let in. |
| `supabase/migrations/` | The tables. Plain SQL for any PostgreSQL 15 or newer. |
| `app/` | The pages. `app/actions.js` holds everything a page can change. |
| `lib/demo.mjs` | The made-up union, used by the tests too. |
| `public/studio.html`, `lib/knots-tables.mjs` | Open Knots, made by `tools/knots.mjs`. Do not edit them here. |

## Why it is so

- **Our own accounts, not Supabase Auth.** Supabase Auth wants an email address or a phone number for each person. We do not want to hold those, and with our own accounts the app can move to any host.
- **The browser never talks to the database.** The tables are in a schema of their own, closed to the public, with row level security on and no policy. Only the app’s server reads them, with a login of its own (`slpum_app`) that reaches nothing else and cannot change history. The store tests run as that login.
- **One change at a time.** A lock in PostgreSQL puts all changes in a row. That is simple and right for hundreds of churches. See the `shortcut:` note in `store.mjs`.
- **Every form works before its script has loaded**, which matters on a slow phone.
- **Pages open at once, without a fade.** A fade dropped to 30 frames a second on a slow processor. Only slides move, and only with `opacity` and `transform`.

## Make your own

- **Other places**: change `places.json` before the setup.
- **Other lists**: change `TEMPLATES` in `rules.mjs`. Each line is a name, what it counts (`people`, `things` or `money`) and whether to ask how many are needed.
- **Other steps**: change `STEPS`. The pages and the store both follow it.
- **Other colors**: the first lines of `app/styles.css`. **Another map**: `lib/map.mjs` and `tools/land.mjs`.
- **Only the hiding of small counts**: `hideSmall` in `rules.mjs` needs nothing else from here.
- **A change to a table**: a new file in `supabase/migrations/`. Never change one that ran already.

## Check it

```bash
npm test
```

The same tests on a real PostgreSQL, in a database that may be emptied:

```bash
TEST_DATABASE_URL="postgres://…" node --test test/store.test.mjs
```

The next ones need the built practice copy. Build it and leave it running:

```bash
DEMO=1 npm run build && node tools/demo.mjs start
```

Then ask it for what it must refuse:

```bash
npm run check
```

With [Playwright](https://playwright.dev) installed, walk through all of it in a browser, and measure how smoothly it moves:

```bash
node tools/journey.mjs
```

```bash
node tools/smooth.mjs
```

A rule is trusted after you broke it on purpose and saw a test fail.
