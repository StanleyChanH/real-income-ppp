/*
 * i18n.js — 全部界面文案。每个键并排给出中文与英文，保证两种语言一一对应。
 * All interface copy. Every key holds Chinese and English side by side so the two languages stay in step.
 *
 * 占位符写作 {name}，由 I18N.t(key, vars) 填充。
 * Placeholders are written {name} and filled by I18N.t(key, vars).
 */
var STRINGS = {
  // ─── 文档 / document ─────────────────────────────────────────────────────
  title: ['Real Income PPP · 购买力平价汇率计算器', 'Real Income PPP · Purchasing-Power-Parity Converter'],
  description: [
    '基于世界银行最新购买力平价（PPP）数据，在世界各经济体之间按实际购买力换算货币。',
    'Convert money between the world’s economies at real purchasing power, using the latest World Bank PPP data.',
  ],
  skip: ['跳到转换器', 'Skip to the converter'],
  navLabel: ['页面导航', 'Page navigation'],
  brandTag: ['购买力平价汇率', 'PPP exchange rates'],
  navConverter: ['转换器', 'Converter'],
  navMap: ['价格地图', 'Price map'],
  navRanking: ['全部经济体', 'All economies'],
  navMethod: ['方法与数据', 'Method & data'],
  githubLabel: ['在 GitHub 查看源代码', 'View the source on GitHub'],
  langLabel: ['语言 / Language', 'Language / Language'],

  // ─── 元数据条 / metadata strip ───────────────────────────────────────────
  stripSource: ['数据 · 世界银行《世界发展指标》', 'Data · World Bank, World Development Indicators'],
  stripYear: ['{year} 年数据', '{year} data'],
  stripUpdated: ['更新于 {date}', 'Updated {date}'],
  stripCount: ['{count} 个经济体', '{count} economies'],

  // ─── I. 转换器 / converter ───────────────────────────────────────────────
  secConverter: ['购买力平价换算', 'PPP conversion'],
  eyebrow: ['世界银行 · 购买力平价 · {year} 年数据', 'World Bank · purchasing power parity · {year} data'],
  h1: [
    '市场汇率说你的钱能换多少，购买力平价说你的钱能买多少。',
    'Market rates say what your money converts to. PPP says what it buys.',
  ],
  lead: [
    '在 {count} 个经济体之间，按“买得到的东西”而不是牌价来换算。在任意一方输入金额，另一方随之对应。',
    'Convert between {count} economies by what money buys, not by the quoted rate. Type in either box and the other follows.',
  ],
  fromLabel: ['来源 · From', 'From'],
  toLabel: ['目标 · To', 'To'],
  amountLabel: ['{name}的金额', 'Amount in {name}'],
  amountError: ['认不出这个数字，试试 100 或 1.5万', 'Couldn’t read that number — try 100 or 1.5万'],
  olderTag: ['数据较早', 'older data'],
  olderTitle: ['该经济体的最新数据来自 {year} 年', 'This economy’s latest data is from {year}'],
  pickLabelFrom: ['选择来源经济体', 'Choose the source economy'],
  pickLabelTo: ['选择目标经济体', 'Choose the target economy'],
  pickerEmpty: ['没有匹配的经济体', 'No matching economy'],
  pickerSearch: ['搜索国家/地区、货币或代码…', 'Search a country, currency or code…'],
  listFrom: ['来源经济体', 'Source economies'],
  listTo: ['目标经济体', 'Target economies'],
  pickerCount: ['{count} 个经济体', '{count} economies'],
  pickerStale: ['含数据较早的 {count} 个', 'Include {count} with older data'],
  footIntl: ['1 国际元 =', '1 int’l$ ='],
  yearData: ['{year} 年数据', '{year} data'],
  ratePpp: ['购买力汇率', 'PPP rate'],
  rateMarket: ['市场汇率', 'Market rate'],
  rateNoMarket: ['缺少市场汇率', 'no market rate'],
  swap: ['交换来源与目标', 'Swap source and target'],
  copy: ['复制', 'Copy'],
  copyTitle: ['复制换算结果', 'Copy the result'],
  copied: ['已复制', 'Copied'],
  copyText: [
    '{amount}（{from}）按购买力 ≈ {result}（{to}）· 市场汇率 {market} · 世界银行 {year} 年 PPP 数据',
    '{amount} ({from}) at purchasing power ≈ {result} ({to}) · market rate {market} · World Bank PPP {year}',
  ],

  // ─── 洞察 / insight ──────────────────────────────────────────────────────
  basketLabel: ['同样一篮子商品与服务', 'The same basket of goods and services'],
  basket: [
    '在{from}花 {amount} 买到的东西，在{to}要花 {result}。',
    'What costs {amount} in {from} costs {result} in {to}.',
  ],
  basketNote: [
    '价格水平（美国 = 100）：{from}为 {a}，{to}为 {b}。{to}的物价比{from}{relation}。',
    'Price level (US = 100): {from} is {a}, {to} is {b}. Prices in {to} run {relation} against {from}.',
  ],
  basketNoteSame: [
    '价格水平（美国 = 100）：{from}为 {a}，{to}为 {b}，两地物价基本相同。',
    'Price level (US = 100): {from} is {a}, {to} is {b} — prices are about the same.',
  ],
  basketNoteMissing: ['至少一方没有价格水平指数，无法比较两地物价。', 'A price level index is missing on one side, so prices cannot be compared.'],
  relationHigher: ['高 {pct}', '{pct} higher'],
  relationLower: ['低 {pct}', '{pct} lower'],
  compareLabel: ['两种价格', 'Two prices'],
  marketRow: ['按市场汇率兑换', 'Exchanged at the market rate'],
  pppRow: ['按购买力折算', 'Worth at purchasing power'],
  compareLoss: [
    '在{from}按市场汇率换成{to}的货币再花，购买力会缩水 {pct}。',
    'Money changed at the market rate from {from} and spent in {to} buys {pct} less.',
  ],
  compareGain: [
    '在{from}按市场汇率换成{to}的货币再花，购买力反而多出 {pct}。',
    'Money changed at the market rate from {from} and spent in {to} buys {pct} more.',
  ],
  compareSame: ['两地价格水平一致，市场汇率与购买力汇率相同。', 'Price levels match, so the market rate and the PPP rate agree.'],
  compareNone: [
    '至少一方缺少可比的市场汇率，无法与牌价对比。',
    'A comparable market rate is missing on one side, so there is nothing to set against the quoted rate.',
  ],
  incomeToggle: ['把它当作一年的收入', 'Treat this as an annual income'],
  incomeLine: [
    '按购买力折算约合 {intl}，相当于{from}人均 GDP（购买力平价）的 {a} 倍、{to}的 {b} 倍。',
    'That is about {intl} at purchasing power: {a}× GDP per capita (PPP) in {from}, and {b}× in {to}.',
  ],
  incomeNone: ['缺少人均 GDP 数据，无法换算。', 'GDP per capita data is missing, so there is nothing to compare with.'],
  incomeNote: ['人均 GDP 只是粗略参照，并不是收入中位数。', 'GDP per capita is a rough benchmark, not a median income.'],

  // ─── II. 地图 / map ──────────────────────────────────────────────────────
  secMap: ['价格水平地图', 'Price-level map'],
  mapTitle: ['你的钱在哪里更经花？', 'Where does your money go further?'],
  mapLead: [
    '颜色越深，物价相对美国越高。点击任意经济体，把它设为来源或目标。',
    'Darker means pricier relative to the United States. Click an economy to make it the source or the target.',
  ],
  mapDesc: [
    '以深浅表示各经济体相对美国的价格水平。同样的数据与操作见下方表格。',
    'Shading shows each economy’s price level relative to the United States. The table below carries the same data and actions.',
  ],
  legendTitle: ['价格水平指数（美国 = 100）', 'Price level index (US = 100)'],
  legendRange0: ['低于 30', 'Under 30'],
  legendRange1: ['30–49', '30–49'],
  legendRange2: ['50–74', '50–74'],
  legendRange3: ['75–99', '75–99'],
  legendRange4: ['100 及以上', '100 and over'],
  legendNoData: ['无数据', 'No data'],
  legendDot: ['面积过小的经济体', 'Economies too small to outline'],
  legendOlder: ['数据年份较早', 'Older data'],
  legendFrom: ['来源', 'Source'],
  legendTo: ['目标', 'Target'],
  tipPli: ['价格水平', 'Price level'],
  tipRank: ['价格由低到高排第 {rank}，共 {count} 个', '#{rank} cheapest of {count}'],
  tipPpp: ['1 国际元 =', '1 int’l$ ='],
  tipYear: ['{year} 年数据', '{year} data'],
  tipNoData: ['世界银行未公布该经济体的 PPP 数据。', 'The World Bank publishes no PPP data for this economy.'],
  setFrom: ['设为来源', 'Set as source'],
  setTo: ['设为目标', 'Set as target'],

  // ─── III. 表格 / table ───────────────────────────────────────────────────
  secRanking: ['全部经济体', 'All economies'],
  rankingTitle: ['从最便宜到最贵，一次看全。', 'Every economy, cheapest to priciest.'],
  rankingLead: [
    '按价格水平排序，可按地区与收入分组筛选。每一行都能直接用于转换器。',
    'Sorted by price level and filterable by region and income group. Every row feeds the converter.',
  ],
  searchPlaceholder: ['搜索国家/地区、货币或代码…', 'Search a country, currency or code…'],
  region_EAS: ['东亚与太平洋地区', 'East Asia & Pacific'],
  region_ECS: ['欧洲与中亚地区', 'Europe & Central Asia'],
  region_LCN: ['拉丁美洲与加勒比地区', 'Latin America & Caribbean'],
  region_MEA: ['中东、北非、阿富汗与巴基斯坦地区', 'Middle East, North Africa, Afghanistan & Pakistan'],
  region_NAC: ['北美地区', 'North America'],
  region_SAS: ['南亚地区', 'South Asia'],
  region_SSF: ['撒哈拉以南非洲地区', 'Sub-Saharan Africa'],
  income_HIC: ['高收入', 'High income'],
  income_UMC: ['中高等收入', 'Upper middle income'],
  income_LMC: ['中低等收入', 'Lower middle income'],
  income_LIC: ['低收入', 'Low income'],
  filterRegion: ['地区', 'Region'],
  filterIncome: ['收入分组', 'Income group'],
  chipAll: ['全部', 'All'],
  filterYear: ['数据年份', 'Data year'],
  showStale: ['含年份较早的', 'include older data'],
  colRank: ['#', '#'],
  colName: ['经济体', 'Economy'],
  colCurrency: ['货币', 'Currency'],
  colPpp: ['1 国际元 =', '1 int’l$ ='],
  colPli: ['价格水平', 'Price level'],
  colTrend: ['十年走势', '10-year trend'],
  colGdp: ['人均 GDP', 'GDP per capita'],
  colActions: ['用于转换', 'Use in converter'],
  tableCaption: ['全部经济体的购买力平价换算因子与价格水平', 'PPP conversion factors and price levels of every economy'],
  tableEmpty: ['没有符合这些条件的经济体。', 'No economies match these filters.'],
  tableCount: ['显示 {count} 个经济体。', '{count} economies shown.'],
  tableFoot: [
    '点击表头可排序。价格水平指数以美国 = 100；走势为 {from}–{to} 年间的变化。',
    'Click a header to sort. Price level index: United States = 100. Trend covers {from}–{to}.',
  ],
  trendUp: ['自 {year} 年上涨 {pct}', 'up {pct} since {year}'],
  trendDown: ['自 {year} 年下降 {pct}', 'down {pct} since {year}'],
  trendNone: ['数据不足', 'not enough data'],
  rowFrom: ['来源', 'From'],
  rowTo: ['目标', 'To'],
  rowFromTitle: ['把 {name} 设为来源', 'Use {name} as the source'],
  rowToTitle: ['把 {name} 设为目标', 'Use {name} as the target'],
  gdpUnit: ['国际元', 'int’l$'],

  // ─── IV. 方法与数据 / method ─────────────────────────────────────────────
  secMethod: ['方法与数据', 'Method & data'],
  methodTitle: ['这个数字是怎么来的。', 'Where the number comes from.'],
  methodLead: [
    '四段话讲清购买力平价是什么、怎么算、数据从哪里来，以及哪里需要留意。',
    'Four short notes on what PPP is, how the conversion works, where the data comes from, and what to watch for.',
  ],
  m1Title: ['什么是购买力平价', 'What PPP is'],
  m1Body: [
    '购买力平价（PPP）换算因子表示：在某个经济体买下价值 1 国际元的商品与服务，需要多少本币。它把各国不同的价格水平放到同一个尺度上，让“花多少钱”可以跨经济体比较。',
    'The PPP conversion factor is how much local currency it takes to buy one international dollar’s worth of goods and services in an economy. It puts different price levels on one scale, so spending can be compared across economies.',
  ],
  m2Title: ['怎么换算', 'How the conversion works'],
  m2Body: [
    '两个经济体之间的换算只取决于它们的 PPP 之比，与银行牌价无关。表中同时列出世界银行价格水平指数所对应的市场汇率，方便你看出“牌价”与“购买力”之间的差距。',
    'Converting between two economies depends only on the ratio of their PPPs, never on the bank’s quoted rate. The market rate implied by the World Bank price level index is shown alongside, so you can see the gap between the quoted rate and purchasing power.',
  ],
  formulaTargetAmount: ['目标金额', 'target amount'],
  formulaSourceAmount: ['来源金额', 'source amount'],
  formulaTarget: ['目标', 'target'],
  formulaSource: ['来源', 'source'],
  formulaMarket: ['市场汇率', 'market rate'],
  formulaPli: ['价格水平指数', 'price level index'],
  m3Title: ['数据从哪里来', 'Where the data comes from'],
  m3Body: [
    '全部数值来自世界银行《世界发展指标》的三项指标：{ppp}（购买力平价换算因子，GDP）、{pli}（价格水平指数，GDP）与 {gdp}（人均 GDP，购买力平价）。最新数据年份为 {year} 年，世界银行更新于 {date}。',
    'Every figure comes from three World Development Indicators: {ppp} (PPP conversion factor, GDP), {pli} (price level index, GDP) and {gdp} (GDP per capita, PPP). The latest year is {year}, published by the World Bank on {date}.',
  ],
  m3Note: [
    '价格水平指数衡量整个经济（GDP）的价格，包含政府支出与投资，而不只是居民或游客的消费。',
    'The price level index covers the whole economy (GDP), including government spending and investment, not only what households or travellers buy.',
  ],
  m4Title: ['需要留意的地方', 'What to watch for'],
  m4Body: [
    'PPP 是宏观经济统计量，不是能在银行兑换的汇率。同一种货币在不同经济体能买到的东西不同，所以这里按经济体而不是按货币换算。标注“数据较早”的经济体使用的是其最近可得的年份，结果仅供参考。',
    'PPP is a macroeconomic statistic, not a rate a bank will give you. The same currency buys different amounts in different economies, so conversion is per economy rather than per currency. Economies marked “older data” use their latest available year and are indicative only.',
  ],
  excludedTitle: ['未收录的经济体', 'Not included'],
  excludedFallback: ['{name}：未收录（{year} 年数据）', '{name}: not included ({year} data)'],
  excludedNone: ['世界银行公布了 PPP 数据的经济体均已收录。', 'Every economy with World Bank PPP data is included.'],
  creditsTitle: ['致谢', 'Credits'],
  creditData: ['数据：世界银行《世界发展指标》。', 'Data: World Bank, World Development Indicators.'],
  creditIcp: ['基础统计：国际比较计划（ICP）。', 'Underlying surveys: the International Comparison Program (ICP).'],
  creditMap: ['地图：Natural Earth 1:110m（公有领域），经 world-atlas 打包；投影为 Equal Earth。', 'Map: Natural Earth 1:110m (public domain) via world-atlas; Equal Earth projection.'],
  creditCodePlain: ['代码以 MIT 许可证开源，仓库地址见 package.json 的 repository 字段。', 'Code released under the MIT licence; the repository URL is set in package.json.'],
  creditCodeRepo: ['代码以 MIT 许可证开源，源码托管在 GitHub。', 'Code released under the MIT licence and hosted on GitHub.'],
  footerNote: [
    '一个可以带走的单文件：零依赖、离线可用、中英双语。数据随世界银行的更新每月自动刷新。',
    'A single file to take anywhere: no dependencies, works offline, in Chinese and English. Refreshed each month as the World Bank updates.',
  ],
  footerNav: ['相关链接', 'Related links'],
  linkData: ['世界银行指标 PA.NUS.PPP', 'World Bank indicator PA.NUS.PPP'],
  linkPli: ['世界银行指标 PA.NUS.GDP.PLI', 'World Bank indicator PA.NUS.GDP.PLI'],
  linkIcp: ['国际比较计划（ICP）', 'International Comparison Program (ICP)'],
  linkRepo: ['GitHub 源代码', 'Source on GitHub'],
  finMeta: ['1 国际元在每个经济体买到的东西相同。', 'One international dollar buys the same everywhere.'],
};

