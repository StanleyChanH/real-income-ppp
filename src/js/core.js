/*
 * core.js — 购买力平价换算的纯计算层：不依赖 DOM，可在 Node 中直接测试。
 * Pure calculation layer for PPP conversion: no DOM, so Node can test it directly.
 *
 * 经济体记录 / economy record（字段来自 data/economies.json）
 *   ppp   购买力平价换算因子：1 国际元所需的本币数量 / LCU per international dollar
 *   pli   价格水平指数，美国 = 100 / price level index, United States = 100
 *   fx    市场汇率：1 美元所需的本币数量 / LCU per US dollar
 *   gdpPcPpp  人均 GDP（购买力平价，国际元）/ GDP per capita, PPP, international dollars
 */
var PPPCore = (function () {
  'use strict';

  var SUFFIXES = { k: 1e3, K: 1e3, M: 1e6, B: 1e9, 万: 1e4, 萬: 1e4, 亿: 1e8, 億: 1e8 };

  /** 文本归一化：去掉变音符号、统一全半角与空白，便于检索。
   *  Normalise text for search: strip diacritics, fold width and whitespace. */
  function normalize(str) {
    return String(str == null ? '' : str)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[\s\-_,.·'’()（）]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  /** 解析用户输入的金额。支持千分位、全角数字、“1.5万”“20k”这类后缀；无法识别时返回 NaN。
   *  Parse a typed amount: thousands separators, full-width digits and suffixes such as 1.5万 or 20k. Returns NaN when unrecognised. */
  function parseAmount(input) {
    if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
    var s = String(input == null ? '' : input)
      .normalize('NFKC')
      .replace(/[\s\u00a0\u202f]+/g, '')
      .replace(/[－—–]/g, '-')
      .replace(/，/g, ',')
      .replace(/。/g, '.');
    var mult = 1;
    var m = s.match(/(?:([kKMB])|(万|萬)|(亿|億))$/);
    if (m) {
      mult = m[1] ? SUFFIXES[m[1]] : m[2] ? SUFFIXES[m[2]] : SUFFIXES[m[3]];
      s = s.slice(0, -m[0].length);
    }
    if (!/^[+-]?[\d.,]+$/.test(s)) return NaN;
    var hasDot = s.indexOf('.') !== -1;
    var hasComma = s.indexOf(',') !== -1;
    var decSep = null;
    var thouSep = null;
    if (hasDot && hasComma) {
      // 两种分隔符都出现时，靠后的那个是小数点。/ When both appear, the later one is the decimal mark.
      decSep = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
      thouSep = decSep === '.' ? ',' : '.';
    } else if (hasDot || hasComma) {
      var ch = hasDot ? '.' : ',';
      var count = s.split(ch).length - 1;
      // 只出现一次、且后面恰好三位数字时按千分位处理（“1,000” → 1000），出现多次时全部视为千分位。
      // A lone separator followed by exactly three digits is a thousands mark ("1,000"); repeats always are.
      if (count > 1 || s.slice(s.indexOf(ch) + 1).length === 3) thouSep = ch;
      else decSep = ch;
    }
    var sign = '';
    var body = s;
    if (body[0] === '+' || body[0] === '-') {
      sign = body[0] === '-' ? '-' : '';
      body = body.slice(1);
    }
    var intPart = body;
    var fracPart = '';
    if (decSep) {
      var at = body.lastIndexOf(decSep);
      intPart = body.slice(0, at);
      fracPart = body.slice(at + 1);
    }
    if (thouSep) {
      // 千分位必须每三位一组，否则视为乱输入。/ Thousands groups must be exactly three digits wide.
      var groups = intPart.split(thouSep);
      if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some(function (g) { return !/^\d{3}$/.test(g); })) return NaN;
      intPart = groups.join('');
    }
    if ((intPart !== '' && !/^\d+$/.test(intPart)) || (fracPart !== '' && !/^\d+$/.test(fracPart))) return NaN;
    if (intPart === '' && fracPart === '') return NaN;
    return Number(sign + (intPart || '0') + (fracPart ? '.' + fracPart : '')) * mult;
  }

  /** 购买力平价换算：from 本币的 amount 在 to 经济体具有同等购买力时的金额。
   *  PPP conversion: the amount, in the target currency, with the same purchasing power. */
  function convert(amount, from, to) {
    if (!isFinite(amount) || !(from.ppp > 0) || !(to.ppp > 0)) return NaN;
    return (amount * to.ppp) / from.ppp;
  }

  /** 折算为国际元。/ Convert a local amount into international dollars. */
  function toIntl(amount, economy) {
    return amount / economy.ppp;
  }

  /** 1 单位 from 货币的两种价格：按购买力（ppp）与按市场汇率（market，可能缺失）。
   *  What one unit of the source currency is worth: at PPP, and at the market rate (which may be missing). */
  function rates(from, to) {
    return {
      ppp: to.ppp / from.ppp,
      // 市场汇率：先把 from 货币换成美元，再换成 to 货币。/ via the dollar: amount ÷ fx(from) × fx(to)
      market: from.fx > 0 && to.fx > 0 ? to.fx / from.fx : null,
    };
  }

  /** 按市场汇率换汇后，购买力的变化比例：−0.53 表示缩水 53%，+0.2 表示多出 20%。
   *  Purchasing-power change after exchanging at the market rate: −0.53 is a 53% loss, +0.2 a 20% gain. */
  function purchasingPowerChange(from, to) {
    if (!(from.pli > 0) || !(to.pli > 0)) return null;
    return from.pli / to.pli - 1;
  }

  /** 金额（from 本币）视为年收入时，分别相当于两个经济体人均 GDP（购买力平价）的多少倍。
   *  The amount read as annual income, as a multiple of each economy's GDP per capita (PPP). */
  function incomeMultiples(amount, from, to) {
    var intl = toIntl(amount, from);
    return {
      from: from.gdpPcPpp > 0 ? intl / from.gdpPcPpp : null,
      to: to.gdpPcPpp > 0 ? intl / to.gdpPcPpp : null,
      intl: intl,
    };
  }

  /** 价格水平分档，用于地图填色：0 最便宜 … 4 比美国更贵。
   *  Price-level class for the map fill: 0 cheapest … 4 more expensive than the United States. */
  function pliClass(pli) {
    if (!(pli > 0)) return -1;
    if (pli < 30) return 0;
    if (pli < 50) return 1;
    if (pli < 75) return 2;
    if (pli < 100) return 3;
    return 4;
  }
  var PLI_BREAKS = [30, 50, 75, 100];

  function currencyFormatter(currency, locale, options) {
    return new Intl.NumberFormat(locale, Object.assign({ style: 'currency', currency: currency }, options));
  }

  /** 金额的本地化货币格式。极小或极大的数值改用有效数字，避免显示成一串 0。
   *  Locale-aware currency formatting; very small or huge values switch to significant digits. */
  function formatAmount(value, currency, locale) {
    if (typeof value !== 'number' || !isFinite(value)) return '';
    var abs = Math.abs(value);
    var tiny = abs > 0 && abs < 0.01;
    var huge = abs >= 1e15;
    if (tiny || huge) {
      return currencyFormatter(currency, locale, { maximumSignificantDigits: 3, notation: huge ? 'compact' : 'standard' }).format(value);
    }
    return currencyFormatter(currency, locale, {}).format(value);
  }

  /** 不带货币的数字格式，供表格与图表使用。/ Plain number formatting for tables and charts. */
  function formatNumber(value, locale, digits) {
    if (typeof value !== 'number' || !isFinite(value)) return '';
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits == null ? 0 : digits,
      maximumFractionDigits: digits == null ? 0 : digits,
    }).format(value);
  }

  /** 汇率：按有效数字显示，跨度大时自动使用科学计数法。
   *  Rates in significant digits, falling back to scientific notation for extreme values. */
  function formatRate(value, locale) {
    if (typeof value !== 'number' || !isFinite(value) || value <= 0) return '';
    if (value < 1e-4 || value >= 1e7) return Number(value.toExponential(5)).toExponential().replace('e+', 'e');
    var sig = value >= 1000 ? 6 : value >= 1 ? 5 : 4;
    return new Intl.NumberFormat(locale, { maximumSignificantDigits: sig, useGrouping: value >= 10000 }).format(value);
  }

  /** 百分比变化：−53% / +20%。/ A signed percentage change. */
  function formatChange(ratio, locale) {
    if (typeof ratio !== 'number' || !isFinite(ratio)) return '';
    var pct = Math.round(Math.abs(ratio) * 100);
    var sign = ratio < 0 ? '−' : '+';
    return sign + formatNumber(pct, locale) + '%';
  }

  /** 检索打分：3 = 名称或代码完全一致，2 = 以关键词开头，1 = 包含；0 = 不匹配。
   *  Search score: 3 exact name or code, 2 prefix match, 1 substring, 0 no match. */
  function searchScore(economy, query, extraNames) {
    var q = normalize(query);
    if (!q) return 0;
    var exact = [economy.nameZh, economy.nameEn, economy.iso2, economy.iso3, economy.currency].map(normalize);
    var fields = exact.concat([economy.nameWb], economy.aliases || [], extraNames || []).map(normalize);
    if (exact.indexOf(q) !== -1) return 3;
    var best = 0;
    for (var i = 0; i < fields.length; i += 1) {
      var f = fields[i];
      if (!f) continue;
      if (f === q) best = Math.max(best, 3);
      else if (f.indexOf(q) === 0) best = Math.max(best, 2);
      else if (f.indexOf(q) !== -1) best = Math.max(best, 1);
    }
    return best;
  }

  /** 按名称（随界面语言）或数值列排序。
   *  Sort by localised name or by a numeric column. */
  function sortEconomies(list, key, descending, locale) {
    var collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
    var nameOf = function (e) {
      var names = String(locale || '').toLowerCase().indexOf('zh') === 0 ? [e.nameZh, e.nameEn] : [e.nameEn, e.nameZh];
      return names.map(normalize).join('|');
    };
    var valueOf = function (e) {
      if (key === 'name') return nameOf(e);
      if (key === 'pli') return e.pli;
      if (key === 'gdp') return e.gdpPcPpp;
      if (key === 'series') return e.series && e.series.length ? e.series[e.series.length - 1] - e.series[0] : null;
      return null;
    };
    return list.slice().sort(function (a, b) {
      var va = valueOf(a);
      var vb = valueOf(b);
      // 缺失值始终排在末尾，与升降序无关。/ Missing values always sink to the end regardless of direction.
      var aMissing = va == null || va !== va;
      var bMissing = vb == null || vb !== vb;
      if (aMissing || bMissing) return aMissing && bMissing ? collator.compare(nameOf(a), nameOf(b)) : aMissing ? 1 : -1;
      var cmp = key === 'name' ? collator.compare(va, vb) : va - vb;
      return descending ? -cmp : cmp || collator.compare(nameOf(a), nameOf(b));
    });
  }

  /** 走势摘要：首尾均有数据的年份之间的变化比例。
   *  Change across the series between the first and last year that both have data. */
  function seriesChange(series) {
    var first = -1;
    var last = -1;
    for (var i = 0; i < (series || []).length; i += 1) {
      if (series[i] != null) {
        if (first === -1) first = i;
        last = i;
      }
    }
    if (first === -1 || last === first || !(series[first] > 0)) return null;
    return { from: first, to: last, ratio: series[last] / series[first] - 1 };
  }

  return {
    normalize: normalize,
    parseAmount: parseAmount,
    convert: convert,
    toIntl: toIntl,
    rates: rates,
    purchasingPowerChange: purchasingPowerChange,
    incomeMultiples: incomeMultiples,
    pliClass: pliClass,
    PLI_BREAKS: PLI_BREAKS,
    formatAmount: formatAmount,
    formatNumber: formatNumber,
    formatRate: formatRate,
    formatChange: formatChange,
    searchScore: searchScore,
    sortEconomies: sortEconomies,
    seriesChange: seriesChange,
  };
})();

// 供 Node 测试加载（在浏览器构建产物中此分支不会执行）。
// Lets Node tests load this file; the branch is inert in the built browser bundle.
if (typeof module === 'object' && module.exports) module.exports = PPPCore;
