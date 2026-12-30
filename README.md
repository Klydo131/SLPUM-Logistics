# SLPUM Logistics

One road for every report, from the local church to the mission or conference to the union: **gather, check, approve, present**. In private, or in public with nothing private in it.

It is made for the needs of the Southern Luzon Philippine Union Mission, and it is open source, so any developer or any church can learn from it and make their own.

> **Version 0.1, for a first trial.** It is not an official product of the Seventh-day Adventist Church, does not use its logo, and does not replace ACMS. No lawyer and no outside security expert has looked at it yet. Read [Privacy](docs/privacy.md) before you put real figures in.

![A request with its approved figures](docs/images/request.png)

## Try it

You need [Node.js](https://nodejs.org) 22.24 or newer. There is nothing else to install.

```bash
git clone https://github.com/Klydo131/SLPUM-Logistics.git
```

```bash
cd SLPUM-Logistics
```

```bash
npm run demo
```

Open http://localhost:4880, choose **Sign in** and press one of the four accounts. Everything in the practice copy is made up and is gone when you stop it.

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
- **What is ready and what is short.** For things, a list can also ask how many are needed. The page then shows who is short and who can share.
- **Questions before a yes.** It points out blanks, sudden jumps, and two reports that are exactly the same.
- **Honest totals.** Only approved reports count. A total says from how many places it comes, and a blank is never read as zero.
- **Slides that make themselves.** Present in the browser with a clicker, or download a PowerPoint file with charts you can edit.
- **A public copy you see first.** Notes, account names and money are never in it, and counts of 1 to 4 people are hidden.

![A slide](docs/images/slide.png)

## Together with Open Knots and Open Beam

This is a separate app that takes from both:

- From [Open Knots](https://github.com/Klydo131/Open-Knots): the way of writing periods and figures (its data standard), the idea of hiding small counts, the fonts and the PowerPoint library.
- From [Open Beam](https://github.com/Klydo131/Open-Beam): its rules for combining data. Count once, keep the trail, never merge a doubt in silence, and share nothing until its owner does.

**Download the approved reports** gives one file. Open Knots' own reader was tested with it. Open Beam reads CSV files too, but this file has not been tried in it yet.

## Run it for real

```bash
npm start
```

The first start makes the union and its five missions and conference from [places.json](places.json), and prints a link to become the first High Admin. Settings are environment variables:

| Setting | Meaning |
| --- | --- |
| `ORIGIN` | The address people type, such as `https://reports.example.org`. It has to be https, except on your own computer. |
| `PORT`, `HOST` | Where it listens. Without them: 4880, on this computer only. Put a web server with https, such as Caddy, in front. |
| `DATA` | The data file. Without it: `data/slpum.sqlite` |
| `PRIVACY_CONTACT` | Whom to ask about privacy, shown on the privacy page. |

It needs a computer or server that keeps its disk. Hosts that forget files between visits, such as Vercel, cannot hold the data.

Make a copy of the data, also while it is running:

```bash
npm run backup
```

If the last High Admin cannot sign in, the person at the server can make a new link:

```bash
node start.mjs link admin
```

## For developers

No framework, no build step and no packages to install. Start with [how it is built](docs/for-developers.md). See also [what SLPUM needs](docs/needs.md), [the plan](docs/plan.md), [CONTRIBUTING](CONTRIBUTING.md) and [SECURITY](SECURITY.md).

MIT licensed. Notices for the fonts and the PowerPoint library are in [THIRD_PARTY.txt](THIRD_PARTY.txt) and `web/`.
