// Renders one country's map to a PNG so you can check the layout without the full app.
// Usage: node scripts/preview.mjs site/js/data/jp.js out.png
// Needs Playwright (globally installed in the dev container).
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { renderMap, maxAgeOf } from '../site/js/map.js';

const [file, out = 'preview.png'] = process.argv.slice(2);
const country = (await import(pathToFileURL(resolve(file)).href)).default;
const svg = renderMap(country, { maxAge: maxAgeOf([country]), cursorAge: 12 });
const css = readFileSync(new URL('../site/css/styles.css', import.meta.url), 'utf8');
const html = `<!doctype html><meta charset="utf-8"><style>${css}</style><body style="margin:0;background:#fff"><div class="mapbox" style="width:max-content">${svg}</div>`;

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
const page = await browser.newPage();
await page.setContent(html);
await (await page.$('.mapbox')).screenshot({ path: out });
await browser.close();
console.log(`wrote ${out}`);
