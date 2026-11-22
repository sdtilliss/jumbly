// A new deploy replaces the stored copy: next online launch installs it and drops the old one.
import { start, check, sleep } from './lib.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const t = await start();
const swPath = new URL('../site/sw.js', import.meta.url), idx = new URL('../site/index.html', import.meta.url);
const sw0 = readFileSync(swPath, 'utf8'), idx0 = readFileSync(idx, 'utf8');
try {
  const ctx = await t.browser.newContext({ serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  await page.goto(t.url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const k1 = await page.evaluate(() => caches.keys());
  // simulate a deploy
  writeFileSync(idx, idx0.replace('<title>Jumbly</title>', '<title>Jumbly v2</title>'));
  writeFileSync(swPath, sw0.replace(/const VERSION = '[^']+'/, "const VERSION = 'v2test'"));
  await page.reload();                                   // served from the old copy; the browser notices the new worker
  // (waitForFunction treats a returned promise as truthy, so poll from here instead)
  let keys = [];
  for (let i = 0; i < 40; i++) { keys = await page.evaluate(() => caches.keys()); if (keys.length === 1 && keys[0] === 'jumbly-v2test') break; await sleep(250); }
  check(keys.join() === 'jumbly-v2test', 'new version stored in the background, old copy removed');
  await page.reload();
  check(await page.title() === 'Jumbly v2', `new deploy picked up on the next launch (store ${k1[0]} -> jumbly-v2test, old one removed)`);
  console.log('UPDATE OK');
} finally { writeFileSync(swPath, sw0); writeFileSync(idx, idx0); await t.stop(); }
