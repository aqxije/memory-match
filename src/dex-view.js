/* MM · 图鉴 overlay（IIFE，浏览器；不进 FSM；背景 inert + 焦点陷阱 + 清空二次确认） */
(function (root) {
  'use strict';
  root.MM = root.MM || {};
  root.MM.Platform = root.MM.Platform || {};

  var CLEAR_CONFIRM = '确定清空图鉴吗？只会清空图鉴，排行榜和设置不受影响。';
  var BG_IDS = ['screen-menu', 'screen-game', 'screen-pause', 'screen-result', 'screen-leaderboard'];

  function createDexView(options) {
    options = options || {};
    var doc = options.doc || root.document;
    var RM = options.RM || root.MM.Core.RenderModel;
    var dex = options.dex;
    var renderer = options.renderer;
    var Glyph = root.MM.Platform.GlyphView;
    var announce = options.announce || function () {};
    var onChange = options.onChange || function () {};
    if (!RM || !dex || !renderer) { throw new Error('[MM] DexView requires RM/dex/renderer'); }
    if (!Glyph) { throw new Error('[MM] DexView requires MM.Platform.GlyphView'); }
    function byId(id) { return doc.getElementById(id); }
    function focus(node) {
      if (!node || typeof node.focus !== 'function') { return; }
      try { node.focus({ preventScroll: true }); } catch (err) { node.focus(); }
    }
    var el = {
      screen: byId('screen-dex'), count: byId('dex-count'), empty: byId('dex-empty'),
      allFound: byId('dex-allfound'), grid: byId('dex-grid'),
      clear: byId('btn-dex-clear'), close: byId('btn-dex-close')
    };
    var open = false;
    var trigger = null;
    var inertApplied = [];
    var inertSupported = !!(el.screen && 'inert' in el.screen);

    function setBackgroundInert(on) {
      var i, j, k;
      if (on) {
        for (i = 0; i < BG_IDS.length; i += 1) {
          var node = byId(BG_IDS[i]);
          if (!node || node.hidden) { continue; }
          if (inertSupported) { node.inert = true; inertApplied.push({ node: node, supported: true }); continue; }
          var prev = [];
          var list = node.querySelectorAll('button, [tabindex]');
          for (j = 0; j < list.length; j += 1) { prev.push([list[j], list[j].getAttribute('tabindex')]); list[j].setAttribute('tabindex', '-1'); }
          node.setAttribute('aria-hidden', 'true');
          inertApplied.push({ node: node, supported: false, prev: prev });
        }
        return;
      }
      for (i = 0; i < inertApplied.length; i += 1) {
        var rec = inertApplied[i];
        if (rec.supported) { rec.node.inert = false; continue; }
        for (k = 0; k < rec.prev.length; k += 1) {
          if (rec.prev[k][1] == null) { rec.prev[k][0].removeAttribute('tabindex'); } else { rec.prev[k][0].setAttribute('tabindex', rec.prev[k][1]); }
        }
        rec.node.removeAttribute('aria-hidden');
      }
      inertApplied = [];
    }

    // 18 槽：已发现=glyph+名+趣闻+次数+关联；未发现=通用剪影 + ???；aria 纯展示不新增 Tab 停靠
    function slot(entry) {
      var li = doc.createElement('li');
      li.className = 'dex-slot ' + (entry.unlocked ? 'is-unlocked' : 'is-locked');
      li.setAttribute('aria-label', entry.unlocked ? ('已发现，' + entry.name + '，发现次数 ×' + entry.count) : '未发现');
      var art = doc.createElement('span');
      art.className = 'dex-slot__art';
      if (entry.unlocked) { Glyph.apply(art, entry.glyph); } else { art.textContent = '?'; }
      li.appendChild(art);
      var name = doc.createElement('b');
      name.className = 'dex-slot__name';
      name.textContent = entry.name;
      li.appendChild(name);
      if (!entry.unlocked) { return li; }
      var fact = doc.createElement('span');
      fact.className = 'dex-slot__fact';
      fact.textContent = entry.fact;
      li.appendChild(fact);
      var count = doc.createElement('span');
      count.className = 'dex-slot__count';
      count.textContent = '发现次数 ×' + entry.count;
      li.appendChild(count);
      if (entry.partner) {
        var partner = doc.createElement('span');
        partner.className = 'dex-slot__partner';
        partner.textContent = '关联：' + entry.partner.emoji + ' ' + entry.partner.name;
        li.appendChild(partner);
      }
      return li;
    }

    function refresh() {
      var vm = RM.buildDexViewModel(dex.get());
      if (el.count) { el.count.textContent = vm.countText; }
      if (el.empty) { el.empty.hidden = vm.found > 0; }
      if (el.allFound) { el.allFound.hidden = !vm.allFound; }
      if (el.grid) {
        el.grid.replaceChildren();
        vm.entries.forEach(function (entry) { el.grid.appendChild(slot(entry)); });
      }
      return vm;
    }

    function openDex(trig) {
      if (open) { return; }
      if (renderer.isConfirmOpen && renderer.isConfirmOpen()) { return; }
      open = true;
      trigger = trig || null;
      var vm = refresh();
      if (el.screen) { el.screen.hidden = false; }
      setBackgroundInert(true);
      focus(el.close || el.clear);
      announce(RM.buildDexAnnouncement('open', vm.found));
    }

    // silent=true：防御性关闭（进入 playing/重开等），不播报、不抢焦点
    function closeDex(silent) {
      if (!open) { return; }
      open = false;
      if (el.screen) { el.screen.hidden = true; }
      setBackgroundInert(false);
      var back = trigger || byId('btn-dex');
      trigger = null;
      if (!silent && back && back.focus && !back.hidden) { focus(back); }
      if (!silent) { announce(RM.buildDexAnnouncement('close')); }
    }

    function requestClear() {
      if (!open) { return; }
      focus(el.clear); // 保证 showConfirm 的焦点回归触发点正确
      renderer.showConfirm(CLEAR_CONFIRM, function () {
        dex.clear();
        refresh();
        onChange();
        announce(RM.buildDexAnnouncement('clear'));
      }, '确定清空');
    }

    if (el.clear) { el.clear.addEventListener('click', requestClear); }
    if (el.close) { el.close.addEventListener('click', function () { closeDex(false); }); }
    // Tab 焦点环：[清空图鉴, 关闭]；Esc 由 input 按 getTopmostModal 统一分发
    if (el.screen) {
      el.screen.addEventListener('keydown', function (event) {
        if (event.key !== 'Tab' || !open) { return; }
        var nodes = [el.clear, el.close].filter(function (n) { return n && !n.hidden; });
        if (!nodes.length) { return; }
        var index = nodes.indexOf(doc.activeElement);
        event.preventDefault();
        var next = event.shiftKey ? (index <= 0 ? nodes.length - 1 : index - 1) : (index === nodes.length - 1 || index === -1 ? 0 : index + 1);
        focus(nodes[next]);
      });
    }

    return { open: openDex, close: closeDex, isOpen: function () { return open; }, refresh: refresh };
  }

  root.MM.Platform.DexView = { createDexView: createDexView };
})(typeof globalThis !== 'undefined' ? globalThis : this);
