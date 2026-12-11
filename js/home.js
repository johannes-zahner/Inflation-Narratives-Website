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
  const series = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => ({ id: i, slot: i, label: "" }));
  const draw = (id, periods) => {
    const c = document.getElementById(id);
    if (!c) return;
    const go = () => window.StackChart.draw({ container: c, mini: true, periods, series, visible: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]) });
    go();
    window.addEventListener("resize", go);
  };

  if (window.FOMC_DATA) {
    const map = { "Supply Chain Issues": 1, "Labor Shortage": 2, "Pandemic Impact": 3, "Energy Crisis": 4, "Pent-up Demand": 5, "Russia-Ukraine War": 6,
                  "Demand Shift": 7, "Loose Monetary Policy": 8, "Supply Shocks (MISC)": 9 };
    const rows = [];
    window.FOMC_DATA.meetings.forEach(m => m.paragraphs.forEach(p => rows.push([m.date, p.narratives])));
    draw("mini-fomc", quarterly(rows, window.FOMC_DATA.meetings.map(m => m.date), map));
  }
  if (window.NYT_DATA) {
    const K = window.NYT_DATA.narratives;
    const map = {};
    ["Government Spending", "Loose Monetary Policy", "Pent-up Demand", "Demand Shift"].forEach(k => (map[k] = 1));
    ["Supply Chain Issues", "Labor Shortage", "Energy Crisis", "Supply Shocks (MISC)"].forEach(k => (map[k] = 2));
    map["Pandemic Impact"] = 3; map["Russia-Ukraine War"] = 4; map["Inflation Expectations"] = 5; map["Price-Gouging"] = 5;
    const rows = window.NYT_DATA.articles.map(a => [a[0], a[6].map(i => K[i])]);
    draw("mini-nyt", quarterly(rows, window.NYT_DATA.months.map(m => m[0] + "-01"), map));
  }
})();
