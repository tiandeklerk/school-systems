# School Lines

School systems around the world drawn as metro (London Underground–style) lines, lined up by **age** so countries can be compared.

- **Explore a country.** Every stage of schooling is a station, placed at the age pupils usually reach it. Branches show the routes pupils can take, dotted lines show transfers between routes, and diamonds mark exams and diplomas. Shading shows compulsory education and the "must study or train" years. Click a station for its description, key dates, ISCED level, fare, how many people get that far, and the next stops.
- **Compare by age.** Pick up to three countries. The maps are stacked on one shared age axis, with an age cursor, a side-by-side readout, a year-by-year table, attainment bars and a fares table.
- **Show on stations** (toggle):
  - *Ages*: the typical age range.
  - *Fare / year*: typical annual fees at a public provider, with the private-sector fee in the details panel where private provision matters.
  - *Fare to here*: total fees from the start of compulsory school to the end of a stage, along its route.
  - *% reaching*: the share of adults (25+) who completed at least that level (UNESCO-UIS), or the cohort share at that stop where the country's own statistics are available (marked *).
- **Currencies.** Fares can be shown in the local currency, any of the countries' currencies at live exchange rates (open.er-api.com, falling back to World Bank annual averages), **PPP international dollars**, or **% of GDP per capita**. The last two are the fairer ways to compare affordability.
- **Horizontal / vertical maps.** Switch the orientation: vertical maps run age top-to-bottom, which suits phones and is the default on narrow screens. In compare view the countries then sit side by side in columns. The country picker collapses on mobile.
- **Median terminus.** A red dot on each line marks the level at which the median adult's education ends, based on UNESCO-UIS attainment data.

**38 systems:**
- **Europe:** Austria, Belgium (Flanders), Denmark, England, Finland, France, Germany, Ireland, Italy, Netherlands, Norway, Poland, Portugal, Russia, Scotland, Spain, Sweden, Switzerland, Türkiye
- **Americas:** Argentina, Brazil, Canada (Ontario), Chile, Mexico, United States
- **Asia:** China, India, Indonesia, Japan, Singapore, South Korea
- **Middle East:** Saudi Arabia
- **Africa:** Egypt, Kenya, Nigeria, South Africa
- **Oceania:** Australia, New Zealand

The design matches [tiandeklerk.com](https://tiandeklerk.com): the same colours, Inter + JetBrains Mono, the same header, and a shared light/dark preference (`cw-theme` in localStorage, so the choice carries over when hosted on the same domain).

Each country lists its sources inside the app. Fare figures that could not be confirmed against a source are marked as estimates (shown with "~"). Stations with no reliable figure show "?" rather than a guess. Comparable statistics (attainment, PPP, GDP per capita, exchange rates) come from the World Bank API through `scripts/fetch-stats.mjs`.

## Keeping the data fresh

- **Live at runtime:** exchange rates are fetched live in the browser (open.er-api.com, falling back to World Bank averages).
- **Quarterly, automatic:** the `Quarterly data refresh` GitHub Action re-fetches World Bank / UNESCO-UIS statistics, validates the data, audits open gaps and checks every source link. It opens a review issue, plus a PR when the statistics change.
- **Quarterly, researched:** a Claude Code routine follows [RESEARCH.md](RESEARCH.md) to check reforms, exam dates and fees, add dated "Recent changes" entries, and open a PR.

Every country shows when its data was last reviewed, together with its recent changes.

## Run it

It is a plain static site with no build step, framework or server code. Everything lives in `site/`, and all paths are relative.

**Local preview** (the browser needs a server for ES modules; opening `index.html` as a file will not work):

```sh
npm start                 # npx serve site -l 8080
# or
python3 -m http.server 8080 --directory site
```

**Hosting on your blog:** copy the contents of `site/` into a folder in the blog repo, for example `school-lines/`. It will then be served at `https://tiandeklerk.com/school-lines/`. Links use `#` hashes (`#/nl`, `#/compare/nl,en`), so no server rewrite rules are needed. If the blog is built with Jekyll on GitHub Pages, no extra configuration is needed either: no file or folder starts with `_`.

## Project layout

```
site/
  index.html
  css/styles.css
  js/app.js            UI: routing (#/nl, #/nl/<station>, #/compare/nl,en), panel, age cursor, compare view
  js/map.js            SVG metro-map renderer (x-axis = age)
  js/data/index.js     country registry + ISCED labels
  js/data/<cc>.js      one file per country
  js/metrics.js        fares, currency conversion, attainment helpers
  js/data/stats.js     generated World Bank / UIS statistics (do not edit)
scripts/validate.mjs   data checks (ids, references, overlaps, crossing branches, costs, label fit)
scripts/preview.mjs    render one country's map to a PNG
scripts/fetch-stats.mjs  refresh stats.js from the World Bank API
scripts/audit.mjs      list open research gaps (estimates, missing fees, Wikipedia)
scripts/check-links.mjs  check every source URL for dead links
.github/workflows/     PR validation and the quarterly refresh
```

## Adding or correcting a country

See [DATA.md](DATA.md) for the full schema, including the cost and share fields. In short: create `site/js/data/<id>.js`, register it in `site/js/data/index.js`, run `node scripts/fetch-stats.mjs` to fetch its statistics, then run `npm run validate`.

## Accuracy notes

The data was checked against official sources as of October 2026. For example, the Dutch 2025–26 doorstroomtoets timeline: provisional advice 10–31 January, test from late January to 15 February, final advice by 24 March. It also covers the 2025 decision in France *not* to require the brevet for lycée entry, and Germany's return to G9 in most western Länder. Systems change, and regional variation (German Länder, US states) is summarised in the descriptions rather than drawn as separate maps. Corrections are welcome. This is an overview, not official guidance.
