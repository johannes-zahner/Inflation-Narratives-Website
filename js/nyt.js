// NYT inflation narratives: stacked time series + article list (metadata only, no text, no links).
(function () {
  "use strict";

  const { el, swatch, dates } = window.StackChart;
  const DATA = window.NYT_DATA;
  const NARR = window.NARRATIVE_BY_KEY;
  const KEYS = DATA.narratives;
  const EVENTS = [
    { date: "2020-03-01", label: "Start of COVID-19" },
    { date: "2022-02-24", label: "Russia invades Ukraine" }
  ];
  const PAGE = 20;

  // Views: the three narrative groups aggregated, or the single narratives of one group (js/narratives.js).
  const VIEWS = window.NARRATIVE_VIEWS;

  // ---------- Articles ----------
  const articles = DATA.articles.map(a => ({
    date: a[0], headline: a[1], byline: a[2], section: a[3], page: a[4], words: a[5],
    narr: a[6].map(i => ({ key: KEYS[i] })),
    month: a[0].slice(0, 7), quarter: dates.quarterKey(a[0]), year: a[0].slice(0, 4)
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
    view: "groups",
    visible: new Set(VIEWS.groups.series.map(s => s.id)),
    periods: [],
    selected: null,
    series: null,
    shown: PAGE
  };
  const series = () => VIEWS[state.view].series;
  const seriesById = id => series().find(s => s.id === id);

  // Period key of a date (YYYY-MM-DD) at the current resolution.
  const periodKey = d => (state.mode === "month" ? d.slice(0, 7) : state.mode === "quarter" ? dates.quarterKey(d) : d.slice(0, 4));
  const UNIT_HEAD = { month: "Month", quarter: "Quarter", year: "Year" };

  function buildPeriods() {
    const map = new Map();
    DATA.months.forEach(([m]) => {
      const key = periodKey(m + "-01");
      if (!map.has(key)) {
        const label = state.mode === "month" ? dates.monthLabel(m) : state.mode === "quarter" ? dates.quarterLabel(key) : key;
        map.set(key, { key, label, longLabel: label, firstDate: m + "-01", months: [], articles: [], all: 0, nar: 0 });
      }
      const p = map.get(key);
      p.months.push(m);
      p.all += monthTotals[m].all;
      p.nar += monthTotals[m].nar;
    });
    articles.forEach(a => map.get(a[state.mode]).articles.push(a));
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
      periodKeyOf: periodKey,
      ariaUnit: state.mode,
      tooltipHint: p => `${p.nar.toLocaleString("en-US")} of ${p.all.toLocaleString("en-US")} inflation articles contain a narrative. Click to see them.`,
      onSelect: (k, s) => select(k, s, true)
    });
  }

  function renderTable() {
    window.StackChart.renderTable(root.querySelector(".data-table"), UNIT_HEAD[state.mode], state.periods, series(), state.visible);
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

  const chronological = (a, b) => a.date.localeCompare(b.date);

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
    const list = p.articles.filter(a => !s || inSeries(a, s)).sort(chronological);
    if (!list.length) {
      detailEl.append(el("p", { class: "empty-note", text: "No article in this period contains an inflation narrative." }));
      return;
    }

    detailEl.append(el("div", { class: "list-tools" },
      el("span", { class: "muted", text: `${list.length.toLocaleString("en-US")} article${list.length === 1 ? "" : "s"}, in chronological order` })));

    const ul = el("ol", { class: "articles" });
    list.slice(0, state.shown).forEach(a => {
      ul.append(el("li", { class: "article" },
        el("div", { class: "a-meta" }, el("span", { text: dates.long(a.date) }), placement(a), el("span", { text: `${a.words.toLocaleString("en-US")} words` })),
        a.headline ? el("div", { class: "a-title", text: a.headline }) : null,
        a.byline ? el("div", { class: "a-byline", text: a.byline }) : null,
        el("div", { class: "a-tags" }, a.narr.map(n => {
          const ser = series().find(x => x.keys.includes(n.key));
          const isActive = s && s.keys.includes(n.key);
          return el("span", { class: "chip small" + (isActive ? " on" : "") },
            swatch(ser && state.visible.has(ser.id) ? ser.slot : null), NARR[n.key].label);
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
        ? "Headline, publication date, print placement and word count: data provided by The New York Times (Article Search API). Article texts are not reproduced. "
        : "Article texts and headlines are not reproduced. Publication date, print placement and word count: data provided by The New York Times (Article Search API). ") +
      "A narrative is either present in an article or not: it counts as present if MiniCheck's score for it is above 0.5." }));
  }

  // ---------- Controls ----------
  function setMode(mode) {
    if (mode === state.mode) return;
    const old = state.periods.find(p => p.key === state.selected);
    state.mode = mode;
    state.periods = buildPeriods();
    if (old) {
      // keep the selection: the period that contains the old one, or the busiest period inside it
      const inside = state.periods.filter(p => p.months.some(m => old.months.includes(m)));
      state.selected = inside.length ? inside.slice().sort((x, y) => y.articles.length - x.articles.length)[0].key : null;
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
      `Narrative mentions per ${state.view === "groups" ? "narrative group" : "narrative"}, per ${state.mode}. A mention is one narrative in one article; an article can contain several.`;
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
