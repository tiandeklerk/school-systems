# Quarterly research review

Education systems change slowly, but fees, exam dates and reforms move every year. The data is
kept fresh by two quarterly jobs:

1. **`Quarterly data refresh` (GitHub Actions)**, on the 1st of January, April, July and October.
   It re-fetches the World Bank / UNESCO-UIS statistics, validates the data, audits open gaps,
   checks every source link, and opens a **"Quarterly data review YYYY-Qn"** issue (plus a PR if
   the statistics changed). No AI is involved; it is free and deterministic.
2. **The quarterly Claude review (a Claude Code routine)** runs a few days later. It follows this
   playbook and opens one pull request with the research changes.

Anyone can also run the review by hand; the steps are the same.

## Playbook for the research review

Work on a new branch named `research/<year>-q<quarter>` from the latest `main`. Read
[DATA.md](DATA.md) first: every rule there applies.

1. **Start from the review issue.** Open the latest issue labelled `data-review`. Fix every
   **dead link** it lists by finding the page's new address (sites move: e.g. Rijksoverheid moved
   to `/documenten/...` in 2026). Keep the same source index; never reorder or delete sources.
   "Unreachable" links are usually bot-blocking and need no action.
2. **Check news and reforms**, for each country (use web search; prefer official sources):
   - new laws or reforms to school structure, compulsory schooling, exams or tracks;
   - changes to exam dates for the coming year;
   - announcements that were "planned" in the data and have now happened (or were dropped).

   For each real change: update the stations/lines/descriptions, add or update sources, and add an
   entry to the country's `updates` list: `{ date: 'YYYY-MM-DD', text, src }`. Keep the text to one
   sentence that says what changed and when it takes effect.
3. **Check fees.** In the quarter when a new school or academic year's fees are published
   (usually Q2–Q3 for the northern hemisphere, Q4–Q1 for the southern), update `cost.amount`
   from the official fee tables and update the year in `costNote`.
4. **Close gaps.** Run `node scripts/audit.mjs` and try to replace remaining `estimate: true`
   fees with sourced figures. Never attach a source that does not support the number.
5. **Bump `reviewed`** (`YYYY-MM`) on each country you checked end to end.
6. **Verify and open the PR.** Run `node scripts/validate.mjs` (0 errors), `node scripts/audit.mjs`,
   and render any country whose structure changed with `node scripts/preview.mjs`. Open one pull
   request titled `Quarterly research review YYYY-Qn` that lists, per country, what changed with
   links to sources, and what could not be verified. Reference the review issue so it closes on merge.

Budget: it is fine to cover the countries in rotation (e.g. a third each quarter) rather than all
38 every time. Always do steps 1 and 5 for any country you touch.
