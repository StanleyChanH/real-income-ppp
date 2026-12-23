// 核心计算层单元测试 / unit tests for the pure calculation layer
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/js/core.js');

const CHN = { iso3: 'CHN', nameEn: 'China', nameZh: '中国', nameWb: 'China', currency: 'CNY', ppp: 3.397685884, pli: 47.26, fx: 7.189847, gdpPcPpp: 29333.331 };
const USA = { iso3: 'USA', iso2: 'US', nameEn: 'United States', nameZh: '美国', nameWb: 'United States', currency: 'USD', aliases: ['USA', '美利坚合众国'], ppp: 1, pli: 100, fx: 1, gdpPcPpp: 90026.516 };
const JPN = { iso3: 'JPN', nameEn: 'Japan', nameZh: '日本', nameWb: 'Japan', currency: 'JPY', ppp: 97.08005, pli: 64.87, fx: 149.6579, gdpPcPpp: 55421.88 };
const NO_PLI = { iso3: 'VGB', nameEn: 'British Virgin Islands', nameZh: '英属维尔京群岛', currency: 'USD', ppp: 1.02, pli: null, fx: null };

test('parseAmount: 普通数字与小数 / plain numbers and decimals', () => {
  assert.equal(core.parseAmount('100'), 100);
  assert.equal(core.parseAmount(' 29.43 '), 29.43);
  assert.equal(core.parseAmount('.5'), 0.5);
  assert.equal(core.parseAmount('-12'), -12);
  assert.equal(core.parseAmount(42.5), 42.5);
});

test('parseAmount: 千分位与中英文小数点 / thousands separators and decimal marks', () => {
  assert.equal(core.parseAmount('1,000'), 1000);
  assert.equal(core.parseAmount('1,000,000'), 1000000);
  assert.equal(core.parseAmount('1.000'), 1000);
  assert.equal(core.parseAmount('1,234.56'), 1234.56);
  assert.equal(core.parseAmount('1.234,56'), 1234.56);
  assert.equal(core.parseAmount('1,5'), 1.5);
  assert.equal(core.parseAmount('12.3456'), 12.3456);
});

test('parseAmount: 全角、万与 k / M 后缀 / full-width digits and 万, k, M suffixes', () => {
  assert.equal(core.parseAmount('１００'), 100);
  assert.equal(core.parseAmount('1.5万'), 15000);
  assert.equal(core.parseAmount('２０ｋ'), 20000);
  assert.equal(core.parseAmount('2亿'), 2e8);
  assert.equal(core.parseAmount('3M'), 3e6);
  assert.equal(core.parseAmount('1,000万'), 1e7);
});

test('parseAmount: 无法识别的输入 / unrecognised input', () => {
  assert.ok(Number.isNaN(core.parseAmount('')));
  assert.ok(Number.isNaN(core.parseAmount('abc')));
  assert.ok(Number.isNaN(core.parseAmount('1.2.3')));
  assert.ok(Number.isNaN(core.parseAmount('12 万 kg')));
  assert.ok(Number.isNaN(core.parseAmount('Infinity')));
});

test('convert: 100 元人民币在中国的购买力 = 在美国的金额 / PPP keeps purchasing power', () => {
  const usd = core.convert(100, CHN, USA);
  assert.ok(Math.abs(usd - 29.4318) < 1e-4, `got ${usd}`);
  // 反向换算应还原 / converting back restores the original
  assert.ok(Math.abs(core.convert(usd, USA, CHN) - 100) < 1e-9);
  // 同一经济体内换算恒等 / identity within one economy
  assert.equal(core.convert(100, CHN, CHN), 100);
});

test('convert: 与汇率无关，只取决于 PPP / depends only on PPP', () => {
  // 1 国际元在任何经济体都等于其 ppp 数量的本币 / one int'l dollar equals `ppp` units of local currency
  assert.ok(Math.abs(core.convert(CHN.ppp, CHN, USA) - 1) < 1e-9);
  assert.ok(Math.abs(core.convert(1, USA, JPN) - JPN.ppp) < 1e-9);
  assert.ok(Number.isNaN(core.convert(10, { ppp: 0 }, USA)));
});

test('toIntl: 折算为国际元 / international dollars', () => {
  assert.ok(Math.abs(core.toIntl(339.7685884, CHN) - 100) < 1e-6);
});

