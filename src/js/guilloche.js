/*
 * guilloche.js — 钞票上的纽索防伪纹（内摆线族），在运行时绘制，不占文件体积。
 * The engraved rosette on a banknote (a hypotrochoid family), drawn at runtime so it costs no file size.
 */
var GUILLOCHE = (function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function gcd(a, b) {
    while (b) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  /** 族中的一支：R 定圆心距，r 决定对称数 (R−r)/r，d 决定瓣的宽窄。
   *  One curve of the family: R sets the offset, r the (R−r)/r symmetry, d the lobe width. */
  function curve(cx, cy, R, r, d) {
    var k = (R - r) / r;
    var n = Math.max(120, 36 * k);
    var pts = [];
    for (var i = 0; i <= n; i += 1) {
      var t = (i / n) * Math.PI * 2;
      pts.push(((cx + (R - r) * Math.cos(t) + d * Math.cos(k * t)).toFixed(1)) + ' ' + ((cy + (R - r) * Math.sin(t) - d * Math.sin(k * t)).toFixed(1)));
    }
    return 'M' + pts.join('L') + 'Z';
  }

  function addPaths(svg, list) {
    var frag = document.createDocumentFragment();
    list.forEach(function (d) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      frag.appendChild(p);
    });
    svg.appendChild(frag);
  }

  function init() {
    var big = document.getElementById('guilloche');
    var mark = document.getElementById('brand-mark');
    var paths = [];
    var i;
    if (big) {
      // 外环：14 瓣，14 层交织 / outer ring: 14 lobes, 14 interlaced layers
      for (i = 0; i < 14; i += 1) paths.push(curve(200, 200, 150, 10, 22 + i * 2.6));
      // 内环：6 瓣 / inner ring: 6 lobes
      for (i = 0; i < 10; i += 1) paths.push(curve(200, 200, 70, 10, 14 + i * 2));
      addPaths(big, paths);
    }
    if (mark) {
      // 罗盘式钱币纹：三圈虚实相间的同心圆，内不填色 / a coin-like rosette: three concentric rings, no fill
      var inner = [];
      for (i = 0; i < 4; i += 1) inner.push(curve(16, 16, 10.5, 1.5, 2 + i * 0.9));
      inner.push('M16 1.3a14.7 14.7 0 1 1 0 29.4a14.7 14.7 0 1 1 0-29.4Z');
      addPaths(mark, inner);
    }
  }

  return { init: init };
})();
