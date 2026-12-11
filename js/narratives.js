// Narrative taxonomy (Andre et al., 2026), shared by all sections of the site.
// `key` matches the column names in both datasets; `slot` is the narrative's colour (CSS var --<slot>),
// shared by every chart: demand = blues/violets, supply = oranges/reds, other = greens.
window.NARRATIVES = [
  { key: "Government Spending",   label: "Government Spending",   group: "Demand",  desc: "Increases in government spending, e.g. stimulus payments.", slot: "n-gs" },
  { key: "Loose Monetary Policy", label: "Monetary Policy",       group: "Demand",  desc: "Accommodative monetary policy by the Federal Reserve.", slot: "n-lmp" },
  { key: "Pent-up Demand",        label: "Pent-up Demand",        group: "Demand",  desc: "Reopening of the economy and associated higher incomes and spending opportunities.", slot: "n-pud" },
  { key: "Demand Shift",          label: "Demand Shift",          group: "Demand",  desc: "Reallocation of demand across sectors, especially toward durables.", slot: "n-ds" },
  { key: "Supply Chain Issues",   label: "Supply Chain Issues",   group: "Supply",  desc: "Disruptions of global supply chains.", slot: "n-sci" },
  { key: "Labor Shortage",        label: "Labor Shortage",        group: "Supply",  desc: "Worker shortages and rising wage costs.", slot: "n-ls" },
  { key: "Energy Crisis",         label: "Energy Crisis",         group: "Supply",  desc: "Sharp increases in global energy prices.", slot: "n-ec" },
  { key: "Supply Shocks (MISC)",  label: "Supply Shocks (misc.)", group: "Supply",  desc: "Other negative supply-side shocks.", slot: "n-ssm" },
  { key: "Pandemic Impact",       label: "Pandemic Impact",       group: "Other",   desc: "COVID-19 pandemic, lockdowns, and related policy measures.", slot: "n-pi" },
  { key: "Russia-Ukraine War",    label: "Russia–Ukraine War",    group: "Other",   desc: "Russian invasion of Ukraine and the international response.", slot: "n-ruw" },
  { key: "Inflation Expectations",label: "Inflation Expectations",group: "Other",   desc: "Expectations of future inflation feeding into price and wage setting.", slot: "n-ie" },
  { key: "Price-Gouging",         label: "Price-Gouging",         group: "Other",   desc: "Firms exploiting market power or shortages to raise markups.", slot: "n-pg" }
];

window.NARRATIVE_BY_KEY = Object.fromEntries(window.NARRATIVES.map(n => [n.key, n]));

// Chart views shared by the FOMC and NYT pages: the three groups aggregated ("groups"),
// or the single narratives of one group ("demand", "supply", "other").
window.NARRATIVE_VIEWS = (function () {
  const N = window.NARRATIVES;
  const keysOf = g => N.filter(n => n.group === g).map(n => n.key);
  const views = {
    groups: { series: [
      { id: "Demand", slot: 1, label: "Demand narratives", keys: keysOf("Demand") },
      { id: "Supply", slot: 2, label: "Supply narratives", keys: keysOf("Supply") },
      { id: "Other",  slot: 3, label: "Other narratives",  keys: keysOf("Other") }
    ] }
  };
  [["demand", "Demand"], ["supply", "Supply"], ["other", "Other"]].forEach(([v, g]) => {
    views[v] = { series: N.filter(n => n.group === g).map(n => ({ id: n.key, slot: n.slot, label: n.label, keys: [n.key] })) };
  });
  return views;
})();
