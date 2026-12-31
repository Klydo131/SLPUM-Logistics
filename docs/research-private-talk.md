# Private talk for teams and between two people

Research of 31 December 2026. The owner decided: talk is for team members only and never public, and every member is an adult. Nothing here is built yet.

## In short

- **Yes, both can be done privately**: a room for each team, and talk between two members.
- **Privacy comes from who can get in, what is kept, and for how long.** It does not come from the word “private” on a page.
- **Be honest about one limit.** Our app would hide messages from other members and from Admins. It would not hide them from whoever holds the server. For a confession, an illness or a family matter, people should meet, call, or use an app made for secrets, such as Signal.
- **Before the first message is sent**, two things have to be there: a privacy impact assessment, and a second step when signing in.

## What was found

| Finding | Source | How sure |
| --- | --- | --- |
| An organization should have a rule for how long chats are kept, and delete chat history at regular intervals. | [ICRC, Handbook on Data Protection in Humanitarian Action, chapter on messaging apps](https://doi.org/10.1017/9781009414630.017) | Good: the chapter was read |
| Also with encrypted messages, an app can still keep who wrote to whom, and when. | Same chapter | Good: read |
| Someone who builds a messaging app should build privacy in from the start, as the normal setting. | Same chapter | Good: read |
| The Scottish Government does not allow messaging apps on its work devices. Work talk goes through its own systems. | [Its policy](https://www.gov.scot/publications/mobile-messaging-apps-usage-and-policy-guidance/) | Good: read. It is one government’s choice and not a rule for us |
| In the Philippines, watching what staff write needs three things: they know it, there is a real reason, and it is the mildest way. Secret watching is not allowed. | [Inquirer on the National Privacy Commission](https://newsinfo.inquirer.net/1286931/employers-may-monitor-staff-in-workhome-setup-npc), and law firms | Fair: read through search results. It is about employees, and most clerks are volunteers |
| NPC Circular 2023-06 asks for a privacy impact assessment for each system, a rule for who has access, and a second step or something as strong when sensitive data is opened online. Data is kept only as long as it is needed. | [Baker McKenzie](https://insightplus.bakermckenzie.com/bm/data-technology/philippines-minimum-requirements-for-security-of-personal-data-issued-by-the-national-privacy-commission), [NPC questions and answers](https://privacy.gov.ph/wp-content/uploads/2024/12/v12-19-2024_FAQ-NPC-Circular-2023-06_NNJ_JDN.pdf) | Fair: read through search results. The NPC’s site refused to open |

**Not found:** a rule of the NPC made for the group chats of a church. A data protection officer or a lawyer has to confirm all of this.

## Three ways, and what each costs

| Way | Good | Bad |
| --- | --- | --- |
| Messenger and Viber groups, as now | Everyone has them | Someone who leaves the work stays in the group until a person remembers. Personal phone numbers are shared. The church cannot delete anything. |
| Zulip for the teams | Ready today, with private channels and automatic deletion | A second account for each clerk. Not tied to places and reports. |
| **In our app** | The account decides who is in, so leaving the work ends access at once. No phone numbers. Automatic deletion. | We have to build it with care, and answer for it. |

Our advice: Zulip for the developers now. In our app for clerks, Shepherds and Admins, in the way below.

## How it would work

### A room for each team

- Every place has one: the people whose account belongs to it. A mission also has one together with its churches.
- Nobody is added by hand. A new account is in, and a suspended or erased one is out in the same moment.
- The top of the room always shows who can read it.

### Between two people

- Only between members who already work together: the same place, or the place directly above or below. Nobody can write to every account of the union.
- Either one can close the talk or block the other.

### Who can read it

| Who | Team room | Two people |
| --- | --- | --- |
| Its members | Yes | Only these two |
| An Admin who is not in it | No | No |
| The same Admin, after a member reports a message | That message and the few before it | The same |
| The public | Never | Never |
| Whoever holds the server and the database | Could, technically | Could, technically |

An Admin who opens a report leaves a line in the activity log, and the members are told in the privacy page that this can happen. So nobody is watched in secret, and nobody is left alone with harassment.

### What is kept, and for how long

- Rooms: one year. Two people: 90 days. After that the words are erased from the database. The client may choose other times, but not “for ever”.
- Taking a message back erases the words at once.
- No “last seen”, no list of who writes to whom, no reading of phone contacts.
- Notices on a phone say “New message in the team room” and never the words, because a locked phone lies on tables.
- Text only at first. Pictures carry faces and places.
- Phone numbers, email addresses and ID numbers are refused. **A name cannot be noticed.**

### Why not lock messages so that even the server cannot read them

That is called end-to-end encryption. It is the strongest privacy, and it has a price: who loses the phone loses the messages, a reported message is hard to prove, and mistakes in building it are easy to make and hard to see. We should not build our own. If the client needs it, use an app that already has it for those few talks.

## The order

1. A second step when signing in. It protects the reports as well. **Done.**
2. The privacy impact assessment, with the data protection officer, and the new privacy page.
3. Questions and answers beside a report and beside goods, as in [the plan](plan-goods-and-talk.md).
4. Team rooms.
5. Two people.

After each step: use it with one mission for a month, and ask what they still do in Messenger.

## For the client to decide

1. Are one year and 90 days right?
2. Who handles a reported message, and who when it is about that person?
3. May a church clerk write to a clerk of another church, or only up and down?
4. Who is the data protection officer?
