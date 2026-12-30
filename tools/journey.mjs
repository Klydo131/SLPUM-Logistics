// Walks through the whole app in a real browser, with the practice copy running: node tools/journey.mjs [folder for pictures]
// Needs Playwright. It fails on any error in the page, and on any page that is wider than the screen.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const AT = process.env.AT ?? 'http://localhost:4880', out = process.argv[2], password = 'practice only password';
const browser = await chromium.launch(), errors = [];
async function enter(username, options = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', ...options })).newPage();
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(page.url() + ' ' + m.text()));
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
    await a.click('text=Make a presentation'); await a.fill('[name=title]', 'Browser test'); await a.click('text=Make it'); await a.waitForSelector('text=Only people with an account'); await a.see('presentation');
    const [file] = await Promise.all([a.waitForEvent('download'), a.click('#powerpoint')]); await file.saveAs((out ?? '/tmp') + '/deck.pptx');
    await a.click('text=See what the public would see'); await a.click('text=Make this public'); await a.waitForSelector('text=This presentation is public now');
    const link = await a.getAttribute('.publish a', 'href'), p = await enter(null); await p.goto(AT + link); await p.keyboard.press('ArrowRight'); await p.see('show-public');
    assert.equal(await p.textContent('#where'), '2 of 8'); await p.keyboard.press('End'); assert.ok(await p.isDisabled('#next'));
  })(),
  (async () => { const h = await enter('admin'); await h.see('high-home'); for (const path of ['/people', '/places', '/log', '/requests', '/requests/new', '/requests/new?from=event', '/presentations', '/account']) { await h.goto(AT + path); await h.see('high' + path.replace(/\W+/g, '-')); }
    await h.goto(AT + '/people'); await h.click('text=Add someone'); await h.fill('[name=name]', 'Clerk of Cedar Church'); await h.fill('[name=username]', 'cedar'); await h.click('text=Add and make a sign-in link');
    const link = await h.inputValue('.given input'), n = await enter(null); await n.goto(link); await n.see('join'); await n.fill('[type=password]', 'four words for me'); await n.click('text=Start'); await n.waitForSelector('text=Clerk of Cedar Church'); })(),
  (async () => { const v = await enter(null); await v.see('front'); await v.goto(AT + '/privacy'); await v.see('privacy'); await v.goto(AT + '/signin'); await v.see('signin'); })(),
  (async () => { const v = await enter(null, { ...phone, colorScheme: 'dark' }); await v.see('phone-dark-front'); await v.click('.cards a'); await v.waitForSelector('#bar'); await v.click('#next'); await v.see('show-phone-dark'); })(),
  (async () => { const h = await enter('admin', { ...phone, colorScheme: 'dark' }); for (const path of ['/', '/people', '/requests', '/requests/5?figure=food_packs', '/presentations/1', '/requests/new?from=relief']) { await h.goto(AT + path); await h.see('phone-dark' + path.replace(/\W+/g, '-')); } })(),
]);
assert.deepEqual(errors, []);
await browser.close(); console.log('The whole journey works.');
