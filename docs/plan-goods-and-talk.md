# Plan: goods on the way, then talk beside reports

Written on 31 December 2026. **Both parts are built.** The reasons are in [the research](research-communication.md).

Both can be built and tried in the practice copy, without a real database.

## Part 1: goods on the way

### What people do

1. **Arrange.** On a request, a Shepherd sees who is short and who can share. They press **Move goods**, choose from, to and how many. The numbers are filled in already.
2. **Send.** The sending church counts what leaves and presses **Sent**. It can print one sheet to go with the goods, with room for two signatures.
3. **Receive.** The receiving church counts what arrives and presses **Received**.
4. **Explain.** The same count closes it. Another count keeps it open, on the home page of the Shepherd, until someone writes why.

```
planned  ->  sent  ->  received
   |            \->  differs  ->  settled, with a reason
   \->  cancelled, before it is sent
```

### The rules

| Rule | Why |
| --- | --- |
| A move is arranged by a Shepherd or higher **whose place holds both ends**: the mission between its churches, the union between missions. | A church never sees the reports of another church. This keeps it so. |
| Each end sees this one move and the name of the other place. Nothing else of that place. | It needs to know where the goods go, and no more. |
| Whoever marked it sent cannot mark it received. | The same rule as for reports: nobody checks their own count. |
| Whoever counted cannot explain the difference either. | A loss is not explained away by the one who counted it. |
| The other end is shown as a place, and not as a person. | Who works in another church is not ours to tell. |
| Sent and received counts are never changed afterwards. A mistake is explained beside them. | The trail stays whole. |
| Only things that a request asks “how many are needed” of. Never money, seats or spaces, and no names of drivers. | The app holds no data about single people. |
| Never public. | A list of goods and places tells a thief where to go. |
| A move does not change an approved report. The page shows “12 on the way” beside “30 short”. | A report says what was counted on that day. |
| Planned and sent goods are taken off what a place can still share. | Nobody promises the same chairs twice. |

### The data

- `moves`: from, to, the request it began from, state, version, who arranged it and when.
- The counts stand in the move itself: for each thing planned, sent, received.
- `move_steps`: what happened, by whom, when and why. Only ever added to, like `history`.

### Where it shows

- **Home**: “On its way to you: count it when it arrives.”
- **A request**: the button, and what is on the way.
- **Its own page**: the counts, the steps, the sheet to print.

### It is done when

- A test follows goods from plan to settled, and one breaks each rule above on purpose.
- Two Shepherds who promise the same goods at the same moment cannot both succeed.
- A church opens the address of a move that is not its own, and is told that it does not exist.
- A browser walks it on a phone 360 pixels wide, and the sheet prints on one page.

### Not in the first version

Vehicles and routes, stock lists of a warehouse, expiry dates, scanning codes, and goods that come from outside the church.

## Part 2: talk beside a report

Built on 31 December 2026, with one addition: shared pages have the box too, and there each place that got the page talks with its sender alone.

The owner decided: for team members only, never public. How rooms for teams and talk between two people could follow is in [private talk](research-private-talk.md).

### What people do

Under a report, and under a move of goods, there is a box: **Ask or answer**. A clerk asks “Do we count visitors twice?”, the Shepherd answers there, and the next clerk finds it a quarter later. Home shows “New answer from the Secretariat”.

### The rules

| Rule | Why |
| --- | --- |
| Whoever may open the report may read and write there. For goods: both ends, and the places above both. | No new kind of permission to learn or to get wrong. |
| The box says who can read it, with the names of the places. | People write other things when they know. |
| 500 characters. Phone numbers, email addresses and ID numbers are refused. | The same as for notes. **A name cannot be noticed.** |
| The writer can take a message back. The words go, and a line stays that says so. | Mistakes with someone’s name must be able to go at once. |
| An Admin above can take a message away, with a reason in the activity log. | Someone has to be able to act. |
| At most 10 messages in 10 minutes for each person. | A slip or an angry evening does not flood a page. |
| Words are erased one year after the request was due. The history of the report stays. | Talk is not a record. |
| Never public, never in a file or a presentation. | It is talk between people who work together. |

No talk under a whole request: every church in it would read every other. That belongs to notices, which come later.

### The data

- `talk`: the report or the move, who, when, the words, taken back or not.
- `talk_seen`: until when a person has read it, so Home can say what is new.

### How it stays up to date

An open page looks for news every 20 seconds, and stops when the page is hidden. No live connection. Phone notices come later, for both parts.

### It is done when

- A test shows that a church cannot read talk of another, that words taken back are gone from the database too, and that old words are erased.
- What someone types stays text on the page.
- The privacy page and [privacy.md](privacy.md) say all of this **before** the first message can be written.

## For both parts

- New tables need rights for the app’s own login. The store tests run as that login, so a forgotten right fails there.
- Movement on the page: none is needed.

## Our assumptions, for the client to confirm

1. The mission arranges moves between its churches, and the union between missions. Or may two churches agree by themselves?
2. One person at each end is enough to say sent and received.
3. Keeping talk for one year is right.
4. Everyone with an account is an adult. **Confirmed by the owner.**