test('rates: 购买力汇率与市场汇率 / PPP rate and market rate', () => {
  const r = core.rates(CHN, USA);
  assert.ok(Math.abs(r.ppp - 0.294318) < 1e-6, `ppp ${r.ppp}`);
  assert.ok(Math.abs(r.market - 0.139085) < 1e-6, `market ${r.market}`);
  // 1 美元按市场汇率 ≈ 7.19 元人民币 / one dollar buys about 7.19 yuan at the market rate
  assert.ok(Math.abs(core.rates(USA, CHN).market - 7.189847) < 1e-6);
  assert.equal(core.rates(NO_PLI, USA).market, null);
});

test('purchasingPowerChange: 按市场汇率换汇后的购买力变化 / purchasing power after exchanging', () => {
  // 中国 → 美国：物价高约一倍，购买力缩水约 53% / China → US: about 53% of purchasing power is lost
  const loss = core.purchasingPowerChange(CHN, USA);
  assert.ok(Math.abs(loss - -0.5274) < 0.001, `got ${loss}`);
  const gain = core.purchasingPowerChange(USA, CHN);
  assert.ok(Math.abs(gain - 1.1156) < 0.001, `got ${gain}`);
  assert.equal(core.purchasingPowerChange(NO_PLI, USA), null);
  assert.equal(core.purchasingPowerChange(USA, USA), 0);
});

test('purchasingPowerChange 与 convert / market rate 自洽 / consistent with convert', () => {
  const amount = 100;
  const pppEquivalent = core.convert(amount, CHN, USA);
  const marketAmount = amount * core.rates(CHN, USA).market;
  // pli 只保留四位有效数字，因此允许 1e-4 的误差 / pli is rounded to four significant digits, so allow 1e-4
  assert.ok(Math.abs(marketAmount / pppEquivalent - (1 + core.purchasingPowerChange(CHN, USA))) < 1e-4);
});

test('incomeMultiples: 相当于人均 GDP 的倍数 / multiples of GDP per capita', () => {
  const m = core.incomeMultiples(200000, CHN, USA);
  assert.ok(Math.abs(m.intl - 58863.59) < 0.01, `intl ${m.intl}`);
  assert.ok(Math.abs(m.from - 2.00671) < 0.0001, `from ${m.from}`);
  assert.ok(Math.abs(m.to - 0.65385) < 0.0001, `to ${m.to}`);
});

test('pliClass: 分档边界 / class boundaries', () => {
  assert.equal(core.pliClass(null), -1);
  assert.equal(core.pliClass(0), -1);
  assert.equal(core.pliClass(12.8), 0);
  assert.equal(core.pliClass(29.99), 0);
  assert.equal(core.pliClass(30), 1);
  assert.equal(core.pliClass(49.999), 1);
  assert.equal(core.pliClass(50), 2);
  assert.equal(core.pliClass(74.9), 2);
  assert.equal(core.pliClass(75), 3);
  assert.equal(core.pliClass(99.9), 3);
  assert.equal(core.pliClass(100), 4);
  assert.equal(core.pliClass(118.7), 4);
});

test('formatAmount: 货币位数随货币而定 / decimal digits follow the currency', () => {
  assert.equal(core.formatAmount(29.431, 'USD', 'en'), '$29.43');
  assert.equal(core.formatAmount(29.431, 'USD', 'zh'), 'US$29.43');
  assert.equal(core.formatAmount(2943.1, 'JPY', 'en'), '¥2,943');
  assert.equal(core.formatAmount(1234.5, 'KWD', 'en'), 'KWD 1,234.500'.replace('\u00a0', ' ').replace(/\s/g, '\u00a0'));
  assert.equal(core.formatAmount(-5, 'CNY', 'en'), '-CN¥5.00');
  assert.equal(core.formatAmount(NaN, 'USD', 'en'), '');
});

test('formatAmount: 极小值用有效数字 / tiny values keep significant digits', () => {
  const out = core.formatAmount(0.000023456, 'KWD', 'en');
  assert.match(out, /2\.35e-5|0\.0000235/);
  assert.doesNotMatch(out, /^KWD 0\.0000?$/);
});

