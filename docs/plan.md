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
| One app: all of Open Knots inside it, and the checks of Open Beam written again | People learn one place. Open Knots runs in the browser, so it fits anywhere. Open Beam needs a disk of its own, which Vercel does not have. | Open Knots has to be taken in again after it changes. Two versions of the check rules exist. |
| Next.js on Vercel, and plain PostgreSQL on Supabase | The owner’s choice. Vercel makes Next.js. Plain PostgreSQL can move to any host. | Packages to keep up to date, and two companies that hold the data. |
| Pages made on the server | Every form works when a script fails to load. | Fewer live effects. |
| The public copy is frozen | A later mistake or correction never appears in public by itself. | Someone has to publish again. |

## Done in 0.3

A second step when signing in: every Admin uses it, everyone may. Goods on the way: who is short, who can share, counted when it leaves and when it arrives. Shared pages: made from a pasted table and words, and sent from place to place ([why](research-simple.md)).

## Done in 0.2

Next.js, PostgreSQL, Open Knots inside the app, many reports from one file, check two lists, a look of its own.

## Done in 0.1

Accounts, places, requests, reports with checks and history, totals, what is short, presentations in private and in public, PowerPoint, the file for Open Knots and Open Beam, backups, the practice copy.

## Next, in this order

1. **Ask the client** the questions in [needs.md](needs.md), and change the four lists.
2. **Try it** with one mission and three churches for one real quarter, beside the old way. Count how long a report takes and how many are sent back.
3. **Before real figures**: a Supabase project of its own, a data protection officer, a privacy review, and a second pair of eyes on security.
4. **[Private talk for teams](research-private-talk.md)**, only if real users ask for it. [Questions and answers](plan-goods-and-talk.md) beside reports, goods and shared pages are done, and so is the second step when signing in.
5. **Then, if the trial asks for it**: Filipino, districts, reminders.

Left out on purpose until someone needs it: a general chat room, member profiles, attendance by name, payments, maps.
