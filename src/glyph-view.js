/* MM · glyph 渲染（IIFE，浏览器；内联 WebP data URI <img> + emoji 文本；无 innerHTML） */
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

  function clear(container) {
    while (container.firstChild) { container.removeChild(container.firstChild); }
  }

  function assetSrc(ref) {
    var map = root.MM && root.MM.DinoAssets;
    return (map && typeof map[ref] === 'string') ? map[ref] : '';
  }

  // 写入容器：恐龙面 → <img src="data:image/webp;base64,…">（内联，file:// / http / 沙箱 blob 预览 /
  // 手机与电脑浏览器均可显示）；emoji 面 → 文本节点；缺图兜底 '?'；均不触碰 innerHTML。
  function apply(container, glyph) {
    if (!container) { return; }
    if (glyph && glyph.kind === 'svg') {
      var ref = String(glyph.ref || '');
      var src = assetSrc(ref);
      var first = container.firstChild;
      if (src) {
        if (first && first.nodeType === 1 && first.tagName.toLowerCase() === 'img' &&
            first.getAttribute('data-glyph-ref') === ref && first.getAttribute('src') === src && !first.nextSibling) { return; }
        clear(container);
        var img = container.ownerDocument.createElement('img');
        img.className = 'glyph__img';
        img.setAttribute('src', src);
        img.setAttribute('alt', '');
        img.setAttribute('aria-hidden', 'true');
        img.setAttribute('draggable', 'false');
        img.setAttribute('data-glyph-ref', ref);
        container.appendChild(img);
        return;
      }
      var node0 = container.firstChild;
      if (node0 && node0.nodeType === 3 && !node0.nextSibling && container.textContent === '?') { return; }
      clear(container);
      container.appendChild(container.ownerDocument.createTextNode('?'));
      return;
    }
    var text = glyphText(glyph);
    var node = container.firstChild;
    if (node && node.nodeType === 3 && !node.nextSibling && container.textContent === text) { return; }
    if (!node && text === '') { return; }
    clear(container);
    if (text) { container.appendChild(container.ownerDocument.createTextNode(text)); }
  }

  root.MM.Platform.GlyphView = { apply: apply };
})(typeof globalThis !== 'undefined' ? globalThis : this);
