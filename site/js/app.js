import { countries, byId, ISCED } from './data/index.js';
import { renderMap, layout, maxAgeOf, isActiveAt, ageRange, x as ageX, PX } from './map.js';

const MAX_COMPARE = 3;
const main = document.getElementById('main');
const panel = document.getElementById('panel');

const state = {
  view: 'country', // 'country' | 'compare'
  id: 'nl',
  ids: ['nl', 'en'],
  age: 12,
  selected: null, // { c: countryId, s: stationId }
  focus: null, // { c, line }
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

// ---------- theme ----------
const themeBtn = document.getElementById('themeBtn');
function applyTheme(t) {
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
applyTheme(store.get('theme'));
themeBtn.addEventListener('click', () => {
  const dark =
    document.documentElement.dataset.theme === 'dark' ||
    (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  const next = dark ? 'light' : 'dark';
  applyTheme(next);
  store.set('theme', next);
});

// ---------- routing ----------
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b] = h.split('/');
  if (a === 'compare') {
    const ids = (b || '').split(',').filter((id) => byId[id]).slice(0, MAX_COMPARE);
    state.view = 'compare';
    state.ids = ids.length ? ids : ['nl', 'en'];
  } else {
    state.view = 'country';
    state.id = byId[a] ? a : 'nl';
    state.selected = b && byId[state.id].stations.some((s) => s.id === b) ? { c: state.id, s: b } : state.selected?.c === state.id ? state.selected : null;
  }
}

function setHash(h) {
  if (location.hash !== h) history.replaceState(null, '', h);
}

window.addEventListener('hashchange', () => {
  parseHash();
  render();
});

// ---------- helpers ----------
function compulsoryStatus(c, age) {
  const cp = c.compulsory;
  const a = age + 0.5;
  if (!cp) return { cls: '', text: '' };
  if (a >= cp.from && a < cp.to) return { cls: 'req', text: 'Compulsory education' };
  if (cp.extendedTo && a >= cp.to && a < cp.extendedTo) return { cls: 'ext', text: cp.extendedLabel };
  return { cls: 'opt', text: 'Not compulsory' };
}

function activeStations(c, age) {
  const lines = Object.fromEntries(c.lines.map((l) => [l.id, l]));
  return c.stations
    .filter((s) => isActiveAt(s, age))
    .map((s) => ({ s, l: lines[s.line] }))
    .sort((p, q) => p.l.lane - q.l.lane);
}

function countryPicker(mode) {
  return `<div class="picker" role="group" aria-label="${mode === 'compare' ? 'Countries to compare' : 'Country'}">${countries
    .map((c) => {
      const on = mode === 'compare' ? state.ids.includes(c.id) : state.id === c.id;
      return `<button type="button" class="pick" data-pick="${c.id}" aria-pressed="${on}"><span class="flag" aria-hidden="true">${c.flag}</span>${esc(c.name)}</button>`;
    })
    .join('')}</div>`;
}

function ageControl(maxAge) {
  return `<div class="agectl">
    <label for="age">Age</label>
    <button type="button" class="step" data-step="-1" aria-label="Younger">−</button>
    <input id="age" type="range" min="0" max="${maxAge - 1}" step="1" value="${state.age}">
    <button type="button" class="step" data-step="1" aria-label="Older">+</button>
    <output id="ageOut" for="age">${state.age} years</output>
  </div>`;
}

const keysHtml = `<div class="keys" aria-label="Map key">
  <span><svg width="22" height="16" aria-hidden="true"><line x1="0" y1="11" x2="22" y2="11" stroke="var(--muted)" stroke-width="6" stroke-linecap="round"/><rect x="9" y="1" width="4" height="10" fill="var(--muted)"/></svg>Stage</span>
  <span><svg width="22" height="16" aria-hidden="true"><line x1="0" y1="8" x2="22" y2="8" stroke="var(--muted)" stroke-width="6" stroke-linecap="round"/><circle cx="11" cy="8" r="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/></svg>Interchange</span>
  <span><svg width="26" height="16" aria-hidden="true"><path d="M2 14 C2 4 24 12 24 2" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-dasharray="1 6" stroke-linecap="round"/></svg>Transfer</span>
  <span><svg width="16" height="16" aria-hidden="true"><rect x="4" y="4" width="8" height="8" transform="rotate(45 8 8)" fill="var(--ink)"/></svg>Exam / diploma</span>
  <span><svg width="22" height="16" aria-hidden="true"><rect width="22" height="16" rx="3" fill="var(--band)"/></svg>Compulsory</span>
  <span><svg width="22" height="16" aria-hidden="true"><rect width="22" height="16" rx="3" class="key-hatch"/></svg>Must study/train</span>
</div>`;

// ---------- country view ----------
function renderCountry() {
  const c = byId[state.id];
  const maxAge = maxAgeOf([c]);
  state.age = Math.min(state.age, maxAge - 1);
  const cp = c.compulsory;
  const focusLine = state.focus?.c === c.id ? state.focus.line : null;

  main.innerHTML = `
    ${countryPicker('country')}
    <section class="intro">
      <h2><span class="flag" aria-hidden="true">${c.flag}</span> ${esc(c.name)} ${c.localName !== c.name ? `<span class="local">${esc(c.localName)}</span>` : ''}</h2>
      <p>${esc(c.summary)}</p>
      <div class="facts">
        <div class="fact"><b>Compulsory schooling</b><span>${esc(cp.note)}</span></div>
        ${cp.extendedNote ? `<div class="fact"><b>${esc(cp.extendedLabel)}</b><span>${esc(cp.extendedNote)}</span></div>` : ''}
        <div class="fact"><b>About the ages</b><span>${esc(c.ageNote)}</span></div>
      </div>
    </section>
    <div class="legend" role="group" aria-label="Lines: click to highlight">
      <span class="lbl">Lines</span>
      ${c.lines
        .map(
          (l) =>
            `<button type="button" class="chip" data-line="${l.id}" aria-pressed="${focusLine === l.id}" style="--c:${l.color}" title="${esc(l.desc)}"><i></i>${esc(l.name)}</button>`,
        )
        .join('')}
      ${focusLine ? `<button type="button" class="chip reset" data-line="">Show all</button>` : ''}
    </div>
    ${keysHtml}
    ${ageControl(maxAge)}
    <div class="mapbox" id="mapbox" data-country="${c.id}">${renderMap(c, { maxAge, cursorAge: state.age, selected: state.selected?.c === c.id ? state.selected.s : null, focusLine })}</div>
    <p class="hint">Scroll or drag sideways to follow the lines to the end. Click a station for details, or the age ruler to move the cursor.</p>
    <section class="readout" id="readout">${readoutHtml([c])}</section>
    <section class="cols">
      <div>
        <h3>The lines</h3>
        <ul class="linelist">${c.lines
          .map((l) => `<li><span class="sw" style="--c:${l.color}"></span><div><b>${esc(l.name)}</b><p>${esc(l.desc)}</p></div></li>`)
          .join('')}</ul>
      </div>
      <div>
        <h3>Transfers between lines</h3>
        <ul class="xferlist">${(c.transfers || [])
          .map((t) => `<li><button type="button" class="link" data-goto="${t.from}">${esc(t.label)}</button><p>${esc(t.desc)}</p></li>`)
          .join('')}</ul>
        <h3>Sources</h3>
        <ul class="sources">${c.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul>
      </div>
    </section>`;
  setHash(`#/${c.id}${state.selected?.c === c.id ? '/' + state.selected.s : ''}`);
  scrollToAge(false);
}

function readoutHtml(cs) {
  return `<h3>At age ${state.age}</h3><div class="ro-grid" style="--n:${cs.length}">${cs
    .map((c) => {
      const st = compulsoryStatus(c, state.age);
      const act = activeStations(c, state.age);
      return `<div class="ro-col">
        <div class="ro-head"><span class="flag" aria-hidden="true">${c.flag}</span><b>${esc(c.name)}</b><span class="status ${st.cls}">${esc(st.text)}</span></div>
        ${
          act.length
            ? `<ul>${act
                .map(
                  ({ s, l }) =>
                    `<li><button type="button" class="ro-item" data-c="${c.id}" data-goto="${s.id}" style="--c:${l.color}"><i></i><span><b>${esc(s.name)}</b> <em>${esc(l.name)}</em><small>${ageRange(s)}${s.isced != null ? ` · ISCED ${s.isced}` : ''}</small></span></button></li>`,
                )
                .join('')}</ul>`
            : `<p class="muted">No stage on the map at this age.</p>`
        }
      </div>`;
    })
    .join('')}</div>`;
}

// ---------- compare view ----------
function renderCompare() {
  const cs = state.ids.map((id) => byId[id]);
  const maxAge = maxAgeOf(cs);
  state.age = Math.min(state.age, maxAge - 1);
  main.innerHTML = `
    <p class="compare-intro">Choose up to ${MAX_COMPARE} countries. The maps share one age axis, so a
      vertical slice shows what a child of that age is doing in each country. Drag the age slider
      or click the ruler.</p>
    ${countryPicker('compare')}
    ${keysHtml}
    ${ageControl(maxAge)}
    <div class="mapbox stack" id="mapbox">${stackHtml(cs, maxAge)}</div>
    <p class="hint">Scroll or drag sideways; country names stay pinned on the left.</p>
    <section class="readout" id="readout">${readoutHtml(cs)}</section>
    <section>
      <h3>Year by year</h3>
      <div class="tablewrap"><table class="ybt" id="ybt">
        <thead><tr><th scope="col">Age</th>${cs.map((c) => `<th scope="col"><span class="flag" aria-hidden="true">${c.flag}</span> ${esc(c.name)}</th>`).join('')}</tr></thead>
        <tbody>${Array.from({ length: maxAge }, (_, age) => yearRow(cs, age)).join('')}</tbody>
      </table></div>
    </section>
    <section class="cols">
      ${cs
        .map(
          (c) => `<div><h3><span class="flag" aria-hidden="true">${c.flag}</span> ${esc(c.name)}</h3><p>${esc(c.summary)}</p>
            <p class="muted small"><b>Ages:</b> ${esc(c.ageNote)}</p>
            <p><a href="#/${c.id}">Open the full ${esc(c.name)} map →</a></p></div>`,
        )
        .join('')}
    </section>`;
  setHash(`#/compare/${state.ids.join(',')}`);
  scrollToAge(false);
}

function stackHtml(cs, maxAge) {
  return cs
    .map((c) => {
      const focusLine = state.focus?.c === c.id ? state.focus.line : null;
      return `<div class="stack-row" data-country="${c.id}">
        <div class="stack-label"><span class="flag" aria-hidden="true">${c.flag}</span>${esc(c.name)}</div>
        ${renderMap(c, { maxAge, cursorAge: state.age, selected: state.selected?.c === c.id ? state.selected.s : null, focusLine })}
      </div>`;
    })
    .join('');
}

function yearRow(cs, age) {
  return `<tr data-age="${age}" class="${age === state.age ? 'cur' : ''}"><th scope="row"><button type="button" class="link" data-age="${age}">${age}</button></th>${cs
    .map((c) => {
      const st = compulsoryStatus(c, age);
      const act = activeStations(c, age);
      return `<td class="${st.cls}">${act
        .map(({ s, l }) => `<button type="button" class="tag" data-c="${c.id}" data-goto="${s.id}" style="--c:${l.color}" title="${esc(l.name)}">${esc(s.name)}</button>`)
        .join('')}</td>`;
    })
    .join('')}</tr>`;
}

// ---------- partial updates ----------
function refreshMaps() {
  const box = document.getElementById('mapbox');
  if (!box) return;
  if (state.view === 'country') {
    const c = byId[state.id];
    const focusLine = state.focus?.c === c.id ? state.focus.line : null;
    box.innerHTML = renderMap(c, { maxAge: maxAgeOf([c]), cursorAge: state.age, selected: state.selected?.c === c.id ? state.selected.s : null, focusLine });
  } else {
    const cs = state.ids.map((id) => byId[id]);
    box.innerHTML = stackHtml(cs, maxAgeOf(cs));
  }
}

function refreshAge() {
  const cs = state.view === 'country' ? [byId[state.id]] : state.ids.map((id) => byId[id]);
  refreshMaps();
  const ro = document.getElementById('readout');
  if (ro) ro.innerHTML = readoutHtml(cs);
  const input = document.getElementById('age');
  if (input) input.value = state.age;
  const out = document.getElementById('ageOut');
  if (out) out.textContent = `${state.age} years`;
  document.querySelectorAll('#ybt tr[data-age]').forEach((tr) => tr.classList.toggle('cur', +tr.dataset.age === state.age));
  scrollToAge(true);
}

function scrollToAge(smooth) {
  const box = document.getElementById('mapbox');
  if (!box) return;
  const labelW = state.view === 'compare' ? 120 : 0;
  const cx = ageX(state.age) + PX / 2;
  const left = box.scrollLeft;
  const visible = box.clientWidth - labelW;
  if (!smooth || cx - labelW < left + 60 || cx > left + labelW + visible - 60) {
    box.scrollTo({ left: Math.max(0, cx - labelW - visible / 2), behavior: smooth ? 'smooth' : 'auto' });
  }
}

function setAge(a) {
  const max = +(document.getElementById('age')?.max ?? 30);
  state.age = Math.max(0, Math.min(max, a));
  refreshAge();
}

// ---------- detail panel ----------
function openPanel(cid, sid, { scroll = false } = {}) {
  const c = byId[cid];
  const L = layout(c);
  const s = L.stations[sid];
  if (!s) return;
  state.selected = { c: cid, s: sid };
  const l = L.lines[s.line];
  const seq = L.byLine[s.line];
  const idx = seq.indexOf(s);

  const next = [];
  const prev = [];
  if (idx < seq.length - 1) next.push({ id: seq[idx + 1].id, how: `Next on ${l.name}` });
  for (const ol of c.lines) if (ol.from === s.id && L.byLine[ol.id]) next.push({ id: L.byLine[ol.id][0].id, how: `Branch to ${ol.name}` });
  for (const t of c.transfers || []) if (t.from === s.id) next.push({ id: t.to, how: `Transfer: ${t.label}`, desc: t.desc });
  if (idx > 0) prev.push({ id: seq[idx - 1].id, how: `Previous on ${l.name}` });
  else if (l.from) prev.push({ id: l.from, how: 'Line branches from here' });
  for (const t of c.transfers || []) if (t.to === s.id) prev.push({ id: t.from, how: `Transfer: ${t.label}`, desc: t.desc });

  const stop = (r) => {
    const st = L.stations[r.id];
    const ln = L.lines[st.line];
    return `<li><button type="button" class="stop" data-c="${cid}" data-goto="${r.id}" style="--c:${ln.color}"><i></i><span><b>${esc(st.name)}</b><small>${esc(r.how)} · age ${ageRange(st)}</small>${r.desc ? `<small class="d">${esc(r.desc)}</small>` : ''}</span></button></li>`;
  };

  panel.innerHTML = `
    <div class="panel-bar" style="--c:${l.color}"></div>
    <button type="button" class="close" data-close aria-label="Close details">×</button>
    <p class="crumb"><span class="flag" aria-hidden="true">${c.flag}</span> ${esc(c.name)} · <span class="ln-name" style="--c:${l.color}">${esc(l.name)}</span></p>
    <h2>${esc(s.name)}</h2>
    ${s.local ? `<p class="local">${esc(s.local)}</p>` : ''}
    <dl class="meta">
      <div><dt>Typical age</dt><dd>${ageRange(s)}</dd></div>
      <div><dt>Duration</dt><dd>${+(s.ages[1] - s.ages[0]).toFixed(1)} yr${s.ages[1] - s.ages[0] === 1 ? '' : 's'}</dd></div>
      ${s.isced != null ? `<div><dt>ISCED level</dt><dd>${s.isced} · ${esc(ISCED[s.isced])}</dd></div>` : ''}
    </dl>
    <p>${esc(s.desc)}</p>
    ${s.exam ? `<p class="exam-line"><span class="dia" aria-hidden="true"></span><b>Exam / diploma:</b> ${esc(s.exam)}</p>` : ''}
    ${s.events?.length ? `<h3>Key moments</h3><ul class="events">${s.events.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
    ${next.length ? `<h3>Where to next</h3><ul class="stops">${next.map(stop).join('')}</ul>` : `<p class="muted">End of the line.</p>`}
    ${prev.length ? `<h3>Arriving from</h3><ul class="stops">${prev.map(stop).join('')}</ul>` : ''}
    <p class="muted small">About the line: ${esc(l.desc)}</p>`;
  panel.hidden = false;
  document.body.classList.add('panel-open');
  refreshMaps();
  if (state.view === 'country') setHash(`#/${cid}/${sid}`);
  if (scroll) scrollToStation(cid, sid);
  panel.scrollTop = 0;
}

function closePanel() {
  panel.hidden = true;
  document.body.classList.remove('panel-open');
  const had = state.selected;
  state.selected = null;
  refreshMaps();
  if (state.view === 'country') setHash(`#/${state.id}`);
  if (had) document.querySelector(`.st[data-id="${had.s}"]`)?.focus({ preventScroll: true });
}

function scrollToStation(cid, sid, smooth = true) {
  const box = document.getElementById('mapbox');
  const L = layout(byId[cid]);
  const sx = L.sx[sid];
  if (!box || sx == null) return;
  const labelW = state.view === 'compare' ? 120 : 0;
  const behavior = smooth ? 'smooth' : 'auto';
  box.scrollTo({ left: Math.max(0, sx - labelW - 80), behavior });
  if (state.view === 'compare') box.querySelector(`.stack-row[data-country="${cid}"]`)?.scrollIntoView({ block: 'nearest', behavior });
}

// ---------- events ----------
main.addEventListener('click', (e) => {
  const t = e.target;
  const pick = t.closest('[data-pick]');
  if (pick) {
    const id = pick.dataset.pick;
    if (state.view === 'country') {
      location.hash = `#/${id}`;
    } else {
      let ids = state.ids.includes(id) ? state.ids.filter((i) => i !== id) : [...state.ids, id];
      if (!ids.length) return;
      if (ids.length > MAX_COMPARE) ids = ids.slice(-MAX_COMPARE);
      location.hash = `#/compare/${ids.join(',')}`;
    }
    return;
  }
  const chip = t.closest('.chip[data-line]');
  if (chip) {
    const line = chip.dataset.line;
    state.focus = line && !(state.focus?.line === line && state.focus.c === state.id) ? { c: state.id, line } : null;
    render();
    return;
  }
  const step = t.closest('[data-step]');
  if (step) return setAge(state.age + +step.dataset.step);
  const go = t.closest('[data-goto]');
  if (go) {
    const cid = go.dataset.c || state.id;
    return openPanel(cid, go.dataset.goto, { scroll: true });
  }
  const ageBtn = t.closest('[data-age]');
  if (ageBtn && !t.closest('.st')) return setAge(+ageBtn.dataset.age);
  const st = t.closest('.st');
  if (st) {
    const cid = st.closest('[data-country]')?.dataset.country || state.id;
    return openPanel(cid, st.dataset.id);
  }
  const xg = t.closest('.xfer-g');
  if (xg) {
    const cid = xg.closest('[data-country]')?.dataset.country || state.id;
    return openPanel(cid, xg.dataset.from);
  }
});

main.addEventListener('keydown', (e) => {
  const st = e.target.closest?.('.st');
  if (st && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    const cid = st.closest('[data-country]')?.dataset.country || state.id;
    openPanel(cid, st.dataset.id);
  }
});

main.addEventListener('input', (e) => {
  if (e.target.id === 'age') {
    state.age = +e.target.value;
    refreshAge();
  }
});

panel.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) return closePanel();
  const go = e.target.closest('[data-goto]');
  if (go) openPanel(go.dataset.c, go.dataset.goto, { scroll: true });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.hidden) closePanel();
});

