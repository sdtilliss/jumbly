// Builds both outputs from src/:
//   dist/artifact.html  - the page fragment published as a claude.ai artifact (words.js is published beside it)
//   site/               - a self-contained folder for any static host; installs to a home screen and plays offline
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const at = p => new URL(p, root);
const read = p => readFileSync(at(p), 'utf8');

const core = read('src/core.js').trimEnd();
let page = read('src/page.html');
if (!page.includes('/*@CORE@*/')) throw new Error('core marker missing');
page = page.replace('/*@CORE@*/', () => core);

mkdirSync(at('dist/'), { recursive: true });
writeFileSync(at('dist/artifact.html'), page);

// ---------- self-hosted site ----------
const GFONTS = /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\n/;
if (!GFONTS.test(page)) throw new Error('font link missing');
const cut = page.indexOf('<style>');
const headBits = page.slice(0, cut).replace(GFONTS, '').split('\n').filter(l => l.trim() && !l.includes('claude:viewport')).join('\n');
const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Jumbly: swipe words out of a grid of letters. Solo or live head-to-head.">
${headBits}
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="icon" type="image/png" href="icons/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Jumbly">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="theme-color" content="#E7EBF5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0D1130" media="(prefers-color-scheme: dark)">
<link rel="preload" href="fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face { font-family: "Bricolage Grotesque"; font-weight: 200 800; font-display: swap; src: url(fonts/bricolage-grotesque.woff2) format("woff2"); }
@font-face { font-family: "Instrument Sans"; font-weight: 400 700; font-display: swap; src: url(fonts/instrument-sans.woff2) format("woff2"); }
:root { padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px); }
</style>
</head>
<body>
${page.slice(cut)}</body>
</html>
`;

rmSync(at('site/'), { recursive: true, force: true });
for (const d of ['site/', 'site/fonts/', 'site/icons/']) mkdirSync(at(d), { recursive: true });
writeFileSync(at('site/index.html'), doc);
const copies = {
  'src/words.js': 'site/words.js',
  'assets/fonts/bricolage-grotesque.woff2': 'site/fonts/bricolage-grotesque.woff2',
  'assets/fonts/instrument-sans.woff2': 'site/fonts/instrument-sans.woff2',
  'assets/fonts/OFL-bricolage-grotesque.txt': 'site/fonts/OFL-bricolage-grotesque.txt',
  'assets/fonts/OFL-instrument-sans.txt': 'site/fonts/OFL-instrument-sans.txt',
  'assets/icons/icon-192.png': 'site/icons/icon-192.png',
  'assets/icons/icon-512.png': 'site/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png': 'site/icons/icon-maskable-512.png',
  'assets/icons/apple-touch-icon.png': 'site/icons/apple-touch-icon.png'
};
for (const [from, to] of Object.entries(copies)) copyFileSync(at(from), at(to));

writeFileSync(at('site/manifest.webmanifest'), JSON.stringify({
  name: 'Jumbly', short_name: 'Jumbly',
  description: 'Swipe words out of a grid of letters. Solo or live head-to-head.',
  start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#E7EBF5', theme_color: '#2F3FA6',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2) + '\n');

// Everything the game needs offline. The version changes whenever any of them changes.
const offline = ['./', 'words.js', 'manifest.webmanifest', 'fonts/bricolage-grotesque.woff2', 'fonts/instrument-sans.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const hash = createHash('sha256');
for (const f of offline) hash.update(readFileSync(at('site/' + (f === './' ? 'index.html' : f))));
const version = hash.digest('hex').slice(0, 12);
writeFileSync(at('site/sw.js'), read('src/sw.js').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(offline)));

console.log(`built dist/artifact.html (${(page.length / 1024).toFixed(0)} KiB) and site/ (offline version ${version})`);
