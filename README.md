# SLPUM Logistics

One road for every report, from the local church to the mission or conference to the union: **gather, check, approve, present**. In private, or in public with nothing private in it.

It is made for the needs of the Southern Luzon Philippine Union Mission, and it is open source, so any developer or any church can learn from it and make their own.

> **Version 0.3, for a first trial.** It is not an official product of the Seventh-day Adventist Church, does not use its logo, and does not replace ACMS. No lawyer and no outside security expert has looked at it yet. Read [Privacy](docs/privacy.md) before you put real figures in.

![A request with its approved figures](docs/images/request.png)

## Try it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/Klydo131/SLPUM-Logistics.git
```

```bash
cd SLPUM-Logistics && npm ci
```

```bash
npm run demo
```

Open http://localhost:4880, choose **Sign in** and press one of the four accounts. The practice copy brings its own PostgreSQL inside the program, so there is no database to install. Everything in it is made up, and it starts over every hour.

![The first page](docs/images/front.png)

## The four accounts

| Account | What it does |
| --- | --- |
| **Gatherer** | Fills in totals and sends them for checking. Works on a phone and saves while typing. |
| **Shepherd** | Checks reports, sends back mistakes, corrects figures with a reason, and prepares presentations. |
| **Admin** | Gives the final approval, publishes, asks for reports, and manages Gatherers and Shepherds. |
| **High Admin** | Does all of that, and manages Admins, places and the activity log. |

Every account belongs to one place and reaches that place and everything inside it. So a High Admin can be the High Admin of a church, of a mission or of the union. Nobody can check or approve figures they wrote, whatever their account is.

## What it does

- **Four ready lists**, and your own: the quarterly church report, an event, equipment, and relief after a storm.
- **Many reports from one file.** Open an Excel or CSV list. The app shows what is ready, what is not clear and why, and sends nothing until you say so.
- **What is ready and what is short.** For things, a list can also ask how many are needed. The page then shows who is short and who can share.
- **Questions before a yes.** It points out blanks, sudden jumps, and two reports that are exactly the same.
- **Check two lists.** Lay what a warehouse gave out beside what the churches say they have. See what is missing and why the totals differ, and write down what you decided.
- **Shared pages.** Paste a table from Excel or type it, choose how it looks, add words, and send it to your mission or your churches. They get a sentence and a picture, and can make their own from it.
- **Questions and answers.** Ask under a report, a move of goods or a shared page, and the answer stays with it. Only those who may open it can read it.
- **A second step when signing in.** Admins always use an authenticator app, and everyone may. Backup codes help when a phone is lost.
- **Goods on the way.** A Shepherd sees who is short and who can share, and arranges it. One church counts what leaves, the other what arrives, and a difference stays open until someone explains it. With a sheet to print and sign.
- **Honest totals.** Only approved reports count. A total says from how many places it comes, and a blank is never read as zero.
- **Slides that make themselves.** Present in the browser with a clicker, or download a PowerPoint file with charts you can edit.
- **A public copy you see first.** Notes, account names and money are never in it, and counts of 1 to 4 people are hidden.

![A slide](docs/images/slide.png)

## Open Knots and Open Beam in one app

| From | What is in this app | How |
| --- | --- | --- |
| [Open Knots](https://github.com/Klydo131/Open-Knots) | All of it, under **Design slides in Open Knots**: the Builder, live figures, 3D charts, lessons. The approved figures come along. Also its reader for Excel and CSV files, its data standard, its fonts and its PowerPoint library. | Its own code. `node tools/knots.mjs ../Open-Knots` takes the newest version. |
| [Open Beam](https://github.com/Klydo131/Open-Beam) | Looking at a file before it counts, **Check two lists** with decisions that end when an amount changes, and its rules for combining data. | Written again in JavaScript. Open Beam is a Rust program that keeps files on its own disk, and Vercel has no disk that lasts. Its SQL models, Power BI feed and watches are not here. |

## Run it for real, on Vercel and Supabase

Any PostgreSQL works, and any host for Next.js. Nothing in the code belongs to Supabase or to Vercel, so moving later means a new address and a copy of the database.

1. **Supabase:** make a project of its own, near its users, such as Singapore. Do not share it with another app. Set the region in `vercel.json` to match: `icn1` is Seoul, `sin1` is Singapore.
2. In Supabase, press **Connect**. Copy the **Session pooler** address for the setup, and the **Transaction pooler** address for Vercel. Put your database password in both.
3. On your computer, make the tables and the first account. This prints a link to become the first High Admin:

   ```bash
   DATABASE_URL="the session pooler address" ORIGIN="https://your-address" npm run setup
   ```

   No terminal? Once the tables are there, run [tools/first-link.sql](tools/first-link.sql) in Supabase's **SQL Editor** instead.

4. In Supabase's **SQL Editor**, give the app's own login a long password of letters and numbers:

   ```sql
   alter role slpum_app with login password 'your-long-password';
   ```

   This login reaches SLPUM's tables and nothing else. The owner's password stays with you.

5. **Vercel:** import this repository. Under **Settings, Environment Variables**, set `DATABASE_URL` to the transaction pooler address, with `slpum_app` in place of `postgres` at the start of the user name, and the password from step 4. Deploy, and open the link.

| Setting | Meaning |
| --- | --- |
| `DATABASE_URL` | The PostgreSQL address. It is a password: keep it out of files and chats. |
| `DEMO` | `1` opens the practice copy, also while building. It does nothing when `DATABASE_URL` is set, so practice accounts never open real data. |
| `PRIVACY_CONTACT` | Whom to ask about privacy, shown on the privacy page. |
| `HOSTING` | Which companies keep the data, such as `Vercel and Supabase`, shown on the privacy page. |
| `SOURCE_URL` | Where the source code of your version is. Without it: this repository. |
| `DATABASE_CONNECTIONS` | Connections for each copy of the program. Without it: 1, which suits Vercel. On one server of your own, use 10. |

The places come from [places.json](places.json): the union and its five missions and conference. Change it before the setup if you are someone else.

**Backups.** The free plan of Supabase does not keep any for you. Make your own, and keep them locked:

```bash
pg_dump "the session pooler address" -n slpum -Fc -f slpum.dump
```

**Nobody can sign in any more?** Make a new link for a High Admin:

```bash
DATABASE_URL="the session pooler address" ORIGIN="https://your-address" npm run setup -- link admin
```

## For developers

[Next.js](https://nextjs.org), React and PostgreSQL, in plain JavaScript. Start with [how it is built](docs/for-developers.md). See also [what SLPUM needs](docs/needs.md), [research on communication](docs/research-communication.md) on [private talk](docs/research-private-talk.md) and on [keeping it simple](docs/research-simple.md), [the plan](docs/plan.md), [CONTRIBUTING](CONTRIBUTING.md) [SECURITY](SECURITY.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## License

Copyright (C) 2026 Klydo131. Free software under the [GNU Affero General Public License, version 3](LICENSE). You may use, study, change and share it. If you change it and let people use it over a network, you have to offer them your changed source code under the same license: set `SOURCE_URL` to where it is, and the link on every page follows.

Parts from others keep their own licenses, listed in [THIRD_PARTY.txt](THIRD_PARTY.txt). The map is made with [Natural Earth](https://www.naturalearthdata.com), which is in the public domain. The Church’s logo is not used, because only its official entities may use it.