var I18N = (function () {
  'use strict';

  var lang = 'zh';

  /** 填充 {name} 占位符。/ Fill {name} placeholders. */
  function fmt(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] == null ? '' : String(vars[k]); });
  }

  /** 取当前语言的文案。/ The string in the current language. */
  function t(key, vars) {
    var pair = STRINGS[key];
    if (!pair) throw new Error('missing i18n key: ' + key);
    return fmt(pair[lang === 'zh' ? 0 : 1], vars);
  }

  /** 另一种语言的文案（用于并列显示名称等）。/ The same string in the other language. */
  function other(key, vars) {
    var pair = STRINGS[key];
    return pair ? fmt(pair[lang === 'zh' ? 1 : 0], vars) : '';
  }

  /** 两种语言共用的纯格式串。/ A format string shared by both languages. */
  function both(key) {
    return lang === 'zh' ? STRINGS[key][0] : STRINGS[key][1];
  }

  /** 把页面上所有 data-i18n / data-i18n-attr 节点更新为当前语言。
   *  Refresh every data-i18n / data-i18n-attr node in the current language. */
  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    (root || document).querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (part) {
        var kv = part.split(':');
        if (kv.length === 2) el.setAttribute(kv[0].trim(), t(kv[1].trim()));
      });
    });
  }

  return {
    get lang() { return lang; },
    set lang(v) { lang = v === 'en' ? 'en' : 'zh'; },
    t: t,
    other: other,
    both: both,
    fmt: fmt,
    apply: apply,
  };
})();

// 供 Node 测试加载 / lets Node tests load the table
if (typeof module === 'object' && module.exports) module.exports = { STRINGS: STRINGS, I18N: I18N };
