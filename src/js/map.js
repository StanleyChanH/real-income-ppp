/*
 * map.js — 可点击的价格水平世界地图。
 * The clickable price-level world map.
 *
 * 地图只响应指针操作；同样的数据与“设为来源/目标”操作在下方表格中可用键盘完成，表格即地图的文本替代。
 * The map is pointer-driven. The table below carries the same data and the same actions for keyboard users,
 * and serves as the map's text alternative.
 */
var MAPVIEW = (function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var $ = U.$;
  var svg;
  var shapesLayer;
  var dotsLayer;
  var ringsLayer;
  var frame;
  var tip;
  var pinned = null;
  var built = false;

  function svgEl(tag, attrs) {
    var node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function build() {
    var m = DATA.MAP;
    svg = $('world');
    shapesLayer = $('layer-shapes');
    dotsLayer = $('layer-dots');
    ringsLayer = $('layer-rings');
    frame = $('map-frame');
    tip = $('map-tip');
    svg.setAttribute('viewBox', [-m.pad, -m.pad, m.width + 2 * m.pad, m.height + 2 * m.pad].join(' '));

    var frag = document.createDocumentFragment();
    Object.keys(m.shapes).forEach(function (id) {
      var known = !!DATA.byIso3[id];
      var p = svgEl('path', { d: m.shapes[id] });
      p.setAttribute('class', known ? 'shape' : 'shape nodata');
      if (known) p.setAttribute('data-id', id);
      frag.appendChild(p);
    });
    Object.keys(m.dots).forEach(function (id) {
      var e = DATA.byIso3[id];
      var c = svgEl('circle', { cx: m.dots[id][0], cy: m.dots[id][1], r: 2.4 });
      c.setAttribute('class', 'dot' + (e && e.pli == null ? ' nodata' : ''));
      c.setAttribute('data-id', id);
      dotsLayer.appendChild(c);
    });
    shapesLayer.appendChild(frag);

    svg.addEventListener('pointerover', function (e) { var t = target(e); if (t) show(t.getAttribute('data-id'), e); });
    svg.addEventListener('pointermove', function (e) { if (tip.getAttribute('data-open') === 'true') position(e); });
    // 离开一个经济体且没有直接进入另一个时收起提示。/ Leaving one economy for empty space hides the tip.
    svg.addEventListener('pointerout', function (e) {
      var next = e.relatedTarget;
      if (!pinned && !(next && target({ target: next }))) hide();
    });
    svg.addEventListener('click', function (e) {
      var t = target(e);
      if (!t) return;
      var id = t.getAttribute('data-id');
      if (pinned === id) { unpin(); } else { pinned = id; show(id, e); }
    });
    $('tip-from').addEventListener('click', function () { if (pinned) APP.set({ from: pinned }); unpin(); });
    $('tip-to').addEventListener('click', function () { if (pinned) APP.set({ to: pinned }); unpin(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') unpin(); });
    document.addEventListener('pointerdown', function (e) {
      if (pinned && !tip.contains(e.target) && !svg.contains(e.target)) unpin();
    });
    built = true;
  }

  /** 只对有数据的经济体作出响应。/ Only economies with data respond. */
  function target(e) {
    var t = e.target;
    return t && t.getAttribute && t.getAttribute('data-id') && t.classList.contains('nodata') === false ? t : null;
  }

  /** 按当前状态给各经济体着色，并为选中的两个描边。/ Colour every economy and outline the two selected ones. */
  function paint(s) {
    if (!built) return;
    var m = DATA.MAP;
    var mark = function (node) {
      var id = node.getAttribute('data-id');
      var e = DATA.byIso3[id];
      if (!e) return;
      var base = node.tagName.toLowerCase() === 'circle' ? 'dot' : 'shape';
      node.setAttribute('class', base + (e.pli != null ? ' c' + PPPCore.pliClass(e.pli) : ' nodata') + (DATA.isOlder(e) ? ' older' : ''));
    };
    Array.prototype.forEach.call(shapesLayer.children, mark);
    Array.prototype.forEach.call(dotsLayer.children, mark);
    ringsLayer.replaceChildren();
    [['from', s.from], ['to', s.to]].forEach(function (pair) {
      var e = DATA.byIso3[pair[1]];
      if (!e) return;
      if (m.dots[e.iso3]) {
        ringsLayer.appendChild(svgEl('circle', { cx: m.dots[e.iso3][0], cy: m.dots[e.iso3][1], r: 5.6, class: 'ring ' + pair[0] }));
      } else if (m.shapes[e.iso3]) {
        // 先描一圈纸色再描墨色，任何深浅的底色上都看得见。/ A paper-coloured halo under the ink shows on any fill.
        ringsLayer.appendChild(svgEl('path', { d: m.shapes[e.iso3], class: 'halo' }));
        ringsLayer.appendChild(svgEl('path', { d: m.shapes[e.iso3], class: 'ring-path ' + pair[0] }));
      }
    });
    Array.prototype.forEach.call(ringsLayer.children, function (n) { n.setAttribute('aria-hidden', 'true'); });
  }

  function tipContent(id) {
    var s = APP.state;
    var lang = s.lang;
    var locale = DATA.localeOf(lang);
    var e = DATA.byIso3[id];
    var span = document.createElement('span');
    span.className = 'alt';
    span.textContent = DATA.altOf(e, lang);
    $('tip-name').replaceChildren(document.createTextNode(DATA.nameOf(e, lang) + ' '), span);
    var rows = [];
    if (e.pli != null) {
      var r = DATA.rank[e.iso3];
      rows.push(I18N.t('tipPli'), PPPCore.formatNumber(e.pli, locale, 1) + (r ? ' · ' + I18N.t('tipRank', { rank: r.n, count: r.of }) : ''));
    } else {
      rows.push(I18N.t('tipPli'), '—');
    }
    rows.push(I18N.t('tipPpp'), PPPCore.formatRate(e.ppp, locale) + ' ' + e.currency, I18N.t('tipYear', { year: e.pppYear }), DATA.currencyName(e.currency, lang));
    $('tip-data').replaceChildren();
    for (var i = 0; i < rows.length; i += 2) {
      var dt = document.createElement('dt');
      dt.textContent = rows[i];
      var dd = document.createElement('dd');
      dd.textContent = rows[i + 1];
      $('tip-data').append(dt, dd);
    }
  }

  function position(e) {
    var rect = frame.getBoundingClientRect();
    var w = tip.offsetWidth;
    var h = tip.offsetHeight;
    var x = e.clientX - rect.left;
    var y = e.clientY - rect.top;
    var left = x + 16 + w > rect.width ? x - w - 16 : x + 16;
    var top = y - h - 14 < 0 ? y + 18 : y - h - 14;
    tip.style.left = Math.max(0, left) + 'px';
    tip.style.top = Math.max(0, top) + 'px';
  }

  function show(id, e) {
    tipContent(id);
    tip.setAttribute('data-open', 'true');
    position(e);
  }

  function hide() {
    if (!pinned) tip.setAttribute('data-open', 'false');
  }

  function unpin() {
    pinned = null;
    tip.setAttribute('data-open', 'false');
  }

  /** 图例的五个色阶。/ The five steps of the legend. */
  function renderLegend() {
    var scale = $('legend-scale');
    scale.replaceChildren();
    for (var i = 0; i < 5; i += 1) {
      var sw = document.createElement('i');
      sw.className = 'c' + i;
      var label = document.createElement('span');
      label.textContent = I18N.t('legendRange' + i);
      scale.append(sw, label);
    }
  }

  function init() {
    build();
    renderLegend();
    APP.subscribe(function (s) {
      paint(s);
      renderLegend();
      if (pinned) tipContent(pinned);
    });
    paint(APP.state);
  }

  return { init: init };
})();
