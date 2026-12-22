/* MM · 视图模型（UMD，纯函数，无 DOM；Node 可测） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core/config.js'));
  } else {
    root.MM = root.MM || {};
    root.MM.Core = root.MM.Core || {};
    root.MM.Core.RenderModel = factory(root.MM.Core.Config);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config) {
  'use strict';
  if (!Config) { throw new Error('[MM] RenderModel requires MM.Core.Config'); }

  var HINT_RULE = '恐龙和它的宝贝是一对';
  var DEX_EMPTY_TEXT = '还没有发现恐龙，去翻翻蛋吧！';
  var DEX_TOTAL = 18;
  var MISMATCH_HINTS = {
    classic: ['再试一次～', '差一点点！', '没关系，记住它们'],
    assoc: ['它们不是一家的哦～', '再找找它的宝贝！', '没关系，记住位置']
  };

  // 全域查表：face {id,name,glyph,speciesId,classic}；未知兜底非空 {id,name:'未知',glyph:{kind:'emoji',text:'?'},speciesId:null}
  function getSymbol(id) {
    return Config.getFace(id);
  }

  function clamp(min, value, max) {
    return Math.max(min, Math.min(max, value));
  }

  // SPEC §6.8：mm:ss（分钟不补零、秒补零）
  function formatTime(ms) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ISO 时间戳 → YYYY-MM-DD；非法值返回 '—'（排行榜日期列）
  function formatDate(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) { return '—'; }
    var d = new Date(t);
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  // 布局算法（纯函数）：只算卡片边长，网格形状由 SPEC 固定
  function computeLayout(input) {
    input = input || {};
    var viewport = input.viewport || { w: 360, h: 640 };
    var safe = input.safeInsets || { top: 0, right: 0, bottom: 0, left: 0 };
    var chrome = input.chrome || { hudH: 76, footerH: 56, pagePadY: 6 };
    var grid = input.grid || { cols: 4, rows: 4 };
    var limits = input.limits || {};
    var minCard = limits.minCard != null ? limits.minCard : 44;
    var maxCard = limits.maxCard != null ? limits.maxCard : 96;
    var boardMaxW = limits.boardMaxW != null ? limits.boardMaxW : 720;
    var boardPad = limits.boardPad != null ? limits.boardPad : 2; // .board 的 padding（Q-05）

    var w = Math.max(0, viewport.w || 0);
    var h = Math.max(0, viewport.h || 0);
    var vmin = Math.min(w, h);

    var padX = clamp(6, 0.015 * vmin, 16);
    var availW = w - 2 * padX - (safe.left || 0) - (safe.right || 0);
    var availH = h - chrome.hudH - chrome.footerH - 2 * chrome.pagePadY - (safe.top || 0) - (safe.bottom || 0);
    var gap = clamp(4, 0.015 * Math.min(availW, availH), 12);
    var cardW = (availW - 2 * boardPad - gap * (grid.cols - 1)) / grid.cols;
    var cardH = (availH - 2 * boardPad - gap * (grid.rows - 1)) / grid.rows;
    var raw = Math.min(cardW, cardH);
    var cardSize = Math.min(maxCard, Math.max(minCard, raw));
    var boardW = Math.min(grid.cols * cardSize + gap * (grid.cols - 1) + 2 * boardPad, boardMaxW);
    var boardH = grid.rows * cardSize + gap * (grid.rows - 1) + 2 * boardPad;
    var fitsViewport = boardW <= availW && boardH <= availH;

    return {
      cols: grid.cols,
      rows: grid.rows,
      padX: padX,
      gap: gap,
      cardSize: cardSize,
      boardW: boardW,
      boardH: boardH,
      fitsViewport: fitsViewport,
      needsScroll: !fitsViewport
    };
  }

  // ---- 主题 / 模式辅助 ----
  function normalizeMode(mode) {
    return mode === 'assoc' ? 'assoc' : 'classic';
  }

  function relationPairOfFace(faceId) {
    var pairs = Config.RELATION_PAIRS || [];
    for (var i = 0; i < pairs.length; i += 1) {
      if (pairs[i].faceIds[0] === faceId || pairs[i].faceIds[1] === faceId) { return pairs[i]; }
    }
    return null;
  }

  // 关联对的两种名字：{speciesName, relationName, relationFaceId, emoji, text:'霸王龙↔🥩肉排'}
  function pairNames(pair) {
    var species = Config.getSpecies(pair.speciesId);
    var relFace = Config.getFace(pair.faceIds[1]);
    var emoji = relFace.glyph && relFace.glyph.kind === 'emoji' ? relFace.glyph.text : '';
    var speciesName = species ? species.name : '';
    return {
      speciesId: pair.speciesId,
      speciesName: speciesName,
      relationFaceId: pair.faceIds[1],
      emoji: emoji,
      relationName: relFace.name,
      text: speciesName + '↔' + emoji + relFace.name
    };
  }

  // M3 配对提示 VM：{expanded, rule, pairs[10]}（顺序=RELATION_PAIRS；不泄露牌位）
  function buildHintViewModel(input) {
    input = input || {};
    return {
      expanded: !!input.expanded,
      rule: HINT_RULE,
      pairs: (Config.RELATION_PAIRS || []).map(pairNames)
    };
  }

  function emptyHint() { return { expanded: false, rule: '', pairs: [] }; }

  // 卡片 aria（经典/环境：已配对/已翻开/未翻开；关联：已配对，<物种>和<关联面>）
  function cardAriaLabel(card, face, mode) {
    if (card.matched) {
      if (mode === 'assoc') {
        var pair = relationPairOfFace(card.symbolId);
        if (pair) {
          var names = pairNames(pair);
          return '已配对，' + names.speciesName + '和' + names.relationName;
        }
      }
      return '已配对，' + face.name;
    }
    if (card.faceUp) { return '已翻开，' + face.name; }
    return '未翻开的恐龙蛋';
  }

  function difficultyLabelFor(mode, diff) {
    if (mode === 'assoc') { return '关联配对 · ' + diff.name; }
    return diff.name;
  }

  // 快照 + env → 视图模型
  function buildViewModel(snapshot, env) {
    env = env || {};
    var mode = normalizeMode(snapshot.mode);
    var diff = Config.getDifficulty(snapshot.difficultyId) || Config.DIFFICULTIES.easy;
    var layout = computeLayout({
      viewport: env.viewport,
      safeInsets: env.safeInsets,
      chrome: env.chrome,
      grid: { cols: diff.cols, rows: diff.rows },
      limits: env.limits
    });

    var cards = (snapshot.cards || []).map(function (card, index) {
      var face = getSymbol(card.symbolId);
      var isEmoji = face.glyph.kind === 'emoji';
      return {
        id: card.id,
        index: index,
        faceUp: card.faceUp,
        matched: card.matched,
        disabled: card.matched || snapshot.phase === 'locked',
        symbolId: card.symbolId,
        glyph: face.glyph,
        emoji: isEmoji ? face.glyph.text : '',
        name: face.name,
        ariaLabel: cardAriaLabel(card, face, mode),
        ariaPressed: card.faceUp,
        tabIndex: 0,
        labeled: layout.cardSize >= 64
      };
    });

    var overlay = null;
    if (snapshot.state === 'paused') { overlay = 'pause'; }
    else if (snapshot.state === 'result') { overlay = 'result'; }
    else if (snapshot.state === 'leaderboard') { overlay = 'leaderboard'; }

    var hint = emptyHint();
    var relationHint = '';
    if (mode === 'assoc') {
      var hintVm = buildHintViewModel({ expanded: false });
      relationHint = hintVm.pairs.map(function (p) { return p.text; }).join(' · ');
      hint = {
        expanded: snapshot.state === 'playing' && env.hintExpanded === true,
        rule: hintVm.rule,
        pairs: hintVm.pairs
      };
    }

    return {
      screen: snapshot.state,
      mode: mode,
      layout: layout,
      hud: {
        difficultyLabel: difficultyLabelFor(mode, diff),
        score: snapshot.score,
        combo: snapshot.combo,
        moves: snapshot.moves,
        timeText: formatTime(snapshot.elapsedMs),
        bestText: '最佳 ' + snapshot.bestScore + ' 分',
        progressText: '进度 ' + snapshot.pairsFound + '/' + snapshot.pairsTotal,
        muted: snapshot.muted
      },
      cards: cards,
      overlay: overlay,
      hint: hint,
      relationHint: relationHint,
      liveText: env.liveText || ''
    };
  }

  // ---- 图鉴 VM（M1；顺序=SPECIES；未发现不泄露 name/fact/partner） ----
  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isPosInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 1; }

  function partnerOfSpecies(speciesId) {
    var pairs = Config.RELATION_PAIRS || [];
    for (var i = 0; i < pairs.length; i += 1) {
      if (pairs[i].speciesId === speciesId) {
        var relFace = Config.getFace(pairs[i].faceIds[1]);
        return { faceId: pairs[i].faceIds[1], emoji: relFace.glyph.text, name: relFace.name };
      }
    }
    return null;
  }

  function buildDexViewModel(dexState) {
    var disc = (isPlainObject(dexState) && isPlainObject(dexState.discovered)) ? dexState.discovered : {};
    var found = 0;
    var entries = Config.SPECIES.map(function (s) {
      var face = Config.getFace(s.id);
      var raw = disc[s.id];
      var unlocked = isPlainObject(raw) && isPosInt(raw.count);
      var count = unlocked ? raw.count : 0;
      if (unlocked) { found += 1; }
      return {
        id: s.id,
        unlocked: unlocked,
        name: unlocked ? s.name : '???',
        glyph: unlocked ? face.glyph : { kind: 'emoji', text: '?' },
        count: count,
        fact: unlocked ? s.fact : '',
        partner: unlocked ? partnerOfSpecies(s.id) : null
      };
    });
    return {
      found: found,
      total: DEX_TOTAL,
      countText: '已发现 ' + found + ' / ' + DEX_TOTAL,
      entries: entries,
      emptyText: DEX_EMPTY_TEXT,
      allFound: found === DEX_TOTAL
    };
  }

  // ---- modal 协调：confirm > dex > hint ----
  function resolveModal(input) {
    input = input || {};
    if (input.confirmOpen) { return 'confirm'; }
    if (input.dexOpen) { return 'dex'; }
    if (input.hintOpen) { return 'hint'; }
    return null;
  }

  // ---- 文案 / 播报纯函数（SPEC §2.4；首次发现合并追加、连击≥2 后缀） ----
  function buildMatchAnnouncement(input) {
    input = input || {};
    var mode = normalizeMode(input.mode);
    var scoreDelta = input.scoreDelta != null ? input.scoreDelta : 0;
    var combo = input.combo != null ? input.combo : 0;
    var text;
    if (mode === 'assoc') {
      text = '配对成功，' + (input.speciesName || '') + '和' + (input.relationName || '') + '是一对，加 ' + scoreDelta + ' 分';
    } else {
      text = '配对成功，加 ' + scoreDelta + ' 分';
    }
    if (combo >= 2) { text += '，连击 ' + combo; }
    var names = [];
    if (Array.isArray(input.newlyUnlocked)) {
      names = input.newlyUnlocked.filter(function (n) { return typeof n === 'string' && n; });
    } else if (typeof input.newlyUnlocked === 'string' && input.newlyUnlocked) {
      names = [input.newlyUnlocked];
    }
    if (names.length) { text += '，发现新恐龙：' + names.join('、') + '！'; }
    return text;
  }

  function buildWinAnnouncement(input) {
    input = input || {};
    var stars = input.stars != null ? input.stars : 1;
    var score = input.score != null ? input.score : 0;
    return (input.isNewRecord ? '新纪录！' : '') + '本局完成，' + stars + ' 星，' + score + ' 分';
  }

  function buildFlipAnnouncement(name) { return '翻开' + (name == null ? '' : name); }

  function getMismatchHints(mode) {
    return (normalizeMode(mode) === 'assoc' ? MISMATCH_HINTS.assoc : MISMATCH_HINTS.classic).slice();
  }

  function buildMismatchHint(mode, index) {
    var list = getMismatchHints(mode);
    var i = Number(index);
    if (!isFinite(i)) { i = 0; }
    i = Math.abs(Math.floor(i)) % list.length;
    return list[i];
  }

  function buildMismatchAnnouncement(mode) {
    return normalizeMode(mode) === 'assoc' ? '两张不是一对，再试一次' : '两张不一样，再试一次';
  }

  function buildStartAnnouncement(mode) {
    return normalizeMode(mode) === 'assoc' ? '关联配对开始，恐龙和它的宝贝是一对' : '';
  }

  function buildDexAnnouncement(kind, found) {
    if (kind === 'open') {
      var n = Number(found);
      if (!isFinite(n) || n < 0) { n = 0; }
      return '图鉴，已发现 ' + Math.floor(n) + ' / ' + DEX_TOTAL;
    }
    if (kind === 'close') { return '已关闭图鉴'; }
    if (kind === 'clear') { return '图鉴已清空'; }
    return '';
  }

  function buildHintAnnouncement(kind) {
    if (kind === 'open') { return '已展开配对提示'; }
    if (kind === 'close') { return '已收起配对提示'; }
    return '';
  }

  function buildHatchSummary(names) {
    if (!Array.isArray(names)) { return ''; }
    var valid = names.filter(function (n) { return typeof n === 'string' && n; });
    if (!valid.length) { return ''; }
    return '本局新发现：' + valid.join('、');
  }

  // 最终一对判定：非空且全部已配对（用于合并「配对播报；结算播报」）
  function allCardsMatched(cards) {
    if (!Array.isArray(cards) || !cards.length) { return false; }
    for (var i = 0; i < cards.length; i += 1) {
      if (!cards[i] || !cards[i].matched) { return false; }
    }
    return true;
  }

  // 最终对合并播报：matchText 非空 → matchText + '；' + winText；否则 winText
  function buildRoundEndAnnouncement(matchText, winText) {
    var match = matchText == null ? '' : String(matchText);
    var win = winText == null ? '' : String(winText);
    return match ? match + '；' + win : win;
  }

  // roundHatches 清空规则：restart；state→menu；state→playing 且 from !== 'paused'；其余保留（暂停/继续不清空）
  function shouldClearRoundHatches(eventName, payload) {
    if (eventName === 'restart') { return true; }
    if (eventName !== 'state') { return false; }
    var to = payload && payload.to;
    if (to === 'menu') { return true; }
    if (to === 'playing') { return payload.from !== 'paused'; }
    return false;
  }

  function buildEmptyLeaderboardText(mode) {
    return normalizeMode(mode) === 'assoc'
      ? '关联配对还没有记录，快来试试吧！'
      : '还没有小恐龙留下记录，快来挑战吧！';
  }

  function buildClearBoardConfirm(mode, diffName) {
    var name = diffName == null ? '' : diffName;
    if (normalizeMode(mode) === 'assoc') {
      return '仅清空「关联配对 · ' + name + '」的记录吗？经典榜和其他记录不受影响。';
    }
    return '仅清空「' + name + '」的记录吗？其他难度不受影响。';
  }

  return {
    computeLayout: computeLayout,
    buildViewModel: buildViewModel,
    formatTime: formatTime,
    formatDate: formatDate,
    getSymbol: getSymbol,
    buildDexViewModel: buildDexViewModel,
    buildHintViewModel: buildHintViewModel,
    resolveModal: resolveModal,
    buildMatchAnnouncement: buildMatchAnnouncement,
    buildWinAnnouncement: buildWinAnnouncement,
    buildFlipAnnouncement: buildFlipAnnouncement,
    getMismatchHints: getMismatchHints,
    buildMismatchHint: buildMismatchHint,
    buildMismatchAnnouncement: buildMismatchAnnouncement,
    buildStartAnnouncement: buildStartAnnouncement,
    buildDexAnnouncement: buildDexAnnouncement,
    buildHintAnnouncement: buildHintAnnouncement,
    buildHatchSummary: buildHatchSummary,
    allCardsMatched: allCardsMatched,
    buildRoundEndAnnouncement: buildRoundEndAnnouncement,
    shouldClearRoundHatches: shouldClearRoundHatches,
    buildEmptyLeaderboardText: buildEmptyLeaderboardText,
    buildClearBoardConfirm: buildClearBoardConfirm
  };
});
