#!/usr/bin/env node
// 从世界银行 API 拉取最新 PPP 相关指标，校验后写入 data/economies.json。
// Fetch the latest World Bank PPP indicators, validate them, and write data/economies.json.
//
// 用法 / Usage
//   node scripts/update-data.mjs            拉取并写入 / fetch and write
//   node scripts/update-data.mjs --dry-run  只校验与打印，不写文件 / validate and print only
//
// 环境变量 / Environment
//   WB_API   覆盖 API 根地址（默认 https://api.worldbank.org/v2）/ override the API base URL
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ECONOMIES, EXCLUDED, KNOWN_RATE_GAP, REGIONS, INCOME } from './lib/reference.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'data/economies.json');
const API = process.env.WB_API ?? 'https://api.worldbank.org/v2';
const DRY_RUN = process.argv.includes('--dry-run');

// 指标 / Indicators
const INDICATORS = {
  ppp: 'PA.NUS.PPP', // 购买力平价换算因子（GDP，本币 / 国际元） / PPP conversion factor, GDP (LCU per int'l $)
  pli: 'PA.NUS.GDP.PLI', // 价格水平指数（GDP，美国 = 100） / Price level index (GDP), United States = 100
  gdpPcPpp: 'NY.GDP.PCAP.PP.CD', // 人均 GDP（购买力平价，当年国际元） / GDP per capita, PPP (current int'l $)
  fxOfficial: 'PA.NUS.FCRF', // 官方汇率（本币 / 美元）——仅用于货币单位交叉校验 / official rate, used only to cross-check currency units
};
const SOURCE_URL = 'https://data.worldbank.org/indicator/PA.NUS.PPP';

// 口径参数 / Validation parameters
const SERIES_FROM = 2015; // 价格水平走势起始年 / first year of the price-level series
const MAX_AGE = 10; // PPP 年份落后于最新年份超过此值即排除 / excluded when this many years behind
const PPP_RANGE = [1e-4, 1e8]; // PPP 数值的合理区间（本币 / 国际元） / plausible range, LCU per int'l $
const PLI_RANGE = [5, 500]; // 价格水平指数的合理区间（美国 = 100） / plausible range, US = 100
const UNIT_FACTOR = 2; // 官方汇率与隐含市场汇率相差超过此倍数时告警 / warn when official and implied rates differ by more than this factor
const MIN_COUNT = 150; // 少于此数视为上游异常 / fewer economies than this means upstream trouble

const UA = 'real-income-ppp/1.0 (+https://github.com/; data refresh script)';

const log = (zh, en = '') => console.log(`${zh}${en ? `  ${en}` : ''}`);

