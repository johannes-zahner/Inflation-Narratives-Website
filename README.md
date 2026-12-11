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
css/style.css            styles (light theme only)
js/stackchart.js         shared stacked-bar chart + helpers
js/narratives.js         narrative taxonomy (Andre et al., 2026)
js/fomc.js, js/nyt.js    page logic
js/home.js, js/taxonomy.js
data/fomc_data.js        FOMC paragraphs with narrative codes (generated)
data/fomc_paragraphs.csv same, as CSV (generated, downloadable)
data/nyt_data.js         NYT monthly totals + metadata of narrative articles (generated)
data/nyt_monthly_counts.csv monthly counts per narrative (generated, downloadable)
scripts/build_fomc_data.R, scripts/build_nyt_data.R  regenerate the data files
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
```

Source paths can be overridden with `FOMC_MANUAL_CSV` and `NYT_NARRATIVE_CSV`.

## Copyright

The NYT data contain no article text, no article links, no headlines and no bylines. For each article
with a narrative they hold only the publication date, print placement, word count and which narratives it
contains (binary, MiniCheck score above 0.5; the scores themselves are not exported).
The NYT Terms of Service count metadata as "Content" and bar passing on data sets that contain it
without written consent. `INCLUDE_HEADLINES=true Rscript scripts/build_nyt_data.R` adds headlines and
bylines; use it only with NYT's written permission.

## GitHub Pages

Push the folder to a repository and enable Pages (Settings → Pages → Deploy from branch, root).
