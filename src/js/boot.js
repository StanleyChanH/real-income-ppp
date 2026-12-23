/*
 * boot.js — 启动：应用语言、填充静态数据、初始化各组件。
 * Start-up: apply the language, fill in the data-driven text, and initialise every component.
 */
(function () {
  'use strict';

  var $ = U.$;
  var CONFIG = /*CONFIG*/{};

  // 公开一个只读风格的入口，方便在控制台里查看数据与换算，也用于排查启动问题。
  // A public handle for inspecting data and conversions from the console; it also surfaces start-up errors.
  window.PPP = { core: PPPCore, APP: APP, DATA: DATA, I18N: I18N, STRINGS: STRINGS, bootError: null, bootState: 'starting' };
  var LINKS = {
    data: ['https://data.worldbank.org/indicator/PA.NUS.PPP', 'linkData'],
    pli: ['https://data.worldbank.org/indicator/PA.NUS.GDP.PLI', 'linkPli'],
    icp: ['https://www.worldbank.org/en/programs/icp', 'linkIcp'],
    repo: [CONFIG.repoUrl || '', 'linkRepo'],
  };
  var lastLang = null;

  function code(text) {
    var c = document.createElement('code');
    c.textContent = text;
    return c;
  }

  function link(key, withIcon) {
    var a = document.createElement('a');
    if (!LINKS[key][0]) return null;
    a.href = LINKS[key][0];
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = I18N.t(LINKS[key][1]);
    if (withIcon) {
      a.appendChild(document.createTextNode(' ↗'));
    }
    return a;
  }

  /** 语言相关的静态文本。/ Static text that depends on the language. */
  function applyLanguage(s) {
    I18N.lang = s.lang;
    document.documentElement.lang = s.lang === 'zh' ? 'zh-CN' : 'en';
    document.title = I18N.t('title');
    document.querySelector('meta[name="description"]').setAttribute('content', I18N.t('description'));
    I18N.apply();
    document.querySelectorAll('.lang button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === s.lang ? 'true' : 'false');
    });
    var repo = $('repo-link');
    if (CONFIG.repoUrl) { repo.href = CONFIG.repoUrl; repo.hidden = false; }
    else { repo.removeAttribute('href'); repo.hidden = true; }
  }

  /** 数据相关的静态文本：元数据条、方法说明、致谢、页脚。
   *  Static text that depends on the data: metadata strip, method notes, credits, footer. */
  function renderData(s) {
    var meta = DATA.meta;
    $('strip-year').textContent = I18N.t('stripYear', { year: meta.latestYear });
    $('strip-updated').textContent = I18N.t('stripUpdated', { date: meta.lastUpdated || '—' });
    $('strip-count').textContent = I18N.t('stripCount', { count: meta.count });
    $('eyebrow').textContent = I18N.t('eyebrow', { year: meta.latestYear });
    $('lead').textContent = I18N.t('lead', { count: meta.count });

    U.fill($('m3-body'), I18N.t('m3Body'), {
      ppp: code(meta.indicators.ppp),
      pli: code(meta.indicators.pli),
      gdp: code(meta.indicators.gdpPcPpp),
      year: meta.latestYear,
      date: meta.lastUpdated || '—',
    });

    var ul = $('excluded-list');
    ul.replaceChildren();
    if (!DATA.excluded.length) {
      var li = document.createElement('li');
      li.textContent = I18N.t('excludedNone');
      ul.appendChild(li);
    }
    DATA.excluded.forEach(function (x) {
      var item = document.createElement('li');
      var name = s.lang === 'zh' ? x.nameZh : x.nameEn;
      var reason = s.lang === 'zh' ? x.zh : x.en;
      item.textContent = reason ? name + (s.lang === 'zh' ? '：' : ': ') + reason : I18N.t('excludedFallback', { name: name, year: x.year });
      ul.appendChild(item);
    });

    var creditData = $('credit-data');
    creditData.replaceChildren(document.createTextNode(I18N.t('creditData') + ' '), link('data'), document.createTextNode(' · '), link('pli'));
    $('credit-map').textContent = I18N.t('creditMap');
    var codeCredit = link('repo');
    // 仓库地址留空时不显示“源代码”链接，避免指向不存在的页面。/ With no repository URL configured, omit the source link.
    if (codeCredit) $('credit-code').replaceChildren(document.createTextNode(I18N.t('creditCodeRepo') + ' '), codeCredit);
    else $('credit-code').textContent = I18N.t('creditCodePlain');

    var nav = $('footer-links');
    var footerLinks = [link('data'), link('pli'), link('icp'), link('repo')].filter(Boolean);
    nav.replaceChildren.apply(nav, footerLinks);

    $('fin-meta').textContent = I18N.t('finMeta');
  }

  function onChange(s) {
    if (s.lang !== lastLang) {
      lastLang = s.lang;
      applyLanguage(s);
      renderData(s);
    }
  }

  /** 阅读位置高亮对应的导航项。/ Highlight the nav item for the section in view. */
  function watchNav() {
    if (!('IntersectionObserver' in window)) return;
    var links = {};
    document.querySelectorAll('.topnav nav a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var a = links[entry.target.id];
        if (a) a.classList.toggle('is-active', entry.isIntersecting && entry.intersectionRatio > 0);
      });
    }, { rootMargin: '-40% 0px -50% 0px', threshold: [0, 0.5] });
    Object.keys(links).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  function init() {
    window.PPP.bootState = 'init';
    // 语言切换要先于各组件生效：任何一次重绘开始时，I18N.lang 都应已经是新的。
    // Language must change before any component redraws: when a notification runs, I18N.lang is already current.
    APP.subscribe(onChange);
    onChange(APP.state);
    document.querySelectorAll('.lang button').forEach(function (b) {
      b.addEventListener('click', function () { APP.set({ lang: b.getAttribute('data-lang') }); });
    });
    GUILLOCHE.init();
    PICKER.create('from');
    PICKER.create('to');
    CONVERTER.init();
    MAPVIEW.init();
    TABLE.init();
    window.addEventListener('hashchange', APP.onHashChange);
    watchNav();
    APP.persist();
    APP.touch(); // 首次绘制：让所有订阅者渲染一次 / first paint: every subscriber renders once
    Object.assign(window.PPP, { CONVERTER: CONVERTER, MAPVIEW: MAPVIEW, TABLE: TABLE, PICKER: PICKER });
    window.PPP.bootState = 'ready';
  }

  function safeInit() {
    try {
      init();
    } catch (err) {
      window.PPP.bootError = String((err && (err.stack || err.message)) || err);
      console.error('Real Income PPP failed to start:', err);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeInit);
  else safeInit();
})();
