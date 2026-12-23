/*
 * table.js — 全部经济体的排行表：检索、筛选、排序，并把任意一行送入转换器。
 * The ranking table of every economy: search, filters, sorting, and a way to send any row to the converter.
 */
var TABLE = (function () {
  'use strict';

  var $ = U.$;
  var esc = U.esc;
  var filters = { q: '', region: '', income: '' };
  var sort = { key: 'pli', dir: 'asc' };
  var REGION_ORDER = ['EAS', 'ECS', 'LCN', 'MEA', 'NAC', 'SAS', 'SSF'];
  var INCOME_ORDER = ['HIC', 'UMC', 'LMC', 'LIC'];
  var ARROW = {
    up: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5l4 6H1z" fill="currentColor"/></svg>',
    down: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 8.5l-4-6h8z" fill="currentColor"/></svg>',
    sort: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1l2.5 3h-5zM5 9L2.5 6h5z" fill="currentColor" opacity="0.45"/></svg>',
  };

  /** 当前筛选与排序下的行。/ The rows under the current filters and sort. */
  function rows(s) {
    var q = filters.q.trim();
    var other = DATA.currencyName;
    var list = DATA.list.filter(function (e) {
      if (!q && !s.showStale && DATA.isOlder(e)) return false;
      if (filters.region && e.region !== filters.region) return false;
      if (filters.income && e.income !== filters.income) return false;
      if (!q) return true;
      return PPPCore.searchScore(e, q, [other(e.currency, s.lang), other(e.currency, s.lang === 'zh' ? 'en' : 'zh')]) > 0;
    });
    return PPPCore.sortEconomies(list, sort.key, sort.dir === 'desc', DATA.localeOf(s.lang));
  }

  /** 十年走势缩略图；缺失年份处断开。/ A ten-year sparkline, broken where years are missing. */
  /** 纵轴按该行自身的高低缩放（至少 4 个点），让走势形状看得出来；缺失年份处断开，末端画一个点。
   *  The y-axis follows the row's own range (at least 4 points) so the shape is readable; breaks where years are missing. */
  function spark(series) {
    var W = 64;
    var H = 22;
    var segs = [];
    var cur = [];
    var min = Infinity;
    var max = -Infinity;
    (series || []).forEach(function (v, i) {
      if (v == null) {
        if (cur.length > 1) segs.push(cur);
        cur = [];
        return;
      }
      min = Math.min(min, v);
      max = Math.max(max, v);
      cur.push([i, v]);
    });
    if (cur.length > 1) segs.push(cur);
    if (!segs.length) return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"></svg>';
    var mid = (min + max) / 2;
    var span = Math.max(4, max - min);
    var lo = mid - span / 2;
    var xy = function (p) { return [(p[0] / (series.length - 1)) * (W - 4) + 2, H - 2 - ((p[1] - lo) / span) * (H - 4)]; };
    var d = segs.map(function (seg) { return 'M' + seg.map(function (p) { var q = xy(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); }).join('');
    var last = xy(segs[segs.length - 1].slice(-1)[0]);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + d + '"/><circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="1.7"/></svg>';
  }

  function rowHTML(e, s) {
    var lang = s.lang;
    var locale = DATA.localeOf(lang);
    var role = e.iso3 === s.from ? 'rowFrom' : e.iso3 === s.to ? 'rowTo' : null;
    var rank = DATA.rank[e.iso3];
    var change = PPPCore.seriesChange(e.series);
    var trend = change
      ? '<span class="trend ' + (change.ratio >= 0 ? 'up' : 'down') + '">' + (change.ratio >= 0 ? ARROW.up : ARROW.down) + esc(PPPCore.formatNumber(Math.round(Math.abs(change.ratio) * 100), locale)) + '%</span>'
      : '<span class="trend none">' + esc(I18N.t('trendNone')) + '</span>';
    var trendTitle = change ? I18N.t(change.ratio >= 0 ? 'trendUp' : 'trendDown', { year: DATA.meta.seriesFrom + change.from, pct: Math.round(Math.abs(change.ratio) * 100) + '%' }) : I18N.t('trendNone');
    var older = DATA.isOlder(e);
    var nameCls = older ? 'nm older-mark' : 'nm';
    var yearAttr = older ? ' title="' + esc(I18N.t('olderTitle', { year: e.pppYear })) + '"' : '';
    return (
      '<tr' + (role === 'rowFrom' ? ' class="is-from"' : role === 'rowTo' ? ' class="is-to"' : '') + ' data-iso="' + e.iso3 + '">' +
        '<td class="rank num">' + (rank ? rank.n : '—') + '</td>' +
        '<td class="economy"><span class="' + nameCls + '"' + yearAttr + '>' + esc(DATA.nameOf(e, lang)) + '<span class="alt">' + esc(DATA.altOf(e, lang)) + '</span>' +
          (role ? '<span class="role' + (role === 'rowTo' ? ' is-to' : '') + '">' + esc(I18N.t(role)) + '</span>' : '') + '</span>' +
          '<span class="codes">' + esc(e.iso2 + ' · ' + e.iso3) + ' · ' + esc(DATA.regionLabel(e.region, lang)) + ' · ' + esc(DATA.incomeLabel(e.income, lang)) + '</span></td>' +
        '<td class="cur" title="' + esc(DATA.currencyName(e.currency, lang)) + '">' + esc(e.currency) + '<span class="nm">' + esc(DATA.currencyName(e.currency, lang)) + '</span></td>' +
        '<td class="num-col">' + esc(PPPCore.formatRate(e.ppp, locale)) + '</td>' +
        '<td class="num-col"><span class="pli-cell">' + (e.pli != null ? '<span class="bar" aria-hidden="true"><i style="width:' + Math.min(100, (e.pli / 120) * 100).toFixed(0) + '%"></i></span>' + esc(PPPCore.formatNumber(e.pli, locale, 1)) : '—') + '</span></td>' +
        '<td class="num-col"><span title="' + esc(trendTitle) + '"><span class="spark">' + spark(e.series) + '</span>' + trend + '</span></td>' +
        '<td class="num-col">' + (e.gdpPcPpp != null ? esc(PPPCore.formatNumber(e.gdpPcPpp, locale)) : '—') + '</td>' +
        '<td><span class="row-actions">' +
          '<button type="button" class="btn btn-sm" data-act="from" data-iso="' + e.iso3 + '" title="' + esc(I18N.t('rowFromTitle', { name: DATA.nameOf(e, lang) })) + '">' + esc(I18N.t('rowFrom')) + '</button>' +
          '<button type="button" class="btn btn-sm" data-act="to" data-iso="' + e.iso3 + '" title="' + esc(I18N.t('rowToTitle', { name: DATA.nameOf(e, lang) })) + '">' + esc(I18N.t('rowTo')) + '</button>' +
        '</span></td>' +
      '</tr>'
    );
  }

  function chipHTML(kind, value, label, count, pressed) {
    return '<button type="button" class="chip" data-filter="' + kind + '" data-value="' + esc(value) + '" aria-pressed="' + (pressed ? 'true' : 'false') + '">' +
      esc(label) + '<span class="n">' + count + '</span></button>';
  }

  function renderChips(s) {
    var countBy = function (key) {
      var out = {};
      DATA.current.forEach(function (e) { out[e[key]] = (out[e[key]] || 0) + 1; });
      return out;
    };
    var regions = countBy('region');
    var incomes = countBy('income');
    $('chips-region').innerHTML = chipHTML('region', '', I18N.t('chipAll'), DATA.current.length, !filters.region) +
      REGION_ORDER.map(function (code) { return chipHTML('region', code, I18N.t('region_' + code), regions[code] || 0, filters.region === code); }).join('');
    $('chips-income').innerHTML = chipHTML('income', '', I18N.t('chipAll'), DATA.current.length, !filters.income) +
      INCOME_ORDER.map(function (code) { return chipHTML('income', code, I18N.t('income_' + code), incomes[code] || 0, filters.income === code); }).join('');
    $('chips-year').innerHTML = chipHTML('stale', '1', I18N.t('showStale'), DATA.older.length, s.showStale);
  }

  function renderSort() {
    $('table').querySelectorAll('th[data-sort]').forEach(function (th) {
      var key = th.getAttribute('data-sort');
      th.setAttribute('aria-sort', key === sort.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      var button = th.querySelector('button');
      button.replaceChildren(
        document.createTextNode(I18N.t(button.getAttribute('data-i18n'))),
        (function () { var t = document.createElement('span'); t.innerHTML = key === sort.key ? (sort.dir === 'asc' ? ARROW.up : ARROW.down) : ARROW.sort; return t.firstChild; })()
      );
    });
  }

  function render(s) {
    var list = rows(s);
    $('tbody').innerHTML = list.map(function (e) { return rowHTML(e, s); }).join('');
    $('table-empty').hidden = list.length > 0;
    $('table-count').textContent = I18N.t('tableCount', { count: list.length });
    $('table-hint').textContent = I18N.t('tableFoot', { from: DATA.meta.seriesFrom, to: DATA.meta.latestYear });
    renderChips(s);
    renderSort();
  }

  function init() {
    $('q').addEventListener('input', function (e) { filters.q = e.target.value; render(APP.state); });
    document.querySelector('.controls').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-filter]');
      if (!chip) return;
      var kind = chip.getAttribute('data-filter');
      if (kind === 'stale') {
        APP.set({ showStale: !APP.state.showStale });
        return;
      }
      var value = chip.getAttribute('data-value');
      filters[kind] = filters[kind] === value ? '' : value;
      render(APP.state);
    });
    $('table').querySelector('thead').addEventListener('click', function (e) {
      var th = e.target.closest('th[data-sort]');
      if (!th) return;
      var key = th.getAttribute('data-sort');
      if (sort.key === key) sort.dir = sort.dir === 'asc' ? 'desc' : 'asc';
      else sort = { key: key, dir: key === 'name' ? 'asc' : 'desc' };
      render(APP.state);
    });
    $('tbody').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var patch = {};
      patch[btn.getAttribute('data-act')] = btn.getAttribute('data-iso');
      APP.set(patch);
    });
    APP.subscribe(render);
  }

  return { init: init };
})();
