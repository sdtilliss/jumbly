// Renders the app icons into assets/icons/ (run once; the PNGs are committed).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const font = readFileSync(new URL('../assets/fonts/bricolage-grotesque.woff2', import.meta.url)).toString('base64');
// A 2x2 corner of the board: J U / M B, with the gold thread running J -> U -> B.
const html = (size, pad) => `<!doctype html><style>
@font-face{font-family:B;font-weight:200 800;src:url(data:font/woff2;base64,${font}) format("woff2")}
html,body{margin:0;width:${size}px;height:${size}px;background:#2F3FA6}
.g{position:absolute;inset:${pad}px;display:grid;grid-template-columns:1fr 1fr;gap:${size * .05}px}
.t{display:grid;place-items:center;border-radius:22%;background:#fff;color:#171C3F;font:800 ${size * .27}px/1 B;box-shadow:0 ${size * .025}px 0 #B7C0DD}
.s{background:#F2A000;color:#171C3F;border-radius:40%;box-shadow:0 ${size * .025}px 0 #A86F00}
svg{position:absolute;inset:0;width:100%;height:100%}
</style><div class="g"><div class="t s">J</div><div class="t s">U</div><div class="t">M</div><div class="t s">B</div></div>`;
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, pad] of [['icon-512.png', 512, 70], ['icon-192.png', 192, 26], ['apple-touch-icon.png', 180, 24], ['icon-maskable-512.png', 512, 112]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(html(size, pad));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: new URL('../assets/icons/' + name, import.meta.url).pathname });
}
await b.close();
console.log('icons written');
