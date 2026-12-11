// FOMC inflation narratives: stacked time series + paragraph reader.
(function () {
  "use strict";

  const { el, swatch, dates } = window.StackChart;
  const DATA = window.FOMC_DATA;
  const NARR = window.NARRATIVE_BY_KEY;
  const UNSCHEDULED = new Set(["2020-03-03", "2020-03-15"]);
  const EVENTS = [
    { date: "2020-03-01", label: "Start of COVID-19" },
    { date: "2022-02-24", label: "Russia invades Ukraine" }
  ];

  // Every narrative that occurs in the press conferences, each as its own series.
  // Government Spending, Inflation Expectations and Price-Gouging never occur.
  const SERIES = [
    { id: 1, slot: 1, label: "Supply Chain Issues", keys: ["Supply Chain Issues"] },
    { id: 2, slot: 2, label: "Labor Shortage",      keys: ["Labor Shortage"] },
    { id: 3, slot: 3, label: "Pandemic Impact",     keys: ["Pandemic Impact"] },
    { id: 4, slot: 4, label: "Energy Crisis",       keys: ["Energy Crisis"] },
    { id: 5, slot: 5, label: "Pent-up Demand",      keys: ["Pent-up Demand"] },
    { id: 6, slot: 6, label: "Russia–Ukraine War",  keys: ["Russia-Ukraine War"] },
    { id: 7, slot: 7, label: "Demand Shift",        keys: ["Demand Shift"] },
    { id: 8, slot: 8, label: "Monetary Policy",     keys: ["Loose Monetary Policy"] },
    { id: 9, slot: 9, label: "Supply Shocks (misc.)", keys: ["Supply Shocks (MISC)"] }
  ];
  const series = () => SERIES;
  const seriesById = id => series().find(s => s.id === id);
  const seriesOfKey = k => series().find(s => s.keys.includes(k));
  const slotOfKey = k => (seriesOfKey(k) ? seriesOfKey(k).slot : null);
  const transcriptUrl = iso => `https://www.federalreserve.gov/mediacenter/files/FOMCpresconf${iso.replace(/-/g, "")}.pdf`;

  function countSeries(meetings) {
    const c = Object.fromEntries(series().map(s => [s.id, 0]));
    meetings.forEach(m => m.paragraphs.forEach(p => p.narratives.forEach(k => {
      const s = seriesOfKey(k);
      if (s) c[s.id] += 1;
    })));
    return c;
  }
  const sumCounts = c => Object.values(c).reduce((a, b) => a + b, 0);

  function buildPeriods(mode) {
    if (mode === "meeting") {
      return DATA.meetings.map(m => ({
        key: m.date, label: dates.short(m.date), longLabel: dates.long(m.date),
        firstDate: m.date, meetings: [m], counts: countSeries([m])
      }));
    }
    const first = dates.parse(DATA.meetings[0].date).y;
    const last = dates.parse(DATA.meetings[DATA.meetings.length - 1].date).y;
    const out = [];
    for (let y = first; y <= last; y++) for (let q = 1; q <= 4; q++) {
      const key = `${y}-Q${q}`;
      const ms = DATA.meetings.filter(m => dates.quarterKey(m.date) === key);
      out.push({
        key, label: dates.quarterLabel(key), longLabel: dates.quarterLabel(key),
        firstDate: `${y}-${String(q * 3 - 2).padStart(2, "0")}-01`,
        meetings: ms, counts: countSeries(ms)
      });
    }
    return out;
  }

  const state = {
    mode: "meeting",
    visible: new Set(SERIES.map(s => s.id)),
    periods: [],
    selected: null,
    series: null,
    expanded: new Set()
  };

  const root = document.getElementById("fomc");
  const chartEl = root.querySelector(".chart");
  const detailEl = root.querySelector(".detail");
  const subEl = root.querySelector(".chart-sub");

  function renderLegend() {
    window.StackChart.renderLegend(root.querySelector(".legend"), series(), state.visible, () => { renderLegend(); renderChart(); renderTable(); });
  }

  function renderChart() {
    window.StackChart.draw({
      container: chartEl,
      periods: state.periods,
      series: series(),
      visible: state.visible,
      selected: state.selected,
      selectedSeries: state.series,
      events: EVENTS,
      periodKeyOf: d => (state.mode === "quarter" ? dates.quarterKey(d) : d),
      ariaUnit: state.mode === "quarter" ? "quarter" : "press conference",
      tooltipHint: p => state.mode === "quarter"
        ? `${p.meetings.length} press conference${p.meetings.length === 1 ? "" : "s"}. Click to read.`
        : "Click to read the paragraphs.",
      onSelect: (k, s) => select(k, s, true)
    });
  }

  function renderTable() {
    window.StackChart.renderTable(root.querySelector(".data-table"),
      state.mode === "quarter" ? "Quarter" : "Press conference", state.periods, series(), state.visible);
  }

  function select(key, series, scroll) {
    state.selected = key;
    state.series = series;
    renderChart();
    renderDetail();
    if (scroll) {
      const r = detailEl.getBoundingClientRect();
      if (r.top > window.innerHeight - 120) detailEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const paragraphMatches = (p, sid) => sid ? p.narratives.some(k => (seriesOfKey(k) || {}).id === sid) : p.narratives.length > 0;

  function renderDetail() {
    detailEl.innerHTML = "";
    const idx = state.periods.findIndex(p => p.key === state.selected);
    const p = state.periods[idx];
    if (!p) {
      detailEl.append(el("p", { class: "empty-note", text: "Click a bar in the chart to read the paragraphs behind it." }));
      return;
    }
    const total = sumCounts(p.counts);
    const mentions = `${total} narrative mention${total === 1 ? "" : "s"}`;
    const meta = state.mode === "quarter"
      ? `${p.meetings.length} press conference${p.meetings.length === 1 ? "" : "s"} · ${mentions}`
      : `Press conference${UNSCHEDULED.has(p.key) ? " (unscheduled)" : ""} · ${mentions}`;

    const prev = state.periods[idx - 1], next = state.periods[idx + 1];
    detailEl.append(el("div", { class: "detail-head" },
      el("div", {}, el("h3", { text: p.longLabel }), el("div", { class: "meta", text: meta })),
      el("div", { class: "pager" },
        el("button", { type: "button", class: "linklike", disabled: prev ? null : "", onclick: () => prev && select(prev.key, null) }, "← Previous"),
        el("button", { type: "button", class: "linklike", disabled: next ? null : "", onclick: () => next && select(next.key, null) }, "Next →")
      )
    ));

    const present = series().filter(s => p.counts[s.id] > 0);
    if (present.length) {
      const chips = el("div", { class: "chips", role: "group", "aria-label": "Filter by narrative" });
      chips.append(el("button", { type: "button", class: "chip", "aria-pressed": String(!state.series), onclick: () => select(p.key, null) }, "All narratives"));
      present.forEach(s => chips.append(el("button", {
        type: "button", class: "chip", "aria-pressed": String(state.series === s.id), onclick: () => select(p.key, s.id)
      }, swatch(s.slot), s.label, el("span", { class: "n", text: p.counts[s.id] }))));
      detailEl.append(chips);
    }

    p.meetings.forEach(m => detailEl.append(renderMeeting(m)));
  }

  function renderMeeting(m) {
    const sid = state.series;
    const hits = m.paragraphs.filter(par => paragraphMatches(par, sid));
    const expanded = state.expanded.has(m.date);

    const wrap = el("div", { class: "meeting" });
    wrap.append(el("div", { class: "meeting-head" },
      state.mode === "quarter" ? el("h4", { text: `Press conference, ${dates.long(m.date)}${UNSCHEDULED.has(m.date) ? " (unscheduled)" : ""}` }) : el("span"),
      el("div", { class: "links" },
        el("button", {
          type: "button", class: "linklike", "aria-expanded": String(expanded),
          onclick: () => { expanded ? state.expanded.delete(m.date) : state.expanded.add(m.date); renderDetail(); }
        }, expanded ? "Show narrative paragraphs only" : `Show full opening statement (${m.paragraphs.length} paragraphs)`),
        el("a", { href: transcriptUrl(m.date), target: "_blank", rel: "noopener" }, "Transcript (PDF) ↗")
      )
    ));

    if (!hits.length && !expanded) {
      wrap.append(el("p", { class: "empty-note", text: sid
        ? `No paragraph with “${seriesById(sid).label}” in this press conference.`
        : "No inflation narrative was coded in this press conference." }));
      return wrap;
    }

    (expanded ? m.paragraphs : hits).forEach(par => {
      const isHit = paragraphMatches(par, sid);
      const tags = par.narratives.map(k => el("span", { class: "chip small" }, swatch(slotOfKey(k)), NARR[k] ? NARR[k].label : k));
      wrap.append(el("div", { class: "para" + (expanded ? (isHit ? " hit" : " context") : "") },
        el("div", { class: "p-meta" }, `Paragraph ${par.n} of ${m.paragraphs.length}`, tags),
        el("p", { class: "p-text", text: par.text })
      ));
    });
    return wrap;
  }

  function setMode(mode) {
    if (mode === state.mode) return;
    const old = state.periods.find(p => p.key === state.selected);
    state.mode = mode;
    state.periods = buildPeriods(mode);
    state.series = null;
    if (old) {
      if (mode === "quarter") state.selected = dates.quarterKey(old.firstDate);
      else {
        const best = old.meetings.slice().sort((a, b) => sumCounts(countSeries([b])) - sumCounts(countSeries([a])))[0];
        state.selected = best ? best.date : null;
      }
    }
    syncControls();
    renderChart(); renderTable(); renderDetail();
  }
  function syncControls() {
    root.querySelectorAll(".segmented[data-role=mode] button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode)));
    subEl.textContent = `Paragraphs containing each narrative, ${state.mode === "quarter" ? "per quarter" : "per press conference"}`;
  }
  root.querySelectorAll(".segmented[data-role=mode] button").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));

  state.periods = buildPeriods(state.mode);
  state.selected = "2021-12-15"; // the December 2021 press conference discussed in the paper
  syncControls();
  renderLegend();
  renderChart();
  renderTable();
  renderDetail();

  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderChart, 120); });
})();
