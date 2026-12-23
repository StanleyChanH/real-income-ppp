/*
 * data.js — 读取构建时内嵌的数据，建立索引，并提供随界面语言变化的格式化辅助。
 * Loads the data embedded at build time, indexes it, and offers locale-aware formatting helpers.
 */
var DATA = (function () {
  'use strict';

  function readJSON(id) {
    var el = document.getElementById(id);
    if (!el) throw new Error('embedded data block #' + id + ' is missing');
    return JSON.parse(el.textContent);
  }

  var raw = readJSON('data-economies');
  var MAP = readJSON('data-map');
  var meta = raw.meta;
  var byIso3 = raw.economies;
  var list = Object.keys(byIso3).map(function (k) { return byIso3[k]; });

  // 最新年份的经济体与数据较早的经济体分开存放。/ Keep latest-year and older-data economies apart.
  var current = list.filter(function (e) { return e.pppYear === meta.latestYear; });
  var older = list.filter(function (e) { return e.pppYear < meta.latestYear; });

  // 价格水平排名：1 = 最便宜。/ Price-level rank: 1 = cheapest.
  var ranked = list.filter(function (e) { return e.pli != null; }).sort(function (a, b) { return a.pli - b.pli; });
  var rank = {};
  ranked.forEach(function (e, i) { rank[e.iso3] = { n: i + 1, of: ranked.length }; });

  var localeOf = function (lang) { return lang === 'zh' ? 'zh-CN' : 'en'; };
  var cache = {};

  /** 货币的显示名称（如“人民币”/“Chinese Yuan”），不支持时回落到代码。
   *  A currency's display name ("人民币" / "Chinese Yuan"), falling back to its code. */
  function currencyName(code, lang) {
    var key = 'n:' + lang + ':' + code;
    if (key in cache) return cache[key];
    var name = code;
    try {
      if (typeof Intl.DisplayNames === 'function') {
        var n = new Intl.DisplayNames([localeOf(lang)], { type: 'currency' }).of(code);
        if (n && n !== code) name = n;
      }
    } catch (err) { /* 不支持时使用代码 / unsupported: keep the code */ }
    cache[key] = name;
    return name;
  }

  /** 货币符号与小数位数（如 ¥、US$；日元 0 位、第纳尔 3 位）。
   *  A currency's symbol and decimal digits (¥, US$; 0 for the yen, 3 for the dinar). */
  function currencyParts(code, lang) {
    var key = 'p:' + lang + ':' + code;
    if (key in cache) return cache[key];
    var out = { symbol: code, digits: 2 };
    try {
      var nf = new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: code });
      var part = nf.formatToParts(1).filter(function (p) { return p.type === 'currency'; })[0];
      out.symbol = part ? part.value : code;
      out.digits = nf.resolvedOptions().maximumFractionDigits;
    } catch (err) { /* 不支持时使用默认值 / unsupported: keep the defaults */ }
    cache[key] = out;
    return out;
  }

  /** 当前语言下的名称，另一种语言排在后面。/ Name in the UI language, then the other one. */
  function nameOf(e, lang) { return lang === 'zh' ? e.nameZh : e.nameEn; }
  function altOf(e, lang) { return lang === 'zh' ? e.nameEn : e.nameZh; }

  function regionLabel(code, lang) { return STRINGS['region_' + code][lang === 'zh' ? 0 : 1]; }
  function incomeLabel(code, lang) { return STRINGS['income_' + code][lang === 'zh' ? 0 : 1]; }

  /** 是否数据年份较早。/ Whether the PPP year lags the latest year. */
  function isOlder(e) { return e.pppYear < meta.latestYear; }

  return {
    meta: meta,
    MAP: MAP,
    excluded: raw.excluded,
    list: list,
    byIso3: byIso3,
    current: current,
    older: older,
    ranked: ranked,
    rank: rank,
    localeOf: localeOf,
    currencyName: currencyName,
    currencyParts: currencyParts,
    nameOf: nameOf,
    altOf: altOf,
    regionLabel: regionLabel,
    incomeLabel: incomeLabel,
    isOlder: isOlder,
  };
})();
