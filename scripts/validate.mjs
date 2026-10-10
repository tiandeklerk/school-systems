// Validates every country data file: unique ids, valid references, sane ages,
// non-overlapping lines on the same lane, and labels that fit their stations.
// Usage: node scripts/validate.mjs
import { countries } from '../site/js/data/index.js';
import { layout, x, textWidth } from '../site/js/map.js';

let errors = 0;
let warnings = 0;
const err = (c, msg) => { errors++; console.error(`✖ [${c.id}] ${msg}`); };
const warn = (c, msg) => { warnings++; console.warn(`⚠ [${c.id}] ${msg}`); };

for (const c of countries) {
  for (const k of ['id', 'name', 'flag', 'summary', 'ageNote', 'compulsory', 'lines', 'stations', 'sources'])
    if (c[k] == null) err(c, `missing field "${k}"`);
  const lineIds = new Set();
  for (const l of c.lines) {
    if (lineIds.has(l.id)) err(c, `duplicate line id ${l.id}`);
    lineIds.add(l.id);
    if (!/^#[0-9a-f]{6}$/i.test(l.color)) err(c, `line ${l.id} colour must be #rrggbb`);
    if (!Number.isInteger(l.lane)) err(c, `line ${l.id} lane must be an integer`);
  }
  const ids = new Set();
  for (const s of c.stations) {
    if (ids.has(s.id)) err(c, `duplicate station id ${s.id}`);
    ids.add(s.id);
    if (!lineIds.has(s.line)) err(c, `station ${s.id} on unknown line ${s.line}`);
    if (!(s.ages?.length === 2 && s.ages[0] < s.ages[1])) err(c, `station ${s.id} has invalid ages`);
    if (s.isced != null && !(s.isced >= 0 && s.isced <= 8)) err(c, `station ${s.id} ISCED out of range`);
    if (!s.desc) warn(c, `station ${s.id} has no description`);
  }
  for (const l of c.lines) {
    if (l.from && !ids.has(l.from)) err(c, `line ${l.id} branches from unknown station ${l.from}`);
    if (!c.stations.some((s) => s.line === l.id)) err(c, `line ${l.id} has no stations`);
  }
  for (const t of c.transfers || []) {
    if (!ids.has(t.from)) err(c, `transfer from unknown station ${t.from}`);
    if (!ids.has(t.to)) err(c, `transfer to unknown station ${t.to}`);
  }
  if (errors) continue;

  const L = layout(c);
  // Stations on one line must not overlap in age.
  for (const [lid, sts] of Object.entries(L.byLine))
    for (let i = 1; i < sts.length; i++)
      if (sts[i].ages[0] < sts[i - 1].ages[1] - 1e-9) err(c, `line ${lid}: ${sts[i - 1].id} overlaps ${sts[i].id}`);
  // Lines sharing a lane must not overlap.
  const span = (l) => {
    const sts = L.byLine[l.id];
    return [sts[0].ages[0], sts[sts.length - 1].ages[1]];
  };
  for (const a of c.lines)
    for (const b of c.lines)
      if (a.id < b.id && a.lane === b.lane) {
        const [a0, a1] = span(a);
        const [b0, b1] = span(b);
        if (a0 < b1 && b0 < a1) err(c, `lines ${a.id} and ${b.id} overlap on lane ${a.lane}`);
      }
  // Station names should fit in two label rows.
  for (const s of c.stations) {
    const sts = L.byLine[s.line];
    const isLast = sts[sts.length - 1] === s;
    const room = x(s.ages[1]) - L.sx[s.id] - 14 + (isLast ? 40 : 0);
    const longest = Math.max(...s.name.split(' ').map((w) => textWidth(w, 12.5)));
    if (longest > room + 4) warn(c, `label "${s.name}" (${s.id}) may overflow (${Math.round(longest)}px > ${Math.round(room)}px)`);
  }
}

console.log(`\n${countries.length} countries checked: ${errors} error(s), ${warnings} warning(s).`);
process.exit(errors ? 1 : 0);