/** 带超时、重试与翻页的 GET。/ GET with timeout, retries and pagination. */
async function getJSON(path, attempt = 1) {
  const url = `${API}${path}`;
  let meta = { pages: 1 };
  let rows = [];
  try {
    for (let page = 1; page <= meta.pages; page += 1) {
      const sep = path.includes('?') ? '&' : '?';
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 60_000);
      const res = await fetch(`${url}${sep}format=json&page=${page}`, {
        headers: { 'User-Agent': UA },
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      if (!Array.isArray(body) || !Array.isArray(body[1])) throw new Error('unexpected response shape');
      meta = body[0];
      rows = rows.concat(body[1]);
    }
  } catch (err) {
    if (attempt >= 4) throw new Error(`${url}: ${err.message}`);
    log(`请求失败，第 ${attempt} 次重试…`, `request failed, retry ${attempt}…`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    return getJSON(path, attempt + 1);
  }
  return { meta, rows };
}

/** 行列表 → Map<ISO3, Map<年份, 数值>>。/ rows → Map<ISO3, Map<year, value>>. */
function toSeries(rows) {
  const out = new Map();
  for (const row of rows) {
    if (row.value == null) continue;
    const byYear = out.get(row.countryiso3code) ?? new Map();
    byYear.set(Number(row.date), row.value);
    out.set(row.countryiso3code, byYear);
  }
  return out;
}

/** 最新非空观测。/ Most recent non-empty observation. */
function latest(byYear) {
  let year = null;
  for (const y of byYear?.keys() ?? []) if (year === null || y > year) year = y;
  return year === null ? null : { year, value: byYear.get(year) };
}

const round = (v, sig = 10) => Number(v.toPrecision(sig));
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

async function main() {
  log('正在获取世界银行数据…', 'Fetching World Bank data…');
  const year = new Date().getFullYear();
  const [countries, pppRes, pliRes, gdpRes, fxRes] = await Promise.all([
    getJSON('/country?per_page=400'),
    getJSON(`/country/all/indicator/${INDICATORS.ppp}?date=${SERIES_FROM - 30}:${year}&per_page=20000`),
    getJSON(`/country/all/indicator/${INDICATORS.pli}?date=${SERIES_FROM}:${year}&per_page=20000`),
    getJSON(`/country/all/indicator/${INDICATORS.gdpPcPpp}?mrnev=1&per_page=400`),
    getJSON(`/country/all/indicator/${INDICATORS.fxOfficial}?mrnev=1&per_page=400`),
  ]);

  const ppp = toSeries(pppRes.rows);
  const pli = toSeries(pliRes.rows);
  const gdpPc = toSeries(gdpRes.rows);
  const fxOfficial = toSeries(fxRes.rows);
  const lastUpdated = pppRes.meta.lastupdated ?? null;

  // 只保留真实经济体（region.id !== 'NA'），排除地区汇总。/ keep real economies, drop aggregates
  const real = countries.rows.filter((c) => c.region?.id && c.region.id !== 'NA');

  // 最新年份 = 拥有 PPP 数值的最近年份。/ latest year = most recent year with any PPP value
  let latestYear = 0;
  for (const c of real) {
    const l = latest(ppp.get(c.id));
    if (l && l.year > latestYear) latestYear = l.year;
  }
  const seriesYears = [];
  for (let y = SERIES_FROM; y <= latestYear; y += 1) seriesYears.push(y);

  const errors = [];
  const warnings = [];
  const skipped = [];
  const excluded = [];
  const economies = {};

  for (const c of real) {
    const iso3 = c.id;
    const ref = ECONOMIES[iso3];
    const p = latest(ppp.get(iso3));
    if (!p) {
      skipped.push(iso3);
      continue;
    }
    if (!ref) {
      errors.push(`${iso3} (${c.name}) has PPP data but is missing from scripts/lib/reference.mjs`);
      continue;
    }
    const [nameEn, nameZh, currency, aliases] = ref;
    if (EXCLUDED[iso3]) {
      excluded.push({ iso3, code: 'manual', year: p.year, nameEn, nameZh, ...EXCLUDED[iso3] });
      continue;
    }
    if (p.year < latestYear - MAX_AGE) {
      excluded.push({
        iso3,
        code: 'stale',
        year: p.year,
        nameEn,
        nameZh,
        zh: `最新数据为 ${p.year} 年，落后超过 ${MAX_AGE} 年`,
        en: `latest data is from ${p.year}, more than ${MAX_AGE} years old`,
      });
      continue;
    }
    if (!inRange(p.value, PPP_RANGE)) {
      excluded.push({
        iso3,
        code: 'implausible',
        year: p.year,
        nameEn,
        nameZh,
        zh: `PPP 数值 ${p.value.toExponential(2)} 超出合理区间，疑似货币重整所致`,
        en: `PPP value ${p.value.toExponential(2)} is implausible, probably a currency redomination`,
      });
      continue;
    }

    // 价格水平指数：取与 PPP 同年的官方值，由此得到市场汇率 = PPP ÷ (PLI / 100)。
    // Price level index for the PPP year; the market exchange rate follows as PPP ÷ (PLI / 100).
    const pliNowRaw = pli.get(iso3)?.get(p.year) ?? null;
    let pliNow = pliNowRaw;
    if (pliNow != null && !inRange(pliNow, PLI_RANGE)) {
      warnings.push(`${iso3}: price level ${pliNow.toFixed(1)} outside [${PLI_RANGE}] — dropped`);
      pliNow = null;
    }
    const fx = pliNow != null ? round((p.value * 100) / pliNow) : null;

    // 货币单位交叉校验：官方汇率应与隐含市场汇率同量级，否则说明 reference.mjs 的货币代码可能不对。
    // Currency-unit cross-check: the official rate should be in the same ballpark as the implied one.
    const fo = latest(fxOfficial.get(iso3));
    if (fx != null && fo && fo.year === p.year) {
      const factor = Math.max(fo.value / fx, fx / fo.value);
      if (factor > UNIT_FACTOR && !KNOWN_RATE_GAP.has(iso3)) {
        warnings.push(`${iso3}: official rate ${fo.value.toPrecision(6)} differs ×${factor.toFixed(1)} from the implied market rate ${fx.toPrecision(6)} — check the currency unit`);
      }
    }

    const g = latest(gdpPc.get(iso3));
    const series = seriesYears.map((y) => {
      const v = pli.get(iso3)?.get(y);
      return v != null && inRange(v, PLI_RANGE) ? round(v, 5) : null;
    });

    economies[iso3] = {
      iso2: c.iso2Code,
      iso3,
      nameEn,
      nameZh,
      nameWb: c.name,
      aliases,
      currency,
      region: c.region.id,
      income: c.incomeLevel.id,
      lat: c.latitude ? Number(c.latitude) : null,
      lon: c.longitude ? Number(c.longitude) : null,
      ppp: round(p.value),
      pppYear: p.year,
      pli: pliNow != null ? round(pliNow, 4) : null,
      fx,
      gdpPcPpp: g ? round(g.value, 8) : null,
      gdpPcYear: g ? g.year : null,
      series,
    };

    if (!(c.region.id in REGIONS)) errors.push(`${iso3}: unknown region code ${c.region.id}`);
    if (!(c.incomeLevel.id in INCOME)) errors.push(`${iso3}: unknown income code ${c.incomeLevel.id}`);
    if (!/^[A-Z]{3}$/.test(currency)) errors.push(`${iso3}: bad currency code "${currency}"`);
  }

  // 硬性校验 / hard checks
  if (!economies.USA || economies.USA.ppp !== 1 || economies.USA.pli !== 100) {
    errors.push('United States must be present with PPP = 1 and price level 100');
  }
  if (Object.keys(economies).length < MIN_COUNT) errors.push(`only ${Object.keys(economies).length} economies, expected ≥ ${MIN_COUNT}`);
  for (const [iso3, reason] of Object.entries(EXCLUDED)) {
    if (!(iso3 in ECONOMIES)) errors.push(`EXCLUDED lists ${iso3} (${reason.en}) but reference.mjs does not`);
  }
  const unknownCurrencies = Object.values(economies)
    .filter((e) => currencyNames.of(e.currency) === e.currency)
    .map((e) => e.currency);
  if (unknownCurrencies.length) {
    warnings.push(`no display name in this ICU build (the UI falls back to the code): ${[...new Set(unknownCurrencies)].join(', ')}`);
  }

  const stale = Object.values(economies).filter((e) => e.pppYear < latestYear);
  const sorted = Object.values(economies).sort((a, b) => a.iso3.localeCompare(b.iso3));
  const output = {
    meta: {
      source: 'World Bank, World Development Indicators',
      sourceUrl: SOURCE_URL,
      indicators: { ppp: INDICATORS.ppp, pli: INDICATORS.pli, gdpPcPpp: INDICATORS.gdpPcPpp },
      lastUpdated,
      latestYear,
      seriesFrom: SERIES_FROM,
      count: sorted.length,
      staleCount: stale.length,
      generatedBy: 'scripts/update-data.mjs',
    },
    excluded,
    economies: Object.fromEntries(sorted.map((e) => [e.iso3, e])),
  };

  // 摘要 / summary
  log('');
  log(`最新年份 ${latestYear} · 世界银行更新于 ${lastUpdated}`, `latest year ${latestYear} · last updated ${lastUpdated}`);
  log(`收录 ${sorted.length} 个经济体（其中 ${stale.length} 个数据年份较早）`, `${sorted.length} economies included (${stale.length} with older data)`);
  if (stale.length) log(`  数据较早: ${stale.map((e) => `${e.iso3} ${e.pppYear}`).join(', ')}`, 'older data');
  if (skipped.length) log(`  无 PPP 数据，跳过 ${skipped.length} 个: ${skipped.join(', ')}`, `no PPP data, skipped`);
  if (excluded.length) log(`  排除 ${excluded.length} 个: ${excluded.map((e) => e.iso3).join(', ')}`, 'excluded');
  const ranked = sorted.filter((e) => e.pli != null).sort((a, b) => a.pli - b.pli);
  if (ranked.length) {
    const lo = ranked[0];
    const hi = ranked.at(-1);
    log(`  价格水平（美国 = 100）最低 ${lo.iso3} ${lo.pli.toFixed(1)}，最高 ${hi.iso3} ${hi.pli.toFixed(1)}`, 'lowest / highest price level');
  }
  if (sorted.some((e) => e.pli == null)) log(`  无价格水平: ${sorted.filter((e) => e.pli == null).map((e) => e.iso3).join(', ')}`, 'no price level');
  for (const w of warnings) log(`  警告 / warning: ${w}`);

  if (errors.length) {
    console.error('');
    for (const e of errors) console.error(`  错误 / error: ${e}`);
    process.exitCode = 1;
    return;
  }

  if (DRY_RUN) {
    log('', 'dry run — 未写入文件 / nothing written');
    return;
  }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(output, null, 1)}\n`, 'utf8');
  log(`已写入 ${OUT}`, 'written');
}

const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' });

main().catch((err) => {
  console.error(`更新失败 / update failed: ${err.message}`);
  process.exitCode = 1;
});
