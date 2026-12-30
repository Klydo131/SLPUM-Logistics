// Measures how smooth the slides move, on a processor made four times slower, with the practice copy running.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const AT = process.env.AT ?? 'http://localhost:4880', browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto(AT + '/'); await page.click('.cards a'); await page.waitForSelector('#bar'); await page.waitForTimeout(500);
const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.evaluate(() => { window.frames = []; window.long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.long.push(e.duration))).observe({ type: 'longtask' }); let last; const tick = now => { if (last) window.frames.push(now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
for (let i = 0; i < 12; i++) { await page.keyboard.press(i % 8 < 4 ? 'ArrowRight' : 'ArrowLeft'); await page.waitForTimeout(480); }
const { frames, long } = await page.evaluate(() => ({ frames: window.frames.sort((a, b) => a - b), long: window.long }));
const mid = frames[frames.length >> 1], most = frames[Math.floor(frames.length * .95)];
console.log(frames.length + ' frames. Middle ' + mid.toFixed(1) + ' ms, 95 of 100 within ' + most.toFixed(1) + ' ms, longest ' + frames.at(-1).toFixed(1) + ' ms. Work over 50 ms: ' + long.length + '.');
await browser.close(); assert.ok(most < 20 && !long.length, 'The slides are not smooth.');
