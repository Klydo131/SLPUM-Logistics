// Walks through the whole app in a real browser, with the practice copy running: node tools/journey.mjs [folder for pictures]
// Needs Playwright. It fails on any error in the page, and on any page that is wider than the screen.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { codeAt, stepAt } from '../lib/second.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const AT = process.env.AT ?? 'http://localhost:4880', out = process.argv[2], password = 'practice only password';
const browser = await chromium.launch(), errors = [];
async function enter(username, options = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', ...options })).newPage();
  page.on('pageerror', e => errors.push(page.url() + ' ' + e)); page.on('console', m => m.type() === 'error' && errors.push(page.url() + ' ' + m.text()));
  page.see = async name => { const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, name + ' is ' + over + ' pixels too wide'); if (out) await page.screenshot({ path: out + '/' + name + '.png', fullPage: !name.startsWith('show') }); };
  await page.goto(AT + '/'); if (!username) return page;
  await page.goto(AT + '/signin'); await page.fill('form.stack [name=username]', username); await page.fill('form.stack [name=password]', password); await page.click('form.stack button'); await page.waitForURL(AT + '/');
  return page;
}
const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };
await Promise.all([
  (async () => {
    const g = await enter('gatherer', phone); await g.see('phone-home');
    await g.click('.jobs a >> nth=0'); await g.fill('.figures input >> nth=0', '31'); await g.waitForFunction(() => document.querySelector('#saved').textContent === 'Saved');
    await g.fill('.figures input >> nth=1', '12'); await g.see('phone-report'); await g.click('text=Send for checking'); await g.waitForSelector('text=Sent. A Shepherd');
    const s = await enter('shepherd'); await s.see('shepherd-home'); await s.goto(g.url()); await s.see('shepherd-check'); await s.click('text=The figures are right'); await s.waitForSelector('text=An Admin approves it next');
    const a = await enter('admin2'); await a.goto(g.url()); await a.click('button:text-is("Approve")'); await a.waitForSelector('text=The figures count now');
    await a.click('.crumb a'); await a.see('request');
    await a.click('a:text-is("Make a presentation")'); await a.fill('[name=title]', 'Browser test'); await a.click('text=Make it'); await a.waitForSelector('text=Only people with an account'); await a.see('presentation');
    const [file] = await Promise.all([a.waitForEvent('download'), a.click('#powerpoint')]); await file.saveAs((out ?? '/tmp') + '/deck.pptx');
    await a.click('text=See what the public would see'); await a.click('text=Make this public'); await a.waitForSelector('text=This presentation is public now');
    const link = await a.getAttribute('.publish a', 'href'), p = await enter(null); await p.goto(AT + link); await p.waitForSelector('html.presenting', { state: 'attached' }); await p.keyboard.press('ArrowRight'); await p.see('show-public');
    assert.equal(await p.textContent('#where'), '2 of 8'); await p.keyboard.press('End'); assert.ok(await p.isDisabled('#next'));
  })(),
  // Many reports from one file, with a row that is not clear, and the second list of a check.
  (async () => { const h = await enter('admin'); await h.goto(AT + '/requests/1'); await h.click('text=Ask the same for another period'); await h.fill('[name=period]', '2024 Q1'); await h.fill('[name=due]', '2030-01-10'); await h.click('text=Send this request'); await h.waitForSelector('text=The request is out');
    await h.click('text=Fill in many from one file'); await h.waitForSelector('text=Download the empty list');
    const csv = 'Period,Organization,Membership,Baptisms\n2024 Q1,Harbor Church,120,4\n2024 Q1,Pier Church,"1,080",\n2024 Q1,Cedar,70,1\n2024 Q1,Palm Church,many,1\n2023 Q4,Coral Church,5,5\n';
    await h.setInputFiles('[type=file]', { name: 'reports.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await h.waitForSelector('text=2 reports are ready'); await h.waitForSelector('text=Is it Cedar Church?'); await h.see('import');
    await h.click('text=Send 2 for checking'); await h.waitForSelector('text=All of them are sent');
    await h.goto(AT + '/requests/5'); await h.click('text=Check another list'); await h.fill('[name=title]', 'Counted at the port'); await h.fill('textarea', 'Place\tPacks\nCoral Church\t10\nPalm Church\t20'); await h.waitForSelector('text=2 rows'); await h.see('check-new'); await h.click('button:text-is("Check the two lists")'); await h.waitForSelector('text=Why the totals differ');
    await h.check('td input >> nth=0'); await h.check('[value=accept]'); await h.fill('[name=why]', 'Counted before the second truck'); await h.click('text=Keep this decision'); await h.waitForSelector('text=Your decision is kept'); await h.waitForSelector('text=Accepted by'); await h.see('check'); })(),
  // Goods go from one church to another, and one is missing when they arrive.
  (async () => { const s = await enter('shepherd'); await s.goto(AT + '/requests/5'); await s.click('text=Move goods'); await s.waitForSelector('text=What could go where'); await s.see('goods-new'); await s.click('text=Arrange something else');
    await s.selectOption('select[name=from]', { label: 'Mangrove Church' }); await s.selectOption('select[name=to]', { label: 'Lighthouse Church' }); await s.fill('.tools [name=hygiene_kits]', '1'); await s.fill('.tools [name=note]', 'By boat'); await s.click('.tools button'); await s.waitForSelector('text=Arranged. The sending place');
    const at = s.url().split('?')[0]; await s.goto(at + '/paper'); await s.see('goods-paper'); assert.equal((await s.pdf({ format: 'A4' })).toString('latin1').match(/\/Type \/Page\b/g).length, 1);
    const a = await enter('admin2', phone); await a.goto(at); await a.fill('[name=hygiene_kits]', '1'); await a.click('text=It is on the way'); await a.waitForSelector('text=On the way. The other place'); await a.waitForSelector('text=You counted these goods');
    const h = await enter('admin', phone); await h.goto(at); await h.fill('[name=hygiene_kits]', '0'); await h.see('phone-goods'); await h.click('text=This is what arrived'); await h.waitForSelector('text=Count differs');
    await s.goto(AT + '/'); await s.see('goods-home'); await s.goto(at); await s.fill('[name=why]', 'It fell into the sea'); await s.click('text=Keep this explanation'); await s.waitForSelector('text=It fell into the sea'); await s.see('goods-done'); await s.goto(AT + '/moves'); await s.see('goods'); })(),
  // A clerk pastes a table from Excel on a phone, and the mission reads it, copies it and sends its own.
  (async () => { const g = await enter('gatherer', phone); await g.goto(AT + '/shared'); await g.see('phone-shared'); await g.click('text=Make a page'); await g.fill('[name=title]', 'Rice for October');
    const put = (page, text) => page.evaluate(t => { const data = new DataTransfer(); data.setData('text/plain', t); document.querySelector('.grid tbody input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); }, text);
    await put(g, 'Name\tPhone\nA\t1'); await g.waitForSelector('text=about single people. Share how many'); await put(g, 'Month\tBags\tNote\nAugust\t12\tok\nSeptember\t20\t\nOctober\t31\t'); await g.waitForSelector('text=3 rows are in. Left out: Note.');
    await g.fill('.edit > label input', 'Bags of rice'); await g.waitForSelector('text=Up from 12 (August) to 31 (October).'); await g.click('text=Add words'); await g.fill('textarea', 'Thank you for the van.'); await g.see('phone-make');
    await g.check('text=Example Coast Mission'); await g.check('[name=sure]'); await g.click('text=Send this page'); await g.waitForSelector('text=It is sent.'); await g.waitForSelector('text=not opened yet'); const at = g.url().split('?')[0];
    const s = await enter('shepherd'); await s.click('.places >> text=Rice for October'); await s.waitForSelector('text=Up from 12'); await s.see('shared-page'); await s.waitForTimeout(500); await g.goto(at); await g.waitForSelector('text=, opened');
    await s.click('text=Make my own page from this'); await s.waitForSelector('text=starts as a copy'); await s.click('text=Bars'); await s.waitForSelector('text=The most is October'); await s.see('make');
    await s.goto(AT + '/requests/5'); await s.click('text=Share the totals'); await s.waitForSelector('text=No church is named'); await s.see('make-totals');
    await g.click('text=Take this page back'); await g.click('text=Erase it now'); await g.waitForSelector('text=It is taken back'); await s.goto(at); await s.waitForSelector('text=This page was taken back'); assert.equal(await s.locator('text=Up from 12').count(), 0);
    const h = await enter('gatherer'); await h.goto(AT + '/shared/1'); await h.see('shared-demo'); const d = await enter('gatherer', { ...phone, colorScheme: 'dark' }); await d.goto(AT + '/shared/1'); await d.see('phone-dark-shared'); })(),
  // A clerk asks beside the report, the Secretariat finds it on the home page and answers, and the clerk sees the answer without loading the page again.
  (async () => { const g = await enter('gatherer', phone); await g.goto(AT + '/'); await g.click('.places >> text=Relief stock'); await g.waitForSelector('.talk'); await g.fill('.talk textarea', 'Do we count the school too?'); await g.click('text=Send message'); await g.waitForSelector('.talk .words >> text=Do we count the school too?'); assert.equal(await g.inputValue('.talk textarea'), '');
    const s = await enter('shepherd'); await s.click('.places >> text=Relief stock'); await s.waitForSelector('.talk .words >> text=Do we count the school too?'); await s.fill('.talk textarea', 'Yes, as one family each.'); await s.click('text=Send message'); await s.waitForSelector('text=Yes, as one family each.'); await s.see('talk');
    await g.fill('.talk textarea', 'Half written'); await g.waitForSelector('text=Yes, as one family each.', { timeout: 30_000 }); assert.equal(await g.inputValue('.talk textarea'), 'Half written'); await g.see('phone-talk');
    await g.click('.talk button:text-is("Take back") >> nth=-1'); await g.waitForSelector('text=Taken back by the writer.'); })(),
  // The approved figures arrive in Open Knots.
  (async () => { const s = await enter('shepherd'); await s.goto(AT + '/requests/5'); await s.click('text=Design slides in Open Knots'); await s.waitForURL('**/studio.html'); await s.waitForFunction(() => [...document.querySelectorAll('main input')].some(i => i.value === 'Lighthouse Church')); assert.equal(await s.evaluate(() => sessionStorage.length), 0); if (out) await s.screenshot({ path: out + '/knots.png' }); await s.click('a:text-is("SLPUM Logistics")'); await s.waitForURL(AT + '/'); })(),
  (async () => { const h = await enter('admin'); await h.see('high-home'); for (const path of ['/people', '/places', '/log', '/requests', '/requests/new', '/requests/new?from=event', '/presentations', '/account']) { await h.goto(AT + path); await h.see('high' + path.replace(/\W+/g, '-')); }
    await h.goto(AT + '/people'); await h.click('text=Add someone'); await h.fill('[name=name]', 'Clerk of Cedar Church'); await h.fill('[name=username]', 'cedar'); await h.click('text=Add and make a sign-in link');
    const link = await h.inputValue('.given input'), n = await enter(null); await n.goto(link); await n.see('join'); await n.fill('[type=password]', 'four words for me'); await n.click('text=Start'); await n.waitForSelector('text=Clerk of Cedar Church'); })(),
  // A new Admin gets nowhere without a second step, sets it up on a phone, and signs in with it.
  (async () => { const h = await enter('admin'); await h.goto(AT + '/people'); await h.click('text=Add someone'); await h.fill('[name=name]', 'Treasurer, Union'); await h.fill('[name=username]', 'treasurer'); await h.selectOption('.new [name=role]', 'admin'); await h.click('text=Add and make a sign-in link'); const link = await h.inputValue('.given input');
    const n = await enter(null, phone), pass = 'four words for me'; await n.goto(link); await n.fill('[type=password]', pass); await n.click('text=Start'); await n.waitForURL('**/account/second'); await n.goto(AT + '/people'); assert.match(n.url(), /account\/second/); await n.see('phone-second');
    await n.fill('[name=password]', pass); await n.click('button:text-is("Go on")'); await n.waitForSelector('.qr'); await n.see('phone-second-qr'); await n.click('text=Type it in by hand'); const secret = (await n.textContent('.key-text')).replace(/ /g, '');
    // What a phone would read from the picture is the same key.
    assert.ok((await n.getAttribute('a[href^="otpauth:"]', 'href')).includes('secret=' + secret));
    await n.fill('[name=code]', '1'); await n.click('button:text-is("Turn it on")'); await n.waitForSelector('text=This code is not right'); const first = stepAt(Date.now()); await n.fill('[name=code]', codeAt(secret, first)); await n.click('button:text-is("Turn it on")'); await n.waitForSelector('text=Keep these backup codes'); await n.see('phone-second-codes'); const backup = await n.textContent('.codes li');
    await n.click('text=I have kept them'); await n.waitForSelector('text=How far each report is'); const out = async () => { await n.click('.me summary'); await n.click('text=Sign out'); await n.waitForSelector('text=From the local church to the union'); await n.goto(AT + '/signin'); await n.fill('form.stack [name=username]', 'treasurer'); await n.fill('form.stack [name=password]', pass); await n.click('form.stack button'); };
    await out(); await n.waitForSelector('text=Now the second step'); await n.see('phone-second-ask'); await n.fill('[name=code]', codeAt(secret, first + 1)); await n.check('[name=remember]'); await n.click('form.stack button'); await n.waitForURL(AT + '/');
    await out(); await n.waitForURL(AT + '/'); await n.context().clearCookies(); await n.goto(AT + '/signin'); await n.fill('form.stack [name=username]', 'treasurer'); await n.fill('form.stack [name=password]', pass); await n.click('form.stack button'); await n.fill('[name=code]', backup); await n.click('form.stack button'); await n.waitForSelector('text=You signed in with a backup code'); })(),
  (async () => { const v = await enter(null); await v.see('front'); await v.goto(AT + '/privacy'); await v.see('privacy'); await v.goto(AT + '/signin'); await v.see('signin'); })(),
  (async () => { const v = await enter(null, { ...phone, colorScheme: 'dark' }); await v.see('phone-dark-front'); await v.click('.cards a'); await v.waitForSelector('html.presenting', { state: 'attached' }); await v.click('#next'); await v.see('show-phone-dark'); })(),
  (async () => { const h = await enter('admin', { ...phone, colorScheme: 'dark' }); for (const path of ['/', '/people', '/requests', '/requests/5?figure=food_packs', '/presentations/1', '/moves', '/shared', '/shared/new', '/requests/new?from=relief']) { await h.goto(AT + path); await h.see('phone-dark' + path.replace(/\W+/g, '-')); } })(),
]);
assert.deepEqual(errors, []);
await browser.close(); console.log('The whole journey works.');
