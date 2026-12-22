/* MM · glyph 渲染（IIFE，浏览器；SVG <use> + emoji 文本；无 innerHTML） */
(function (root) {
  'use strict';
  root.MM = root.MM || {};
  root.MM.Platform = root.MM.Platform || {};
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var XLINK_NS = 'http://www.w3.org/1999/xlink';

  // 从 glyph 对象或字符串提取要显示的文本（emoji 面 / 兼容旧字符串）
  function glyphText(glyph) {
    if (typeof glyph === 'string') { return glyph; }
    if (glyph && glyph.text != null) { return String(glyph.text); }
    return '';
  }

  function clear(container) {
    while (container.firstChild) { container.removeChild(container.firstChild); }
  }

  // 写入容器：SVG 面 → createElementNS('svg') + <use href="#ref">（同时写 xlink:href 兼容 Safari 15）；
  // emoji 面 → 文本节点；均不触碰 innerHTML。
  function apply(container, glyph) {
    if (!container) { return; }
    if (glyph && glyph.kind === 'svg') {
      var ref = String(glyph.ref || '');
      var first = container.firstChild;
      if (first && first.nodeType === 1 && first.tagName.toLowerCase() === 'svg' &&
          first.getAttribute('data-glyph-ref') === ref && !first.nextSibling) { return; }
      clear(container);
      var doc = container.ownerDocument;
      var svg = doc.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 64 64');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.setAttribute('data-glyph-ref', ref);
      var use = doc.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', '#' + ref);
      use.setAttributeNS(XLINK_NS, 'xlink:href', '#' + ref);
      svg.appendChild(use);
      container.appendChild(svg);
      return;
    }
    var text = glyphText(glyph);
    var node = container.firstChild;
    if (node && node.nodeType === 3 && !node.nextSibling && container.textContent === text) { return; }
    if (!node && text === '') { return; }
    clear(container);
    if (text) { container.appendChild(container.ownerDocument.createTextNode(text)); }
  }

  // 创建 glyph 容器元素（供渲染层复用）
  function create(doc, cls) {
    var el = doc.createElement('span');
    if (cls) { el.className = cls; }
    return el;
  }

  root.MM.Platform.GlyphView = { apply: apply, create: create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
