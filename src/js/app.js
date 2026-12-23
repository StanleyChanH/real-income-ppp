/*
 * app.js — 共享状态、订阅、持久化与地址栏同步。
 * Shared state, subscriptions, persistence and URL synchronisation.
 *
 * 状态只有一处，各组件订阅变化后各自重绘。/ State lives in one place; components subscribe and redraw.
 */
var APP = (function () {
  'use strict';

  var LS_KEY = 'real-income-ppp:v1';
  var state = { lang: 'zh', from: 'CHN', to: 'USA', amount: 100, edited: 'from', income: false, showStale: false };
  var subs = [];

  function detectLang() {
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'zh';
    return /^zh\b/i.test(nav) ? 'zh' : 'en';
  }

  /** 首次加载：默认值 → localStorage → 地址栏。/ First load: defaults, then localStorage, then the URL hash. */
  function initial() {
    var lang = detectLang();
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (err) { saved = {}; }
    if (saved.lang === 'zh' || saved.lang === 'en') lang = saved.lang;
    var s = Object.assign({}, state, { lang: lang }, defaultsFor(lang));
    ['from', 'to', 'amount', 'income'].forEach(function (k) {
      if (saved[k] !== undefined) s[k] = saved[k];
    });
    var hash = parseHash();
    Object.keys(hash).forEach(function (k) { s[k] = hash[k]; });
    return s;
  }

  /** 新用户的默认组合随语言变化。/ The default pair for a first-time visitor follows the language. */
  function defaultsFor(lang) {
    return lang === 'zh' ? { from: 'CHN', to: 'USA' } : { from: 'USA', to: 'CHN' };
  }

  function parseHash() {
    var out = {};
    var params = new URLSearchParams(location.hash.replace(/^#/, ''));
    var iso = /^[A-Z]{3}$/;
    if (params.has('from') && iso.test(params.get('from'))) out.from = params.get('from');
    if (params.has('to') && iso.test(params.get('to'))) out.to = params.get('to');
    if (params.has('amount')) {
      var a = Number(params.get('amount'));
      if (isFinite(a) && a > 0) out.amount = a;
    }
    if (params.has('lang') && /^(zh|en)$/.test(params.get('lang'))) out.lang = params.get('lang');
    if (params.has('income')) out.income = params.get('income') === '1';
    return out;
  }

  /** 写入 localStorage 与地址栏，使链接可分享。/ Persist to localStorage and the URL hash so links can be shared. */
  function persist() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ lang: state.lang, from: state.from, to: state.to, amount: state.amount, income: state.income })); } catch (err) { /* 隐私模式下可能不可用 / may be unavailable in private mode */ }
    var params = new URLSearchParams({ from: state.from, to: state.to, amount: String(state.amount), lang: state.lang });
    if (state.income) params.set('income', '1');
    var hash = '#' + params.toString();
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash); } catch (err) { location.replace(hash); }
    }
  }

  function notify() {
    subs.forEach(function (fn) { fn(state); });
  }

  function set(patch) {
    var changed = false;
    Object.keys(patch).forEach(function (k) {
      if (state[k] !== patch[k]) { state[k] = patch[k]; changed = true; }
    });
    if (!changed) return;
    persist();
    notify();
  }

  function subscribe(fn) { subs.push(fn); }

  /** 通知所有订阅者重新绘制（用于首次渲染）。/ Ask every subscriber to redraw (used for the first paint). */
  function touch() { notify(); }

  function onHashChange() {
    var h = parseHash();
    if (h.from === state.from && h.to === state.to && h.amount === state.amount && h.lang === state.lang) return;
    set(h);
  }

  state = initial();

  return {
    get state() { return state; },
    set: set,
    subscribe: subscribe,
    touch: touch,
    persist: persist,
    onHashChange: onHashChange,
    defaultsFor: defaultsFor,
  };
})();
