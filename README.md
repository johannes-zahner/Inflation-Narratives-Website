# Inflation Narratives

Interactive website for the data of Bethmage & Zahner (2026):

- *Tracing the Spread of Inflation Narratives: The Transmission of FOMC Communication to Household Expectations via the Media*
- *Four Facts about Inflation Narratives in the Media: Evidence from the New York Times*

Static site with no build step and no external dependencies.

## Structure

```
index.html               home: three entry points
narratives.html          1. what is a narrative + taxonomy + measurement
fomc.html                2. FOMC chart + paragraph reader
nyt.html                 3. NYT chart + article list
css/style.css            styles (light + dark)
js/stackchart.js         shared stacked-bar chart + helpers
js/narratives.js         narrative taxonomy (Andre et al., 2026)
js/fomc.js, js/nyt.js    page logic
js/home.js, js/taxonomy.js
data/fomc_data.js        FOMC paragraphs with narrative codes (generated)
data/fomc_paragraphs.csv same, as CSV (generated, downloadable)
data/nyt_data.js         NYT monthly totals + metadata of narrative articles (generated)
data/nyt_monthly_counts.csv monthly counts per narrative (generated, downloadable)
data/pce_data.js         SF Fed supply-/demand-driven PCE inflation, 2011–2024 (generated)
js/reality.js            NYT page: coverage vs. reality (time series / dot plot)
scripts/build_*.R        regenerate the data files (FOMC, NYT, PCE)
```

## Run locally

Open `index.html` directly, or serve the folder:

```
python3 -m http.server 8000
```

## Update the data

```
Rscript scripts/build_fomc_data.R
Rscript scripts/build_nyt_data.R
Rscript scripts/build_pce_data.R
```

Source paths can be overridden with `FOMC_MANUAL_CSV`, `NYT_NARRATIVE_CSV` and `PCE_XLSX`.

## Copyright

The NYT data contain no article text, no article links and no bylines. For each article with a narrative
they hold the headline, publication date, print placement and word count from the NYT Article Search API,
and which narratives it contains (binary, MiniCheck score above 0.5; the scores themselves are not exported).
`INCLUDE_HEADLINES=false Rscript scripts/build_nyt_data.R` drops the headlines; `INCLUDE_BYLINES=true` adds bylines.
Data provided by The New York Times.

## GitHub Pages

Push the folder to a repository and enable Pages (Settings → Pages → Deploy from branch, root).
