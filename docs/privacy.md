# Privacy

This is a description by developers. It is not legal advice.

## What the app holds

| What | Why | Until |
| --- | --- | --- |
| Totals of each church | The reports | Kept |
| Notes, 500 characters at most | To explain a figure | Kept, never public |
| Accounts: a name to show, a username, place, role, a scrambled password | To know who may do what | An Admin erases it |
| The second step: a secret and backup codes, locked with the person’s password, and which devices to remember | So that a password alone opens nothing | Until it is turned off or the account is erased. A device: 30 days |
| Goods on the way: from where, to where, how many, and which account counted | To find what was lost | Kept, never public. The other place sees the place and not the account |
| Shared pages: title, words, tables, who sent it and which account opened it | So that places can tell each other what they see | One year, or until it is taken back. Pages older than a year cannot be opened, and leave the database when anyone sends the next one |
| Messages beside a report, goods or a shared page: the words, which account wrote them, and how far each account has read | To ask and answer where the figure is | One year after the report was due, or after the page was sent. Then nobody can read them, and they leave the database when anyone writes the next one. Words taken back or removed go at once. A backup of the host can hold them longer |
| Who sent, checked, corrected and approved | To follow a figure back | Kept. After erasing, it says “Removed account” |

When someone signs in, tries are counted by username and network address for 15 minutes, and tries at a code by account for a day, in scrambled form, to stop guessing. No email addresses, phone numbers, locations or trackers. Vercel runs the app and Supabase keeps the database, so both companies process what is in the table above, and see the address a visitor connects from. The practice copy keeps nothing.

## How it keeps to that

- A list that asks for a name, birthday, address, phone or ID number is refused.
- A note that holds something like a phone number, an email address or an ID number is refused. **It cannot notice a name.** People have to know not to write one.
- Permission is checked where the data is, not only on the page. A browser cannot reach the database at all.
- Passwords are kept with scrypt. A copy of the database signs nobody in.

- Figures that someone takes into Open Knots stay in that browser until they are cleared there, also after signing out. On a shared computer that matters.
- The second list of a check holds names of places and amounts. Numbers that look like a phone or an ID are refused, but **it cannot notice the name of a person**.

## What the public sees

Only what an Admin published, after looking at the exact copy. Notes, accounts and money are never in it. Counts of 1 to 4 people are hidden. Larger ones are hidden with them, until at least two places are hidden that add up to 10 or more, so the small one cannot be worked out.

**The limit of this:** it looks at one figure of one presentation. Someone who puts two presentations side by side, such as one of the union and one of a mission, could sometimes work out a hidden count. Look at what is already public before you publish.

Relief needs and equipment can be sensitive without being personal. Leave out the names of churches when a list could tell a thief where to go.

## Before real figures go in

The Data Privacy Act of 2012 (Republic Act 10173) treats religious affiliation as sensitive. Accounts are personal information, because they tie a person to a church. So the organization that runs this should:

1. Name a data protection officer, and set `PRIVACY_CONTACT`.
2. Ask that officer or a lawyer whether it has to register with the National Privacy Commission, and on what ground under Section 13 of the Act it keeps the accounts, such as each person’s consent. Settle this before the first real account.
3. Decide whether data may be kept outside the Philippines. The database set up for testing is in Singapore. Supabase has no region in the Philippines. Agree on data processing terms with both companies: the organization stays responsible for what they do with it.
4. Write down who may open the Vercel and Supabase accounts, how long reports are kept, and where backups go. Both accounts need a second step when signing in.
5. Plan for a leak. NPC Circular 16-03 gives 72 hours to report certain ones.
