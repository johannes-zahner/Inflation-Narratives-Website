// "Coverage vs. reality": supply- and demand-driven PCE inflation (SF Fed) against
// NYT demand and supply narrative mentions, as a time series or as a dot plot (Paper 2, Figure 4).
(function () {
  "use strict";
  const { el, esc, dates } = window.StackChart;
  const P = window.PCE_DATA, N = window.NYT_DATA, G = window.NARRATIVE_VIEWS.groups.series;
  const root = document.getElementById("reality");
  if (!root || !P || !N) return;

  // ---------- Data ----------
  const KEYS = N.narratives;
  const DEM = new Set(G.find(s => s.id === "Demand").keys);
  const SUP = new Set(G.find(s => s.id === "Supply").keys);
  const nyt = {};
  N.articles.forEach(a => {
    const c = nyt[a[0].slice(0, 7)] || (nyt[a[0].slice(0, 7)] = { d: 0, s: 0 });
    a[6].forEach(i => { if (DEM.has(KEYS[i])) c.d += 1; else if (SUP.has(KEYS[i])) c.s += 1; });
  });
  const rows = P.months.map(([m, dem, sup, amb]) => ({
    m, dem, sup, amb, nd: (nyt[m] || {}).d || 0, ns: (nyt[m] || {}).s || 0, label: dates.monthLabel(m)
  }));

  const sum = (list, f) => list.reduce((a, r) => a + f(r), 0);
  const mean = (list, f) => sum(list, f) / list.length;
  const fmt = n => n.toLocaleString("en-US");
  const total = mean(rows, r => r.dem + r.sup + r.amb);
  const shareSup = mean(rows, r => r.sup) / total, shareDem = mean(rows, r => r.dem) / total;
  const ND = sum(rows, r => r.nd), NS = sum(rows, r => r.ns);
  const y22 = rows.filter(r => r.m.startsWith("2022"));
  const dem22 = mean(y22, r => r.dem), sup22 = mean(y22, r => r.sup);
  const nd22 = sum(y22, r => r.nd), ns22 = sum(y22, r => r.ns);

  // ---------- Resolution: months, or quarters / years (inflation averaged, mentions summed) ----------
  const RES = {
    month:   { unit: "month",   units: "months",   head: "Month",   sub: "Per month. A narrative mention is one narrative in one article." },
    quarter: { unit: "quarter", units: "quarters", head: "Quarter", sub: "Per quarter: inflation averaged over the months, narrative mentions summed." },
    year:    { unit: "year",    units: "years",    head: "Year",    sub: "Per year: inflation averaged over the months, narrative mentions summed." }
  };
  let res = "month";
  function aggregate(r) {
    if (r === "month") return rows.map(x => Object.assign({ key: x.m, first: x.m }, x));
    const map = new Map();
    rows.forEach(x => {
      const key = r === "year" ? x.m.slice(0, 4) : dates.quarterKey(x.m + "-01");
      if (!map.has(key)) map.set(key, { key, first: x.m, label: r === "year" ? key : dates.quarterLabel(key), list: [] });
      map.get(key).list.push(x);
    });
    return [...map.values()].map(p => ({
      key: p.key, first: p.first, label: p.label,
      dem: mean(p.list, x => x.dem), sup: mean(p.list, x => x.sup), amb: mean(p.list, x => x.amb),
      nd: sum(p.list, x => x.nd), ns: sum(p.list, x => x.ns)
    }));
  }
  let data = aggregate(res);

  // ---------- Static parts ----------
  const stats = root.querySelector(".stats");
  [[`${Math.round(100 * shareSup)}% / ${Math.round(100 * shareDem)}%`, "of PCE inflation was supply- / demand-driven, 2011–2024 average (the rest is ambiguous)"],
   [`${fmt(NS)} / ${fmt(ND)}`, "supply / demand narrative mentions in the NYT, 2011–2024"],
   [`${(ns22 / nd22).toFixed(1)}×`, `as many supply as demand narrative mentions in 2022, when supply drove ${(sup22 / dem22).toFixed(1)}× as much inflation as demand`]]
    .forEach(([v, l]) => stats.append(el("div", { class: "stat" }, el("div", { class: "stat-value", text: v }), el("div", { class: "stat-label", text: l }))));

  const notes = {
    series: `The gap is largest in 2022. Supply contributed ${sup22.toFixed(1)} and demand ${dem22.toFixed(1)} percentage points to inflation on average, but the NYT had ${fmt(ns22)} supply against ${fmt(nd22)} demand narrative mentions.`,
    dots: () => {
      const hi = data.filter(r => r.dem > 1.5), hs = hi.filter(r => r.ns > r.nd).length;
      const u = RES[res];
      return `Each ${u.unit} appears twice in each panel: once for demand narratives (blue) and once for supply narratives (orange). ` +
        `In the ${hi.length} ${hi.length === 1 ? u.unit : u.units} in which demand-driven inflation exceeded 1.5 percentage points${res === "month" ? "" : " on average"}, ` +
        `the NYT had more supply than demand narrative mentions in ${hs}.`;
    }
  };

  const table = root.querySelector(".data-table");
  const n2 = v => v.toFixed(2);
  function renderTable() {
    table.innerHTML = `<thead><tr><th>${RES[res].head}</th><th>Demand-driven inflation (pp)</th><th>Supply-driven inflation (pp)</th><th>Ambiguous (pp)</th><th>NYT demand narrative mentions</th><th>NYT supply narrative mentions</th></tr></thead><tbody>` +
      data.map(r => `<tr><td>${esc(r.label)}</td><td>${n2(r.dem)}</td><td>${n2(r.sup)}</td><td>${n2(r.amb)}</td><td>${r.nd}</td><td>${r.ns}</td></tr>`).join("") + "</tbody>";
  }

  // ---------- Drawing helpers ----------
  const NS_SVG = "http://www.w3.org/2000/svg";
  function svg(tag, attrs = {}, text) {
    const n = document.createElementNS(NS_SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  }
  const linear = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0) * (r1 - r0);
  function niceStep(span, target) {
    const raw = span / target, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => raw <= s);
  }
  const C_DEM = "var(--s1)", C_SUP = "var(--s2)";
  const triangle = (x, y, r) => `M${x},${y - r * 1.15} L${x + r},${y + r * 0.75} L${x - r},${y + r * 0.75} Z`;

  const chartEl = root.querySelector(".reality-chart");
  const tip = chartEl.querySelector(".tooltip");
  const legend = root.querySelector(".r-legend");
  const noteEl = root.querySelector(".r-note");
  let mode = "series";

  // Y range of the inflation components (both panels and both modes share it).
  const infMin = Math.floor(Math.min(...rows.map(r => Math.min(r.dem, r.sup))));
  const infMax = Math.ceil(Math.max(...rows.map(r => Math.max(r.dem, r.sup))));
  let cntStep, cntMax;
  function countScale() {
    const top = Math.max(...data.map(r => Math.max(r.nd, r.ns)));
    cntStep = niceStep(top, 3);
    cntMax = Math.ceil(top / cntStep) * cntStep;
  }

  function tipHtml(r) {
    return `<div class="t-title">${esc(r.label)}</div>` +
      `<div class="t-sub">Contribution to PCE inflation (y/y)</div>` +
      `<div class="t-row"><span class="swatch" style="background:${C_DEM}"></span>Demand-driven<span class="v">${n2(r.dem)} pp</span></div>` +
      `<div class="t-row"><span class="swatch" style="background:${C_SUP}"></span>Supply-driven<span class="v">${n2(r.sup)} pp</span></div>` +
      `<div class="t-sub">NYT narrative mentions</div>` +
      `<div class="t-row"><span class="swatch" style="background:${C_DEM}"></span>Demand narratives<span class="v">${r.nd}</span></div>` +
      `<div class="t-row"><span class="swatch" style="background:${C_SUP}"></span>Supply narratives<span class="v">${r.ns}</span></div>`;
  }
  function showTip(r, x, y) {
    tip.innerHTML = tipHtml(r);
    tip.classList.add("show");
    const box = chartEl.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = x + 14;
    if (left + tw > box.width) left = x - tw - 14;
    tip.style.left = Math.max(0, left) + "px";
    tip.style.top = Math.max(0, Math.min(y - th / 2, box.height - th)) + "px";
  }
  const hideTip = () => tip.classList.remove("show");

  function axisY(g, scale, lo, hi, step, x0, x1, fmtTick) {
    for (let v = lo; v <= hi + 1e-9; v += step) {
      const y = scale(v);
      g.append(svg("line", { class: v === 0 ? "zero" : "gridline", x1: x0, x2: x1, y1: y, y2: y }));
      g.append(svg("text", { class: "tick", x: x0 - 8, y: y + 4, "text-anchor": "end" }, fmtTick(v)));
    }
  }

  // ---------- Time series: two stacked panels sharing the time axis ----------
  function drawSeries(W) {
    const M = { left: cntMax >= 1000 ? 50 : 44, right: 14 }, PH = 170, T1 = 30, GAP = 58, T2 = T1 + PH + GAP, H = T2 + PH + 30;
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img",
      "aria-label": "Two line charts over 2011–2024: demand- and supply-driven contributions to PCE inflation, and monthly NYT demand and supply narrative mentions." });
    const x = linear(0, data.length - 1, M.left, W - M.right);
    const y1 = linear(infMin, infMax, T1 + PH, T1);
    const y2 = linear(0, cntMax, T2 + PH, T2);

    const narrow = W < 560, tx = narrow ? 8 : M.left;
    s.append(svg("text", { class: "panel-title", x: tx, y: T1 - 14 }, narrow ? "What drove inflation (PCE, y/y, pp)" : "What drove inflation: contribution to PCE inflation (y/y), pp"));
    s.append(svg("text", { class: "panel-title", x: tx, y: T2 - 14 }, narrow ? `What the NYT said (mentions per ${RES[res].unit})` : `What the NYT said: narrative mentions per ${RES[res].unit}`));
    const g = svg("g");
    axisY(g, y1, infMin, infMax, 1, M.left, W - M.right, v => String(v));
    axisY(g, y2, 0, cntMax, cntStep, M.left, W - M.right, v => fmt(v));
    s.append(g);

    // years
    const years = [...new Set(data.map(r => r.first.slice(0, 4)))];
    const every = (W - M.left - M.right) / years.length < 34 ? 2 : 1;
    years.forEach((yr, j) => {
      const i0 = data.findIndex(r => r.first.startsWith(yr));
      const i1 = data.length - 1 - data.slice().reverse().findIndex(r => r.first.startsWith(yr));
      [T1 + PH, T2 + PH].forEach(base => s.append(svg("line", { class: "ytick", x1: x(i0), x2: x(i0), y1: base, y2: base + 5 })));
      if (j % every === 0) s.append(svg("text", { class: "tick", x: (x(i0) + x(i1)) / 2, y: T2 + PH + 20, "text-anchor": "middle" }, yr));
    });

    const line = (f, scale) => data.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${scale(f(r)).toFixed(1)}`).join("");
    [[r => r.dem, y1, C_DEM], [r => r.sup, y1, C_SUP], [r => r.nd, y2, C_DEM], [r => r.ns, y2, C_SUP]]
      .forEach(([f, sc, c]) => {
        s.append(svg("path", { class: "r-line", d: line(f, sc), stroke: c }));
        if (data.length < 60) data.forEach((r, i) => s.append(svg("circle", { class: "r-pt", cx: x(i), cy: sc(f(r)), r: data.length < 20 ? 3.5 : 2.5, fill: c })));
      });

    // hover: one guide across both panels
    const guide = svg("g", { class: "guide", visibility: "hidden" });
    const gl = svg("line", { y1: T1, y2: T2 + PH });
    guide.append(gl);
    const dots = [[r => r.dem, y1, C_DEM], [r => r.sup, y1, C_SUP], [r => r.nd, y2, C_DEM], [r => r.ns, y2, C_SUP]]
      .map(([f, sc, c]) => { const d = svg("circle", { r: 4, fill: c }); guide.append(d); return [d, f, sc]; });
    s.append(guide);
    const hit = svg("rect", { class: "hit", x: M.left, y: T1, width: W - M.left - M.right, height: T2 + PH - T1 });
    s.append(hit);
    const move = e => {
      const b = s.getBoundingClientRect();
      const px = (e.clientX - b.left) * (W / b.width);
      const i = Math.max(0, Math.min(data.length - 1, Math.round((px - M.left) / (W - M.left - M.right) * (data.length - 1))));
      const r = data[i], xi = x(i);
      gl.setAttribute("x1", xi); gl.setAttribute("x2", xi);
      dots.forEach(([d, f, sc]) => { d.setAttribute("cx", xi); d.setAttribute("cy", sc(f(r))); });
      guide.setAttribute("visibility", "visible");
      showTip(r, xi * b.width / W, (e.clientY - b.top));
    };
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerdown", move);
    hit.addEventListener("pointerleave", () => { guide.setAttribute("visibility", "hidden"); hideTip(); });
    return s;
  }

  // ---------- Dot plot: narrative mentions against each inflation component ----------
  function drawDots(W) {
    const side = W >= 640;
    const PW = side ? (W - 24) / 2 : W, PH = 260;
    const M = { left: cntMax >= 1000 ? 58 : 50, right: 12, top: 30, bottom: 44 };
    const H = side ? PH + M.top + M.bottom : 2 * (PH + M.top + M.bottom) + 10;
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img",
      "aria-label": "Two dot plots: monthly NYT demand and supply narrative mentions against demand-driven and against supply-driven PCE inflation." });
    const marks = [];
    [["dem", "Demand-driven PCE inflation"], ["sup", "Supply-driven PCE inflation"]].forEach(([key, title], k) => {
      const ox = side ? k * (PW + 24) : 0, oy = side ? 0 : k * (PH + M.top + M.bottom + 10);
      const x = linear(infMin, infMax, ox + M.left, ox + PW - M.right);
      const y = linear(0, cntMax, oy + M.top + PH, oy + M.top);
      s.append(svg("text", { class: "panel-title", x: ox + M.left, y: oy + M.top - 14 }, title));
      const g = svg("g");
      axisY(g, y, 0, cntMax, cntStep, ox + M.left, ox + PW - M.right, v => fmt(v));
      for (let v = infMin; v <= infMax; v += 1) {
        g.append(svg("line", { class: v === 0 ? "zero" : "gridline", x1: x(v), x2: x(v), y1: oy + M.top, y2: oy + M.top + PH }));
        g.append(svg("text", { class: "tick", x: x(v), y: oy + M.top + PH + 18, "text-anchor": "middle" }, String(v)));
      }
      g.append(svg("text", { class: "axis-label", x: (ox + M.left + ox + PW - M.right) / 2, y: oy + M.top + PH + 38, "text-anchor": "middle" }, "Contribution to PCE inflation (y/y), percentage points"));
      s.append(g);
      const layer = svg("g");
      data.forEach((r, i) => {
        const cx = x(r[key]);
        const d = svg("circle", { class: "dot", cx, cy: y(r.nd), r: 3.6, fill: C_DEM });
        const t = svg("path", { class: "dot", d: triangle(cx, y(r.ns), 4.2), fill: C_SUP });
        layer.append(d, t);
        marks.push({ i, panel: k, px: cx, py: y(r.nd), el: d }, { i, panel: k, px: cx, py: y(r.ns), el: t });
      });
      s.append(layer);
    });
    s.append(svg("text", { class: "axis-label", x: 10, y: M.top + PH / 2, transform: `rotate(-90 10 ${M.top + PH / 2})`, "text-anchor": "middle" }, `Mentions per ${RES[res].unit}`));

    // hover: nearest mark, and highlight the same month in both panels
    const hit = svg("rect", { class: "hit", x: 0, y: 0, width: W, height: H });
    s.append(hit);
    let last = -1;
    const move = e => {
      const b = s.getBoundingClientRect();
      const px = (e.clientX - b.left) * (W / b.width), py = (e.clientY - b.top) * (H / b.height);
      let best = null, bd = 900;
      marks.forEach(mk => { const d = (mk.px - px) ** 2 + (mk.py - py) ** 2; if (d < bd) { bd = d; best = mk; } });
      if (!best) { leave(); return; }
      if (best.i !== last) {
        s.classList.add("has-focus");
        marks.forEach(mk => mk.el.classList.toggle("focus", mk.i === best.i));
        last = best.i;
      }
      showTip(data[best.i], best.px * b.width / W, best.py * b.height / H);
    };
    const leave = () => { s.classList.remove("has-focus"); marks.forEach(mk => mk.el.classList.remove("focus")); last = -1; hideTip(); };
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerdown", move);
    hit.addEventListener("pointerleave", leave);
    return s;
  }

  function render() {
    const W = Math.max(300, Math.round(chartEl.clientWidth));
    data = aggregate(res);
    countScale();
    renderTable();
    root.querySelector(".r-sub").textContent = RES[res].sub;
    chartEl.querySelectorAll("svg").forEach(n => n.remove());
    hideTip();
    chartEl.prepend(mode === "series" ? drawSeries(W) : drawDots(W));
    legend.innerHTML = "";
    const item = (shape, c, text) => el("li", {}, el("span", { class: "r-key " + shape, style: `--c:${c}` }), text);
    if (mode === "series") legend.append(item("line", C_DEM, "Demand-driven inflation · demand narratives"), item("line", C_SUP, "Supply-driven inflation · supply narratives"));
    else legend.append(item("dot", C_DEM, "Demand narratives"), item("tri", C_SUP, "Supply narratives"));
    noteEl.textContent = typeof notes[mode] === "function" ? notes[mode]() : notes[mode];
    root.querySelectorAll("[data-role=rmode] button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rmode === mode)));
    root.querySelectorAll("[data-role=rres] button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rres === res)));
  }
  root.querySelectorAll("[data-role=rmode] button").forEach(b => b.addEventListener("click", () => { mode = b.dataset.rmode; render(); }));
  root.querySelectorAll("[data-role=rres] button").forEach(b => b.addEventListener("click", () => { res = b.dataset.rres; render(); }));
  render();
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(render, 120); });
})();
