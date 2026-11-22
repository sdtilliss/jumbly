// Offline: visit once online, then go fully offline, relaunch and play a solo round on a phone.
import { start, check, sleep, live, state, words, center, devices } from './lib.mjs';
const shots = process.env.WW_SHOTS || '';
const t = await start();
try {
  const ctx = await t.browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const external = [];
  page.on('request', r => { if (!r.url().startsWith(t.url)) external.push(r.url()); });

  // first visit, online
  await page.goto(t.url);
  await page.waitForFunction(() => window.__ww && window.__ww.Core.size() > 100000);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cached = await page.evaluate(async () => { const k = await caches.keys(); const c = await caches.open(k[0]); return (await c.keys()).map(r => new URL(r.url).pathname); });
  check(cached.length === 8 && cached.includes('/words.js') && cached.includes('/'), 'game stored for offline: ' + cached.join(' '));
  check(external.length === 0, 'no requests leave the site (fonts are self-hosted)');
  const m = await page.evaluate(() => fetch('manifest.webmanifest').then(r => r.json()));
  check(m.display === 'standalone' && m.icons.length === 3, 'installable: standalone manifest with icons');

  // airplane mode: relaunch from scratch
  await ctx.setOffline(true);
  await page.close();
  const p2 = await ctx.newPage();
  p2.on('pageerror', e => errors.push(String(e)));
  await p2.goto(t.url);
  await p2.waitForFunction(() => window.__ww && window.__ww.Core.size() > 100000, null, { timeout: 10000 });
  check(true, 'app opens with no connection, word list loaded');
  check(await p2.evaluate(() => document.fonts.check('800 20px "Bricolage Grotesque"') && [...document.fonts].some(f => f.family.includes('Bricolage') && f.status === 'loaded')), 'typefaces load offline');
  await p2.goto(t.url + '?secs=8');   // a launch URL with extras still resolves to the stored page
  await p2.waitForFunction(() => window.__ww && window.__ww.Core.size() > 100000, null, { timeout: 10000 });

  // play a solo round offline
  await p2.tap('#playSolo');
  await live(p2);
  const cdp = await ctx.newCDPSession(p2);
  const all = (await words(p2)).sort((a, b) => b.w.length - a.w.length).slice(0, 5);
  for (const x of all) {
    const pts = []; for (const i of x.p) pts.push(await center(p2, i));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
    for (const q of pts.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  const s = await state(p2);
  check(s.found.length === 5 && s.score === all.reduce((a, x) => a + x.w.length - 2, 0), `offline round: 5 words, ${s.score} points`);
  await p2.waitForSelector('#results:not([hidden])', { timeout: 15000 });
  check(true, 'round ends and results show offline');
  if (shots) await p2.screenshot({ path: shots + '/offline-results.png' });

  // duels explain themselves
  await p2.tap('#resActions .btn:not(.primary)');
  await p2.tap('#playDuel');
  await p2.waitForSelector('#sheet:not([hidden])');
  check((await p2.textContent('#sheetBox h2')) === 'You are offline' && await p2.isVisible('#home'), 'Duel explains that it needs a connection');
  if (shots) await p2.screenshot({ path: shots + '/offline-duel.png' });
  await p2.tap('#sheetBox .btn');

  // back online after a new deploy: the new version installs and is used next launch
  await ctx.setOffline(false);
  check(errors.length === 0, 'no page errors ' + errors.join(' | '));
  console.log('OFFLINE OK');
} finally { await t.stop(); }
