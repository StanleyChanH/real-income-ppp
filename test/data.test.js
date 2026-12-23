// 数据与构建产物测试 / tests for the data files and the built page
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../src/js/core.js');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/economies.json'), 'utf8'));
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/map.json'), 'utf8'));
const list = Object.values(data.economies);

test('元数据完整且年份自洽 / metadata is complete and consistent', () => {
  const m = data.meta;
  assert.equal(m.source, 'World Bank, World Development Indicators');
  assert.match(m.sourceUrl, /^https:\/\/data\.worldbank\.org\//);
  assert.equal(m.indicators.ppp, 'PA.NUS.PPP');
  assert.equal(m.indicators.pli, 'PA.NUS.GDP.PLI');
  assert.ok(Number.isInteger(m.latestYear) && m.latestYear >= 2024);
  assert.match(m.lastUpdated, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(m.seriesFrom < m.latestYear);
  assert.equal(m.count, list.length);
  assert.equal(m.staleCount, list.filter((e) => e.pppYear < m.latestYear).length);
});

test('每个经济体的字段齐全且取值合理 / every economy record is complete and plausible', () => {
  assert.ok(list.length >= 150, `only ${list.length} economies`);
  assert.equal(new Set(list.map((e) => e.iso3)).size, list.length, 'duplicate ISO3 codes');
  for (const e of list) {
    assert.match(e.iso3, /^[A-Z]{3}$/);
    assert.match(e.iso2, /^[A-Z]{2}$/);
    assert.match(e.currency, /^[A-Z]{3}$/);
    assert.ok(e.nameEn && e.nameZh, `${e.iso3}: missing name`);
    assert.ok(e.ppp > 0 && Number.isFinite(e.ppp), `${e.iso3}: bad ppp`);
    assert.ok(e.pppYear <= data.meta.latestYear && e.pppYear >= data.meta.latestYear - 10, `${e.iso3}: year ${e.pppYear}`);
    assert.ok(e.pli === null || (e.pli > 5 && e.pli < 500), `${e.iso3}: bad pli`);
    assert.ok(e.fx === null || (e.fx > 0 && Number.isFinite(e.fx)), `${e.iso3}: bad fx`);
    assert.ok(e.gdpPcPpp === null || e.gdpPcPpp > 0, `${e.iso3}: bad gdp`);
    assert.ok(e.lat === null || (e.lat >= -90 && e.lat <= 90), `${e.iso3}: bad lat`);
    assert.ok(e.lon === null || (e.lon >= -180 && e.lon <= 180), `${e.iso3}: bad lon`);
    assert.equal(e.series.length, data.meta.latestYear - data.meta.seriesFrom + 1, `${e.iso3}: series length`);
    // 只有极少数经济体（如英属维尔京群岛，2017 年）因缺少价格水平指数而没有走势序列。
    // A few economies (e.g. the British Virgin Islands, 2017) have no series because they lack a price level index.
    if (e.pli == null) assert.ok(e.series.every((v) => v == null), `${e.iso3}: series without pli`);
    else assert.ok(e.series.some((v) => v != null), `${e.iso3}: empty series`);
  }
});

test('美国是计价基准 / the United States is the numeraire', () => {
  const us = data.economies.USA;
  assert.equal(us.ppp, 1);
  assert.equal(us.pli, 100);
  assert.equal(us.fx, 1);
  assert.deepEqual(us.series, us.series.map(() => 100)); // 价格水平指数，美国 = 100 / price level index, United States = 100
});

test('价格水平排名覆盖所有有数据的经济体且首尾有序 / price-level ranking is ordered and complete', () => {
  const ranked = list.filter((e) => e.pli != null).sort((a, b) => a.pli - b.pli);
  for (let i = 1; i < ranked.length; i += 1) assert.ok(ranked[i].pli >= ranked[i - 1].pli);
  assert.ok(ranked[0].pli < 20, 'cheapest economy should be well under 20');
  assert.ok(ranked.at(-1).pli > 100, 'priciest economy should be above 100');
  assert.equal(data.economies.CHN.pli, 47.26);
});

test('排除名单有名称、年份和双语原因，或已无排除项 / excluded entries are self-describing', () => {
  assert.ok(Array.isArray(data.excluded));
  for (const x of data.excluded) {
    assert.match(x.iso3, /^[A-Z]{3}$/);
    assert.ok(x.nameEn && x.nameZh, `${x.iso3}: name`);
    assert.ok(Number.isInteger(x.year), `${x.iso3}: year`);
    assert.ok(x.zh && x.en, `${x.iso3}: reason`);
    assert.ok(!(x.iso3 in data.economies), `${x.iso3}: both excluded and present`);
  }
  // 世界上没有数据的古巴、委内瑞拉、也门不应带着过时数值混进来。
  for (const isoTodo of ['CUB', 'VEN', 'YEM']) {
    assert.ok(!(isoTodo in data.economies), `${isoTodo} should be excluded, not converted with decade-old data`);
  }
});

test('货币单位与价格水平自洽：市场汇率 = PPP ÷ (PLI / 100) / implied market rate matches the published record', () => {
  for (const e of list) {
    if (e.fx == null || e.pli == null) continue;
    const implied = (e.ppp * 100) / e.pli;
    assert.ok(Math.abs(implied - e.fx) / e.fx < 1e-3, `${e.iso3}: fx ${e.fx} vs implied ${implied}`);
  }
});

test('已知单位容易混淆的经济体映射正确 / currencies of the easy-to-misread economies', () => {
  assert.equal(data.economies.BGR.currency, 'EUR'); // 2025 年起世界银行按欧元发布 / published in euro from 2025
  assert.equal(data.economies.LBR.currency, 'USD'); // PPP 以美元计 / PPP in US dollars
  assert.equal(data.economies.PSE.currency, 'USD');
  assert.equal(data.economies.SOM.currency, 'USD');
  assert.equal(data.economies.ZWE.currency, 'ZWG');
  assert.equal(data.economies.SLE.currency, 'SLE');
});

test('地图几何覆盖所有经济体 / the map covers every economy', () => {
  assert.ok(map.width > 800 && map.height > 300);
  assert.equal(map.projection, 'Equal Earth');
  const ids = new Set(Object.keys(map.shapes));
  for (const e of list) {
    const hasShape = ids.has(e.iso3) && !/^M[^l]*z$/.test(map.shapes[e.iso3]) ;
    const hasDot = e.iso3 in map.dots;
    assert.ok(hasShape || hasDot, `${e.iso3}: neither outline nor dot`);
    if (hasDot) {
      const [x, y] = map.dots[e.iso3];
      assert.ok(x >= 0 && x <= map.width && y >= 0 && y <= map.height, `${e.iso3}: dot out of bounds (${x}, ${y})`);
    }
  }
});

test('地图路径的每一段增量都很小，不跨经线拉直线 / every map step is short — no wraparound streaks', () => {
  for (const [id, d] of Object.entries(map.shapes)) {
    assert.match(d, /^M-?[\d.]+ -?[\d.]+l/, `${id}: unexpected path start`);
    for (const ring of d.split('z')) {
      if (!ring) continue;
      const body = ring.slice(ring.indexOf('l') + 1);
      const nums = body.trim() ? body.trim().split(/\s+/).map(Number) : [];
      assert.equal(nums.length % 2, 0, `${id}: odd coordinate count`);
      // 除了被切开的环在重画起点时之外，单个增量不应超过画幅的 5%。
      // Outside of a cut ring's restart, no single delta should exceed 5% of the canvas.
      for (let i = 0; i < nums.length; i += 2) {
        assert.ok(Math.abs(nums[i]) < map.width * 0.05, `${id}: dx ${nums[i]} at ${i / 2}`);
        assert.ok(Math.abs(nums[i + 1]) < map.height * 0.2, `${id}: dy ${nums[i + 1]} at ${i / 2}`);
      }
    }
  }
  assert.equal(map.shapes.ATA, undefined, 'Antarctica is left out to save height');
});

test('数据互相印证：100 CN¥ ≈ 29.43 US$，且人民币/美元换算逐年可复算 / worked example from the real data', () => {
  const convert = (amount, from, to) => core.convert(amount, data.economies[from], data.economies[to]);
  const usd = convert(100, 'CHN', 'USA');
  assert.ok(Math.abs(usd - 29.431) < 0.001, `got ${usd}`);
  assert.equal(core.formatAmount(usd, 'USD', 'en'), '$29.43');
  assert.ok(Math.abs(convert(100, 'USA', 'JPN') - 9708.005) < 0.01);
  // 市场汇率：100 元按牌价约合 13.91 美元 / 100 yuan is about 13.91 dollars at the market rate
  const r = core.rates(data.economies.CHN, data.economies.USA);
  assert.ok(Math.abs(100 * r.market - 13.9085) < 0.001, `got ${100 * r.market}`);
  // 十年走势：中国价格水平从 2015 年的 60.72 降到 2025 年的 47.26 / China's price level fell from 60.72 to 47.26
  const s = core.seriesChange(data.economies.CHN.series);
  assert.equal(data.meta.seriesFrom + s.from, 2015);
  assert.equal(data.meta.seriesFrom + s.to, 2025);
  assert.ok(Math.abs(s.ratio - (47.257 / 60.723 - 1)) < 0.01);
});

test('构建产物：单文件、无外部依赖、数据内联 / the built page is one self-contained file', () => {
  const file = path.join(ROOT, 'index.html');
  assert.ok(fs.existsSync(file), 'index.html is missing — run npm run build');
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(html.startsWith('<!doctype html>'), 'starts with a doctype');
  assert.match(html, /<html lang="zh-CN" data-zcode-design>/);
  assert.equal((html.match(/<link[^>]+rel="stylesheet"/g) || []).length, 0, 'no external stylesheet');
  assert.equal((html.match(/<script[^>]+src=/g) || []).length, 0, 'no external script');
  assert.doesNotMatch(html, /<img[^>]+src="https?:/);
  assert.doesNotMatch(html, /@import\s+url/);
  assert.doesNotMatch(html, /fetch\(|XMLHttpRequest/);
  assert.ok(!html.includes('<!--INLINE:'), 'no unreplaced build markers');
  assert.ok(!html.includes('/*DATA:'), 'no unreplaced data markers');
  // 未配置仓库地址时，页面不应带出占位链接（your-name / 裸 github.com）。
  // With no repository configured, no placeholder link (your-name or a bare github.com) may ship.
  assert.doesNotMatch(html, /your-name/);
  assert.doesNotMatch(html, /href="https:\/\/github\.com\/"/);
  // 内联的数据块可解析且与源文件一致 / the inlined data blocks parse and match the source files
  const grab = (id) => JSON.parse(html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1]);
  assert.deepEqual(grab('data-economies'), data);
  assert.deepEqual(grab('data-map'), map);
});

test('构建产物里的文案同时含有中英文 / the built page carries both languages', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const snippet of ['市场汇率说你的钱能换多少', 'Market rates say what your money converts to', '价格地图', 'Price map', '购买力平价汇率计算器']) {
    assert.ok(html.includes(snippet), `missing copy: ${snippet}`);
  }
});
