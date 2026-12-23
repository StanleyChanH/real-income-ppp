/*
 * converter.js — 换算器本体：输入、汇率行、印章、洞察区。
 * The converter proper: inputs, the rate line, the seal and the insight panel.
 */
var CONVERTER = (function () {
  'use strict';

  var $ = U.$;
  var fill = U.fill;
  var invalid = { from: false, to: false };
  var copyTimer = 0;

  /** 不带货币符号的金额：千分位 + 该货币的小数位；极小值改用有效数字。
   *  An amount without its symbol: grouped, with the currency's decimals; tiny values keep significant digits. */
  function plain(value, economy, locale) {
    var digits = DATA.currencyParts(economy.currency, locale.slice(0, 2)).digits;
    if (value > 0 && value < Math.pow(10, -digits)) {
      return new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 }).format(value);
    }
    return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }

  /** 让大字号金额适配可用宽度。/ Fit the large amount to the available width. */
  function fit(input) {
    var len = input.value.length;
    input.classList.toggle('len-1', len > 10 && len <= 14);
    input.classList.toggle('len-2', len > 14 && len <= 19);
    input.classList.toggle('len-3', len > 19);
  }

  var pctText = function (ratio, locale) { return PPPCore.formatNumber(Math.round(Math.abs(ratio) * 100), locale) + '%'; };
  /** 倍数：大于等于 1 时保留一到两位小数，小于 1 时用有效数字，避免显示成 0.00。
   *  Multiples: one or two decimals at or above 1, significant digits below 1 so tiny ratios never read 0.00. */
  var multText = function (x, locale) {
    if (x >= 100) return PPPCore.formatNumber(x, locale, 0);
    if (x >= 1) return PPPCore.formatNumber(x, locale, 2);
    return new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 }).format(x);
  };

  function onType(side, input) {
    var s = APP.state;
    var value = PPPCore.parseAmount(input.value);
    if (Number.isNaN(value) || value <= 0) {
      invalid[side] = true;
      input.setAttribute('aria-invalid', 'true');
      $('err-' + side).textContent = I18N.t('amountError');
      fit(input);
      return;
    }
    invalid[side] = false;
    input.setAttribute('aria-invalid', 'false');
    $('err-' + side).textContent = '';
    if (side === 'from') {
      APP.set({ amount: value, edited: 'from' });
    } else {
      // 目标方被编辑时，反推来源金额，状态里始终保存来源金额。
      // Editing the target back-solves the source: state always stores the source amount.
      APP.set({ amount: PPPCore.convert(value, DATA.byIso3[s.to], DATA.byIso3[s.from]), edited: 'to' });
    }
    fit(input);
  }

  function onBlur(side) {
    var s = APP.state;
    if (invalid[side]) return;
    var e = DATA.byIso3[side === 'from' ? s.from : s.to];
    var value = side === 'from' ? s.amount : PPPCore.convert(s.amount, DATA.byIso3[s.from], DATA.byIso3[s.to]);
    var input = $('amt-' + side);
    input.value = plain(value, e, DATA.localeOf(s.lang));
    fit(input);
  }

  function swap() {
    var s = APP.state;
    var patch = { from: s.to, to: s.from, edited: 'from' };
    // 用户最后编辑的是目标方时，保持那一侧的数字不变。/ Keep the number the user last edited.
    if (s.edited === 'to') patch.amount = PPPCore.convert(s.amount, DATA.byIso3[s.from], DATA.byIso3[s.to]);
    invalid.from = false;
    invalid.to = false;
    APP.set(patch);
  }

  function copyResult(s, from, to, result, r) {
    var text = I18N.t('copyText', {
      amount: PPPCore.formatAmount(s.amount, from.currency, DATA.localeOf(s.lang)),
      from: DATA.nameOf(from, s.lang),
      result: PPPCore.formatAmount(result, to.currency, DATA.localeOf(s.lang)),
      to: DATA.nameOf(to, s.lang),
      market: r.market != null ? '1 ' + from.currency + ' = ' + PPPCore.formatRate(r.market, DATA.localeOf(s.lang)) + ' ' + to.currency : I18N.t('rateNoMarket'),
      year: DATA.meta.latestYear,
    });
    var done = function () {
      var label = $('copy').querySelector('span');
      label.textContent = I18N.t('copied');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { label.textContent = I18N.t('copy'); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text); done(); });
    } else {
      legacyCopy(text);
      done();
    }
  }

  /** 剪贴板 API 不可用时的回落（例如 file:// 下的旧浏览器）。
   *  Fallback for when the Clipboard API is unavailable (older browsers on file://). */
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (err) { /* 无法复制时静默 / nothing else to try */ }
    document.body.removeChild(ta);
  }

  function render(s) {
    var from = DATA.byIso3[s.from];
    var to = DATA.byIso3[s.to];
    if (!from || !to) return;
    var lang = s.lang;
    var locale = DATA.localeOf(lang);
    var result = PPPCore.convert(s.amount, from, to);

    ['from', 'to'].forEach(function (side) {
      var e = side === 'from' ? from : to;
      var value = side === 'from' ? s.amount : result;
      var input = $('amt-' + side);
      $('plate-' + side).textContent = e.iso2;
      $('pcode-' + side).textContent = e.iso2;
      $('pname-' + side).replaceChildren(
        document.createTextNode(DATA.nameOf(e, lang) + ' '),
        (function () { var alt = document.createElement('span'); alt.className = 'alt'; alt.textContent = DATA.altOf(e, lang); return alt; })()
      );
      $('psub-' + side).textContent = e.currency + ' · ' + DATA.currencyName(e.currency, lang);
      $('cur-' + side).textContent = DATA.currencyParts(e.currency, lang).symbol;
      $('curcode-' + side).textContent = e.currency;
      $('intl-' + side).textContent = PPPCore.formatRate(e.ppp, locale);
      $('year-' + side).textContent = '· ' + I18N.t('yearData', { year: e.pppYear });
      $('older-' + side).hidden = !DATA.isOlder(e);
      $('older-' + side).title = DATA.isOlder(e) ? I18N.t('olderTitle', { year: e.pppYear }) : '';
      $('alamt-' + side).textContent = I18N.t('amountLabel', { name: DATA.nameOf(e, lang) });
      $('pick-' + side).setAttribute('aria-label', I18N.t(side === 'from' ? 'pickLabelFrom' : 'pickLabelTo') + (lang === 'zh' ? '：' : ': ') + DATA.nameOf(e, lang) + ' (' + e.currency + ')');
      // 正在输入的那一侧保持用户键入的原文，其余情况显示格式化结果。
      // The side being typed keeps the user's text; everything else shows the formatted result.
      var typing = document.activeElement === input && s.edited === side;
      if (!invalid[side] && !typing) input.value = plain(value, e, locale);
      input.setAttribute('aria-invalid', invalid[side] ? 'true' : 'false');
      $('err-' + side).textContent = invalid[side] ? I18N.t('amountError') : '';
      fit(input);
    });

    // 汇率行 / rate line
    var r = PPPCore.rates(from, to);
    $('rate-ppp').textContent = '1 ' + from.currency + ' = ' + PPPCore.formatRate(r.ppp, locale) + ' ' + to.currency;
    $('rate-market').textContent = r.market != null
      ? '1 ' + from.currency + ' = ' + PPPCore.formatRate(r.market, locale) + ' ' + to.currency
      : I18N.t('rateNoMarket');

    // 印章：折合国际元 / the seal: the amount in international dollars
    var intl = PPPCore.toIntl(s.amount, from);
    var sealValue = $('seal-value');
    sealValue.textContent = PPPCore.formatNumber(intl, locale, intl >= 1000 ? 0 : intl >= 100 ? 1 : 2);
    sealValue.classList.toggle('small', sealValue.textContent.length > 9);

    // 一篮子 / the basket
    fill($('basket'), I18N.t('basket'), {
      from: DATA.nameOf(from, lang),
      amount: PPPCore.formatAmount(s.amount, from.currency, locale),
      to: DATA.nameOf(to, lang),
      result: PPPCore.formatAmount(result, to.currency, locale),
    }, ['amount', 'result']);

    // 价格水平 / price levels
    var note = $('basket-note');
    var pliText = function (e) { return PPPCore.formatNumber(e.pli, locale, 1); };
    if (from.pli != null && to.pli != null) {
      var diff = to.pli / from.pli - 1;
      if (Math.abs(diff) < 0.005) {
        note.textContent = I18N.t('basketNoteSame', { from: DATA.nameOf(from, lang), to: DATA.nameOf(to, lang), a: pliText(from), b: pliText(to) });
      } else {
        note.textContent = I18N.t('basketNote', {
          from: DATA.nameOf(from, lang),
          to: DATA.nameOf(to, lang),
          a: pliText(from),
          b: pliText(to),
          relation: I18N.t(diff > 0 ? 'relationHigher' : 'relationLower', { pct: pctText(diff, locale) }),
        });
      }
    } else {
      note.textContent = I18N.t('basketNoteMissing');
    }

    // 两种价格 / two prices
    var pppAmount = result;
    var marketAmount = r.market != null ? s.amount * r.market : null;
    var max = Math.max(pppAmount, marketAmount || 0);
    $('val-ppp').textContent = PPPCore.formatAmount(pppAmount, to.currency, locale);
    $('fill-ppp').style.width = (pppAmount / max) * 100 + '%';
    $('val-market').textContent = marketAmount != null ? PPPCore.formatAmount(marketAmount, to.currency, locale) : '—';
    $('fill-market').style.width = marketAmount != null ? (marketAmount / max) * 100 + '%' : '0%';
    var change = PPPCore.purchasingPowerChange(from, to);
    $('compare-note').textContent = change == null
      ? I18N.t('compareNone')
      : Math.abs(change) < 0.005
        ? I18N.t('compareSame')
        : I18N.t(change < 0 ? 'compareLoss' : 'compareGain', { from: DATA.nameOf(from, lang), to: DATA.nameOf(to, lang), pct: pctText(change, locale) });

    // 收入视角 / income lens
    $('income-toggle').checked = s.income;
    var detail = $('income-detail');
    detail.hidden = !s.income;
    if (s.income) {
      var m = PPPCore.incomeMultiples(s.amount, from, to);
      if (m.from == null || m.to == null) {
        detail.textContent = I18N.t('incomeNone') + ' ' + I18N.t('incomeNote');
      } else {
        fill(detail, I18N.t('incomeLine'), {
          intl: 'Intl$' + PPPCore.formatNumber(m.intl, locale, Math.max(0, 2 - String(Math.floor(m.intl)).length)),
          from: DATA.nameOf(from, lang),
          a: multText(m.from, locale),
          to: DATA.nameOf(to, lang),
          b: multText(m.to, locale),
        }, ['intl', 'a', 'b']);
        detail.appendChild(document.createTextNode(' ' + I18N.t('incomeNote')));
      }
    }
  }

  function init() {
    ['from', 'to'].forEach(function (side) {
      var input = $('amt-' + side);
      input.addEventListener('input', function () { onType(side, input); });
      input.addEventListener('blur', function () { onBlur(side); });
      input.addEventListener('focus', function () { input.select(); });
    });
    $('swap').addEventListener('click', swap);
    $('copy').addEventListener('click', function () {
      var s = APP.state;
      copyResult(s, DATA.byIso3[s.from], DATA.byIso3[s.to], PPPCore.convert(s.amount, DATA.byIso3[s.from], DATA.byIso3[s.to]), PPPCore.rates(DATA.byIso3[s.from], DATA.byIso3[s.to]));
    });
    $('income-toggle').addEventListener('change', function (e) { APP.set({ income: e.target.checked }); });
    $('note').addEventListener('submit', function (e) { e.preventDefault(); });
    APP.subscribe(render);
  }

  return { init: init, render: render };
})();
