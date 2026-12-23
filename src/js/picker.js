/*
 * picker.js — 经济体选择器：可检索的弹出列表，支持键盘操作。
 * The economy picker: a searchable popover list with full keyboard support.
 */
var PICKER = (function () {
  'use strict';

  var esc = U.esc;
  var $ = U.$;

  function create(side) {
    var btn = $('pick-' + side);
    var pop = $('pop-' + side);
    var input = $('pop-search-' + side);
    var list = $('list-' + side);
    var countEl = $('pop-count-' + side);
    var stale = $('stale-' + side);
    var items = [];
    var active = -1;

    var isOpen = function () { return pop.getAttribute('data-open') === 'true'; };

    function setOpen(next, focusInput) {
      pop.setAttribute('data-open', next ? 'true' : 'false');
      btn.setAttribute('aria-expanded', next ? 'true' : 'false');
      input.setAttribute('aria-expanded', next ? 'true' : 'false');
      if (next) {
        input.value = '';
        render();
        if (focusInput) input.focus();
      } else if (pop.contains(document.activeElement)) {
        btn.focus();
      }
    }

    /** 当前应列出的经济体：有检索词时按匹配度排序，否则按名称排序并把已选的两个置顶。
     *  Which economies to list: by match when searching, otherwise by name with the two selected ones pinned on top. */
    function candidates() {
      var s = APP.state;
      var lang = s.lang;
      var locale = DATA.localeOf(lang);
      var q = input.value.trim();
      var collate = new Intl.Collator(locale, { sensitivity: 'base' }).compare;
      if (q) {
        return DATA.list
          .map(function (e) {
            var extra = [DATA.currencyName(e.currency, lang), DATA.currencyName(e.currency, lang === 'zh' ? 'en' : 'zh')];
            return { e: e, score: PPPCore.searchScore(e, q, extra) };
          })
          .filter(function (x) { return x.score > 0; })
          .sort(function (a, b) { return b.score - a.score || collate(DATA.nameOf(a.e, lang), DATA.nameOf(b.e, lang)); })
          .map(function (x) { return x.e; });
      }
      var base = PPPCore.sortEconomies(s.showStale ? DATA.list : DATA.current, 'name', false, locale);
      var pinned = [s.from, s.to].filter(function (iso) { return DATA.byIso3[iso]; });
      return pinned.map(function (iso) { return DATA.byIso3[iso]; }).concat(base.filter(function (e) { return pinned.indexOf(e.iso3) === -1; }));
    }

    function optionHTML(e, i) {
      var lang = APP.state.lang;
      var role = e.iso3 === APP.state.from ? 'rowFrom' : e.iso3 === APP.state.to ? 'rowTo' : null;
      return (
        '<button type="button" class="option" role="option" tabindex="-1" id="opt-' + side + '-' + e.iso3 + '" data-iso="' + e.iso3 + '" aria-selected="false">' +
          '<span class="option-code" aria-hidden="true">' + esc(e.iso2) + '</span>' +
          '<span class="option-text"><span class="option-name">' + esc(DATA.nameOf(e, lang)) + ' <span class="alt">' + esc(DATA.altOf(e, lang)) + '</span>' +
            (role ? '<span class="role' + (role === 'rowTo' ? ' is-to' : '') + '">' + esc(I18N.t(role)) + '</span>' : '') +
            (DATA.isOlder(e) ? '<span class="opt-older">' + esc(I18N.t('olderTag')) + '</span>' : '') + '</span>' +
            '<span class="option-sub">' + esc(e.currency) + ' · ' + esc(DATA.currencyName(e.currency, lang)) + '</span></span>' +
          '<span class="option-rate">' + esc(PPPCore.formatRate(e.ppp, DATA.localeOf(lang))) + '</span>' +
        '</button>'
      );
    }

    function render() {
      items = candidates();
      list.innerHTML = items.length
        ? items.map(optionHTML).join('')
        : '<p class="popover-empty">' + esc(I18N.t('pickerEmpty')) + '</p>';
      var current = side === 'from' ? APP.state.from : APP.state.to;
      var idx = items.findIndex(function (e) { return e.iso3 === current; });
      active = idx >= 0 ? idx : -1;
      setActive(active, true);
      countEl.textContent = I18N.t('pickerCount', { count: items.length });
      stale.checked = APP.state.showStale;
      var toggleText = stale.parentNode.querySelector('span:last-child');
      if (toggleText) toggleText.textContent = I18N.t('pickerStale', { count: DATA.older.length });
    }

    /** 高亮第 i 项并让它留在可视区内（手动滚动，不使用 scrollIntoView）。
     *  Highlight item i and keep it visible by scrolling the list by hand. */
    function setActive(i, scroll) {
      var prev = list.querySelector('[aria-selected="true"]');
      if (prev) prev.setAttribute('aria-selected', 'false');
      active = i;
      if (i < 0 || !items[i]) {
        input.removeAttribute('aria-activedescendant');
        return;
      }
      var el = list.children[i];
      if (!el || !el.setAttribute) return;
      el.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', el.id);
      if (scroll) {
        var top = el.offsetTop;
        var bottom = top + el.offsetHeight;
        if (top < list.scrollTop + 6) list.scrollTop = top - 6;
        else if (bottom > list.scrollTop + list.clientHeight - 6) list.scrollTop = bottom - list.clientHeight + 6;
      }
    }

    function choose(iso) {
      var patch = {};
      patch[side] = iso;
      APP.set(patch);
      setOpen(false);
    }

    btn.addEventListener('click', function () { setOpen(!isOpen(), true); });
    btn.addEventListener('keydown', function (e) {
      // 下方向键直接打开并定位到当前项。/ ArrowDown opens the list at the current item.
      if (e.key === 'ArrowDown' && !isOpen()) {
        e.preventDefault();
        setOpen(true, true);
      }
    });
    input.addEventListener('input', function () {
      render();
      var first = items.length ? 0 : -1;
      setActive(first, true);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return; }
      if (!items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(active + 1, items.length - 1), true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(active - 1, 0), true); }
      else if (e.key === 'Home') { e.preventDefault(); setActive(0, true); }
      else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1, true); }
      else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) choose(items[active].iso3); }
      else if (e.key === 'Tab') { setOpen(false); }
    });
    list.addEventListener('click', function (e) {
      var opt = e.target.closest('[data-iso]');
      if (opt) choose(opt.getAttribute('data-iso'));
    });
    stale.addEventListener('change', function () { APP.set({ showStale: stale.checked }); });

    document.addEventListener('pointerdown', function (e) {
      if (isOpen() && !pop.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });

    APP.subscribe(function () { if (isOpen()) render(); });
  }

  return { create: create };
})();
