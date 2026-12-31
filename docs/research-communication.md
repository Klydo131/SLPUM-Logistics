# Better logistics and communication: what to build, and what not to

Research of 31 December 2026. Nothing here is built yet.

## In short

1. **Do not build a general chat room first.** People already have Messenger and Viber, and will stay there for ordinary talk.
2. **Build what those apps cannot do**: talk that stays beside the report or the delivery it is about, notices that show who has seen them, and goods that are followed until someone says “received”.
3. **For the developers, use Zulip**, not a chat of our own.

## What was found

| Finding | Source | How sure |
| --- | --- | --- |
| About 95% of people in the Philippines use Messenger and 71% use Viber. | [Infobip](https://www.infobip.com/blog/most-popular-messaging-apps-by-country) | Weak: a company’s figures, year and method not found |
| In rural parts of Luzon, Visayas and Mindanao, 3 or 4 of 10 households have internet. In Metro Manila it is about 7. | [Daily Tribune, quoting the DICT secretary](https://tribune.net.ph/2026/02/05/dict-outlines-p6-t-plan-to-reach-top-2-asean-connectivity-rank) | Fair: an official’s words. Nothing was found for Mindoro or Palawan alone |
| An iPhone gives notices from a web app only after the person adds it to the Home Screen and presses a button to allow them. | [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) | Good |
| Relief teams compare what was unloaded with the papers, and write down each difference. A waybill is signed at both ends. | [British Red Cross logistics manual](https://logistics-manual.redcross.org.uk/manual/transport/transport-planning-tracking-and-reporting-on-transport/) | Good, read through search results |
| In the storms of 2025, many Adventist churches in the central Philippines were shelters and places to give out goods. | [Adventist News](https://adventist.news/news/adventists-mobilize-aid-as-typhoon-kalmaegi-devastates-central-philippines) | Good, read through search results |
| Zulip sorts every channel by topic. It is open source, and free for most small non-profits. | [Topics](https://zulip.com/help/introduction-to-topics), [plans](https://zulip.com/plans/) | Good: both pages were read. SLPUM may count as a large non-profit, which gets a discount |
| Mattermost’s free edition keeps 10,000 messages. | [Mattermost](https://mattermost.com/blog/introducing-mattermost-entry/) | Good: the page was read |
| Supabase’s free plan allows 200 live connections at a time. | [Supabase](https://supabase.com/docs/guides/realtime/limits) | Good: the page was read |

**Not found:** how SLPUM and its churches talk with each other today, any rule of the National Privacy Commission made for group chats of an organization, and any strong study that measures how much is lost in group chats. So “messages get lost in Messenger” is our reasoning, not a proven fact. Ask the client.

## What to build, in this order

| Step | What people get | Why | Size |
| --- | --- | --- | --- |
| 1. **Talk beside the report** | Questions and answers on the page of a report or request. Now a Shepherd can only send it back with one reason. | The answer is found again next quarter, by the next clerk too. | Small |
| 2. **Notices** | An Admin writes to all places inside theirs, and sees “seen by 9 of 12” and who has not. | A group chat does not show which *church* has not read it. | Small |
| 3. **Goods on the way** | Offer, sent, received. The receiver writes the count, and a difference stays open until someone explains it. | The app now shows who is short and who can share, and stops there. **This is the largest gap in logistics.** | Medium |
| 4. **Phone notices** | “Your report was sent back”, “12 food packs are on the way”. | Nobody opens an app to see if something happened. | Medium |
| 5. **A room for each mission** | Chat for the clerks and Shepherds of one place. | Only if people still ask for it after steps 1 to 4. | Large, because of care for people and not because of code |

Also useful, and small: keep a half-written report on the phone when there is no signal, and Filipino.

## What to leave out

- **One room for everyone.** With hundreds of churches it is noise, and one wrong message reaches all.
- **Private messages, photos and calls.** They bring the most risk, and Messenger already does them.
- **Copying chats from Messenger or Viber** into the app. It would bring in people who never agreed to it.

## What chat changes about privacy

Today the app promises totals, never people. Free writing breaks that promise: sooner or later someone types a sick member’s name. So before step 1:

- Refuse phone numbers, email addresses and ID numbers, as notes do now. **Names cannot be noticed by a program.**
- Say above the box who can read it.
- Let people correct and take back a message, and report one. Limit how fast one person can write.
- Erase talk after a fixed time, such as one year. History and approvals stay.
- Accounts for adults only.
- Ask the data protection officer. This is a new use of data, so the privacy page has to change first.

## How to build it cheaply

- **Look for news every 20 seconds or so while a page is open**, and send phone notices for the rest. No live connection is needed, and the database stays closed to browsers.
- Live chat through Supabase would mean opening part of the database to browsers. [Vercel can keep live connections too](https://vercel.com/docs/functions/websockets), but they end at a time limit and have to start again. Neither is worth it before step 5.
- **Open Sentry Beacon already has a chat**, with replies, corrections, a flood limit and reports. Its rules and lessons can be reused. Its code cannot be pasted in, because it stands on Supabase Auth and a browser that talks to the database.

## For the developers

Zulip, with a channel for each app and a topic for each problem. Decisions still go into GitHub, where the code is. No real names or church figures in either.

## Ask the client first

1. Where do clerks, missions and the union talk today, and what goes wrong there?
2. When goods move between churches, who writes it down, and on what paper?
3. Who may write to all churches at once?
4. Which phones do clerks use, and do they have signal at church?
5. How long should talk be kept?
