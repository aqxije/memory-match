/* MM · 难度表 / 符号池 / 常量（UMD，纯数据，无 DOM；符号/内容来自 catalog） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./catalog.js'));
  } else {
    root.MM = root.MM || {};
    root.MM.Core = root.MM.Core || {};
    root.MM.Core.Config = factory(root.MM.Core.Catalog);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Catalog) {
  'use strict';
  if (!Catalog) { throw new Error('[MM] Config requires MM.Core.Catalog'); }

  var CONSTANTS = {
    MISMATCH_HOLD_MS: 800,
    JUDGE_DELAY_MS: 0,
    TICK_MS: 250,
    BASE_SCORE: 100,
    COMBO_STEP: 50,
    COMBO_CAP: 4,
    LEADERBOARD_LIMIT: 5,
    STORAGE_VERSION: 1,
    STORAGE_KEYS: { leaderboard: 'mm.v1.leaderboard', settings: 'mm.v1.settings' }
  };

  // SPEC §6.2 权威网格；阈值由公式推导（ceil(pairs*1.5) / ceil(pairs*2.5) / pairs*10s / pairs*20s）
  var LAYOUTS = [
    { id: 'easy', name: '简单', cols: 3, rows: 4 },
    { id: 'normal', name: '普通', cols: 4, rows: 4 },
    { id: 'hard', name: '困难', cols: 5, rows: 4 },
    { id: 'challenge', name: '挑战', cols: 6, rows: 6 }
  ];

  var DIFFICULTIES = {};
  var DIFFICULTY_IDS = [];
  LAYOUTS.forEach(function (d) {
    var cards = d.cols * d.rows;
    var pairs = Math.floor(cards / 2);
    DIFFICULTIES[d.id] = {
      id: d.id,
      name: d.name,
      cols: d.cols,
      rows: d.rows,
      cards: cards,
      pairs: pairs,
      star3Moves: Math.ceil(pairs * 1.5),
      star2Moves: Math.ceil(pairs * 2.5),
      star3TimeMs: pairs * 10000,
      star2TimeMs: pairs * 20000
    };
    DIFFICULTY_IDS.push(d.id);
  });

  function getDifficulty(id) {
    return Object.prototype.hasOwnProperty.call(DIFFICULTIES, id) ? DIFFICULTIES[id] : null;
  }

  return {
    CONSTANTS: CONSTANTS,
    // 经典 24 池 = Catalog.CLASSIC_SYMBOLS（严格同一引用；AC-14 的 24 计数/18 互异保持）
    SYMBOLS: Catalog.CLASSIC_SYMBOLS,
    FACES: Catalog.FACES,
    SPECIES: Catalog.SPECIES,
    RELATION_PAIRS: Catalog.RELATION_PAIRS,
    getFace: Catalog.getFace,
    getSpecies: Catalog.getSpecies,
    DIFFICULTIES: DIFFICULTIES,
    DIFFICULTY_IDS: DIFFICULTY_IDS,
    getDifficulty: getDifficulty
  };
});
