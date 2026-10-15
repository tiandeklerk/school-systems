# Country data guide

Each country is one ES module in `site/js/data/<id>.js` that `export default`s an object.
Register it in `site/js/data/index.js` and add its ISO3 code by re-running `node scripts/fetch-stats.mjs`,
which pulls the comparable statistics (attainment, PPP, GDP per capita, exchange rates).

Check your file with:

```sh
node scripts/validate.mjs site/js/data/<id>.js       # data checks (must have 0 errors)
node scripts/preview.mjs  site/js/data/<id>.js out.png  # render the map to a PNG and look at it
```

Look at `site/js/data/nl.js` for a complete example.

## Country fields

| field | meaning |
|---|---|
| `id` | short lowercase id (usually ISO 3166 alpha-2, e.g. `jp`; sub-national systems get their own: `en` England, `sc` Scotland) |
| `iso3` | ISO 3166 alpha-3 used for World Bank statistics (`GBR` for England/Scotland, `BEL` for Flanders) |
| `region` | one of `Europe`, `Asia`, `Africa`, `Americas`, `Oceania`, `Middle East` |
| `currency` | ISO 4217 code of the costs (`JPY`) |
| `name`, `localName`, `flag` | display name, name in the local language, flag emoji |
| `summary` | 3–5 sentences: structure, when and how pupils are sorted, main routes, how higher education works |
| `ageNote` | how ages / cut-off dates work, regional variation |
| `compulsory` | `{ from, to, label, note, extendedTo?, extendedLabel?, extendedNote? }` (ages; the extended part is a training/participation duty beyond full-time compulsory school) |
| `reviewed` | month the country's data was last checked end-to-end, `YYYY-MM` |
| `updates` | optional news log: `[{ date: 'YYYY-MM-DD', text, src }]` of recent reforms or fee changes, shown as "Recent changes" (newest five) |
| `costNote` | one or two sentences on what the costs mean in this country (public vs private, what is free, year of the figures) |
| `lines` | the routes (see below) |
| `stations` | the stages (see below) |
| `transfers` | dotted links between routes: `{ from, to, label, desc }` |
| `sources` | `[{ title, url }]`: official sources first (ministry, statistics office, Eurydice, UNESCO/OECD) |

## Lines

```js
{ id: 'gym', name: 'Gymnasium', color: '#7A3E9D', lane: -2, from: 'de-k4', desc: '…' }
```

- `lane` is the vertical position: 0 is the main trunk (early years → primary), negative lanes are drawn above it and positive lanes below it. Put academic routes above and vocational routes below.
- `from` is the station a line branches off. The branch leaves through a vertical "trunk" just before the end of that station. A trunk must not cross a line on a lane in between, and the validator reports this. Order lanes so that a branch never jumps over another line that is still running at that age.
- A line that continues on the *same* lane as its parent (e.g. primary → lower secondary) is drawn as a straight continuation in the new colour.
- Lines on the same lane must not overlap in age.
- Colours: mid-tone hex values that read on both white and dark backgrounds. Use `#7C8A93` (grey) for early years/childcare. Use distinct hues for parallel routes.

## Stations

```js
{
  id: 'jp-e1', line: 'elem', name: 'Grade 1', local: '小学1年 Shōgaku 1-nen',
  ages: [6, 7],            // typical age at the start and end of this stage
  isced: 1,                // ISCED 2011 level 0–8 (required)
  desc: '…',               // what happens here, selection, exams, notable facts
  exam: 'Diploma name',    // optional: exam / diploma at the end of this stage
  events: ['…'],           // optional: key moments with dates
  cost: { amount: 0, note: 'free in public schools', src: 3 },   // see below
  share: { pct: 23, of: 'of 15-year-olds attend …', src: 5 },     // optional, see below
}
```

- Station names must be short (a 1-year station has room for about 10 characters). Put the full or local name in `local`.
- Stages may be grouped (e.g. `Grades 1–6`) when the individual years add nothing, but keep years separate where a big event happens.
- Ages are *typical* ages at the start of the stage (school year). Tertiary stages use the typical entry age; mention gap years etc. in `desc`.

## Costs ("fares")

`cost` is the **typical out-of-pocket fee a family pays per year** for this stage at a **public / state-funded** provider, in the country's `currency`, for the latest year available (2025/26 or the most recent).

- Include tuition, compulsory registration, enrolment or exam fees charged by the institution.
- Exclude living costs, transport, meals, uniforms, devices and books, unless they are compulsory charges by the institution. Exclude voluntary contributions, but mention them in `note`.
- `amount: 0` means free at the point of use. Every station should have a `cost`.
- `private` (optional) is the typical annual fee at a private provider, where private provision is substantial (e.g. Japan's private universities, Indian private schools). Mention the share of pupils/students in private provision in `note` when you know it.
- For tertiary, use the fee for a domestic (or EU, where relevant) undergraduate at a public institution. If fees vary, use the most common or median figure and explain in `note`. If there is no tuition, use 0 and mention any small semester/admin fee as the amount when it is mandatory.
- For childcare (ISCED 0 before compulsory school), give a typical parental fee for a full-time subsidised/public place, after universal subsidies, and say so in `note`.
- `src` is the index (0-based) into `sources` of the page that supports the figure. Every non-zero amount must have one, unless it is marked `estimate: true`.
- `estimate: true` marks a figure you could not confirm against a source (e.g. derived or typical values). Don't attach a `src` that doesn't actually support the number. The app shows estimates with a "~" and an "unverified estimate" note. Prefer leaving `cost` out over guessing.
- `note` is a short explanation (≤ 25 words).

## Shares (optional)

`share` is the **share of the age cohort at this stop**, using an official statistic (e.g. "% of pupils in year 3 of secondary who are in vwo"). Use it only with a citable source (`src`) and say what the percentage is of (`of`). When no share is given, the app shows the UIS figure "% of adults (25+) who completed at least this ISCED level", which is fetched automatically.

## Accuracy

- Verify every structural fact, age and cost against official or authoritative sources, and cite them in `sources`. Prefer ministries, statistics offices, Eurydice, UNESCO-UIS, the OECD and national exam boards; use reputable secondary sources only to fill gaps.
- Describe recent reforms with dates, and say when something varies by region (state, province or Land).
- Do not invent precise numbers. If a figure is an estimate, say "about" in `note`/`desc`.
