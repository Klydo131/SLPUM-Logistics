# The plan

## The shape

```
Gatherer         Shepherd          Admin              Admin
fills in   ->    checks      ->    approves     ->    publishes
draft            submitted         validated          approved, then a frozen public copy
   ^________________|__________________|
        sent back, with a reason
```

The rule behind it: a place reaches itself and everything inside it, never sideways and never up.

## Decisions

| Decision | Why | What it costs |
| --- | --- | --- |
| Totals only, never members | The safest private data is data we do not have. ACMS has the members. | It cannot answer “who”. |
| Its own app, not a change to Open Knots or Open Beam | Open Knots runs in one browser, and Open Beam has two kinds of account. This needs four, on one server. | A third code base. It stays small and shares a file format with both. |
| Node.js with its own SQLite, no packages | Nothing to install, nothing from strangers to update, one file to back up. | It needs a server that keeps its disk. Node.js still calls its SQLite experimental. |
| Pages made on the server | Quick on weak phones and slow connections. Works when a script fails to load. | Fewer live effects. |
| The public copy is frozen | A later mistake or correction never appears in public by itself. | Someone has to publish again. |

## Done in 0.1

Accounts, places, requests, reports with checks and history, totals, what is short, presentations in private and in public, PowerPoint, the file for Open Knots and Open Beam, backups, the practice copy.

## Next, in this order

1. **Ask the client** the questions in [needs.md](needs.md), and change the four lists.
2. **Try it** with one mission and three churches for one real quarter, beside the old way. Count how long a report takes and how many are sent back.
3. **Before real figures**: a server with https, a data protection officer, a privacy review, and a second pair of eyes on security.
4. **Then, if the trial asks for it**: open many reports from one Excel file, Filipino, districts, a second step when signing in, reminders.

Left out on purpose until someone needs it: chat, member profiles, attendance by name, payments, maps.
