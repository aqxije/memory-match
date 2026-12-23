/* MM · 启动与装配（IIFE，浏览器；启动断言 + 模式宿主 classic/assoc + 图鉴/提示接线 + 友好错误页） */
(function (root) {
  'use strict';
  root.MM = root.MM || {};
  root.MM.Platform = root.MM.Platform || {};
  var D4_NOTE = '关联配对先开放 简单 / 普通 / 困难，挑战难度以后再来';
  var ASSOC_KEY = 'mm.v1.leaderboard.assoc';
  function boot() {
    var doc = root.document;
    var errBox = doc.getElementById('boot-error');
    var errDetail = doc.getElementById('boot-error-detail');
    function fail(message) {
      if (errBox) { errBox.hidden = false; }
      if (errDetail) { errDetail.textContent = message; }
    }
    var MM = root.MM;
    var missing = [];
    if (!MM || !MM.Core) {
      missing.push('MM.Core');
    } else {
      ['Rng', 'Catalog', 'Config', 'Deck', 'RelatedDeck', 'Scoring', 'Timer', 'Leaderboard', 'Settings', 'EventBus', 'Game', 'Dex', 'RenderModel'].forEach(function (name) {
        if (!MM.Core[name]) { missing.push('MM.Core.' + name); }
      });
    }
    if (!MM || !MM.DinoAssets) {
      missing.push('MM.DinoAssets');
    }
    if (!MM || !MM.Platform) {
      missing.push('MM.Platform');
    } else {
      ['Storage', 'Audio', 'Fx', 'GlyphView', 'Render', 'HintView', 'DexView', 'Input'].forEach(function (name) {
        if (!MM.Platform[name]) { missing.push('MM.Platform.' + name); }
      });
    }
    if (missing.length) {
      fail('缺少模块：' + missing.join('、'));
      return;
    }
    try {
      var RM = MM.Core.RenderModel;
      var Catalog = MM.Core.Catalog;
      var Config = MM.Core.Config;
      var RelatedDeck = MM.Core.RelatedDeck;
      var storage = MM.Platform.Storage.createStorage();
      var wallNow = function () { return Date.now(); };
      var timer = MM.Core.Timer.createTimer();
      var dex = MM.Core.Dex.createDex({ storage: storage, wallNow: wallNow });
      var audio = MM.Platform.Audio.createAudio({ muted: false });
      var reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      var fx = MM.Platform.Fx.createFx({ layer: doc.getElementById('fx'), reducedMotion: reduced });
      // ---- 模式宿主：classic / assoc 各一个实例；facade 让 renderer/input 只依赖稳定接口 ----
      var activeMode = 'classic';
      var active = null;
      var activeUnsub = null;
      var roundHatches = [];
      var finalMatchAnnounce = '';
      var game = createFacade();
      function createFacade() {
        var methods = ['start', 'pause', 'resume', 'restart', 'switchDifficulty', 'selectDifficulty', 'goToMenu',
          'openLeaderboard', 'closeLeaderboard', 'toggleMute', 'handleVisibilityChange', 'flip',
          'clearLeaderboard', 'clearAllLeaderboards', 'getSnapshot', 'getLeaderboard', 'getBestScore', 'getSettings', 'subscribe'];
        var facade = {};
        methods.forEach(function (m) {
          facade[m] = function () {
            if (!active) { return m === 'getSnapshot' ? null : undefined; }
            return active[m].apply(active, arguments);
          };
        });
        return facade;
      }
      function createRound(mode) {
        if (mode === 'assoc') {
          var shim = MM.Platform.Storage.createKeyRedirectStorage(storage, { 'mm.v1.leaderboard': ASSOC_KEY });
          return MM.Core.Game.createGame({
            storage: shim, timer: timer, rng: Math.random, wallNow: wallNow,
            mode: 'assoc', deckFactory: RelatedDeck.createRelatedDeck
          });
        }
        return MM.Core.Game.createGame({ storage: storage, timer: timer, rng: Math.random, wallNow: wallNow });
      }
      // 切换模式：取消旧订阅 → 建新实例 → 激活 → 同步提示/渲染/元层 DOM
      function activate(mode) {
        var nextMode = mode === 'assoc' ? 'assoc' : 'classic';
        if (active && activeMode === nextMode) { return active; }
        if (activeUnsub) { activeUnsub(); activeUnsub = null; }
        var inst = createRound(nextMode);
        active = inst;
        activeMode = nextMode;
        roundHatches = [];
        activeUnsub = inst.subscribe('*', onEvent);
        var snap = inst.getSnapshot();
        hintView.sync(snap);
        renderer.render(snap);
        syncMetaDom(snap);
        return inst;
      }
      // 元层/模式 DOM（不进 render.js）：图鉴计数、本局新发现、榜标题/空榜、D4 说明与禁用态
      function syncMetaDom(snap) {
        snap = snap || game.getSnapshot();
        if (!snap) { return; }
        var mode = snap.mode === 'assoc' ? 'assoc' : 'classic';
        // 图鉴计数走统一 VM（与图鉴 overlay 同源；异常时静默为 0，不影响渲染/播报）
        var found = 0;
        try { found = RM.buildDexViewModel(dex.get()).found; } catch (err) { found = 0; }
        var cnt = doc.getElementById('btn-dex-count');
        if (cnt) { cnt.textContent = found + '/18'; }
        var dexBtn = doc.getElementById('btn-dex');
        if (dexBtn) { dexBtn.setAttribute('aria-label', '图鉴，已发现 ' + found + ' / 18'); }
        var hatches = doc.getElementById('result-hatches');
        if (hatches) {
          var summary = snap.state === 'result' ? RM.buildHatchSummary(roundHatches) : '';
          hatches.textContent = summary;
          hatches.hidden = !summary;
        }
        var lbEmpty = doc.getElementById('lb-empty');
        if (lbEmpty) { lbEmpty.textContent = RM.buildEmptyLeaderboardText(mode); }
        var lbTitle = doc.getElementById('lb-title');
        if (lbTitle) { lbTitle.textContent = mode === 'assoc' ? '恐龙排行榜 · 关联配对' : '恐龙排行榜'; }
        // D4 守卫：关联配对仅 D1–D3（6/8/10 对）；挑战（18 对）aria-disabled + 说明；切回自动恢复
        var diff = Config.getDifficulty(snap.difficultyId);
        var canAssoc = !!(diff && RelatedDeck.supportsPairs(diff.pairs));
        var assocBtn = doc.getElementById('btn-start-assoc');
        var assocNote = doc.getElementById('assoc-note');
        if (assocBtn) {
          if (canAssoc) { assocBtn.removeAttribute('aria-disabled'); } else { assocBtn.setAttribute('aria-disabled', 'true'); }
        }
        if (assocNote) { assocNote.hidden = canAssoc; }
      }
      var renderer = MM.Platform.Render.createRenderer({ doc: doc, game: game, fx: fx });
      var dexView = MM.Platform.DexView.createDexView({
        doc: doc, RM: RM, dex: dex, renderer: renderer,
        announce: function (text) { renderer.announce(text); },
        onChange: function () { try { syncMetaDom(game.getSnapshot()); } catch (err) {} }
      });
      renderer.setDexView(dexView);
      var hintView = MM.Platform.HintView.createHintView({
        doc: doc, RM: RM,
        announce: function (text) { renderer.announce(text); }
      });
      renderer.setHintView(hintView);
      var actions = {
        startClassic: function () {
          if (activeMode !== 'classic') { activate('classic'); }
          hintView.close(true);
          active.start();
        },
        startAssoc: function () {
          var snap = game.getSnapshot();
          var diff = Config.getDifficulty(snap ? snap.difficultyId : '');
          if (!diff || !RelatedDeck.supportsPairs(diff.pairs)) { renderer.announce(D4_NOTE); return; }
          if (activeMode !== 'assoc') { activate('assoc'); }
          hintView.close(true);
          var res = active.start();
          if (res && res.ok) { renderer.announce(RM.buildStartAnnouncement('assoc')); }
        },
        openDex: function (trigger) {
          var state = game.getSnapshot().state;
          if (state !== 'menu' && state !== 'result') { return; }
          dexView.open(trigger);
        },
        closeDex: function () { dexView.close(false); },
        closeHint: function () { hintView.close(false); }
      };
      var input = MM.Platform.Input.createInput({
        doc: doc, win: root, game: game, renderer: renderer, audio: audio, actions: actions
      });
      renderer.mount();
      input.bind();
      // 配对上下文：物种名 + 关联面名（关联播报用；classic 仅用物种）
      function matchContext(snap, payload) {
        var sids = Catalog.speciesIdsForCards(snap.cards, payload.cardIds || []);
        var out = { speciesIds: sids, speciesName: '', relationName: '' };
        if (!sids.length) { return out; }
        var sp = Catalog.getSpecies(sids[0]);
        out.speciesName = sp ? sp.name : '';
        var pairs = Catalog.RELATION_PAIRS || [];
        for (var i = 0; i < pairs.length; i += 1) {
          if (pairs[i].speciesId === sids[0]) { out.relationName = Catalog.getFace(pairs[i].faceIds[1]).name; break; }
        }
        return out;
      }
      function onEvent(payload, name) {
        var snap = game.getSnapshot();
        if (!snap) { return; }
        if (name === 'tick') { renderer.renderHud(snap); return; }
        var mode = snap.mode === 'assoc' ? 'assoc' : 'classic';
        var newlyUnlocked = [];
        var matchCtx = null;
        // ① 元层：配对成功 → 图鉴收集（任意模式；同一对按物种去重；环境/关联面归属物种）
        // 元层异常隔离（Q-07）：失败时静默，继续渲染/播报；不打断游戏事件流
        if (name === 'match' && payload && payload.cardIds) {
          try {
            matchCtx = matchContext(snap, payload);
            matchCtx.speciesIds.forEach(function (sid) {
              var res = dex.collect(sid);
              if (res.isNew) {
                var sp = Catalog.getSpecies(sid);
                var nm = sp ? sp.name : sid;
                roundHatches.push(nm);
                newlyUnlocked.push(nm);
              }
            });
          } catch (err) {
            matchCtx = null;
            newlyUnlocked = [];
          }
        }
        // C2：暂停/继续（from==='paused'）不清空本局新发现；重开/返菜单/新开局才清空
        if (RM.shouldClearRoundHatches(name, payload)) { roundHatches = []; finalMatchAnnounce = ''; }
        if (name === 'restart') { hintView.close(true); }
        if (name === 'state' && payload.to === 'playing' && dexView.isOpen()) { dexView.close(true); }
        // ② 提示层同步（先于 render；非 assoc/非 playing/状态或模式变化 → 静默收起）+ 渲染 + 元层 DOM
        hintView.sync(snap);
        renderer.render(snap);
        try { syncMetaDom(snap); } catch (err) {}
        // ③ 音效 / 粒子 / 播报
        if (name === 'flip') {
          audio.play('flip');
          renderer.announce(RM.buildFlipAnnouncement(RM.getSymbol(payload.symbolId).name));
        } else if (name === 'match') {
          audio.play('match', { combo: payload.combo });
          if (payload.cardIds && payload.cardIds.length) { renderer.burstAtCard(payload.cardIds[0], 10); }
          if (newlyUnlocked.length) {
            audio.play('hatch');
            if (payload.cardIds.length > 1) { renderer.burstAtCard(payload.cardIds[1], 8); }
          }
          var matchText = RM.buildMatchAnnouncement({
            mode: mode,
            speciesName: matchCtx ? matchCtx.speciesName : '',
            relationName: matchCtx ? matchCtx.relationName : '',
            scoreDelta: payload.scoreDelta,
            combo: payload.combo,
            newlyUnlocked: newlyUnlocked
          });
          // C1：最终一对暂存配对播报，等 won 合并为单条「配对播报；结算播报」；非最终对照旧立即播报
          if (RM.allCardsMatched(snap.cards)) { finalMatchAnnounce = matchText; }
          else { renderer.announce(matchText); }
        } else if (name === 'mismatch') {
          audio.play('mismatch');
          renderer.shake(payload.cardIds || []);
          renderer.showHint(RM.buildMismatchHint(mode, Math.floor(Math.random() * 3)));
          renderer.announce(RM.buildMismatchAnnouncement(mode));
        } else if (name === 'won') {
          audio.play('win');
          fx.celebrate();
          var winText = RM.buildWinAnnouncement({ mode: mode, stars: payload.stars, score: payload.score, isNewRecord: payload.isNewRecord });
          if (finalMatchAnnounce) {
            renderer.announce(RM.buildRoundEndAnnouncement(finalMatchAnnounce, winText));
            finalMatchAnnounce = '';
          } else {
            renderer.announce(winText);
          }
        } else if (name === 'state') {
          if (payload.to === 'paused') { fx.clear(); audio.suspend(); renderer.announce('已暂停'); }
          else if (payload.to === 'playing') { audio.resume(); }
          else if (payload.to === 'result' || payload.to === 'menu') { fx.clear(); }
        } else if (name === 'restart') {
          fx.clear();
          renderer.hideHint();
        } else if (name === 'settings') {
          audio.setMuted(payload.muted);
        }
      }
      activate('classic');
      dexView.refresh();
      audio.setMuted(!!game.getSettings().muted);
      if (root.matchMedia) {
        var mq = root.matchMedia('(prefers-reduced-motion: reduce)');
        var onMotionChange = function (event) { fx.setReducedMotion(event.matches); };
        if (mq.addEventListener) { mq.addEventListener('change', onMotionChange); }
        else if (mq.addListener) { mq.addListener(onMotionChange); }
      }
      if (storage.isDegraded()) {
        renderer.announce('这台设备暂时存不了成绩和图鉴，但游戏可以正常玩');
      }
      MM.debug = {
        game: game, renderer: renderer, audio: audio, fx: fx, storage: storage, dex: dex,
        dexView: dexView, hintView: hintView, activate: activate,
        getActiveMode: function () { return activeMode; }
      };
      if (doc.body) { doc.body.setAttribute('data-boot', 'ok'); }
    } catch (err) {
      fail(String(err && err.message ? err.message : err));
    }
  }
  if (root.document) {
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
