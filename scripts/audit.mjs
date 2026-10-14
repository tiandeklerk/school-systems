// Research audit: lists what is still unfinished in the country data —
// estimated fees, stations without a fee, and Wikipedia citations — plus totals.
// Usage: node scripts/audit.mjs [--json]
import { countries } from '../site/js/data/index.js';

const rows = [];
const totals = { countries: countries.length, stations: 0, lines: 0, transfers: 0, sources: 0, shares: 0, sourcedCosts: 0, estimates: 0, noCost: 0, wikipedia: 0 };

for (const c of countries) {
  totals.stations += c.stations.length;
  totals.lines += c.lines.length;
  totals.transfers += (c.transfers || []).length;
  totals.sources += c.sources.length;
  const estimates = c.stations.filter((s) => s.cost?.estimate).map((s) => s.id);
  const noCost = c.stations.filter((s) => !s.cost).map((s) => s.id);
  const wikipedia = c.sources.flatMap((s, i) => (/wikipedia\.org/.test(s.url) ? [i] : []));
  totals.shares += c.stations.filter((s) => s.share).length;
  totals.sourcedCosts += c.stations.filter((s) => s.cost && !s.cost.estimate).length;
  totals.estimates += estimates.length;
  totals.noCost += noCost.length;
  totals.wikipedia += wikipedia.length;
  if (estimates.length || noCost.length || wikipedia.length) rows.push({ id: c.id, estimates, noCost, wikipedia });
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ totals, open: rows }, null, 2));
} else {
  for (const r of rows) {
    const parts = [];
    if (r.estimates.length) parts.push(`estimates: ${r.estimates.join(', ')}`);
    if (r.noCost.length) parts.push(`no cost: ${r.noCost.join(', ')}`);
    if (r.wikipedia.length) parts.push(`wikipedia sources: #${r.wikipedia.join(', #')}`);
    console.log(`${r.id.padEnd(3)} ${parts.join(' | ')}`);
  }
  console.log('\n' + Object.entries(totals).map(([k, v]) => `${k}: ${v}`).join(', '));
}