test('formatRate / formatChange / formatNumber', () => {
  assert.equal(core.formatRate(0.2943114, 'en'), '0.2943');
  assert.equal(core.formatRate(7.189847374, 'zh'), '7.1898');
  assert.equal(core.formatRate(123.456789, 'en'), '123.46');
  assert.equal(core.formatRate(1234567, 'en'), '1,234,570');
  assert.equal(core.formatRate(12345678, 'en'), '1.23457e7');
  assert.equal(core.formatRate(null, 'en'), '');
  assert.equal(core.formatChange(-0.5274, 'en'), '−53%');
  assert.equal(core.formatChange(1.1156, 'zh'), '+112%');
  assert.equal(core.formatChange(0, 'en'), '+0%');
  assert.equal(core.formatNumber(1234567.89, 'en'), '1,234,568');
  assert.equal(core.formatNumber(47.2567, 'en', 1), '47.3');
});

test('normalize / searchScore: 中英文、代码、别名、变音符号 / names, codes, aliases, diacritics', () => {
  assert.equal(core.normalize('Côte d’Ivoire'), "cote d ivoire".replace('  ', ' '));
  assert.equal(core.searchScore(CHN, '中国'), 3);
  assert.equal(core.searchScore(CHN, 'china'), 3);
  assert.equal(core.searchScore(CHN, 'CHN'), 3);
  assert.equal(core.searchScore(CHN, 'cny'), 3);
  assert.equal(core.searchScore(USA, 'united'), 2);
  assert.equal(core.searchScore(USA, 'ted sta'), 1);
  assert.equal(core.searchScore(USA, 'usa'), 3);
  assert.equal(core.searchScore(USA, '美利坚'), 2); // 别名的前缀 / prefix of an alias
  assert.equal(core.searchScore(JPN, 'korea'), 0);
  assert.equal(core.searchScore(JPN, ''), 0);
  // 世界银行原名也可检索 / the World Bank name is searchable too
  assert.equal(core.searchScore({ nameZh: '约旦河西岸和加沙', nameEn: 'West Bank & Gaza', nameWb: 'West Bank and Gaza', iso2: 'PS', iso3: 'PSE', currency: 'USD' }, 'west bank and gaza'), 3);
});

test('searchScore: 货币名称作为补充字段 / currency names as extra fields', () => {
  const mru = { nameZh: '毛里塔尼亚', nameEn: 'Mauritania', nameWb: 'Mauritania', iso2: 'MR', iso3: 'MRT', currency: 'MRU' };
  assert.equal(core.searchScore(mru, 'ouguiya', ['Mauritanian ouguiya']), 1);
  assert.equal(core.searchScore(mru, 'franc', ['Mauritanian ouguiya']), 0);
});

test('sortEconomies: 名称随界面语言、数值列、缺失值置底 / localised names, numeric keys, missing last', () => {
  const list = [NO_PLI, JPN, CHN, USA];
  const byZh = core.sortEconomies(list, 'name', false, 'zh-CN').map((e) => e.iso3);
  const byEn = core.sortEconomies(list, 'name', false, 'en').map((e) => e.iso3);
  // 中文按拼音排序：美国 (měi) < 日本 (rì) < 英属 (yīng) < 中国 (zhōng) / Chinese sorts by pinyin
  assert.deepEqual(byZh, ['USA', 'JPN', 'VGB', 'CHN']);
  assert.deepEqual(byEn, ['VGB', 'CHN', 'JPN', 'USA']);
  assert.deepEqual(core.sortEconomies(list, 'pli', true, 'en').map((e) => e.iso3), ['USA', 'JPN', 'CHN', 'VGB']);
  assert.deepEqual(core.sortEconomies(list, 'pli', false, 'en').map((e) => e.iso3), ['CHN', 'JPN', 'USA', 'VGB']);
});

test('seriesChange: 首尾变化与缺口 / first-to-last change with gaps', () => {
  const c = core.seriesChange([60.7, 58.3, 59.8, 61.9, 58.8, 58.2, 61.8, 56.3, 51.4, 49, 47.3]);
  assert.deepEqual(c, { from: 0, to: 10, ratio: 47.3 / 60.7 - 1 });
  assert.deepEqual(core.seriesChange([null, null, 20, null, 30]), { from: 2, to: 4, ratio: 0.5 });
  assert.equal(core.seriesChange([50]), null);
  assert.equal(core.seriesChange([]), null);
  assert.equal(core.seriesChange(undefined), null);
});
