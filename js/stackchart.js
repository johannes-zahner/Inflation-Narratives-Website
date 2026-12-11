// Shared stacked-bar time-series chart (vanilla SVG, no dependencies).
//
// drawStackChart(opts) re-renders the chart into opts.container. Options:
//   periods      [{ key, label, longLabel, firstDate: "YYYY-MM-DD", counts: { [seriesId]: n } }]
//   series       [{ id, label, slot }]  stack order bottom -> top; slot = CSS colour var --s<slot>
//   visible      Set of series ids to draw
//   selected     period key or null;  selectedSeries: series id or null
//   events       [{ date, label }]  vertical markers
//   periodKeyOf  date -> period key (for the event markers)
//   tooltipHint  (period) -> string shown under the counts
//   onSelect     (periodKey, seriesId|null) => void
//   ariaUnit     e.g. "quarter"
(function () {
  "use strict";
  const SVGNS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs = {}) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function niceStep(max) {
    const raw = max / 4;
    const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
    for (const m of [1, 2, 2.5, 5, 10]) if (raw <= m * pow) return Math.max(1, m * pow);
    return 10 * pow;
  }

  function drawStackChart(o) {
    const chartEl = o.container;
    const tooltip = chartEl.querySelector(".tooltip");
    chartEl.querySelectorAll("svg").forEach(n => n.remove());

    const mini = !!o.mini;
    const W = Math.max(mini ? 200 : 320, chartEl.clientWidth);
    const H = mini ? 110 : W < 560 ? 240 : 300;
    const M = mini ? { top: 4, right: 0, bottom: 4, left: 0 } : { top: 28, right: 8, bottom: 28, left: 40 };
    const iw = W - M.left - M.right, ih = H - M.top - M.bottom;
    const periods = o.periods;
    const vis = o.series.filter(s => o.visible.has(s.id));
    const color = s => `var(--s${s.slot})`;

    const totals = periods.map(p => vis.reduce((a, s) => a + (p.counts[s.id] || 0), 0));
    const maxTot = Math.max(4, ...totals);
    const step = niceStep(maxTot);
    const yMax = Math.ceil(maxTot / step) * step;
    const y = v => M.top + ih - (v / yMax) * ih;
    const band = iw / periods.length;
    const barW = Math.max(2, Math.min(24, band * 0.72));
    const gap = band < 8 ? 1 : 2;
    const xBand = i => M.left + i * band;

    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group",
      "aria-label": `Stacked bar chart, one bar per ${o.ariaUnit}` });

    if (!mini) {
    // grid + y ticks
    const grid = svg("g", { class: "grid tick" });
    for (let v = 0; v <= yMax; v += step) {
      if (v > 0) grid.append(svg("line", { x1: M.left, x2: W - M.right, y1: y(v), y2: y(v) }));
      const t = svg("text", { x: M.left - 8, y: y(v) + 4, "text-anchor": "end" });
      t.textContent = v >= 10000 ? `${v / 1000}K` : v.toLocaleString("en-US");
      grid.append(t);
    }
    root.append(grid);

    // event markers
    (o.events || []).forEach(ev => {
      if (!periods.length || ev.date < periods[0].firstDate) return;
      const key = o.periodKeyOf(ev.date);
      const i = periods.findIndex(p => p.key >= key);
      if (i < 0) return;
      const x = Math.round(xBand(i)) + 0.5;
      root.append(svg("line", { class: "marker-line", x1: x, x2: x, y1: M.top - 14, y2: M.top + ih }));
      const t = svg("text", { class: "marker", x: x + 5, y: M.top - 5 });
      t.textContent = ev.label;
      root.append(t);
    });

    // x labels: years (thinned when crowded)
    const xl = svg("g", { class: "tick" });
    const years = [...new Set(periods.map(p => p.firstDate.slice(0, 4)))];
    const yearW = iw / years.length;
    const every = yearW < 34 ? 2 : 1;
    years.forEach((yr, j) => {
      const idx = periods.map((p, i) => (p.firstDate.startsWith(yr) ? i : -1)).filter(i => i >= 0);
      const a = idx[0], b = idx[idx.length - 1];
      if (a > 0) xl.append(svg("line", { x1: xBand(a), x2: xBand(a), y1: M.top + ih, y2: M.top + ih + 6, stroke: "var(--axis)" }));
      if (j % every) return;
      const t = svg("text", { x: (xBand(a) + xBand(b + 1)) / 2, y: H - 8, "text-anchor": "middle" });
      t.textContent = every > 1 ? `’${yr.slice(2)}` : yr;
      xl.append(t);
    });
    root.append(xl);
    }

    // columns
    periods.forEach((p, i) => {
      const isSel = p.key === o.selected;
      if (mini) {
        const g = svg("g", {});
        const cx = xBand(i) + (band - barW) / 2;
        let acc = 0;
        vis.forEach(s => {
          const v = p.counts[s.id] || 0;
          if (!v) return;
          const y0 = y(acc), y1 = y(acc + v);
          acc += v;
          g.append(svg("rect", { x: cx, y: y1, width: barW, height: Math.max(0.5, y0 - y1), style: `fill:${color(s)}` }));
        });
        root.append(g);
        return;
      }
      const g = svg("g", {
        class: "col" + (isSel ? " selected" : ""),
        tabindex: "0", role: "button", "data-index": i,
        "aria-label": `${p.longLabel}: ${totals[i]} narrative mention${totals[i] === 1 ? "" : "s"}. Press Enter to read more.`
      });
      g.append(svg("rect", { class: "hit", x: xBand(i), y: M.top, width: Math.max(1, band), height: ih, rx: band > 8 ? 4 : 0 }));
      g.append(svg("rect", { class: "sel-mark", x: xBand(i) + (band - barW) / 2, y: M.top + ih + 3, width: barW, height: 3, rx: 1.5 }));

      const cx = xBand(i) + (band - barW) / 2;
      let acc = 0;
      const segs = vis.filter(s => (p.counts[s.id] || 0) > 0);
      segs.forEach((s, j) => {
        const v = p.counts[s.id];
        const y0 = y(acc), y1 = y(acc + v);
        acc += v;
        const isTop = j === segs.length - 1;
        const top = isTop ? y1 : Math.min(y0 - 1, y1 + gap); // surface gap between stacked segments
        const h = Math.max(1, y0 - top);
        let node;
        const r = isTop ? Math.min(barW > 6 ? 4 : 1, h / 2, barW / 2) : 0;
        if (r > 0) {
          node = svg("path", { d: `M${cx},${y0} V${top + r} Q${cx},${top} ${cx + r},${top} H${cx + barW - r} Q${cx + barW},${top} ${cx + barW},${top + r} V${y0} Z` });
        } else {
          node = svg("rect", { x: cx, y: top, width: barW, height: h });
        }
        node.setAttribute("class", "seg" + (isSel && o.selectedSeries && o.selectedSeries !== s.id ? " dim" : ""));
        node.setAttribute("style", `fill:${color(s)}`);
        node.dataset.series = s.id;
        g.append(node);
      });

      const sidOf = t => (t.dataset && t.dataset.series ? Number(t.dataset.series) : null);
      g.addEventListener("mousemove", e => showTip(e, p, sidOf(e.target)));
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("click", e => o.onSelect(p.key, sidOf(e.target)));
      g.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); o.onSelect(p.key, null); }
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const next = root.querySelector(`.col[data-index="${i + (e.key === "ArrowRight" ? 1 : -1)}"]`);
          if (next) next.focus();
        }
      });
      g.addEventListener("focus", () => showTip(null, p, null, g));
      g.addEventListener("blur", hideTip);
      root.append(g);
    });

    if (mini) { root.setAttribute("aria-hidden", "true"); chartEl.append(root); return; }
    root.append(svg("line", { class: "baseline", x1: M.left, x2: W - M.right, y1: M.top + ih + 0.5, y2: M.top + ih + 0.5 }));
    chartEl.classList.toggle("has-selection", !!o.selected);
    chartEl.append(root);

    function showTip(e, p, activeSeries, anchor) {
      const rows = vis.filter(s => (p.counts[s.id] || 0) > 0);
      let html = `<div class="t-title">${esc(p.longLabel)}</div>`;
      if (!rows.length) html += `<div class="t-empty">No inflation narrative</div>`;
      rows.slice().reverse().forEach(s => {
        html += `<div class="t-row${s.id === activeSeries ? " active" : ""}"><span class="swatch" style="background:${color(s)}"></span>${esc(s.label)}<span class="v">${p.counts[s.id].toLocaleString("en-US")}</span></div>`;
      });
      html += `<div class="t-hint">${esc(o.tooltipHint ? o.tooltipHint(p) : "Click to read more.")}</div>`;
      tooltip.innerHTML = html;

      const box = chartEl.getBoundingClientRect();
      let x, yPos;
      if (e) { x = e.clientX - box.left; yPos = e.clientY - box.top; }
      else { const r = anchor.getBoundingClientRect(); x = r.left - box.left + r.width / 2; yPos = r.top - box.top + 40; }
      tooltip.classList.add("show");
      const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
      let left = x + 16;
      if (left + tw > box.width) left = x - tw - 16;
      tooltip.style.left = Math.max(0, left) + "px";
      tooltip.style.top = Math.max(0, Math.min(yPos - th / 2, box.height - th)) + "px";
    }
    function hideTip() { tooltip.classList.remove("show"); }
  }

  // Small shared DOM helpers
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v);
    }
    kids.flat().forEach(c => c != null && n.append(c));
    return n;
  }
  const swatch = slot => el("span", { class: "swatch", style: slot ? `background:var(--s${slot})` : "box-shadow: inset 0 0 0 1.5px var(--ink-3)" });

  function renderLegend(ul, series, visible, onChange, titles = {}) {
    ul.innerHTML = "";
    series.forEach(s => ul.append(el("li", {},
      el("button", {
        type: "button", "aria-pressed": String(visible.has(s.id)), title: titles[s.id] || null,
        onclick: () => {
          if (visible.has(s.id)) { if (visible.size === 1) return; visible.delete(s.id); }
          else visible.add(s.id);
          onChange();
        }
      }, swatch(s.slot), s.label)
    )));
  }

  function renderTable(table, firstCol, periods, series, visible) {
    const vis = series.filter(s => visible.has(s.id));
    let html = `<thead><tr><th>${esc(firstCol)}</th>${vis.map(s => `<th>${esc(s.label)}</th>`).join("")}<th>Total</th></tr></thead><tbody>`;
    periods.forEach(p => {
      const tot = vis.reduce((a, s) => a + (p.counts[s.id] || 0), 0);
      html += `<tr><td>${esc(p.label)}</td>${vis.map(s => `<td>${p.counts[s.id] || ""}</td>`).join("")}<td>${tot}</td></tr>`;
    });
    table.innerHTML = html + "</tbody>";
  }

  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const parse = iso => { const [y, m, d] = iso.split("-").map(Number); return { y, m, d }; };
  const dates = {
    MONTHS,
    parse,
    long: iso => { const p = parse(iso); return `${p.d} ${MONTHS[p.m - 1]} ${p.y}`; },
    short: iso => { const p = parse(iso); return `${p.d} ${MONTHS[p.m - 1].slice(0, 3)} ${p.y}`; },
    quarterKey: iso => { const p = parse(iso); return `${p.y}-Q${Math.ceil(p.m / 3)}`; },
    quarterLabel: k => { const [y, q] = k.split("-"); return `${q} ${y}`; },
    monthLabel: k => { const p = parse(k + "-01"); return `${MONTHS[p.m - 1]} ${p.y}`; }
  };

  // Two year selects ("from" – "to") that limit the time range of a chart.
  function yearRange(box, years, onChange) {
    const opts = () => years.map(y => el("option", { value: String(y) }, String(y)));
    const from = el("select", { "aria-label": "First year shown" }, opts());
    const to = el("select", { "aria-label": "Last year shown" }, opts());
    from.value = String(years[0]);
    to.value = String(years[years.length - 1]);
    const fire = changed => {
      if (+from.value > +to.value) (changed === from ? to : from).value = changed.value;
      onChange(+from.value, +to.value);
    };
    from.addEventListener("change", () => fire(from));
    to.addEventListener("change", () => fire(to));
    box.innerHTML = "";
    box.append(el("span", { class: "range-label", text: "Years" }), from, el("span", { "aria-hidden": "true", text: "–" }), to);
  }

  window.StackChart = { draw: drawStackChart, renderLegend, renderTable, yearRange, el, swatch, esc, dates };
})();
