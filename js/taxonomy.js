// Narrative table: one row per narrative, grouped into demand / supply / other.
// Clicking a row opens an example passage from the NYT (Bethmage & Zahner, 2026b, Table 2).
(function () {
  "use strict";
  const { el, dates } = window.StackChart;
  const table = document.getElementById("tax-table");
  if (!table) return;

  // Example passages, checked against the article texts. Square brackets mark our insertions.
  const EXAMPLES = {
    "Government Spending": ["2022-01-22", "The extra help the government provided to families last year mattered to inflation because of those bottlenecks, economists said. Giving households more money to buy camping equipment or a new kitchen table widened the gap between what consumers wanted and what companies could actually supply."],
    "Loose Monetary Policy": ["2021-11-22", "The Fed’s loose monetary policy — keeping the key interest rate it controls close to zero and purchasing large quantities of government bonds and mortgage-backed securities — provides juice to the economy and increases employers’ need for workers. It has contributed to troubling price increases that show signs of accelerating."],
    "Pent-up Demand": ["2021-05-12", "The demand surge that seemed to drive the monthly price gain in April — the one pushing travel costs higher, for instance — struck some economists as being exactly the kind of reopening bump that the Fed has so often said it can tolerate."],
    "Demand Shift": ["2021-11-19", "This surge in demand for durable goods has overstressed the ports, trucking and warehouses that deliver durables to consumers, leading to rapidly rising prices for stuff whose prices normally fall over time as technology advances."],
    "Supply Chain Issues": ["2021-08-23", "The company’s problems offer a window into how supply-chain disruptions are rocking companies in the United States and around the world, pushing inflation higher, delaying deliveries and exacerbating economic uncertainty."],
    "Labor Shortage": ["2022-04-25", "Now, though, America is grappling with what many economists see as an unsustainable worker shortage that threatens to keep inflation high and may necessitate a firm response by the Federal Reserve."],
    "Energy Crisis": ["2022-11-22", "Record inflation, fueled by the largest energy crisis since the 1970s, is creating financial hardship for millions, the organization [the O.E.C.D.] said in a new report."],
    "Supply Shocks (MISC)": ["2022-07-13", "But the new inflation report also shows evidence of price pressures that have little to do with global supply. Meals at restaurants, tickets for sporting events and other services are growing more expensive."],
    "Pandemic Impact": ["2023-07-05", "The worst spike in inflation that many advanced economies have seen in decades underscores the global forces driving prices higher, namely the disruptions set in motion by the coronavirus pandemic."],
    "Russia-Ukraine War": ["2022-03-17", "On the other hand, he [Jerome Powell] said, Russia’s war in Ukraine is not only adding to inflation by raising the prices of crucial commodities like oil and wheat, it is increasing the uncertainty in the economic outlook."],
    "Inflation Expectations": ["2022-06-22", "If people expect faster inflation, they may ask for higher wages to cover costs and prompt employers to charge more thanks to climbing labor costs, setting off an inflationary cycle."],
    "Price-Gouging": ["2022-09-21", "Many companies have been able to raise prices beyond their own increasing costs over the past two years, swelling their profitability but also exacerbating inflation."]
  };

  const fomc = {};
  if (window.FOMC_DATA) window.FOMC_DATA.meetings.forEach(m => m.paragraphs.forEach(p => p.narratives.forEach(k => (fomc[k] = (fomc[k] || 0) + 1))));
  const nyt = window.NYT_DATA ? window.NYT_DATA.totals : {};
  const fmt = n => (n ? n.toLocaleString("en-US") : "never");

  const rows = [];
  function toggle(i) {
    rows.forEach((r, j) => {
      const open = j === i && r.btn.getAttribute("aria-expanded") !== "true";
      r.btn.setAttribute("aria-expanded", String(open));
      r.tr.classList.toggle("open", open);
      r.detail.hidden = !open;
    });
  }

  [["Demand", "Demand narratives"], ["Supply", "Supply narratives"], ["Other", "Other narratives"]].forEach(([g, title]) => {
    const tbody = el("tbody", { class: "tax-group" });
    tbody.append(el("tr", { class: "group-row" }, el("th", { scope: "rowgroup", colspan: "4", text: title })));
    window.NARRATIVES.filter(n => n.group === g).forEach(n => {
      const i = rows.length;
      const id = `ex-${i}`;
      const [date, text] = EXAMPLES[n.key];
      const btn = el("button", { type: "button", class: "tax-toggle", "aria-expanded": "false", "aria-controls": id, onclick: () => toggle(i) },
        el("span", { class: "chev", "aria-hidden": "true" }), n.label);
      const tr = el("tr", { class: "tax-row", onclick: e => { if (!btn.contains(e.target)) toggle(i); } },
        el("th", { scope: "row" }, btn),
        el("td", { class: "col-desc", text: n.desc }),
        el("td", { class: "num" + (fomc[n.key] ? "" : " never"), text: fmt(fomc[n.key]) }),
        el("td", { class: "num" + (nyt[n.key] ? "" : " never"), text: fmt(nyt[n.key]) })
      );
      const detail = el("tr", { class: "tax-detail", id, hidden: "" },
        el("td", { colspan: "4" },
          el("p", { class: "x-desc", text: n.desc }),
          el("blockquote", { class: "tax-example" }, `“${text}”`,
            el("cite", { text: `The New York Times, ${dates.long(date)}` }))
        ));
      tbody.append(tr, detail);
      rows.push({ btn, tr, detail });
    });
    table.append(tbody);
  });
})();
