'use strict';

/**
 * 引擎接缝/关联模式/独立榜/旧档/降级：REG-01/03/04、M1-05、M3-03/04/05/08、M8-02（createRng/initialDifficulty）
 * 权威：docs/spec/SPEC-dino.md §3.2/§3.3/§3.5、§4；docs/arch/dino-design.md §1 接缝表、§3.2、§3.5
 * 纯逻辑（Node 无 DOM）；fake timer/storage；固定种子；不 mock 内部函数。
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const { createDeck } = require('../src/core/deck.js');
const { createRelatedDeck } = require('../src/core/related-deck.js');
const { createSeededRng } = require('../src/core/rng.js');
const { computeStars } = require('../src/core/scoring.js');
const { createDex } = require('../src/core/dex.js');
const Catalog = require('../src/core/catalog.js');
const { createStorage, createKeyRedirectStorage } = require('../src/storage.js');
const { createFakeStorage } = require('./helpers/fake-storage.js');
const { setup, snapshot, unmatchedPairs, findMismatch, playAllPairs } = require('./helpers/harness.js');
const { createRecorder } = require('./helpers/recorder.js');

const FIXED_ISO = '2026-11-09T12:00:00.000Z';
const CLASSIC = 'mm.v1.leaderboard';
const ASSOC = 'mm.v1.leaderboard.assoc';
const SETTINGS = 'mm.v1.settings';
const DEX = 'mm.v1.dex';
const DAILY = 'mm.v1.daily';
const ASSOC_MAP = { 'mm.v1.leaderboard': 'mm.v1.leaderboard.assoc' };

const ASSOC_OPTIONS = { mode: 'assoc', deckFactory: createRelatedDeck };

function makeBase(options) {
  const opts = options || {};
  const base = createFakeStorage(opts);
  base.isDegraded = function () { return !!opts.degraded; };
  return base;
}

function assocSetup(extra) {
  const opts = extra || {};
  const gameOptions = Object.assign({}, ASSOC_OPTIONS, opts.gameOptions || {});
  return setup(Object.assign({}, opts, { gameOptions: gameOptions }));
}

function classicBoardRaw() {
  return JSON.stringify({
    version: 1,
    boards: {
      easy: [{ score: 1300, moves: 9, timeMs: 42000, stars: 3, completedAt: FIXED_ISO }],
      normal: [], hard: [], challenge: [],
    },
  });
}

function settingsRaw() {
  return JSON.stringify({ version: 1, muted: true, difficulty: 'hard' });
}

function rawSnapshot(base) {
  const out = {};
  for (const [key, value] of base.data.entries()) out[key] = value;
  return out;
}

test('REG-01 默认 deckFactory 恒等：不传与显式 Deck.createDeck 同 seed 牌组 deepEqual；deckFactory 收到 {pairs,rng}（无 symbols）', function () {
  const a = setup({ seed: 42 });
  a.game.start();
  const b = setup({ seed: 42, gameOptions: { deckFactory: createDeck } });
  b.game.start();
  assert.deepEqual(snapshot(a.game).cards, snapshot(b.game).cards, '显式 deckFactory=Deck.createDeck 必须与默认恒等');
  const shape = function (list) { return list.map(function (c) { return [c.id, c.pairId, c.symbolId]; }); };
  assert.deepEqual(
    shape(snapshot(a.game).cards),
    shape(createDeck({ pairs: 6, rng: createSeededRng(42) })),
    '默认牌组应与 v1 Deck.createDeck 同 seed 结果一致'
  );

  let captured = null;
  const c = setup({
    seed: 7,
    gameOptions: {
      deckFactory: function (ctx) {
        captured = ctx;
        return createDeck({ pairs: ctx.pairs, rng: ctx.rng });
      },
    },
  });
  c.game.start();
  assert.ok(captured, 'deckFactory 必须被 resetRound 调用');
  assert.equal(captured.pairs, 6, 'ctx.pairs 应为当前难度对数');
  assert.equal(typeof captured.rng, 'function', 'ctx.rng 应为函数');
  assert.equal(captured.symbols, undefined, 'ctx 不应含 symbols（design：{pairs,rng}）');
  assert.equal(snapshot(c.game).cards.length, 12);
});

test('REG-01 默认 vs 显式 classic：cards/事件序列/快照（除 mode）一致；9 类事件与 payload 不变', function () {
  function run(options) {
    const s = setup(options);
    const rec = createRecorder(s.game);
    s.game.start();
    const pair = unmatchedPairs(s.game)[0];
    s.game.flip(pair[0].id);
    s.game.flip(pair[1].id);
    s.timer.advance(0);
    s.game.pause();
    s.game.resume();
    s.game.restart();
    return { rec: rec, snap: snapshot(s.game), timer: s.timer };
  }
  const a = run({ seed: 42 });
  const b = run({ seed: 42, gameOptions: { mode: 'classic', deckFactory: createDeck } });
  assert.deepEqual(a.rec.names(), b.rec.names(), '事件名序列必须一致');
  assert.deepEqual(
    a.rec.events.map(function (e) { return [e.name, e.payload]; }),
    b.rec.events.map(function (e) { return [e.name, e.payload]; }),
    '事件 payload 必须一致（9 类名称/顺序/载荷不变）'
  );
  assert.equal(a.snap.mode, 'classic');
  assert.equal(b.snap.mode, 'classic');
  assert.deepEqual(a.snap, b.snap, '默认与显式 classic 快照应完全一致');
  assert.deepEqual(a.rec.names().includes('tick'), false, '短操作不应产生 tick');
});

test('REG-01 快照仅新增 mode：默认 classic；重开/暂停/继续/切后台/结算后保持；键=旧 18 字段+mode，无 glyph/dex/daily/hint 等', function () {
  const { game, timer } = setup();
  const expectedKeys = [
    'bestScore', 'cards', 'combo', 'difficultyId', 'elapsedMs', 'flipCount', 'isNewRecord',
    'maxCombo', 'mode', 'moves', 'muted', 'pairsFound', 'pairsTotal', 'phase', 'score', 'seed',
    'stars', 'state', 'timeMs',
  ].sort();
  let snap = snapshot(game);
  assert.deepEqual(Object.keys(snap).sort(), expectedKeys, '快照必须=旧 18 字段+mode（additive）');
  assert.equal(snap.mode, 'classic');
  assert.equal(Object.isFrozen(snap), true, '快照应保持冻结');
  for (const forbidden of ['glyph', 'dex', 'daily', 'hint', 'relationHint', 'face']) {
    assert.equal(Object.prototype.hasOwnProperty.call(snap, forbidden), false, '快照不得新增元层/牌面字段: ' + forbidden);
  }
  game.start();
  assert.equal(snapshot(game).mode, 'classic');
  const pair = unmatchedPairs(game)[0];
  game.flip(pair[0].id);
  game.pause();
  assert.equal(snapshot(game).mode, 'classic');
  game.resume();
  game.handleVisibilityChange(true);
  assert.equal(snapshot(game).mode, 'classic');
  game.handleVisibilityChange(false);
  game.resume();
  game.restart();
  assert.equal(snapshot(game).mode, 'classic');
  playAllPairs(game, timer);
  assert.equal(snapshot(game).state, 'result');
  assert.equal(snapshot(game).mode, 'classic');
});

test('M3-05 mode 只读：缺省 classic；assoc/daily 传入即快照 mode；重开/暂停/切后台/结算保持', function () {
  assert.equal(snapshot(setup().game).mode, 'classic');

  const assoc = assocSetup();
  assert.equal(snapshot(assoc.game).mode, 'assoc');
  assoc.game.start();
  assert.equal(snapshot(assoc.game).mode, 'assoc');
  assoc.game.restart();
  assert.equal(snapshot(assoc.game).mode, 'assoc');
  assoc.game.pause();
  assert.equal(snapshot(assoc.game).mode, 'assoc');
  assoc.game.resume();
  playAllPairs(assoc.game, assoc.timer);
  assert.equal(snapshot(assoc.game).state, 'result');
  assert.equal(snapshot(assoc.game).mode, 'assoc');

  const daily = setup({ gameOptions: { mode: 'daily', initialDifficulty: 'normal' } });
  assert.equal(snapshot(daily.game).mode, 'daily');
  daily.game.start();
  assert.equal(snapshot(daily.game).mode, 'daily');
  assert.equal(snapshot(daily.game).cards.length, 16, 'daily 固定 normal → 16 张');
  daily.game.restart();
  assert.equal(snapshot(daily.game).mode, 'daily');
  assert.equal(snapshot(daily.game).difficultyId, 'normal');
  assert.equal(Object.isFrozen(snapshot(daily.game)), true);
  assert.equal(snapshot(daily.game).mode, 'daily', '冻结快照的 mode 只读');
});

test('M3-03 assoc 判定：同 pair 异面配对成功（+100/combo=1/moves=1）；错配 800ms 翻回/combo 归零/不扣分；锁定/已配对同经典', function () {
  const { game, timer } = assocSetup();
  assert.equal(game.start().ok, true);
  let snap = snapshot(game);
  assert.equal(snap.state, 'playing');
  assert.equal(snap.mode, 'assoc');
  assert.equal(snap.cards.length, 12);
  assert.equal(snap.pairsTotal, 6);
  assert.equal(snap.cards.every(function (c) { return c.faceUp === false && c.matched === false; }), true, '开局全背面');
  // 每对两面不同且同 speciesId
  for (const pair of unmatchedPairs(game)) {
    assert.notEqual(pair[0].symbolId, pair[1].symbolId, '关联对两面必须不同');
    assert.equal(Catalog.getFace(pair[0].symbolId).speciesId, Catalog.getFace(pair[1].symbolId).speciesId, '同 pair 两面同 speciesId');
  }

  // 首翻：不计步、启动计时
  const pair = unmatchedPairs(game)[0];
  assert.equal(game.flip(pair[0].id).ok, true);
  snap = snapshot(game);
  assert.equal(snap.flipCount, 1);
  assert.equal(snap.moves, 0);
  assert.equal(snap.phase, 'one-flipped');
  // 二翻：步数 +1、LOCKED；第三张返回 locked
  assert.equal(game.flip(pair[1].id).ok, true);
  snap = snapshot(game);
  assert.equal(snap.flipCount, 2);
  assert.equal(snap.moves, 1, '二翻立即步数 +1');
  assert.equal(snap.phase, 'locked');
  const third = unmatchedPairs(game).find(function (p) { return p[0].id !== pair[0].id && p[0].id !== pair[1].id; });
  assert.equal(game.flip(third[0].id).reason, 'locked', 'LOCKED 期间翻牌返回 locked');
  // 判定（同 pair 异面 → 成功）
  timer.advance(0);
  snap = snapshot(game);
  assert.equal(snap.score, 100, '首对 +100');
  assert.equal(snap.combo, 1);
  assert.equal(snap.moves, 1);
  assert.equal(snap.pairsFound, 1);
  assert.equal(snap.flipCount, 0);
  assert.equal(snap.phase, 'idle');
  const matchedA = snap.cards.find(function (c) { return c.id === pair[0].id; });
  const matchedB = snap.cards.find(function (c) { return c.id === pair[1].id; });
  assert.equal(matchedA.matched, true);
  assert.equal(matchedB.matched, true);
  assert.equal(matchedA.faceUp, true);
  assert.equal(game.flip(pair[0].id).reason, 'card-matched', '已配对牌不可再点');
  assert.equal(snapshot(game).score, 100, '点已配对牌无状态变化');

  // 错配：不同 pair 两张 → 800ms 翻回、连击归零、不扣分、期间点击被忽略
  const mismatch = findMismatch(game);
  assert.equal(game.flip(mismatch[0].id).ok, true);
  assert.equal(game.flip(mismatch[1].id).ok, true);
  timer.advance(0);
  snap = snapshot(game);
  assert.equal(snap.combo, 0, '错配连击归零');
  assert.equal(snap.score, 100, '错配不扣分');
  assert.equal(snap.moves, 2, '错配步数 +1');
  assert.equal(snap.pairsFound, 1);
  assert.equal(snap.phase, 'locked');
  const m1 = snap.cards.find(function (c) { return c.id === mismatch[0].id; });
  const m2 = snap.cards.find(function (c) { return c.id === mismatch[1].id; });
  assert.equal(m1.faceUp, true);
  assert.equal(m2.faceUp, true);
  timer.advance(799);
  assert.equal(snapshot(game).cards.find(function (c) { return c.id === mismatch[0].id; }).faceUp, true, '799ms 仍可见');
  assert.equal(game.flip(pair[0].id).reason, 'locked', '错配停留期间（LOCKED）点击被忽略');
  timer.advance(1);
  snap = snapshot(game);
  assert.equal(snap.cards.find(function (c) { return c.id === mismatch[0].id; }).faceUp, false, '800ms 自动翻回');
  assert.equal(snap.cards.find(function (c) { return c.id === mismatch[1].id; }).faceUp, false);
  assert.equal(snap.phase, 'idle');
  assert.equal(snap.score, 100, '错配后分数不变');
  assert.equal(game.flip(pair[0].id).reason, 'card-matched', '翻回后已配对牌仍不可点');
});

test('M3-03 assoc 暂停/切后台/重开/结算同经典：计时冻结/输入屏蔽/不自动继续/计数归零/星级公式一致', function () {
  const { game, timer } = assocSetup();
  game.start();
  const pair = unmatchedPairs(game)[0];
  game.flip(pair[0].id);
  timer.advance(500);
  assert.equal(snapshot(game).elapsedMs, 500);

  // 暂停：冻结计时、翻牌被忽略
  game.pause();
  assert.equal(snapshot(game).state, 'paused');
  assert.equal(game.flip(pair[1].id).reason, 'paused', '暂停时翻牌返回 paused');
  timer.advance(5000);
  assert.equal(snapshot(game).elapsedMs, 500, '暂停期间不计时');
  game.resume();
  timer.advance(500);
  assert.equal(snapshot(game).elapsedMs, 1000);

  // 切后台：自动暂停并冻结；恢复可见不自动继续
  game.handleVisibilityChange(true);
  assert.equal(snapshot(game).state, 'paused');
  timer.advance(5000);
  assert.equal(snapshot(game).elapsedMs, 1000, '切后台期间不计时');
  game.handleVisibilityChange(false);
  assert.equal(snapshot(game).state, 'paused', '恢复可见不得自动继续');
  game.resume();
  timer.advance(500);
  assert.equal(snapshot(game).elapsedMs, 1500);

  // 重开：同难度新局、全背面、计数归零、保持 assoc、无定时器泄漏
  assert.equal(game.restart().ok, true);
  let snap = snapshot(game);
  assert.equal(snap.state, 'playing');
  assert.equal(snap.mode, 'assoc');
  assert.equal(snap.difficultyId, 'easy');
  assert.equal(snap.cards.length, 12);
  assert.equal(snap.cards.every(function (c) { return c.faceUp === false && c.matched === false; }), true);
  assert.equal(snap.score, 0);
  assert.equal(snap.combo, 0);
  assert.equal(snap.moves, 0);
  assert.equal(snap.pairsFound, 0);
  assert.equal(snap.elapsedMs, 0);
  assert.equal(timer.pendingCount(), 0, '重开后无遗留定时器');

  // 结算：停表、星级/分数与经典公式一致
  playAllPairs(game, timer);
  snap = snapshot(game);
  assert.equal(snap.state, 'result');
  assert.equal(snap.mode, 'assoc');
  assert.equal(snap.pairsFound, 6);
  const expectedStars = computeStars({ pairs: 6, moves: snap.moves, timeMs: snap.timeMs });
  assert.equal(snap.stars, expectedStars, '关联模式星级公式与经典一致');
  assert.equal(snap.score, 1300, '全连击满分与经典一致（D1=1300）');
  assert.equal(timer.pendingCount(), 0, '结算后无遗留定时器');
});

test('M3-05 assoc 模式生命周期：重开/再来保持 assoc；回菜单后实例 mode 不变且无定时器；再次 start 仍 assoc', function () {
  const { game, timer } = assocSetup();
  game.start();
  playAllPairs(game, timer);
  assert.equal(snapshot(game).state, 'result');
  assert.equal(timer.pendingCount(), 0);
  assert.equal(game.restart().ok, true, '再来一局');
  assert.equal(snapshot(game).state, 'playing');
  assert.equal(snapshot(game).mode, 'assoc');
  assert.equal(snapshot(game).cards.length, 12);
  game.goToMenu();
  assert.equal(snapshot(game).state, 'menu');
  assert.equal(snapshot(game).mode, 'assoc', '实例 mode 不因回菜单改变（经典上下文由宿主切换）');
  assert.equal(timer.pendingCount(), 0);
  assert.equal(game.start().ok, true);
  assert.equal(snapshot(game).state, 'playing');
  assert.equal(snapshot(game).mode, 'assoc');
  assert.equal(snapshot(game).cards.length, 12);
});

test('M3-04 assoc 独立榜（经游戏实例）：只写 assoc 键+settings；经典键逐字节不变；清空只清 assoc；损坏/写失败降级', function () {
  const classicRaw = classicBoardRaw();
  const base = makeBase({ initial: { [CLASSIC]: classicRaw } });
  const wrapper = createKeyRedirectStorage(base, ASSOC_MAP);
  const { game, timer } = assocSetup({ storage: wrapper });
  game.start();
  playAllPairs(game, timer);
  assert.equal(snapshot(game).state, 'result');
  assert.equal(base.raw(CLASSIC), classicRaw, 'assoc 结算不得写经典键');
  const assoc = JSON.parse(base.raw(ASSOC));
  assert.equal(assoc.version, 1);
  assert.equal(assoc.boards.easy.length, 1, 'assoc 榜写入 easy 一条');
  assert.equal(assoc.boards.easy[0].score, snapshot(game).score);
  assert.equal(game.getLeaderboard('easy').length, 1);
  assert.equal(game.getBestScore('easy'), snapshot(game).score);

  // 清空只清 assoc 当前难度
  assert.equal(game.clearLeaderboard('easy').ok, true);
  assert.equal(game.getLeaderboard('easy').length, 0);
  assert.equal(JSON.parse(base.raw(ASSOC)).boards.easy.length, 0);
  assert.equal(base.raw(CLASSIC), classicRaw, '清空 assoc 不得触碰经典键');
  playAllPairs(game, timer); // result 状态无法再玩；重新开一局再清全部
  assert.equal(game.clearAllLeaderboards().ok, true);
  assert.equal(JSON.parse(base.raw(ASSOC)).boards.easy.length, 0);
  assert.equal(base.raw(CLASSIC), classicRaw, 'clearAll 只清当前实例（assoc）键，不影响经典键');

  // 损坏 assoc：回退空榜、不影响经典、可正常开局/结算
  const base2 = makeBase({ initial: { [CLASSIC]: classicRaw, [ASSOC]: '{"version":1,"boards":' } });
  const g2 = assocSetup({ storage: createKeyRedirectStorage(base2, ASSOC_MAP) });
  assert.deepEqual(g2.game.getLeaderboard('easy'), [], '损坏 assoc 回退空榜');
  assert.equal(g2.game.getBestScore('easy'), 0);
  assert.equal(base2.raw(CLASSIC), classicRaw);
  assert.equal(g2.game.start().ok, true);
  playAllPairs(g2.game, g2.timer);
  assert.equal(snapshot(g2.game).state, 'result');
  assert.equal(g2.game.getLeaderboard('easy').length, 1, '损坏回退后可正常写入');
  assert.equal(base2.raw(CLASSIC), classicRaw);

  // 写抛异常：不抛、内存榜可见、结算照常、经典键不变
  const base3 = makeBase({ throwOnSet: true, initial: { [CLASSIC]: classicRaw } });
  const g3 = assocSetup({ storage: createKeyRedirectStorage(base3, ASSOC_MAP) });
  assert.doesNotThrow(function () {
    g3.game.start();
    playAllPairs(g3.game, g3.timer);
  }, 'assoc 榜写失败不得抛异常');
  assert.equal(snapshot(g3.game).state, 'result');
  assert.equal(g3.game.getLeaderboard('easy').length, 1, '写失败时 assoc 榜内存可见');
  assert.equal(base3.raw(CLASSIC), classicRaw);
});

test('REG-03 旧档兼容 + REG-04 降级：预置 v1 经典键；经典读取原样且不改旧键；assoc 不污染经典；storage 异常不崩', function () {
  const classicRaw = classicBoardRaw();
  const sRaw = settingsRaw();
  const base = makeBase({ initial: { [CLASSIC]: classicRaw, [SETTINGS]: sRaw } });
  const classic = setup({ storage: base });
  assert.equal(classic.game.getBestScore('easy'), 1300, '旧档最佳分保留');
  assert.equal(classic.game.getLeaderboard('easy').length, 1);
  assert.equal(classic.game.getLeaderboard('easy')[0].score, 1300);
  assert.deepEqual(classic.game.getSettings(), { muted: true, difficultyId: 'hard' }, '旧档静音/难度保留');
  assert.equal(snapshot(classic.game).difficultyId, 'hard');
  assert.equal(snapshot(classic.game).muted, true);
  assert.equal(base.raw(CLASSIC), classicRaw, '读取旧档不得改写经典榜');
  assert.equal(base.raw(SETTINGS), sRaw, '读取旧档不得改写 settings');
  assert.deepEqual(Object.keys(rawSnapshot(base)).sort(), [CLASSIC, SETTINGS].sort(), '读取旧档不得产生新键');

  // assoc 实例读取旧档：assoc 榜空；经典键不变
  const assocWrapper = createKeyRedirectStorage(base, ASSOC_MAP);
  const assoc = assocSetup({ storage: assocWrapper });
  assert.deepEqual(assoc.game.getLeaderboard('easy'), [], 'assoc 榜缺失=空');
  assert.equal(assoc.game.getBestScore('easy'), 0);
  assert.equal(base.raw(CLASSIC), classicRaw, 'assoc 初始化不得触碰经典键');
  assoc.game.start();
  playAllPairs(assoc.game, assoc.timer);
  assert.equal(snapshot(assoc.game).state, 'result');
  assert.equal(base.raw(CLASSIC), classicRaw, 'assoc 结算后经典键仍逐字节不变');
  assert.equal(base.raw(SETTINGS), sRaw, 'assoc 结算不改写 settings');

  // 降级：storage 全部抛异常 → 经典/assoc 创建、开局、结算均不抛
  const bad = makeBase({ throwOnGet: true, throwOnSet: true, throwOnRemove: true });
  const gBad = setup({ storage: bad });
  assert.doesNotThrow(function () {
    gBad.game.start();
    playAllPairs(gBad.game, gBad.timer);
  }, 'storage 抛异常时经典游戏/结算不得抛');
  assert.equal(snapshot(gBad.game).state, 'result');
  const bad2 = makeBase({ throwOnGet: true, throwOnSet: true, throwOnRemove: true });
  const aBad = assocSetup({ storage: createKeyRedirectStorage(bad2, ASSOC_MAP) });
  assert.doesNotThrow(function () {
    aBad.game.start();
    playAllPairs(aBad.game, aBad.timer);
  }, 'storage 抛异常时 assoc 游戏/结算不得抛');
  assert.equal(snapshot(aBad.game).state, 'result');
  assert.equal(snapshot(aBad.game).mode, 'assoc');
});

test('M1-05 core 不写 dex：classic/assoc 整局 fake-storage 仅出现对应键（无 mm.v1.dex/daily/额外键）', function () {
  // classic 整局
  const baseC = makeBase();
  const c = setup({ storage: baseC });
  c.game.start();
  playAllPairs(c.game, c.timer);
  const keysC = Object.keys(rawSnapshot(baseC)).sort();
  assert.deepEqual(keysC, [CLASSIC], 'classic 整局仅写经典榜键（未改设置时不写 settings）');
  assert.equal(baseC.raw(DEX), null, 'core 不得写 mm.v1.dex');
  assert.equal(baseC.raw(ASSOC), null);
  assert.equal(baseC.raw(DAILY), null);

  // assoc 整局（未改设置）
  const baseA = makeBase();
  const a = assocSetup({ storage: createKeyRedirectStorage(baseA, ASSOC_MAP) });
  a.game.start();
  playAllPairs(a.game, a.timer);
  const keysA = Object.keys(rawSnapshot(baseA)).sort();
  assert.deepEqual(keysA, [ASSOC], 'assoc 整局仅写 assoc 榜键');
  assert.equal(baseA.raw(CLASSIC), null, 'assoc 整局不得写经典键');
  assert.equal(baseA.raw(DEX), null, 'core 不得写 mm.v1.dex');
  assert.equal(baseA.raw(DAILY), null);
});

test('M8-02 createRng 每轮重置：传 createRng(seed) 每轮重置（开始/重开同牌序）；不传时沿用注入 rng 流（经典恒等，重开不同牌序）', function () {
  // 每日式：createRng(seed) 每轮重置 → 重开同牌序；首轮与同 seed 经典首轮一致
  const daily = setup({ gameOptions: { seed: 777, createRng: createSeededRng } });
  daily.game.start();
  const first = snapshot(daily.game).cards.map(function (c) { return c.symbolId; });
  daily.game.restart();
  const second = snapshot(daily.game).cards.map(function (c) { return c.symbolId; });
  assert.deepEqual(second, first, 'createRng 每轮重置：重开/再来牌序完全一致');
  daily.game.restart();
  assert.deepEqual(snapshot(daily.game).cards.map(function (c) { return c.symbolId; }), first);
  // 同理对 D2（normal）
  daily.game.selectDifficulty('normal');
  daily.game.start();
  const n1 = snapshot(daily.game).cards.map(function (c) { return c.symbolId; });
  daily.game.restart();
  assert.deepEqual(snapshot(daily.game).cards.map(function (c) { return c.symbolId; }), n1, 'normal 下重开同牌序');

  // 经典：不传 createRng → 沿用注入 rng 流，重开牌序推进（与 v1 行为一致）
  const classic = setup({ seed: 777 });
  classic.game.start();
  const c1 = snapshot(classic.game).cards.map(function (c) { return c.symbolId; });
  classic.game.restart();
  const c2 = snapshot(classic.game).cards.map(function (c) { return c.symbolId; });
  assert.notDeepEqual(c2, c1, '经典不传 createRng 时 rng 流继续 → 重开牌序不同');
  // 经典首轮与 createRng(777) 首轮同源（同为 createSeededRng(777)）
  assert.deepEqual(first, c1, 'createRng 首轮应与同 seed 经典首轮一致');
});

test('M8-02 initialDifficulty：传 normal → 初始难度 normal 且不写 settings；不传用 settings 当前难度；非法值回退 settings', function () {
  const sRaw = settingsRaw();
  const base = makeBase({ initial: { [SETTINGS]: sRaw } });
  const g = setup({ storage: base, gameOptions: { initialDifficulty: 'normal', mode: 'daily' } });
  assert.equal(snapshot(g.game).difficultyId, 'normal', 'initialDifficulty 应设置初始难度');
  assert.equal(snapshot(g.game).mode, 'daily');
  assert.equal(g.game.getSettings().difficultyId, 'hard', 'initialDifficulty 不得改写 settings');
  assert.equal(base.raw(SETTINGS), sRaw, 'initialDifficulty 不得写存储');
  assert.equal(g.game.start().ok, true);
  assert.equal(snapshot(g.game).cards.length, 16, 'normal → 16 张');
  assert.equal(snapshot(g.game).difficultyId, 'normal');
  g.game.restart();
  assert.equal(snapshot(g.game).difficultyId, 'normal', '重开保持 normal');
  assert.equal(base.raw(SETTINGS), sRaw);

  // 不传 initialDifficulty → 沿用 settings 当前难度
  const g2 = setup({ storage: makeBase({ initial: { [SETTINGS]: sRaw } }) });
  assert.equal(snapshot(g2.game).difficultyId, 'hard', '未传时应使用 settings 当前难度');

  // 非法 initialDifficulty → 回退 settings 当前难度（不崩）
  const g3 = setup({ storage: makeBase({ initial: { [SETTINGS]: sRaw } }), gameOptions: { initialDifficulty: 'no-such-diff' } });
  assert.equal(snapshot(g3.game).difficultyId, 'hard', '非法 initialDifficulty 应回退 settings');
  assert.equal(g3.game.start().ok, true);
  assert.equal(snapshot(g3.game).cards.length, 20, 'hard → 20 张');
});

test('M3-08 关联对→图鉴：assoc D3 10 对每对两面经 speciesIdsForCards 去重为同一物种；逐对 collect 各 +1；环境/关联面均归属物种', function () {
  const { game } = assocSetup();
  game.selectDifficulty('hard'); // D3 = 10 对 / 20 张
  game.start();
  const snap = snapshot(game);
  assert.equal(snap.mode, 'assoc');
  assert.equal(snap.cards.length, 20);
  const groups = new Map();
  for (const card of snap.cards) {
    if (!groups.has(card.pairId)) groups.set(card.pairId, []);
    groups.get(card.pairId).push(card);
  }
  assert.equal(groups.size, 10, 'D3 应含全部 10 对');

  const dexStorage = createFakeStorage();
  const dex = createDex({ storage: dexStorage, wallNow: function () { return Date.parse(FIXED_ISO); } });
  const seenSpecies = new Set();
  for (let pid = 0; pid < 10; pid += 1) {
    const pair = groups.get(pid);
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].symbolId, pair[1].symbolId);
    const speciesIds = Catalog.speciesIdsForCards(snap.cards, [pair[0].id, pair[1].id]);
    assert.equal(speciesIds.length, 1, '关联对两面必须去重为 1 个物种: pair ' + pid);
    const speciesId = speciesIds[0];
    assert.ok(Catalog.getSpecies(speciesId), '物种必须存在: ' + speciesId);
    assert.equal(Catalog.getFace(pair[0].symbolId).speciesId, speciesId);
    assert.equal(Catalog.getFace(pair[1].symbolId).speciesId, speciesId);
    seenSpecies.add(speciesId);
    const result = dex.collect(speciesId);
    assert.equal(result.isNew, true, speciesId + ' 首次解锁');
    assert.equal(result.count, 1, speciesId + ' 每 match 只 +1（两面不重复计数）');
  }
  assert.equal(seenSpecies.size, 10, 'D3 10 对覆盖 10 个不同物种');
  assert.equal(Object.keys(dex.get().discovered).length, 10, '图鉴只收物种（10 个），环境/关联元素不入库');
  for (const sid of seenSpecies) {
    assert.equal(dex.collect(sid).count, 2, '重复 match 同物种 count+1');
  }
});
