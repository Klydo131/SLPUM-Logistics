# How it is built

| File | What it does |
| --- | --- |
| `rules.mjs` | Every rule: who may do what, the steps of a report, the sums, what the public may see. Plain functions. **Start here.** |
| `store.mjs` | The SQLite file, accounts and sessions. Every change asks `rules.mjs` first. |
| `server.mjs` | One line for each address. Security headers, forms, errors. |
| `views.mjs`, `charts.mjs`, `html.mjs` | The pages. `html.mjs` escapes every value. |
| `web/` | Styles, saving while typing, presenting, PowerPoint. |
| `demo.mjs` | The made-up union, used by the tests too. |

## Make your own

- **Other places**: change `places.json` before the first start.
- **Other lists**: change `TEMPLATES` in `rules.mjs`. Each line is a name, what it counts (`people`, `things` or `money`) and whether to ask how many are needed.
- **Other steps**: change `STEPS`. The pages and the store both follow it.
- **Only the hiding of small counts**: `hideSmall` in `rules.mjs` needs nothing else from here.

## Check it

```bash
npm test
```

With the practice copy running and [Playwright](https://playwright.dev) installed, these walk through the app in a browser and measure how smoothly the slides move:

```bash
node tools/journey.mjs
```

```bash
node tools/smooth.mjs
```

A rule is trusted after you broke it on purpose and saw a test fail.
