// Checks every source URL in the country data and reports dead links.
// "dead" = 404/410 (the page is gone); "unreachable" = blocked, timed out or
// rate-limited (often bot protection or geo-blocking; usually fine in a browser).
// Usage: node scripts/check-links.mjs [--json]   (exit code 1 when dead links are found)
import { countries } from '../site/js/data/index.js';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const CONCURRENCY = 16;
const TIMEOUT_MS = 20000;

const byUrl = new Map();
for (const c of countries)
  c.sources.forEach((s, i) => {
    if (!byUrl.has(s.url)) byUrl.set(s.url, []);
    byUrl.get(s.url).push(`${c.id}#${i}`);
  });

async function check(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      // Some servers mishandle HEAD; confirm any non-2xx answer with a GET.
      if (method === 'HEAD' && !res.ok) continue;
      return res.status;
    } catch {
      if (method === 'GET') return 0;
    }
  }
  return 0;
}

const urls = [...byUrl.keys()];
const results = [];
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < urls.length) {
      const url = urls[next++];
      results.push({ url, status: await check(url), refs: byUrl.get(url) });
    }
  }),
);

const dead = results.filter((r) => r.status === 404 || r.status === 410);
const unreachable = results.filter((r) => r.status === 0 || r.status === 403 || r.status === 429 || r.status >= 500);
const ok = results.length - dead.length - unreachable.length;

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ checked: results.length, ok, dead, unreachable }, null, 2));
} else {
  console.log(`Checked ${results.length} unique source URLs: ${ok} ok, ${dead.length} dead, ${unreachable.length} unreachable.`);
  for (const r of dead) console.log(`DEAD ${r.status} ${r.url} (${r.refs.join(', ')})`);
  for (const r of unreachable) console.log(`unreachable ${r.status || 'timeout'} ${r.url} (${r.refs.join(', ')})`);
}
process.exit(dead.length ? 1 : 0);
