# Real Income PPP

**A purchasing-power-parity currency converter built on World Bank data.** One self-contained HTML file, no dependencies, works offline, fully bilingual (English / 中文).

[![License: MIT](https://img.shields.io/badge/license-MIT-15140f.svg)](LICENSE)
[![Single file](https://img.shields.io/badge/build-single%20file-c4452c.svg)](index.html)
[![No dependencies](https://img.shields.io/badge/dependencies-none-15140f.svg)](#build-from-source)

[English](README.md) · [中文](README.zh-CN.md) · [Cloudflare Pages](https://real-income-ppp-771.pages.dev/) · [GitHub Pages](https://stanleychanh.github.io/real-income-ppp/)

---

## What it does

Market exchange rates answer “how many dollars is this?” — PPP answers “what does it buy?”. This project takes the World Bank’s latest published PPP conversion factors and price level indices and turns them into a tool you can actually use:

- **Convert between 202 economies** by purchasing power, not by the quoted rate. Type in either box; the other follows.
- **See the gap.** Every conversion shows the PPP rate beside the market rate, and what happens to your purchasing power when you exchange at the bank’s rate.
- **Price map.** An Equal Earth world map shaded by price level (US = 100), with small economies drawn as dots so nothing gets lost.
- **All economies, one table.** Sort, search and filter by region or income group; send any row straight to the converter. Each row carries a ten-year price-level trend.
- **Method, up front.** What PPP is, how the arithmetic works, which indicators are used, what is excluded and why.
- **Bilingual throughout** — every label, sentence and error message exists in Chinese and English, and the whole page switches in place.

## Quick start

Open `index.html` — that is the whole application. It is one file with styles, scripts, data and map embedded, so it works from `file://` or any static host.

```bash
git clone https://github.com/StanleyChanH/real-income-ppp.git
cd real-income-ppp
open index.html            # macOS; or double-click it, or drag it into a browser
# optional: serve it for a link that supports shareable URLs
npm start                  # http://127.0.0.1:8080
```

There is no build step to use the tool and nothing to install. The repository ships with the current data.

## Using it

| Action | How |
|---|---|
| Convert | Type an amount in the source or target box. Supports `1,234.56`, `1.5万`, `20k`, full-width digits; typing in the target box back-solves the source. |
| Change an economy | Click the country card to open the searchable picker (or press `↓` on it). Search by Chinese name, English name, ISO code, currency code or currency name. |
| Swap | The `⇄` button. If you last edited the target, the number you typed is kept and the source is recalculated. |
| Read the gap | The two bars compare “exchanged at the market rate” with “worth at purchasing power”; the sentence below states the loss or gain. |
| Treat an amount as income | Toggle “Treat this as an annual income” to see it as a multiple of GDP per capita (PPP) in both economies. |
| Price map | Hover or tap an economy; click to pin the tooltip, then “Set as source” / “Set as target”. |
| Explore the table | Click a column header to sort, type to search, use the region / income / older-data chips to filter, then `From` / `To` on any row. |
| Share a combination | The URL hash is kept in sync: `#from=CHN&to=USA&amount=100&lang=zh`. Copy the address to share. |

Keyboard: `Tab` / `Shift+Tab` move through controls; `↑` `↓` `Home` `End` navigate the picker list; `Enter` selects; `Esc` closes it. Everything the map shows is also available in the table, so the map is never required.

## Data

All figures come from the **World Bank, World Development Indicators**, fetched by `npm run update-data`.

| Role | Indicator | Meaning |
|---|---|---|
| PPP conversion factor | `PA.NUS.PPP` | LCU per international dollar |
| Price level index | `PA.NUS.GDP.PLI` | Price level of GDP, United States = 100 |
| GDP per capita, PPP | `NY.GDP.PCAP.PP.CD` | Current international dollars |

The market rate shown in the app is derived, not an extra indicator: `market rate = PPP ÷ (price level index ÷ 100)`. That makes it exactly comparable with the PPP figures and avoids the official-rate distortions some economies have.

The build is stamped with the latest year and the World Bank’s `lastupdated` date, shown in the page’s metadata strip and in the method section.

### What is in the box

- **202 economies**, each with PPP, price level, implied market rate, GDP per capita (PPP), and a price-level series back to 2015.
- **8 carry older data** (2024 or earlier, flagged in the interface with a dashed underline, in the table and on the map): Afghanistan, Eritrea, Greenland, San Marino, South Sudan, Syria, British Virgin Islands, U.S. Virgin Islands.
- **3 are excluded**, with the reason shown on the page: Cuba (2011), Venezuela (2011), Yemen (2013) — their latest PPP is more than ten years old. Data with an implausible magnitude would also be excluded automatically.

### Why unit verification matters

PPP is expressed in local currency, and a few economies are easy to map to the wrong unit. `scripts/update-data.mjs` cross-checks every record: the published price level implicitly says what the market rate must be (`PPP ÷ PLI × 100`), and that is compared with the official exchange rate. Three real cases were caught this way and fixed in `scripts/lib/reference.mjs`:

- **Liberia, West Bank and Gaza, Somalia** publish PPP in **U.S. dollars**, not in local currency.
- **Bulgaria** is published in **euro** from 2025 (euro-area member since 2026).
- **Iran** is not an error: its official rate diverges from the market rate, so the official-rate comparison is informational only and the market rate always comes from the published price level.

If a future data refresh introduces another mismatch, the script prints a warning naming the economy.

### Refreshing the data

```bash
npm run update-data        # fetch from the World Bank API, validate, write data/economies.json
npm run update-data -- --dry-run   # validate and report only
npm run build-map          # regenerate data/map.json (only needed if the map needs rebuilding)
npm run build              # inline everything into index.html
npm test                   # 37 unit tests (core, i18n, data, build artifact)
npm run audit              # headless Chrome checks at 1440 and 390 px
```

Set `WB_API` to override the API root (for example a mirror); the map download can be pointed elsewhere with `WORLD_ATLAS_URL`. The data refresh is idempotent and guarded: it fails if fewer than 150 economies come back, if any economy is missing from the reference table, if the United States is not exactly 1, or if a currency code is malformed.

The included GitHub Actions workflow runs the refresh monthly and opens a pull request when the data changes. `npm run audit` needs Chrome or Edge installed locally and uses `CHROME_PATH` if they are somewhere unusual.

## Build from source

The repository is plain files; there is no package to install.

```
index.html              the deliverable — generated, do not edit by hand
src/
  template.html         page structure and static markup
  styles.css            all styles; every colour, face and size is a custom property in :root
  js/
    core.js             pure maths and formatting (no DOM; also loaded by Node tests)
    i18n.js             every string in Chinese and English, one key per line
    data.js             reads the embedded data blocks, locale-aware currency names
    app.js              single state store, persistence, URL hash sync
    util.js             tiny DOM helpers (escape, template fill)
    guilloche.js        draws the banknote rosette at runtime
    picker.js           searchable economy picker with keyboard support
    converter.js        the converter and its insight panel
    map.js              the clickable price-level map
    table.js            search, filters, sorting, row actions
    boot.js             start-up, language application, data-driven copy
scripts/
  update-data.mjs       fetch + validate World Bank data
  build-map.mjs         Natural Earth → Equal Earth SVG paths (zero-dependency TopoJSON decode)
  build.mjs             inline src/ + data into index.html, with a syntax check before writing
  audit.mjs             headless Chrome: console errors, overflow, design audit, screenshots
  serve.mjs             tiny static server for local preview
  lib/reference.mjs     economy → name (zh/en), currency, aliases; regions and income groups
  lib/iso-numeric.mjs   ISO 3166-1 numeric → alpha-3
data/
  economies.json        202 economies + metadata + exclusion list
  map.json              176 map shapes + 71 dots, projected
test/                   node:test suites: core, i18n, data and build artifact
```

Design rules the page follows: warm paper background with a faint grain; one vermilion accent (`--accent`) used as a seal and on selected targets; dark ink for structure; serif display type with Songti fallback for Chinese; monospaced numerals; roman-numeral section rules. All colours, type, spacing and radii are custom properties at the top of `src/styles.css`.

### Adding or fixing an economy

Edit `scripts/lib/reference.mjs`: display names (English, Chinese), the ISO 4217 currency code the PPP is expressed in, and optional search aliases. Then run `npm run update-data`. If the economy has PPP data and is missing from the table, the script stops and names it.

## Deployment

Live copies:

- **Cloudflare Pages** — <https://ppp.kittyhouse.top/> (built from this repository on every push)
- **GitHub Pages** — <https://stanleychanh.github.io/real-income-ppp/> (served from the repository root)

`index.html` is the whole site. For GitHub Pages, push the repository and enable Pages from the default branch root — no workflow needed for the site itself. The included `.github/workflows/update-data.yml` only refreshes data.

### Cloudflare Pages

```bash
npm run deploy:cloudflare
```

This builds `index.html`, copies it into `dist/` and uploads that folder to the `real-income-ppp` Pages project (override the name with `CLOUDFLARE_PROJECT=my-site`). Wrangler is fetched through `npx`, so nothing needs installing; the first run needs `npx wrangler login` (or `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`). Only the built page is uploaded, so source files are not exposed on the Pages domain. The project is not linked to Git, so redeploy with the command above after each change.

Update `repository`, `homepage` and `bugs` in `package.json` to your own URLs; the GitHub icon in the masthead and the source links appear only when `repository` is set. Set the Pages URL prefix using `base` in a project site path if you host it under `https://<user>.github.io/<repo>/` (all links in the page are relative or external, so no other change is needed).

## Licence and attribution

Code is [MIT licensed](LICENSE).

- Data: World Bank, *World Development Indicators* (`PA.NUS.PPP`, `PA.NUS.GDP.PLI`, `NY.GDP.PCAP.PP.CD`), CC BY 4.0. Underlying surveys come from the International Comparison Program (ICP).
- Map: Natural Earth 1:110m (public domain), distributed via `world-atlas`. Projection: Equal Earth (Šavrič, Patterson & Jenny, 2018).
- ISO 3166-1 numeric table: derived from `mledoze/countries` (ODbL).
