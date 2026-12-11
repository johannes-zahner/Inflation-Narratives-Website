// Home page: small, non-interactive previews of the two time series.
(function () {
  "use strict";
  const { dates } = window.StackChart;

  function quarterly(keysOf, dateList, seriesKeys) {
    const first = +dateList[0].slice(0, 4), last = +dateList[dateList.length - 1].slice(0, 4);
    const periods = [];
    for (let y = first; y <= last; y++) for (let q = 1; q <= 4; q++) {
      periods.push({ key: `${y}-Q${q}`, label: "", longLabel: "", firstDate: `${y}-${String(q * 3 - 2).padStart(2, "0")}-01`, counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 } });
    }
    const byKey = Object.fromEntries(periods.map(p => [p.key, p]));
    keysOf.forEach(([date, keys]) => keys.forEach(k => {
      const sid = seriesKeys[k];
      if (sid) byKey[dates.quarterKey(date)].counts[sid] += 1;
    }));
    return periods;
  }
  const draw = (id, periods, series) => {
    const c = document.getElementById(id);
    if (!c) return;
    const go = () => window.StackChart.draw({ container: c, mini: true, periods, series, visible: new Set(series.map(s => s.id)) });
    go();
    window.addEventListener("resize", go);
  };

  if (window.FOMC_DATA) {
    // same series, order and colours as the FOMC page
    const NEVER = ["Government Spending", "Inflation Expectations", "Price-Gouging"];
    const series = window.NARRATIVES.filter(n => !NEVER.includes(n.key)).map((n, i) => ({ id: i + 1, slot: n.slot, label: "", key: n.key }));
    const map = Object.fromEntries(series.map(s => [s.key, s.id]));
    const rows = [];
    window.FOMC_DATA.meetings.forEach(m => m.paragraphs.forEach(p => rows.push([m.date, p.narratives])));
    draw("mini-fomc", quarterly(rows, window.FOMC_DATA.meetings.map(m => m.date), map), series);
  }
  if (window.NYT_DATA) {
    const K = window.NYT_DATA.narratives;
    // same groups and colours as the default NYT chart
    const map = Object.fromEntries(window.NARRATIVES.map(n => [n.key, { Demand: 1, Supply: 2, Other: 3 }[n.group]]));
    const series = [1, 2, 3].map(i => ({ id: i, slot: i, label: "" }));
    const rows = window.NYT_DATA.articles.map(a => [a[0], a[6].map(i => K[i])]);
    draw("mini-nyt", quarterly(rows, window.NYT_DATA.months.map(m => m[0] + "-01"), map), series);
  }
})();
