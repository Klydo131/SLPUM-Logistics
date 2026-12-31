import { Main } from '../components/parts.jsx';

export default function Page() {
  const contact = process.env.PRIVACY_CONTACT;
  return <Main title="Privacy"><section className="read"><h1>Privacy</h1><p>This app is for totals: how many, never who. It is not a place for member records. Those stay in the church’s own membership system.</p>
    <h2>What is kept about you</h2><p>If you have an account: the name you show, a username, your place and role, a scrambled form of your password, the locked secret of your second step if you use one, and what you did with reports and goods. No email address, phone number or location. If you only read public presentations, the app itself keeps nothing about you.</p>
    <p>One cookie keeps you signed in, for 12 hours at most. If you ask for it, a second one remembers your device for 30 days. There are no trackers.</p>
    <h2>Pages that people share</h2><p>Only the person who made a page and the places it was sent to can open it in the app. The page says which. An Admin above does not see it, unless it was sent to them too. The sender sees which places have opened it, and not which person. The sender can take it back, and then what it said is erased. After a year nobody can open it any more, and it is erased when the next page is sent. Whoever runs the server and the database could read it, so never write secrets there.</p>
    <h2>Where it is kept</h2><p>The app and its database run on the computers of hosting companies that the organization chose. Like any web host, they see the address you connect from. {process.env.HOSTING ? 'They are: ' + process.env.HOSTING + '.' : 'The organization has not written down here which companies they are.'}</p>
    <h2>What the public can see</h2><p>Only presentations that an Admin published. They never hold notes, names of accounts, amounts of money, or where goods are sent. Counts of 1 to 4 people are hidden.</p>
    <h2>Open Knots on your device</h2><p>When you design slides in Open Knots, the figures you take there are kept in that browser until you clear them there. On a shared computer, use its Clear button before you leave.</p>
    <h2>Your rights</h2><p>Under the Data Privacy Act of 2012 you can ask to see, correct or erase what is kept about you. An Admin can erase an account. Your reports stay, without your name.</p>
    <p>{contact ? 'Questions about privacy: ' + contact : 'The organization that runs this app has not written down whom to ask yet. Ask the Admin of your church or mission.'}</p></section></Main>;
}
