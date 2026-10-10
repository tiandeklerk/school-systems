# School Lines

School systems drawn as metro (London Underground–style) lines, lined up by **age** so countries can be compared.

- **Explore a country.** Every stage of schooling is a station, placed at the age pupils usually reach it. Branches show the routes pupils can take, dotted lines show transfers between routes, and diamonds mark exams and diplomas. Shading shows compulsory education and the "must study or train" years. Click a station to see its description, key dates, ISCED level, and the next stops from there.
- **Compare by age.** Pick up to three countries. The maps are stacked on one shared age axis, so an age cursor shows what a child of that age is doing in each country. A year-by-year table sits underneath.

Included: 🇳🇱 Netherlands (in depth), 🇬🇧 England, 🇩🇪 Germany, 🇫🇷 France, 🇫🇮 Finland, 🇺🇸 United States. Each country lists its official sources inside the app.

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
scripts/validate.mjs   data checks (ids, references, overlaps, label fit)
```

## Adding or correcting a country

Create `site/js/data/<code>.js`, register it in `site/js/data/index.js`, and run `npm run validate`.

```js
export default {
  id: 'xx', name: 'Country', localName: 'Local name', flag: '🏳️',
  summary: '…', ageNote: 'How ages / cut-off dates work…',
  compulsory: { from: 6, to: 16, label: 'Compulsory 6–16', note: '…',
                extendedTo: 18, extendedLabel: 'Training duty to 18', extendedNote: '…' },
  lines: [
    // lane: vertical position (0 = main trunk, negative = above, positive = below)
    // from: station id this line branches off from
    { id: 'primary', name: 'Primary', color: '#D2322D', lane: 0, desc: '…' },
    { id: 'academic', name: 'Academic', color: '#7A3E9D', lane: -1, from: 'xx-p6', desc: '…' },
  ],
  stations: [
    // ages: [start, end] typical age; isced: 0–8; exam: diploma/exam at the end; events: key moments
    { id: 'xx-p6', line: 'primary', name: 'Grade 6', local: 'Local name', ages: [11, 12], isced: 1,
      desc: '…', exam: 'Primary certificate', events: ['National test (May)'] },
  ],
  transfers: [{ from: 'xx-a', to: 'xx-b', label: 'A → B', desc: 'Conditions, cost in years…' }],
  sources: [{ title: 'Ministry of Education', url: 'https://…' }],
};
```

Conventions: ages are the typical age at the **start** of a stage. Lines on the same lane must not overlap in age. Keep station names short (a 1-year station has about 70px of room); put the full local name in `local`.

## Accuracy notes

The data was checked against official sources as of October 2026. For example, the Dutch 2025–26 doorstroomtoets timeline: provisional advice 10–31 January, test from late January to 15 February, final advice by 24 March. It also covers the 2025 decision in France *not* to require the brevet for lycée entry, and Germany's return to G9 in most western Länder. Systems change, and regional variation (German Länder, US states) is summarised in the descriptions rather than drawn as separate maps. Corrections are welcome. This is an overview, not official guidance.
