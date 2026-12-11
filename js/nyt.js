// NYT inflation narratives: stacked time series + article list (metadata only, no text, no links).
(function () {
  "use strict";

  const { el, swatch, dates } = window.StackChart;
  const DATA = window.NYT_DATA;
  const NARR = window.NARRATIVE_BY_KEY;
  const KEYS = DATA.narratives;
  const EVENTS = [
    { date: "2020-03-01", label: "Start of Covid-19" },
    { date: "2022-02-24", label: "Russia invades Ukraine" }
  ];
  const PAGE = 20;

  // Views keep at most five series each, so colours stay distinguishable.
  const VIEWS = {
    type: {
      label: "By type",
      series: [
        { id: "demand",   slot: 1, label: "Demand",              keys: ["Government Spending", "Loose Monetary Policy", "Pent-up Demand", "Demand Shift"] },
        { id: "supply",   slot: 2, label: "Supply",              keys: ["Supply Chain Issues", "Labor Shortage", "Energy Crisis", "Supply Shocks (MISC)"] },
        { id: "pandemic", slot: 3, label: "Pandemic Impact",     keys: ["Pandemic Impact"] },
        { id: "war",      slot: 4, label: "Russia–Ukraine War",  keys: ["Russia-Ukraine War"] },
        { id: "other",    slot: 5, label: "Expectations & price-gouging", keys: ["Inflation Expectations", "Price-Gouging"] }
      ]
    },
    demand: { label: "Demand", series: ["Government Spending", "Loose Monetary Policy", "Pent-up Demand", "Demand Shift"] },
    supply: { label: "Supply", series: ["Supply Chain Issues", "Labor Shortage", "Energy Crisis", "Supply Shocks (MISC)"] },
    events: { label: "Events & other", series: ["Pandemic Impact", "Russia-Ukraine War", "Inflation Expectations", "Price-Gouging"] }
  };
  ["demand", "supply", "events"].forEach(v => {
    VIEWS[v].series = VIEWS[v].series.map((k, i) => ({ id: k, slot: i + 1, label: NARR[k].label, keys: [k] }));
  });

  // ---------- Articles ----------
  const articles = DATA.articles.map(a => ({
    date: a[0], headline: a[1], byline: a[2], section: a[3], page: a[4], words: a[5],
    narr: a[6].map(([i, s]) => ({ key: KEYS[i], score: s })),
    month: a[0].slice(0, 7), quarter: dates.quarterKey(a[0])
  }));
  articles.forEach(a => {
    a.keys = new Set(a.narr.map(n => n.key));
    a.front = a.section === "A" && a.page === 1;
    a.print = !!a.section && a.page > 0;
  });
  const monthTotals = Object.fromEntries(DATA.months.map(([m, all, nar]) => [m, { all, nar }]));

  // ---------- State ----------
  const state = {
    mode: "quarter",
    view: "type",
    visible: new Set(VIEWS.type.series.map(s => s.id)),
    periods: [],
    selected: null,
    series: null,
    sort: "prominence",
    shown: PAGE
  };
  const series = () => VIEWS[state.view].series;
  const seriesById = id => series().find(s => s.id === id);

  function buildPeriods() {
    const map = new Map();
    DATA.months.forEach(([m]) => {
      const key = state.mode === "month" ? m : dates.quarterKey(m + "-01");
      if (!map.has(key)) {
        const firstDate = state.mode === "month" ? m + "-01" : `${key.slice(0, 4)}-${String(key.slice(-1) * 3 - 2).padStart(2, "0")}-01`;
        const label = state.mode === "month" ? dates.monthLabel(m) : dates.quarterLabel(key);
        map.set(key, { key, label, longLabel: label, firstDate, months: [], articles: [], all: 0, nar: 0 });
      }
      const p = map.get(key);
      p.months.push(m);
      p.all += monthTotals[m].all;
      p.nar += monthTotals[m].nar;
    });
    articles.forEach(a => map.get(state.mode === "month" ? a.month : a.quarter).articles.push(a));
    const periods = [...map.values()];
    periods.forEach(p => (p.counts = countsFor(p.articles)));
    return periods;
  }
  // Occurrences (article × narrative), as in the paper's Figure 2.
  function countsFor(list) {
    const c = {};
    series().forEach(s => (c[s.id] = 0));
    list.forEach(a => series().forEach(s => s.keys.forEach(k => { if (a.keys.has(k)) c[s.id] += 1; })));
    return c;
  }
  const inSeries = (a, s) => s.keys.some(k => a.keys.has(k));

  // ---------- DOM ----------
  const root = document.getElementById("nyt");
  const chartEl = root.querySelector(".chart");
  const detailEl = root.querySelector(".detail");

  function renderStats() {
    const total = DATA.months.reduce((a, m) => a + m[1], 0);
    const nar = articles.length;
    const per = articles.reduce((a, x) => a + x.narr.length, 0) / nar;
    const box = root.querySelector(".stats");
    box.innerHTML = "";
    [[total.toLocaleString("en-US"), "inflation-related articles, 2011–2024"],
     [nar.toLocaleString("en-US"), `contain at least one narrative (${(100 * nar / total).toFixed(1)}%)`],
     [per.toFixed(1), "narratives per narrative article, on average"]]
      .forEach(([v, l]) => box.append(el("div", { class: "stat" }, el("div", { class: "stat-value", text: v }), el("div", { class: "stat-label", text: l }))));
  }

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
      periodKeyOf: d => (state.mode === "quarter" ? dates.quarterKey(d) : d.slice(0, 7)),
      ariaUnit: state.mode,
      tooltipHint: p => `${p.nar.toLocaleString("en-US")} of ${p.all.toLocaleString("en-US")} inflation articles contain a narrative. Click to see them.`,
      onSelect: (k, s) => select(k, s, true)
    });
  }

  function renderTable() {
    window.StackChart.renderTable(root.querySelector(".data-table"), state.mode === "quarter" ? "Quarter" : "Month", state.periods, series(), state.visible);
  }

  function select(key, sid, scroll) {
    state.selected = key;
    state.series = sid;
    state.shown = PAGE;
    renderChart();
    renderDetail();
    if (scroll) {
      const r = detailEl.getBoundingClientRect();
      if (r.top > window.innerHeight - 120) detailEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const SORTS = {
    prominence: { label: "Most prominent first", fn: (a, b) => (b.front - a.front) || (b.print - a.print) || ((a.page || 999) - (b.page || 999)) || a.date.localeCompare(b.date) },
    oldest:     { label: "Oldest first",          fn: (a, b) => a.date.localeCompare(b.date) },
    newest:     { label: "Newest first",          fn: (a, b) => b.date.localeCompare(a.date) },
    narratives: { label: "Most narratives first", fn: (a, b) => (b.narr.length - a.narr.length) || a.date.localeCompare(b.date) }
  };

  function placement(a) {
    if (a.front) return el("span", { class: "badge" }, "Front page");
    if (a.print) return el("span", {}, `Print, page ${a.section}${a.page}`);
    return el("span", {}, "Online only");
  }

  function renderDetail() {
    detailEl.innerHTML = "";
    const idx = state.periods.findIndex(p => p.key === state.selected);
    const p = state.periods[idx];
    if (!p) {
      detailEl.append(el("p", { class: "empty-note", text: "Click a bar in the chart to see the articles behind it." }));
      return;
    }
    const prev = state.periods[idx - 1], next = state.periods[idx + 1];
    const share = p.all ? ` (${(100 * p.nar / p.all).toFixed(1)}%)` : "";
    detailEl.append(el("div", { class: "detail-head" },
      el("div", {}, el("h3", { text: p.longLabel }),
        el("div", { class: "meta", text: `${p.all.toLocaleString("en-US")} inflation articles · ${p.nar.toLocaleString("en-US")} with a narrative${share}` })),
      el("div", { class: "pager" },
        el("button", { type: "button", class: "linklike", disabled: prev ? null : "", onclick: () => prev && select(prev.key, null) }, "← Previous"),
        el("button", { type: "button", class: "linklike", disabled: next ? null : "", onclick: () => next && select(next.key, null) }, "Next →")
      )
    ));

    // chips: number of articles per series of the current view
    const present = series().map(s => ({ s, n: p.articles.filter(a => inSeries(a, s)).length })).filter(x => x.n > 0);
    if (present.length) {
      const chips = el("div", { class: "chips", role: "group", "aria-label": "Filter by narrative" });
      chips.append(el("button", { type: "button", class: "chip", "aria-pressed": String(!state.series), onclick: () => select(p.key, null) },
        "All narratives", el("span", { class: "n", text: p.articles.length })));
      present.forEach(({ s, n }) => chips.append(el("button", {
        type: "button", class: "chip", "aria-pressed": String(state.series === s.id), onclick: () => select(p.key, s.id)
      }, swatch(s.slot), s.label, el("span", { class: "n", text: n }))));
      detailEl.append(chips);
    }

    const s = state.series ? seriesById(state.series) : null;
    const list = p.articles.filter(a => !s || inSeries(a, s)).sort(SORTS[state.sort].fn);
    if (!list.length) {
      detailEl.append(el("p", { class: "empty-note", text: "No article in this period contains an inflation narrative." }));
      return;
    }

    const sortSel = el("select", { "aria-label": "Sort articles", onchange: e => { state.sort = e.target.value; state.shown = PAGE; renderDetail(); } },
      Object.entries(SORTS).map(([k, v]) => el("option", { value: k, selected: k === state.sort ? "" : null }, v.label)));
    detailEl.append(el("div", { class: "list-tools" },
      el("span", { class: "muted", text: `${list.length.toLocaleString("en-US")} article${list.length === 1 ? "" : "s"}` }), sortSel));

    const ul = el("ol", { class: "articles" });
    list.slice(0, state.shown).forEach(a => {
      ul.append(el("li", { class: "article" },
        el("div", { class: "a-meta" }, el("span", { text: dates.long(a.date) }), placement(a), el("span", { text: `${a.words.toLocaleString("en-US")} words` })),
        a.headline ? el("div", { class: "a-title", text: a.headline }) : null,
        a.byline ? el("div", { class: "a-byline", text: a.byline }) : null,
        el("div", { class: "a-tags" }, a.narr.map(n => {
          const ser = series().find(x => x.keys.includes(n.key));
          const isActive = s && s.keys.includes(n.key);
          return el("span", { class: "chip small" + (isActive ? " on" : ""), title: `MiniCheck support probability: ${n.score.toFixed(2)}` },
            swatch(ser && state.visible.has(ser.id) ? ser.slot : null), NARR[n.key].label, el("span", { class: "n", text: n.score.toFixed(2) }));
        }))
      ));
    });
    detailEl.append(ul);

    if (list.length > state.shown) {
      detailEl.append(el("button", { type: "button", class: "more", onclick: () => { state.shown += PAGE; renderDetail(); } },
        `Show ${Math.min(PAGE, list.length - state.shown)} more`));
    }
    detailEl.append(el("p", { class: "fineprint", text:
      (articles.some(a => a.headline)
        ? "Article texts and links are not reproduced. Shown are bibliographic metadata from the NYT Article Search API. "
        : "Headlines, bylines, article texts and links are not reproduced. Shown are publication date, print placement and word count from the NYT Article Search API. ") +
      "The number next to each narrative is MiniCheck's support probability. A narrative counts as present above 0.5." }));
  }

  // ---------- Controls ----------
  function setMode(mode) {
    if (mode === state.mode) return;
    const old = state.selected;
    state.mode = mode;
    state.periods = buildPeriods();
    if (old) {
      if (mode === "quarter") state.selected = dates.quarterKey(old + "-01");
      else {
        const q = state.periods.filter(p => dates.quarterKey(p.firstDate) === old);
        state.selected = q.length ? q.slice().sort((a, b) => b.articles.length - a.articles.length)[0].key : null;
      }
    }
    syncButtons(); renderChart(); renderTable(); renderDetail();
  }
  function setView(view) {
    if (view === state.view) return;
    state.view = view;
    state.visible = new Set(series().map(s => s.id));
    state.series = null;
    state.periods = buildPeriods();
    syncButtons(); renderLegend(); renderChart(); renderTable(); renderDetail();
  }
  function syncButtons() {
    root.querySelectorAll("[data-role=mode] button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode)));
    root.querySelectorAll("[data-role=view] button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === state.view)));
    root.querySelector(".chart-sub").textContent =
      `Article mentions per ${state.view === "type" ? "narrative type" : "narrative"}, per ${state.mode}. An article can contain several narratives.`;
  }
  root.querySelectorAll("[data-role=mode] button").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
  root.querySelectorAll("[data-role=view] button").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));

  // ---------- Init ----------
  state.periods = buildPeriods();
  state.selected = "2021-Q4";
  renderStats();
  syncButtons();
  renderLegend();
  renderChart();
  renderTable();
  renderDetail();

  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderChart, 120); });
})();
