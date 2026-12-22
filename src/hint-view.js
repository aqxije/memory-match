/* MM · M3 配对提示（IIFE，浏览器；默认收起；绝对定位覆盖层；非模态：不 trap / 不 inert / 不移动焦点） */
(function (root) {
  'use strict';
  root.MM = root.MM || {};
  root.MM.Platform = root.MM.Platform || {};
  function createHintView(options) {
    options = options || {};
    var doc = options.doc || root.document;
    var RM = options.RM || root.MM.Core.RenderModel;
    var announce = options.announce || function () {};
    if (!RM) { throw new Error('[MM] HintView requires MM.Core.RenderModel'); }
    function byId(id) { return doc.getElementById(id); }
    var el = {
      rule: byId('assoc-rule'), btn: byId('btn-assoc-hint'), overlay: byId('assoc-hint'),
      pairs: byId('assoc-hint-pairs'), close: byId('btn-assoc-hint-close')
    };
    var expanded = false;
    var lastState = null;
    var lastMode = null;
    var vm = RM.buildHintViewModel({ expanded: false });
    // 10 对来自 buildHintViewModel（顺序=RELATION_PAIRS；不泄露牌位）
    function renderPairs() {
      if (!el.pairs) { return; }
      el.pairs.replaceChildren();
      vm.pairs.forEach(function (p) {
        var li = doc.createElement('li');
        li.className = 'assoc-hint__pair';
        li.textContent = p.text;
        el.pairs.appendChild(li);
      });
    }
    function syncAria() {
      if (el.btn) { el.btn.setAttribute('aria-expanded', expanded ? 'true' : 'false'); }
    }
    // 用户主动展开：不启动计时、不改状态、不移动焦点、不 trap、不 inert；仅播报
    function open() {
      if (expanded) { return; }
      expanded = true;
      if (el.overlay) { el.overlay.hidden = false; }
      syncAria();
      announce(RM.buildHintAnnouncement('open'));
    }
    // silent=true：自动收起（重开/切模式/暂停/结算/返回/进入 playing）不播报
    // 焦点在层内（如「收起」按钮）时：隐藏前记录，隐藏后归还到 #btn-assoc-hint（按钮可见时）；
    // 自动收起后由后续屏（暂停/结算/返回）的 render 接管焦点，不抢焦点、不落 body。
    function close(silent) {
      if (!expanded) { return; }
      var hadFocus = !!(el.overlay && doc.activeElement && el.overlay.contains(doc.activeElement));
      expanded = false;
      if (el.overlay) { el.overlay.hidden = true; }
      syncAria();
      if (!silent) { announce(RM.buildHintAnnouncement('close')); }
      if (hadFocus && el.btn && !el.btn.hidden && !el.btn.disabled && el.btn.offsetParent !== null) {
        try { el.btn.focus({ preventScroll: true }); } catch (err) { el.btn.focus(); }
      }
    }
    function toggle() { if (expanded) { close(false); } else { open(); } }
    // sync(snap)：仅 assoc 且 playing/paused 显示规则行；非 assoc / 非 playing / 状态或模式变化 → 静默收起
    function sync(snap) {
      snap = snap || {};
      var mode = snap.mode === 'assoc' ? 'assoc' : 'classic';
      var state = snap.state || 'menu';
      var showRule = mode === 'assoc' && (state === 'playing' || state === 'paused');
      if (el.rule) { el.rule.hidden = !showRule; }
      if (expanded && (mode !== 'assoc' || state !== 'playing' || lastState !== state || lastMode !== mode)) {
        close(true);
      }
      lastState = state;
      lastMode = mode;
      syncAria();
    }
    renderPairs();
    if (el.rule) { el.rule.hidden = true; }
    if (el.overlay) { el.overlay.hidden = true; }
    if (el.btn) { el.btn.addEventListener('click', toggle); }
    if (el.close) { el.close.addEventListener('click', function () { close(false); }); }
    syncAria();
    return { sync: sync, toggle: toggle, open: open, close: close, isOpen: function () { return expanded; }, refresh: renderPairs };
  }
  root.MM.Platform.HintView = { createHintView: createHintView };
})(typeof globalThis !== 'undefined' ? globalThis : this);
