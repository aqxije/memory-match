/* MM · glyph 渲染（IIFE，浏览器；Phase 0 纯搬移：文本 / emoji 路径；SVG <use> 分支 Phase 1 接入） */
(function (root) {
  'use strict';
  root.MM = root.MM || {};
  root.MM.Platform = root.MM.Platform || {};

  // 从 glyph 对象或字符串提取要显示的文本（emoji 面 / 兼容旧字符串）
  function glyphText(glyph) {
    if (typeof glyph === 'string') { return glyph; }
    if (glyph && glyph.text != null) { return String(glyph.text); }
    return '';
  }

  // 写入容器：文本 / emoji（Phase 0 唯一路径；Phase 1 增 SVG <use> 分支）
  function apply(container, glyph) {
    if (!container) { return; }
    var text = glyphText(glyph);
    if (container.textContent === text) { return; }
    while (container.firstChild) { container.removeChild(container.firstChild); }
    if (text) { container.appendChild(container.ownerDocument.createTextNode(text)); }
  }

  // 创建 glyph 容器元素（供渲染层复用）
  function create(doc, cls) {
    var node = doc.createElement('span');
    if (cls) { node.className = cls; }
    return node;
  }

  root.MM.Platform.GlyphView = { apply: apply, create: create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
