/*
 * util.js — 少量与 DOM 相关的通用辅助。
 * A few small DOM helpers shared by the components.
 */
var U = (function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /** 转义 HTML 特殊字符。/ Escape HTML special characters. */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 用文案模板填充元素：{name} 占位符替换为变量（字符串或节点），boldKeys 中的字符串变量加粗。
   *  Fill an element from a template: {name} placeholders become variables (strings or nodes);
   *  string variables named in boldKeys are set in bold. */
  function fill(el, template, vars, boldKeys) {
    el.replaceChildren();
    template.split(/(\{\w+\})/).forEach(function (part) {
      var m = /^\{(\w+)\}$/.exec(part);
      if (!m) {
        if (part) el.appendChild(document.createTextNode(part));
        return;
      }
      var value = vars[m[1]];
      if (value == null) value = '';
      if (value instanceof Node) {
        el.appendChild(value);
      } else if (boldKeys && boldKeys.indexOf(m[1]) !== -1) {
        var b = document.createElement('b');
        b.textContent = String(value);
        el.appendChild(b);
      } else {
        el.appendChild(document.createTextNode(String(value)));
      }
    });
  }

  return { $: $, esc: esc, fill: fill };
})();
