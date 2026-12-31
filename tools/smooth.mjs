// Measures how smooth the app moves, on a processor made four times slower, with a built practice copy running (not npm run demo, which is slower).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const AT = process.env.AT ?? 'http://localhost:4880', browser = await chromium.launch();
async function measure(name, page, start, move, times) {
  const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => { window.frames = []; window.long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.long.push(e.duration))).observe({ type: 'longtask' }); let last; const tick = now => { if (last) window.frames.push(now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  for (let i = 0; i < times; i++) await move(i);
  const { frames, long } = await page.evaluate(() => ({ frames: window.frames.sort((a, b) => a - b), long: window.long }));
  const most = frames[Math.floor(frames.length * .95)];
  console.log(name + ': ' + frames.length + ' frames. Middle ' + frames[frames.length >> 1].toFixed(1) + ' ms, 95 of 100 within ' + most.toFixed(1) + ' ms, longest ' + frames.at(-1).toFixed(1) + ' ms. Work over 50 ms: ' + long.map(x => Math.round(x)).join(', ') + (long.length ? ' ms.' : 'none.'));
  return most;
}
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto(AT + '/'); await page.click('.cards a'); await page.waitForSelector('html.presenting', { state: 'attached' }); await page.waitForTimeout(800);
const slides = await measure('Slides', page, 0, async i => { await page.keyboard.press(i % 8 < 4 ? 'ArrowRight' : 'ArrowLeft'); await page.waitForTimeout(480); }, 12);
const other = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await other.goto(AT + '/signin'); await other.waitForTimeout(800); await other.click('.try li:nth-child(4) button'); await other.waitForURL(AT + '/'); await other.waitForTimeout(500);
const pages = await measure('From page to page', other, 0, async i => { await other.click('nav >> text=' + ['Reports', 'Presentations', 'People', 'Home'][i % 4]); await other.waitForTimeout(700); }, 12);
// Typing in the largest table that a page can hold, with the picture beside it drawn again after each letter.
const maker = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await maker.goto(AT + '/signin'); await maker.waitForTimeout(500); await maker.click('.try li:nth-child(4) button'); await maker.waitForURL(AT + '/'); await maker.goto(AT + '/shared/new'); await maker.fill('.edit > label input', 'Many rows');
await maker.evaluate(() => { const data = new DataTransfer(); data.setData('text/plain', 'Place\tA\tB\tC\n' + Array.from({ length: 60 }, (_, i) => 'Place ' + (i + 1) + '\t' + i + '\t5\t9').join('\n')); document.querySelector('.grid tbody input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); });
await maker.waitForSelector('text=60 rows are in'); await maker.click('.grid tbody td input >> nth=0');
const typing = await measure('Typing in a full table', maker, 0, async i => { await maker.keyboard.press(String(i % 9 + 1)); if (i % 6 === 5) await maker.keyboard.press('Enter'); await maker.waitForTimeout(120); }, 40);
// Typing a message while the box renews itself.
await maker.goto(AT + '/moves/1'); await maker.waitForSelector('.talk textarea'); await maker.click('.talk textarea');
const message = await measure('Writing a message', maker, 0, async i => { await maker.keyboard.press('abcdefgh'[i % 8]); await maker.waitForTimeout(120); }, 60);
await browser.close(); assert.ok(message < 40, 'Writing is slow.'); assert.ok(typing < 40, 'Typing is slow.'); assert.ok(slides < 20 && pages < 20, 'It is not smooth.');
