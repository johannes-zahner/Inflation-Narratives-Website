// Causal-graph demo: clicking a topic box highlights the matching words in the quote, and vice versa.
(function () {
  "use strict";
  const root = document.getElementById("dag-demo");
  if (!root) return;
  const nodes = [...root.querySelectorAll(".dag-node")];
  const spans = [...root.querySelectorAll(".topic")];
  let current = null;

  function select(topic) {
    current = topic === current ? null : topic;
    root.classList.toggle("has-topic", !!current);
    nodes.forEach(n => {
      const on = n.dataset.topic === current;
      n.classList.toggle("on", on);
      n.setAttribute("aria-pressed", String(on));
    });
    spans.forEach(s => s.classList.toggle("on", s.dataset.topic === current));
  }

  nodes.forEach(n => {
    n.addEventListener("click", () => select(n.dataset.topic));
    n.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(n.dataset.topic); }
    });
  });
  spans.forEach(s => s.addEventListener("click", () => select(s.dataset.topic)));
})();