// Drag-to-scroll for the map with a mouse (touch scrolls natively).
let drag = null;
main.addEventListener('pointerdown', (e) => {
  const box = e.target.closest('#mapbox');
  if (!box || e.pointerType !== 'mouse' || e.button !== 0) return;
  drag = { box, x: e.clientX, left: box.scrollLeft, moved: false };
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 4) {
    drag.moved = true;
    drag.box.classList.add('dragging');
  }
  if (drag.moved) drag.box.scrollLeft = drag.left - dx;
});
window.addEventListener('pointerup', () => {
  if (!drag) return;
  const moved = drag.moved;
  drag.box.classList.remove('dragging');
  drag = null;
  if (moved) {
    // Swallow the click that follows a drag.
    window.addEventListener('click', (ev) => ev.stopPropagation(), { capture: true, once: true });
  }
});

// ---------- render ----------
function render() {
  document.getElementById('tab-explore').setAttribute('aria-selected', state.view === 'country');
  document.getElementById('tab-compare').setAttribute('aria-selected', state.view === 'compare');
  document.getElementById('tab-explore').href = `#/${state.id}`;
  document.getElementById('tab-compare').href = `#/compare/${state.ids.join(',')}`;
  if (state.view === 'country') renderCountry();
  else renderCompare();
  if (state.selected && (state.view === 'compare' ? state.ids.includes(state.selected.c) : state.selected.c === state.id)) {
    openPanel(state.selected.c, state.selected.s);
    scrollToStation(state.selected.c, state.selected.s, false);
  } else if (!panel.hidden) {
    panel.hidden = true;
    document.body.classList.remove('panel-open');
    state.selected = null;
  }
}

parseHash();
render();
