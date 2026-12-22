/* MM · 启动与装配（IIFE，浏览器；启动断言 + 主题/M1 图鉴 + 友好错误页） */
(function (root) {
  'use strict';
  root.MM = root.MM || {};
  root.MM.Platform = root.MM.Platform || {};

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
      ['Rng', 'Catalog', 'Config', 'Deck', 'Scoring', 'Timer', 'Leaderboard', 'Settings', 'EventBus', 'Game', 'Dex', 'RenderModel'].forEach(function (name) {
        if (!MM.Core[name]) { missing.push('MM.Core.' + name); }
      });
    }
    if (!MM || !MM.Platform) {
      missing.push('MM.Platform');
    } else {
      ['Storage', 'Audio', 'Fx', 'GlyphView', 'Render', 'DexView', 'Input'].forEach(function (name) {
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
      var storage = MM.Platform.Storage.createStorage();
      var wallNow = function () { return Date.now(); };
      var timer = MM.Core.Timer.createTimer();
      var game = MM.Core.Game.createGame({
        storage: storage,
        timer: timer,
        rng: Math.random,
        wallNow: wallNow
      });
      var dex = MM.Core.Dex.createDex({ storage: storage, wallNow: wallNow });
      var audio = MM.Platform.Audio.createAudio({ muted: game.getSettings().muted });
      var reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      var fx = MM.Platform.Fx.createFx({ layer: doc.getElementById('fx'), reducedMotion: reduced });
      var renderer = MM.Platform.Render.createRenderer({ doc: doc, game: game, fx: fx });
      var roundHatches = [];

      // 元层/模式 DOM（不进 render.js）：图鉴计数、本局新发现、空榜/标题
      function syncMetaDom(snap) {
        var disc = dex.get().discovered;
        var found = 0;
        for (var id in disc) { if (Object.prototype.hasOwnProperty.call(disc, id)) { found += 1; } }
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
        if (lbEmpty) { lbEmpty.textContent = RM.buildEmptyLeaderboardText(snap.mode || 'classic'); }
        var lbTitle = doc.getElementById('lb-title');
        if (lbTitle) { lbTitle.textContent = '恐龙排行榜'; }
      }

      var dexView = MM.Platform.DexView.createDexView({
        doc: doc, RM: RM, dex: dex, renderer: renderer,
        announce: function (text) { renderer.announce(text); },
        onChange: function () { syncMetaDom(game.getSnapshot()); }
      });
      renderer.setDexView(dexView);
      var input = MM.Platform.Input.createInput({
        doc: doc, win: root, game: game, renderer: renderer, audio: audio,
        actions: {
          openDex: function (trigger) {
            var state = game.getSnapshot().state;
            if (state !== 'menu' && state !== 'result') { return; }
            dexView.open(trigger);
          },
          closeDex: function () { dexView.close(false); }
        }
      });

      renderer.mount();
      input.bind();
      dexView.refresh();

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
        if (name === 'tick') { renderer.renderHud(snap); return; }
        var mode = snap.mode || 'classic';
        var newlyUnlocked = [];
        var matchCtx = null;
        // ① 元层：配对成功 → 图鉴收集（任意模式；同一对按物种去重；环境/关联面归属物种）
        if (name === 'match' && payload && payload.cardIds) {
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
        }
        if (name === 'restart' || (name === 'state' && (payload.to === 'playing' || payload.to === 'menu'))) { roundHatches = []; }
        if (name === 'state' && payload.to === 'playing' && dexView.isOpen()) { dexView.close(true); }
        // ② 渲染 + 元层 DOM 同步
        renderer.render(snap);
        syncMetaDom(snap);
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
          renderer.announce(RM.buildMatchAnnouncement({
            mode: mode,
            speciesName: matchCtx ? matchCtx.speciesName : '',
            relationName: matchCtx ? matchCtx.relationName : '',
            scoreDelta: payload.scoreDelta,
            combo: payload.combo,
            newlyUnlocked: newlyUnlocked
          }));
        } else if (name === 'mismatch') {
          audio.play('mismatch');
          renderer.shake(payload.cardIds || []);
          renderer.showHint(RM.buildMismatchHint(mode, Math.floor(Math.random() * 3)));
          renderer.announce(RM.buildMismatchAnnouncement(mode));
        } else if (name === 'won') {
          audio.play('win');
          fx.celebrate();
          renderer.announce(RM.buildWinAnnouncement({ mode: mode, stars: payload.stars, score: payload.score, isNewRecord: payload.isNewRecord }));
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

      game.subscribe('*', onEvent);
      renderer.render(game.getSnapshot());
      syncMetaDom(game.getSnapshot());

      if (root.matchMedia) {
        var mq = root.matchMedia('(prefers-reduced-motion: reduce)');
        var onMotionChange = function (event) { fx.setReducedMotion(event.matches); };
        if (mq.addEventListener) { mq.addEventListener('change', onMotionChange); }
        else if (mq.addListener) { mq.addListener(onMotionChange); }
      }

      if (storage.isDegraded()) {
        renderer.announce('这台设备暂时存不了成绩和图鉴，但游戏可以正常玩');
      }

      MM.debug = { game: game, renderer: renderer, audio: audio, fx: fx, storage: storage, dex: dex, dexView: dexView };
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
