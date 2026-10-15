// Validates country data files: required fields, unique ids, valid references, sane ages,
// non-overlapping lines on a lane, branches that do not cut through other lines, cost
// entries, and station labels that fit.
// Usage: node scripts/validate.mjs                 (all registered countries)
//        node scripts/validate.mjs site/js/data/jp.js [more files…]
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { layout, x, textWidth } from '../site/js/map.js';

const REGIONS = ['Europe', 'Asia', 'Africa', 'Americas', 'Oceania', 'Middle East'];

const files = process.argv.slice(2);
const countries = files.length
  ? await Promise.all(files.map(async (f) => (await import(pathToFileURL(resolve(f)).href)).default))
  : (await import('../site/js/data/index.js')).countries;

let errors = 0;
let warnings = 0;
const err = (c, msg) => { errors++; console.error(`✖ [${c.id}] ${msg}`); };
const warn = (c, msg) => { warnings++; console.warn(`⚠ [${c.id}] ${msg}`); };

const seenIds = new Set();
for (const c of countries) {
  const before = errors;
  if (seenIds.has(c.id)) err(c, 'duplicate country id');
  seenIds.add(c.id);
  for (const k of ['id', 'iso3', 'region', 'currency', 'name', 'flag', 'summary', 'ageNote', 'compulsory', 'lines', 'stations', 'sources'])
    if (c[k] == null) err(c, `missing field "${k}"`);
  if (c.iso3 && !/^[A-Z]{3}$/.test(c.iso3)) err(c, 'iso3 must be 3 capital letters');
  if (c.currency && !/^[A-Z]{3}$/.test(c.currency)) err(c, 'currency must be an ISO 4217 code');
  if (c.region && !REGIONS.includes(c.region)) err(c, `region must be one of ${REGIONS.join(', ')}`);
  if (c.compulsory && !(c.compulsory.from < c.compulsory.to)) err(c, 'compulsory.from must be < compulsory.to');
  if (c.reviewed != null && !/^\d{4}-\d{2}$/.test(c.reviewed)) err(c, 'reviewed must be YYYY-MM');
  for (const u of c.updates || []) {
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(u.date || '')) err(c, `update "${u.text}" needs a date (YYYY-MM or YYYY-MM-DD)`);
    if (!u.text) err(c, 'update needs text');
    if (u.src == null || !c.sources?.[u.src]) err(c, `update "${u.text}" needs a valid src index`);
  }
  for (const [i, s] of (c.sources || []).entries())
    if (!s.title || !/^https?:\/\//.test(s.url || '')) err(c, `source #${i} needs a title and an http(s) url`);

  const lineIds = new Set();
  for (const l of c.lines || []) {
    if (lineIds.has(l.id)) err(c, `duplicate line id ${l.id}`);
    lineIds.add(l.id);
    if (!/^#[0-9a-f]{6}$/i.test(l.color)) err(c, `line ${l.id} colour must be #rrggbb`);
    if (!Number.isInteger(l.lane)) err(c, `line ${l.id} lane must be an integer`);
    if (!l.desc) warn(c, `line ${l.id} has no description`);
  }
  const ids = new Set();
  for (const s of c.stations || []) {
    if (ids.has(s.id)) err(c, `duplicate station id ${s.id}`);
    ids.add(s.id);
    if (!s.id.startsWith(`${c.id}-`)) warn(c, `station id ${s.id} should start with "${c.id}-"`);
    if (!lineIds.has(s.line)) err(c, `station ${s.id} on unknown line ${s.line}`);
    if (!(s.ages?.length === 2 && s.ages[0] < s.ages[1])) err(c, `station ${s.id} has invalid ages`);
    if (!(Number.isInteger(s.isced) && s.isced >= 0 && s.isced <= 8)) err(c, `station ${s.id} needs an integer ISCED level 0–8`);
    if (!s.desc) warn(c, `station ${s.id} has no description`);
    if (s.cost != null) {
      if (typeof s.cost.amount !== 'number' || s.cost.amount < 0) err(c, `station ${s.id} cost.amount must be a number ≥ 0`);
      if (s.cost.private != null && typeof s.cost.private !== 'number') err(c, `station ${s.id} cost.private must be a number`);
      if (s.cost.src != null && !c.sources?.[s.cost.src]) err(c, `station ${s.id} cost.src ${s.cost.src} is not a valid index into sources`);
      if (s.cost.amount > 0 && s.cost.src == null && !s.cost.estimate) err(c, `station ${s.id} has a non-zero cost without a source: add cost.src, or mark it estimate: true`);
    } else warn(c, `station ${s.id} has no cost`);
    if (s.share != null) {
      if (!(s.share.pct >= 0 && s.share.pct <= 100) || !s.share.of) err(c, `station ${s.id} share needs pct (0–100) and "of"`);
      if (s.share.src == null || !c.sources?.[s.share.src]) err(c, `station ${s.id} share needs a valid src index`);
    }
  }
  for (const l of c.lines || []) {
    if (l.from && !ids.has(l.from)) err(c, `line ${l.id} branches from unknown station ${l.from}`);
    if (!(c.stations || []).some((s) => s.line === l.id)) err(c, `line ${l.id} has no stations`);
  }
  for (const t of c.transfers || []) {
    if (!ids.has(t.from)) err(c, `transfer from unknown station ${t.from}`);
    if (!ids.has(t.to)) err(c, `transfer to unknown station ${t.to}`);
    if (!t.label || !t.desc) warn(c, `transfer ${t.from}→${t.to} needs label and desc`);
  }
  if (errors > before) continue;

  const L = layout(c);
  for (const [lid, sts] of Object.entries(L.byLine))
    for (let i = 1; i < sts.length; i++)
      if (sts[i].ages[0] < sts[i - 1].ages[1] - 1e-9) err(c, `line ${lid}: ${sts[i - 1].id} overlaps ${sts[i].id}`);

  // Horizontal extent of each line in pixels (including the stub from its branch point).
  const extent = (l) => {
    const sts = L.byLine[l.id];
    const start = L.trunk[l.id] ?? (l.from ? x(L.stations[l.from].ages[1]) - 2 : x(sts[0].ages[0]));
    return [start, x(sts[sts.length - 1].ages[1])];
  };
  for (const a of c.lines)
    for (const b of c.lines)
      if (a.id < b.id && a.lane === b.lane) {
        const sa = L.byLine[a.id], sb = L.byLine[b.id];
        const [a0, a1] = [sa[0].ages[0], sa[sa.length - 1].ages[1]];
        const [b0, b1] = [sb[0].ages[0], sb[sb.length - 1].ages[1]];
        if (a0 < b1 && b0 < a1) err(c, `lines ${a.id} and ${b.id} overlap on lane ${a.lane}`);
      }
  // A branch trunk must not cut across a line on an intermediate lane.
  for (const l of c.lines) {
    if (!l.from || L.trunk[l.id] == null) continue;
    const pLane = L.lines[L.stations[l.from].line].lane;
    const [lo, hi] = [Math.min(pLane, l.lane), Math.max(pLane, l.lane)];
    for (const o of c.lines) {
      if (o.id === l.id || o.lane <= lo || o.lane >= hi) continue;
      const [o0, o1] = extent(o);
      if (L.trunk[l.id] > o0 + 2 && L.trunk[l.id] < o1 - 10)
        err(c, `branch ${l.id} (lane ${pLane}→${l.lane}) cuts across line ${o.id} on lane ${o.lane}; reorder lanes`);
    }
  }
  for (const s of c.stations) {
    const sts = L.byLine[s.line];
    const isLast = sts[sts.length - 1] === s;
    const room = x(s.ages[1]) - L.sx[s.id] - 14 + (isLast ? 40 : 0);
    const longest = Math.max(...s.name.split(' ').map((w) => textWidth(w, 12.5)));
    if (longest > room + 4) warn(c, `label "${s.name}" (${s.id}) may overflow (${Math.round(longest)}px > ${Math.round(room)}px); shorten it and put the full name in "local"`);
  }
}

console.log(`\n${countries.length} countries checked: ${errors} error(s), ${warnings} warning(s).`);
process.exit(errors ? 1 : 0);
