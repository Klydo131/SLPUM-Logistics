# Working on SLPUM Logistics

Public repository: no real names, figures or client messages in files or commits.

- `docs/for-developers.md` is the map. Rules live in `rules.mjs`, and `store.mjs` enforces them.
- Before finishing: `npm test`, then `tools/journey.mjs` and `tools/smooth.mjs` against `npm run demo`. Say what was not checked.
- Security or privacy rule changed: break it on purpose and see a test fail.

## The way of working the owner chose

- **ponytail**: does it need to exist? Already here? In Node or the browser? Only then write the least code. Mark a shortcut with `shortcut:` and its limit.
- **karpathy guidelines**: say assumptions, touch only what the task needs, turn the task into a check that can fail.
- **pstack**: data shape first, validate at the edge, prove it on the real thing.
- **caveman**: short replies in chat. Never in code, commits, documents or words on a page.
