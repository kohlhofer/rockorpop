// Renders the link-preview image for each preset tape into
// public/og-image/tapes/<slug>.png: the cassette with its real label, large,
// on its background, without the page's buttons.
//
//   npm run dev                     # in another terminal
//   npm run generate-tape-og        # or: node scripts/generate-tape-og.mjs http://localhost:3000
//
// Set PUPPETEER_EXECUTABLE_PATH to use an installed Chrome instead of
// puppeteer's own download.

import puppeteer from 'puppeteer';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3000';
const presets = JSON.parse(await readFile('src/lib/presets.json', 'utf8'));
const outDir = join('public', 'og-image', 'tapes');
await mkdir(outDir, { recursive: true });

const PREVIEW_CSS = `
  nav, footer, body > article, body > footer, .app main + footer { display: none !important; }
  .app main [class*="rounded-full"] { display: none !important; }
  .app > div { min-height: 630px !important; }
  .app main > div { padding: 0 !important; height: 630px; justify-content: center; }
  .tape { transform: scale(1.75); }
`;

const browser = await puppeteer.launch({ headless: true, args: ['--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });

for (const preset of presets) {
  await page.goto(`${base}/${preset.url}`, { waitUntil: 'networkidle2' });
  await page.addStyleTag({ content: PREVIEW_CSS });
  await page.waitForSelector('.tape-cover svg');
  await page.evaluate(() => document.fonts.ready);
  const path = join(outDir, `${preset.slug}.png`);
  await page.screenshot({ path, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(path);
}

await browser.close();
