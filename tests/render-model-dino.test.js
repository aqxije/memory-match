'use strict';

/**
 * 恐龙主题视图模型/文案纯函数：SYM-05/07、TH-02/TH-04、M1-06/09、M1-07/M3-07（resolveModal）、C1/C2 轮末合并播报/roundHatches 规则
 * 权威：docs/spec/SPEC-dino.md §2.4/§3.1/§4；docs/arch/dino-design.md §3.3
 * 纯函数，无 DOM；Phase 1 覆盖主题+M1；Phase 2 增补 M3/assoc/hint（M8 未交付 N/A）；评审修复增补 allCardsMatched/buildRoundEndAnnouncement/shouldClearRoundHatches。
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const RM = require('../src/render-model.js');
const Catalog = require('../src/core/catalog.js');
const { createRelatedDeck } = require('../src/core/related-deck.js');
const { setup, snapshot, unmatchedPairs, playAllPairs } = require('./helpers/harness.js');

const FIXED_ISO = '2026-11-09T12:00:00.000Z';

function buildVM(game, env) {
  return RM.buildViewModel(snapshot(game), env || {});
}

/** 手工最小快照（仅用于测试纯视图模型对特定 face 的渲染；字段与 game 快照兼容） */
function snapshotWith(cards, over) {
  return Object.assign(
    {
      state: 'playing',
      mode: 'classic',
      difficultyId: 'easy',
      phase: 'idle',
      cards: cards,
      score: 0,
      combo: 0,
      moves: 0,
      elapsedMs: 0,
      bestScore: 0,
      pairsFound: 0,
      pairsTotal: 1,
      muted: false,
      stars: null,
      timeMs: null,
      flipCount: 0,
    },
    over || {}
  );
}

function openDeckState(ids) {
  const discovered = {};
  for (const id of ids) discovered[id] = { count: 1, firstAt: FIXED_ISO };
  return { version: 1, discovered: discovered };
}

test('SYM-07 getSymbol 主题化：trex/egg/flower 返回 face（含 classic、无 emoji）；未知/空 id 兜底非空不抛', function () {
  const trex = RM.getSymbol('trex');
  assert.equal(trex.id, 'trex');
  assert.equal(trex.name, '霸王龙');
  assert.deepEqual(trex.glyph, { kind: 'svg', ref: 'dino-trex' });
  assert.equal(trex.speciesId, 'trex');
  assert.equal(trex.classic, true);
  assert.equal('emoji' in trex, false, 'getSymbol 返回 face，不再保证 emoji 字段');

  const egg = RM.getSymbol('egg');
  assert.equal(egg.name, '恐龙蛋');
  assert.deepEqual(egg.glyph, { kind: 'emoji', text: '🥚' });
  assert.equal(egg.speciesId, 'oviraptor');
  assert.equal(egg.classic, true);

  const flower = RM.getSymbol('flower');
  assert.equal(flower.name, '小花');
  assert.deepEqual(flower.glyph, { kind: 'emoji', text: '🌸' });
  assert.equal(flower.speciesId, 'triceratops');
  assert.equal(flower.classic, false);

  for (const bad of ['no-such-face', '']) {
    const unknown = RM.getSymbol(bad);
    assert.equal(unknown.id, bad, '未知 face 兜底保留传入 id');
    assert.equal(unknown.name, '未知');
    assert.equal(unknown.speciesId, null);
    assert.deepEqual(unknown.glyph, { kind: 'emoji', text: '?' });
  }
});

test('TH-03 卡片 VM glyph/emoji 透传：D1 起手 12 张全背面；SVG 面 emoji=""、emoji 面 emoji=text；glyph/name 与 face 一致', function () {
  const { game } = setup();
  game.start();
  const vm = buildVM(game, { viewport: { w: 360, h: 640 } });
  assert.equal(vm.screen, 'playing');
  assert.equal(vm.cards.length, 12);
  for (const viewCard of vm.cards) {
    const face = RM.getSymbol(viewCard.symbolId);
    assert.equal(viewCard.faceUp, false);
    assert.equal(viewCard.matched, false);
    assert.equal(viewCard.ariaLabel, '未翻开的恐龙蛋');
    assert.equal(viewCard.ariaPressed, false);
    assert.equal(viewCard.name, face.name);
    assert.deepEqual(viewCard.glyph, face.glyph, 'viewCard.glyph 必须等于 face.glyph');
    assert.equal(viewCard.emoji, face.glyph.kind === 'emoji' ? face.glyph.text : '', 'emoji 兼容字段：SVG 面为空串、emoji 面为 text');
  }

  // 手工快照覆盖 SVG 面与 emoji 面（D1 随机抽牌不保证含环境面）
  const cards = [
    { id: 0, pairId: 0, symbolId: 'trex', faceUp: false, matched: false },
    { id: 1, pairId: 0, symbolId: 'trex', faceUp: true, matched: false },
    { id: 2, pairId: 1, symbolId: 'egg', faceUp: false, matched: false },
    { id: 3, pairId: 1, symbolId: 'egg', faceUp: true, matched: true },
  ];
  const manual = RM.buildViewModel(snapshotWith(cards), { viewport: { w: 360, h: 640 } });
  const trexBack = manual.cards[0];
  assert.equal(trexBack.name, '霸王龙');
  assert.deepEqual(trexBack.glyph, { kind: 'svg', ref: 'dino-trex' });
  assert.equal(trexBack.emoji, '', 'SVG 面 emoji 兼容字段为空串');
  const eggBack = manual.cards[2];
  assert.equal(eggBack.name, '恐龙蛋');
  assert.deepEqual(eggBack.glyph, { kind: 'emoji', text: '🥚' });
  assert.equal(eggBack.emoji, '🥚', 'emoji 面 emoji 兼容字段为 text');
});

test('SYM-05 经典 aria 三态：未翻开/已翻开/已配对；环境面用 face.name；LOCKED 时全部 disabled', function () {
  const { game, timer } = setup();
  game.start();
  const pair = unmatchedPairs(game)[0];
  const name = RM.getSymbol(pair[0].symbolId).name;

  game.flip(pair[0].id);
  let vm = buildVM(game, { viewport: { w: 360, h: 640 } });
  let flipped = vm.cards.find(function (c) { return c.id === pair[0].id; });
  assert.equal(flipped.faceUp, true);
  assert.equal(flipped.ariaPressed, true);
  assert.equal(flipped.disabled, false);
  assert.equal(flipped.ariaLabel, '已翻开，' + name);

  game.flip(pair[1].id);
  vm = buildVM(game, { viewport: { w: 360, h: 640 } });
  assert.equal(vm.cards.every(function (c) { return c.disabled === true; }), true, 'LOCKED 时所有卡片 disabled');

  timer.advance(0);
  vm = buildVM(game, { viewport: { w: 360, h: 640 } });
  const matched = vm.cards.find(function (c) { return c.id === pair[0].id; });
  assert.equal(matched.matched, true);
  assert.equal(matched.disabled, true);
  assert.equal(matched.ariaLabel, '已配对，' + name);

  // 环境面/已翻开/已配对（手工快照：🥚 的 face.name 为「恐龙蛋」）
  const cards = [
    { id: 0, pairId: 0, symbolId: 'egg', faceUp: true, matched: false },
    { id: 1, pairId: 0, symbolId: 'egg', faceUp: true, matched: true },
  ];
  const manual = RM.buildViewModel(snapshotWith(cards, { phase: 'locked' }), { viewport: { w: 360, h: 640 } });
  assert.equal(manual.cards[0].ariaLabel, '已翻开，恐龙蛋');
  assert.equal(manual.cards[1].ariaLabel, '已配对，恐龙蛋');
  assert.equal(manual.cards.every(function (c) { return c.disabled === true; }), true);
});

test('M1-06 buildDexViewModel 初始：found 0/total 18/countText/entries 18 顺序/未发现不泄露/emptyText/allFound=false；严格 6 字段', function () {
  const vm = RM.buildDexViewModel({ version: 1, discovered: {} });
  assert.deepEqual(Object.keys(vm).sort(), ['allFound', 'countText', 'emptyText', 'entries', 'found', 'total'], 'VM 严格 6 字段（无 title/footer）');
  assert.equal(vm.found, 0);
  assert.equal(vm.total, 18);
  assert.equal(vm.countText, '已发现 0 / 18');
  assert.equal(vm.emptyText, '还没有发现恐龙，去翻翻蛋吧！');
  assert.equal(vm.allFound, false);
  assert.equal(vm.entries.length, 18);
  assert.deepEqual(vm.entries.map(function (e) { return e.id; }), Catalog.SPECIES.map(function (s) { return s.id; }), 'entries 顺序=SPECIES 顺序');
  for (const entry of vm.entries) {
    assert.deepEqual(Object.keys(entry).sort(), ['count', 'fact', 'glyph', 'id', 'name', 'partner', 'unlocked'], 'entry 字段');
    assert.equal(entry.unlocked, false);
    assert.equal(entry.name, '???', '未发现不得泄露物种名');
    assert.equal(entry.fact, '', '未发现不得泄露趣闻');
    assert.equal(entry.partner, null, '未发现不得泄露关联面');
    assert.equal(entry.count, 0);
    assert.deepEqual(entry.glyph, { kind: 'emoji', text: '?' }, '未发现使用通用 ? 占位 glyph，不泄露真实物种');
  }
});

test('M1-06 buildDexViewModel 已发现/全齐：name/glyph/fact/count/partner（10 对物种）；未关联物种 partner=null；found 18/allFound=true', function () {
  const discovered = {};
  for (const sp of Catalog.SPECIES) discovered[sp.id] = { count: 1, firstAt: FIXED_ISO };
  discovered.trex.count = 2;
  discovered.oviraptor.count = 3;
  const vm = RM.buildDexViewModel({ version: 1, discovered: discovered });
  assert.equal(vm.found, 18);
  assert.equal(vm.total, 18);
  assert.equal(vm.countText, '已发现 18 / 18');
  assert.equal(vm.allFound, true);
  assert.equal(vm.entries.every(function (e) { return e.unlocked === true; }), true);

  const trex = vm.entries.find(function (e) { return e.id === 'trex'; });
  assert.equal(trex.name, '霸王龙');
  assert.deepEqual(trex.glyph, { kind: 'svg', ref: 'dino-trex' });
  assert.equal(trex.fact, '前爪只有两根手指，牙齿却很大');
  assert.equal(trex.count, 2);
  assert.deepEqual(trex.partner, { faceId: 'meat', emoji: '🥩', name: '肉排' });

  const oviraptor = vm.entries.find(function (e) { return e.id === 'oviraptor'; });
  assert.equal(oviraptor.count, 3);
  assert.deepEqual(oviraptor.partner, { faceId: 'egg', emoji: '🥚', name: '恐龙蛋' });

  const triceratops = vm.entries.find(function (e) { return e.id === 'triceratops'; });
  assert.deepEqual(triceratops.partner, { faceId: 'flower', emoji: '🌸', name: '小花' });
  const theri = vm.entries.find(function (e) { return e.id === 'theri'; });
  assert.deepEqual(theri.partner, { faceId: 'grass', emoji: '🌾', name: '草穗' });

  for (const noPartner of ['para', 'pachy', 'maiasaura', 'diplo', 'iguanodon', 'plateo', 'dilo', 'cerato']) {
    const entry = vm.entries.find(function (e) { return e.id === noPartner; });
    assert.equal(entry.partner, null, noPartner + ' 不在 10 对中，partner 必须为 null');
  }

  // 部分发现
  const partial = RM.buildDexViewModel(openDeckState(['trex', 'stego']));
  assert.equal(partial.found, 2);
  assert.equal(partial.countText, '已发现 2 / 18');
  assert.equal(partial.allFound, false);
  assert.equal(partial.entries.filter(function (e) { return e.unlocked; }).length, 2);
  assert.equal(partial.entries.filter(function (e) { return !e.unlocked; }).every(function (e) { return e.name === '???' && e.partner === null; }), true);
});

test('M1-06 buildDexViewModel 边界：空 discovered / 未知 species 忽略 / 缺 discovered 不抛、顺序稳定', function () {
  const empty = RM.buildDexViewModel({ version: 1, discovered: {} });
  assert.equal(empty.found, 0);
  assert.equal(empty.entries.length, 18);

  const unknown = RM.buildDexViewModel({ version: 1, discovered: { nope: { count: 2, firstAt: FIXED_ISO }, trex: { count: 1, firstAt: FIXED_ISO } } });
  assert.equal(unknown.found, 1, '未知 species 忽略，仅计 trex');
  assert.equal(unknown.entries.find(function (e) { return e.id === 'trex'; }).unlocked, true);
  assert.equal(unknown.entries.some(function (e) { return e.id === 'nope'; }), false, '未知 species 不产生条目');

  let missing;
  assert.doesNotThrow(function () { missing = RM.buildDexViewModel({ version: 1 }); }, '缺 discovered 不得抛异常');
  assert.equal(missing.found, 0);
  assert.equal(missing.entries.length, 18);
});

test('M1-09 buildHatchSummary：本局新发现：A、B；空名单返回空串（渲染层隐藏）；单名', function () {
  assert.equal(RM.buildHatchSummary(['霸王龙', '三角龙']), '本局新发现：霸王龙、三角龙');
  assert.equal(RM.buildHatchSummary(['霸王龙']), '本局新发现：霸王龙');
  assert.equal(RM.buildHatchSummary([]), '', '无新发现返回空串（#result-hatches 隐藏）');
});

test('M3-06/TH-04 播报与文案纯函数：经典配对/连击/首次发现合并；错配/提示；胜利；图鉴/空榜/清空确认；翻开', function () {
  // 配对播报（classic）：关键子串断言（不写死连击/首次组合整句）
  const plain = RM.buildMatchAnnouncement({ mode: 'classic', speciesName: '霸王龙', relationName: null, scoreDelta: 100, combo: 1, newlyUnlocked: [] });
  assert.ok(plain.includes('配对成功，加 100 分'), '基础配对播报: ' + plain);
  assert.equal(plain.includes('连击'), false, 'combo=1 不应出现连击后缀');
  assert.equal(plain.includes('发现新恐龙'), false, '无新解锁不应出现发现后缀');

  const combo = RM.buildMatchAnnouncement({ mode: 'classic', speciesName: '霸王龙', relationName: null, scoreDelta: 150, combo: 2, newlyUnlocked: [] });
  assert.ok(combo.includes('配对成功，加 150 分'), combo);
  assert.ok(combo.includes('，连击 2'), 'combo≥2 追加连击后缀: ' + combo);

  const first = RM.buildMatchAnnouncement({ mode: 'classic', speciesName: '霸王龙', relationName: null, scoreDelta: 100, combo: 1, newlyUnlocked: ['霸王龙'] });
  assert.ok(first.includes('配对成功，加 100 分'), first);
  assert.ok(first.includes('，发现新恐龙：霸王龙！'), '首次发现合并进同一配对播报: ' + first);

  const both = RM.buildMatchAnnouncement({ mode: 'classic', speciesName: '霸王龙', relationName: null, scoreDelta: 150, combo: 2, newlyUnlocked: ['霸王龙'] });
  assert.ok(both.includes('配对成功，加 150 分') && both.includes('，连击 2') && both.includes('，发现新恐龙：霸王龙！'), '连击+首次发现同时出现: ' + both);

  // 错配与提示（classic）
  assert.equal(RM.buildMismatchAnnouncement('classic'), '两张不一样，再试一次');
  const hints = RM.getMismatchHints('classic');
  assert.deepEqual(hints, ['再试一次～', '差一点点！', '没关系，记住它们']);
  for (let i = 0; i < hints.length; i += 1) {
    assert.equal(RM.buildMismatchHint('classic', i), hints[i], 'buildMismatchHint 索引 ' + i);
  }

  // 翻开/胜利
  assert.equal(RM.buildFlipAnnouncement('霸王龙'), '翻开霸王龙');
  const winNew = RM.buildWinAnnouncement({ mode: 'classic', stars: 3, score: 1300, isNewRecord: true });
  assert.ok(winNew.includes('新纪录！'), '新纪录前缀: ' + winNew);
  assert.ok(winNew.includes('本局完成，3 星，1300 分'), '结算播报: ' + winNew);
  const winPlain = RM.buildWinAnnouncement({ mode: 'classic', stars: 1, score: 100, isNewRecord: false });
  assert.equal(winPlain.includes('新纪录！'), false, '非新纪录不得出现新纪录前缀');
  assert.ok(winPlain.includes('本局完成，1 星，100 分'), winPlain);

  // 图鉴播报
  assert.equal(RM.buildDexAnnouncement('open', 3), '图鉴，已发现 3 / 18');
  assert.equal(RM.buildDexAnnouncement('close', 3), '已关闭图鉴');
  assert.equal(RM.buildDexAnnouncement('clear', 0), '图鉴已清空');

  // 空榜/清空确认（经典）
  assert.ok(RM.buildEmptyLeaderboardText('classic').includes('还没有小恐龙留下记录'), '经典空榜文案');
  const clearConfirm = RM.buildClearBoardConfirm('classic', '简单');
  assert.ok(clearConfirm.includes('仅清空「简单」的记录吗'), '清空确认文案: ' + clearConfirm);
  assert.ok(clearConfirm.includes('其他难度不受影响'), '清空确认文案: ' + clearConfirm);
});

test('M1-07/M3-07 resolveModal：confirm > dex > hint > null；缺省参数按 false 处理', function () {
  assert.equal(RM.resolveModal({ confirmOpen: false, dexOpen: false, hintOpen: false }), null);
  assert.equal(RM.resolveModal({ confirmOpen: true, dexOpen: false, hintOpen: false }), 'confirm');
  assert.equal(RM.resolveModal({ confirmOpen: false, dexOpen: true, hintOpen: false }), 'dex');
  assert.equal(RM.resolveModal({ confirmOpen: false, dexOpen: false, hintOpen: true }), 'hint');
  assert.equal(RM.resolveModal({ confirmOpen: true, dexOpen: true, hintOpen: true }), 'confirm', 'confirm 优先');
  assert.equal(RM.resolveModal({ confirmOpen: false, dexOpen: true, hintOpen: true }), 'dex', 'dex 优先于 hint');
  assert.equal(RM.resolveModal({}), null, '缺省参数按 false 处理');
  assert.equal(RM.resolveModal(), null, '无参数按 false 处理');
});

test('TH-02/TH-04 经典主题 VM：HUD 难度主名/最佳分/进度不变；overlay 映射不变；难度副标不改变 hud.difficultyLabel', function () {
  const { game, timer } = setup();
  game.start();
  let vm = buildVM(game, { viewport: { w: 360, h: 640 } });
  assert.equal(vm.hud.difficultyLabel, '简单', '经典 HUD 难度主名保持「简单」（副标为独立元素，不进入 HUD 标签）');
  assert.equal(vm.hud.bestText, '最佳 0 分');
  assert.equal(vm.hud.progressText, '进度 0/6');
  assert.equal(vm.overlay, null);

  game.pause();
  vm = buildVM(game, { viewport: { w: 360, h: 640 } });
  assert.equal(vm.overlay, 'pause');

  const second = setup();
  second.game.start();
  playAllPairs(second.game, second.timer);
  const result = buildVM(second.game, { viewport: { w: 360, h: 640 } });
  assert.equal(result.screen, 'result');
  assert.equal(result.overlay, 'result');

  const third = setup();
  third.game.openLeaderboard();
  const lb = buildVM(third.game, { viewport: { w: 360, h: 640 } });
  assert.equal(lb.screen, 'leaderboard');
  assert.equal(lb.overlay, 'leaderboard');
});

// ---------------------------------------------------------------------------
// Phase 2（M3）：关联 aria/HUD、提示 VM、关联播报、关联榜/提示文案、布局不变量
// ---------------------------------------------------------------------------

function assocSnapshot(cards, over) {
  return snapshotWith(cards, Object.assign({ mode: 'assoc', phase: 'idle' }, over || {}));
}

test('M3-06 关联 aria/HUD：已翻开，<恐龙名>/<关联面名>；已配对，<恐龙名>和<关联面名>；hud.difficultyLabel=关联配对 · 简单；relationHint 10 对以 · 连接', function () {
  const cards = [
    { id: 0, pairId: 0, symbolId: 'trex', faceUp: true, matched: false },
    { id: 1, pairId: 0, symbolId: 'meat', faceUp: true, matched: false },
    { id: 2, pairId: 1, symbolId: 'stego', faceUp: true, matched: true },
    { id: 3, pairId: 1, symbolId: 'leaf', faceUp: true, matched: true },
    { id: 4, pairId: 2, symbolId: 'oviraptor', faceUp: true, matched: true },
    { id: 5, pairId: 2, symbolId: 'egg', faceUp: true, matched: true },
    { id: 6, pairId: 3, symbolId: 'triceratops', faceUp: false, matched: false },
  ];
  const vm = RM.buildViewModel(assocSnapshot(cards, { difficultyId: 'easy', pairsTotal: 6 }), { viewport: { w: 360, h: 640 } });
  assert.equal(vm.mode, 'assoc');
  assert.equal(vm.hud.difficultyLabel, '关联配对 · 简单', '关联 HUD 难度标签=关联配对 · <难度主名>');
  const byId = function (id) { return vm.cards.find(function (c) { return c.id === id; }); };
  assert.equal(byId(0).ariaLabel, '已翻开，霸王龙');
  assert.equal(byId(1).ariaLabel, '已翻开，肉排');
  assert.equal(byId(2).ariaLabel, '已配对，剑龙和叶子');
  assert.equal(byId(3).ariaLabel, '已配对，剑龙和叶子');
  assert.equal(byId(4).ariaLabel, '已配对，窃蛋龙和恐龙蛋');
  assert.equal(byId(5).ariaLabel, '已配对，窃蛋龙和恐龙蛋');
  assert.equal(byId(6).ariaLabel, '未翻开的恐龙蛋');
  assert.equal(byId(6).glyph.kind, 'svg');

  const hintVm = RM.buildHintViewModel({ expanded: false });
  const expectedHint = hintVm.pairs.map(function (p) { return p.text; }).join(' · ');
  assert.equal(vm.relationHint, expectedHint, 'relationHint=10 对 text 以 · 连接');
  assert.equal(vm.relationHint.split(' · ').length, 10);
  assert.ok(vm.relationHint.includes('霸王龙↔🥩肉排'));
  assert.ok(vm.relationHint.includes('镰刀龙↔🌾草穗'));
  assert.deepEqual(vm.hint, { expanded: false, rule: '恐龙和它的宝贝是一对', pairs: hintVm.pairs }, '默认收起：assoc hint={expanded:false,rule,pairs}');

  // 经典模式：hint 恒为空、relationHint 空、HUD 主名不变
  const classicVm = RM.buildViewModel(snapshotWith(cards), { viewport: { w: 360, h: 640 } });
  assert.equal(classicVm.mode, 'classic');
  assert.equal(classicVm.hud.difficultyLabel, '简单');
  assert.deepEqual(classicVm.hint, { expanded: false, rule: '', pairs: [] });
  assert.equal(classicVm.relationHint, '');
  assert.equal(classicVm.cards.find(function (c) { return c.id === 2; }).ariaLabel, '已配对，剑龙', '经典模式仍用 face.name（不拼关联名）');
});

test('M3-06 配对提示 VM：buildHintViewModel({expanded}) 默认/展开；10 对字段/顺序/文本按 RELATION_PAIRS；不泄露牌位；assoc hint 仅 playing 可展开，paused/result/menu 强制收起', function () {
  const collapsed = RM.buildHintViewModel({ expanded: false });
  assert.deepEqual(Object.keys(collapsed).sort(), ['expanded', 'pairs', 'rule']);
  assert.equal(collapsed.expanded, false);
  assert.equal(collapsed.rule, '恐龙和它的宝贝是一对');
  assert.equal(collapsed.pairs.length, 10, '提示必须列 10 对');
  const input = { expanded: true };
  const expanded = RM.buildHintViewModel(input);
  assert.equal(expanded.expanded, true);
  assert.deepEqual(expanded.pairs, collapsed.pairs);
  assert.equal(RM.buildHintViewModel().expanded, false, '缺省参数默认收起');

  Catalog.RELATION_PAIRS.forEach(function (pair, i) {
    const p = collapsed.pairs[i];
    assert.deepEqual(Object.keys(p).sort(), ['emoji', 'relationFaceId', 'relationName', 'speciesId', 'speciesName', 'text'], '提示项字段（不泄露牌位/卡位）');
    assert.equal(p.speciesId, pair.speciesId, '顺序=RELATION_PAIRS');
    assert.equal(p.speciesName, Catalog.getSpecies(pair.speciesId).name);
    assert.equal(p.relationFaceId, pair.faceIds[1]);
    const face = Catalog.getFace(pair.faceIds[1]);
    assert.equal(p.emoji, face.glyph.text);
    assert.equal(p.relationName, face.name);
    assert.equal(p.text, p.speciesName + '↔' + p.emoji + p.relationName);
    for (const forbidden of ['cardId', 'index', 'position', 'pairId']) {
      assert.equal(Object.prototype.hasOwnProperty.call(p, forbidden), false, '提示项不得含牌位字段: ' + forbidden);
    }
  });
  assert.equal(collapsed.pairs[0].text, '霸王龙↔🥩肉排');
  assert.equal(collapsed.pairs[9].text, '镰刀龙↔🌾草穗');

  // assoc 且 playing + env.hintExpanded=true → 展开；paused/result/menu 强制收起
  const twoCards = [
    { id: 0, pairId: 0, symbolId: 'trex', faceUp: false, matched: false },
    { id: 1, pairId: 0, symbolId: 'meat', faceUp: false, matched: false },
  ];
  const playing = RM.buildViewModel(assocSnapshot(twoCards), { viewport: { w: 360, h: 640 }, hintExpanded: true });
  assert.equal(playing.hint.expanded, true, 'assoc+playing+hintExpanded → 展开');
  assert.equal(playing.hint.rule, '恐龙和它的宝贝是一对');
  assert.deepEqual(playing.hint.pairs, collapsed.pairs);
  const paused = RM.buildViewModel(assocSnapshot(twoCards, { state: 'paused' }), { viewport: { w: 360, h: 640 }, hintExpanded: true });
  assert.equal(paused.hint.expanded, false, 'paused 强制收起（自动收起语义）');
  const result = RM.buildViewModel(assocSnapshot(twoCards, { state: 'result' }), { viewport: { w: 360, h: 640 }, hintExpanded: true });
  assert.equal(result.hint.expanded, false, 'result 强制收起');
  const menu = RM.buildViewModel(assocSnapshot(twoCards, { state: 'menu', cards: [] }), { viewport: { w: 360, h: 640 }, hintExpanded: true });
  assert.equal(menu.hint.expanded, false, 'menu 强制收起');
  // 非 assoc 模式即使 env.hintExpanded=true 也恒收起且 rule/pairs 为空
  const classic = RM.buildViewModel(snapshotWith(twoCards), { viewport: { w: 360, h: 640 }, hintExpanded: true });
  assert.deepEqual(classic.hint, { expanded: false, rule: '', pairs: [] }, 'classic hint 恒空');
});

test('M3-06 关联播报：buildMatchAnnouncement assoc（…是一对，加 X 分；连击/首次发现后缀合并）；buildMismatchAnnouncement assoc；getMismatchHints/buildMismatchHint assoc 3 条；buildStartAnnouncement(assoc/classic)；buildWinAnnouncement', function () {
  const base = RM.buildMatchAnnouncement({ mode: 'assoc', speciesName: '霸王龙', relationName: '肉排', scoreDelta: 100, combo: 1, newlyUnlocked: [] });
  assert.ok(base.includes('配对成功，霸王龙和肉排是一对，加 100 分'), '关联配对播报: ' + base);
  assert.equal(base.includes('连击'), false, 'combo=1 无连击后缀');
  assert.equal(base.includes('发现新恐龙'), false, '无新解锁无发现后缀');
  assert.ok(base.indexOf('是一对') < base.indexOf('加 100 分'), '语义顺序：…是一对，加 d 分');

  const combo = RM.buildMatchAnnouncement({ mode: 'assoc', speciesName: '三角龙', relationName: '小花', scoreDelta: 150, combo: 2, newlyUnlocked: [] });
  assert.ok(combo.includes('配对成功，三角龙和小花是一对，加 150 分'), combo);
  assert.ok(combo.includes('，连击 2'), '关联模式同样追加连击后缀: ' + combo);

  const first = RM.buildMatchAnnouncement({ mode: 'assoc', speciesName: '剑龙', relationName: '叶子', scoreDelta: 200, combo: 3, newlyUnlocked: ['剑龙'] });
  assert.ok(first.includes('配对成功，剑龙和叶子是一对，加 200 分'), first);
  assert.ok(first.includes('，连击 3'), first);
  assert.ok(first.includes('，发现新恐龙：剑龙！'), '首次发现合并进同一配对播报: ' + first);

  // 错配播报/提示（assoc）
  assert.equal(RM.buildMismatchAnnouncement('assoc'), '两张不是一对，再试一次');
  assert.equal(RM.buildMismatchAnnouncement('classic'), '两张不一样，再试一次');
  const hints = RM.getMismatchHints('assoc');
  assert.deepEqual(hints, ['它们不是一家的哦～', '再找找它的宝贝！', '没关系，记住位置']);
  for (let i = 0; i < hints.length; i += 1) {
    assert.equal(RM.buildMismatchHint('assoc', i), hints[i], 'assoc buildMismatchHint 索引 ' + i);
  }
  // 经典提示不受影响（3 条保持）
  assert.deepEqual(RM.getMismatchHints('classic'), ['再试一次～', '差一点点！', '没关系，记住它们']);

  // 开始播报（M8 未交付：无 daily 播报）
  assert.equal(RM.buildStartAnnouncement('assoc'), '关联配对开始，恐龙和它的宝贝是一对');
  assert.equal(RM.buildStartAnnouncement('classic'), '', '经典开始播报保持原状（无额外播报）');

  // 结算播报（assoc 与经典同格式；新纪录前缀保留）
  const win = RM.buildWinAnnouncement({ mode: 'assoc', stars: 2, score: 900, isNewRecord: false });
  assert.ok(win.includes('本局完成，2 星，900 分'), win);
  assert.equal(win.includes('新纪录！'), false);
  const winNew = RM.buildWinAnnouncement({ mode: 'assoc', stars: 2, score: 900, isNewRecord: true });
  assert.ok(winNew.includes('新纪录！') && winNew.includes('本局完成，2 星，900 分'), winNew);
});

test('M3-06/TH-04 关联榜/清空/提示播报文案：buildEmptyLeaderboardText(assoc/classic)、buildClearBoardConfirm(assoc/classic)、buildHintAnnouncement(open/close)', function () {
  assert.equal(RM.buildEmptyLeaderboardText('assoc'), '关联配对还没有记录，快来试试吧！');
  assert.equal(RM.buildEmptyLeaderboardText('classic'), '还没有小恐龙留下记录，快来挑战吧！');
  assert.equal(RM.buildClearBoardConfirm('assoc', '简单'), '仅清空「关联配对 · 简单」的记录吗？经典榜和其他记录不受影响。');
  assert.equal(RM.buildClearBoardConfirm('assoc', '困难'), '仅清空「关联配对 · 困难」的记录吗？经典榜和其他记录不受影响。');
  assert.equal(RM.buildClearBoardConfirm('classic', '简单'), '仅清空「简单」的记录吗？其他难度不受影响。');
  assert.equal(RM.buildHintAnnouncement('open'), '已展开配对提示');
  assert.equal(RM.buildHintAnnouncement('close'), '已收起配对提示');
  assert.equal(RM.buildHintAnnouncement('noop'), '', '非 open/close 返回空串');
  // 提示播报不用于自动收起（仅用户展开/收起/Esc 使用，见 main/hint-view 静态与 [M] 核验）
});

test('M3-07 提示覆盖层布局不变量与自动收起 VM：hint 展开/收起下 computeLayout 一致（360×640/320×568 D3）；展开不改快照/不启动计时；assoc paused→expanded=false', function () {
  // 覆盖层不参与布局：assoc D3（5×4）在 360×640 与 320×568 下 cardSize/boardW 不变且 ≥44
  const assocHardCards = [];
  for (let i = 0; i < 20; i += 1) {
    assocHardCards.push({ id: i, pairId: Math.floor(i / 2), symbolId: Catalog.RELATION_PAIRS[Math.floor(i / 2)].faceIds[i % 2], faceUp: false, matched: false });
  }
  for (const viewport of [{ w: 360, h: 640 }, { w: 320, h: 568 }, { w: 640, h: 360 }]) {
    const snap = assocSnapshot(assocHardCards, { difficultyId: 'hard', pairsTotal: 10 });
    const before = JSON.stringify(snap);
    const collapsed = RM.buildViewModel(snap, { viewport: viewport, hintExpanded: false });
    const expanded = RM.buildViewModel(snap, { viewport: viewport, hintExpanded: true });
    assert.deepEqual(expanded.layout, collapsed.layout, JSON.stringify(viewport) + '：展开/收起下 computeLayout 必须完全一致');
    assert.equal(expanded.hint.expanded, true);
    assert.equal(collapsed.hint.expanded, false);
    assert.equal(expanded.hint.pairs.length, 10);
    assert.equal(expanded.layout.cardSize >= 44, true, JSON.stringify(viewport) + '：cardSize 必须 ≥44');
    assert.equal(JSON.stringify(snap), before, 'buildViewModel 不得修改快照（纯函数；展开不启动计时/不改状态）');
    assert.equal(snap.state, 'playing');
    assert.equal(snap.elapsedMs, 0);
  }

  // 与直接 computeLayout 结果一致（覆盖层不是布局输入）
  const direct = RM.computeLayout({
    viewport: { w: 360, h: 640 },
    safeInsets: { top: 0, right: 0, bottom: 0, left: 0 },
    chrome: { hudH: 76, footerH: 56, pagePadY: 6 },
    grid: { cols: 5, rows: 4 },
  });
  const vm = RM.buildViewModel(assocSnapshot(assocHardCards, { difficultyId: 'hard', pairsTotal: 10 }), { viewport: { w: 360, h: 640 }, hintExpanded: true });
  assert.deepEqual(vm.layout, direct, 'VM 布局=直接 computeLayout（提示展开不改变卡片尺寸）');

  // 自动收起（VM 强制）：assoc 仅 playing 可展开；paused/result/menu 均 false
  for (const state of ['paused', 'result', 'menu']) {
    const snap = assocSnapshot(assocHardCards, { difficultyId: 'hard', pairsTotal: 10, state: state });
    const v = RM.buildViewModel(snap, { viewport: { w: 360, h: 640 }, hintExpanded: true });
    assert.equal(v.hint.expanded, false, 'assoc ' + state + ' 时 hint 必须收起');
  }
});


// ---------------------------------------------------------------------------
// Phase 1 评审修复（C1/C2）：轮末合并播报、全配检测、roundHatches 清空规则
// ---------------------------------------------------------------------------

test('M1-09 allCardsMatched：[]→false；未全配→false；全配→true；null/缺 matched/非数组/非布尔 false 值防御→false；单张全配→true', function () {
  const fn = RM.allCardsMatched;
  assert.equal(typeof fn, 'function', 'RenderModel 必须导出 allCardsMatched');
  assert.equal(fn([]), false, '[] → false（空局不算全配）');
  assert.equal(fn([{ matched: false }, { matched: false }]), false);
  assert.equal(fn([{ matched: true }, { matched: false }]), false, '未全配 → false');
  assert.equal(fn([{ matched: false }, { matched: true }]), false, '未全配（首张未配）→ false');
  assert.equal(fn([{ matched: true }, { matched: true }]), true, '全配 → true');
  assert.equal(fn([{ matched: true }, { matched: true }, { matched: true }, { matched: true }]), true);
  assert.equal(fn([{ matched: true }]), true, '单张全配 → true');
  // false 值/非数组/缺字段防御
  const defensive = [
    null, undefined, 'cards', 42, true, {}, { length: 2, 0: { matched: true }, 1: { matched: true } },
    [null], [undefined], [false], [0], [''],
    [{ matched: true }, null], [{ matched: true }, undefined], [{ matched: true }, false],
    [{ matched: true }, {}], [{ matched: true }, { matched: 0 }], [{ matched: true }, { matched: '' }], [{ matched: true }, { matched: null }],
  ];
  for (const cards of defensive) {
    assert.equal(fn(cards), false, '防御 ' + JSON.stringify(cards) + ' → false');
  }
  // 真实快照：开局/进行中未全配 → false；经典/关联全配结算 → true
  const classic = setup();
  classic.game.start();
  assert.equal(fn(snapshot(classic.game).cards), false, '开局未配 → false');
  playAllPairs(classic.game, classic.timer);
  assert.equal(snapshot(classic.game).state, 'result');
  assert.equal(fn(snapshot(classic.game).cards), true, '经典全配结算 → true');

  const assoc = setup({ gameOptions: { mode: 'assoc', deckFactory: createRelatedDeck } });
  assoc.game.start();
  assert.equal(fn(snapshot(assoc.game).cards), false);
  playAllPairs(assoc.game, assoc.timer);
  assert.equal(fn(snapshot(assoc.game).cards), true, '关联模式全配结算 → true');
});

test('M1-09/TH-04 buildRoundEndAnnouncement：matchText 非空→「match；win」；空串/null/undefined→win；最终对合并为单条播报且不截断（C1）', function () {
  const fn = RM.buildRoundEndAnnouncement;
  assert.equal(typeof fn, 'function', 'RenderModel 必须导出 buildRoundEndAnnouncement');
  const win = '本局完成，3 星，1300 分';
  const match = '配对成功，霸王龙和肉排是一对，加 100 分，连击 6，发现新恐龙：霸王龙！';
  assert.equal(fn(match, win), match + '；' + win, '非空 match → match；win');
  assert.equal(fn('配对成功，加 100 分', '本局完成，1 星，900 分'), '配对成功，加 100 分；本局完成，1 星，900 分');
  assert.equal(fn('', win), win, '空串 → 仅 win');
  assert.equal(fn(null, win), win, 'null → 仅 win');
  assert.equal(fn(undefined, win), win, 'undefined → 仅 win');
  assert.equal(fn('', '新纪录！本局完成，3 星，1500 分'), '新纪录！本局完成，3 星，1500 分', 'win 原样保留（含新纪录前缀）');
  assert.equal(fn(null, null), '', '双空 → 空串');
  assert.equal(fn('', undefined), '', 'match 空 + win undefined → 空串');

  // C1：最终对 = 一次合并播报（match；win），match 不截断（连击/首次发现保留）
  const merged = fn(match, win);
  assert.equal(merged.includes('是一对'), true, '最终对配对播报保留');
  assert.equal(merged.includes('连击 6'), true, '连击后缀不截断');
  assert.equal(merged.includes('发现新恐龙：霸王龙！'), true, '首次发现合并不截断');
  assert.equal(merged.includes('本局完成'), true, '结算播报保留');
  assert.equal(merged.indexOf('是一对') < merged.indexOf('；'), true, 'match 在前');
  assert.equal(merged.indexOf('；') < merged.indexOf('本局完成'), true, 'win 在后');
  assert.equal(merged.split('；').length, 2, '合并为「match；win」两段单条');
});

test('M1-05/REG-01 shouldClearRoundHatches：restart→true；state→menu→true；state→playing from menu/undefined→true；from paused→false；state→paused→false；result/leaderboard/其他事件→false；暂停/继续不清 roundHatches（C2）', function () {
  const fn = RM.shouldClearRoundHatches;
  assert.equal(typeof fn, 'function', 'RenderModel 必须导出 shouldClearRoundHatches');
  // 清空
  assert.equal(fn('restart'), true, 'restart → true（重开清空）');
  assert.equal(fn('restart', {}), true);
  assert.equal(fn('state', { from: 'playing', to: 'menu' }), true, 'state→menu → true');
  assert.equal(fn('state', { from: 'result', to: 'menu' }), true);
  assert.equal(fn('state', { from: 'leaderboard', to: 'menu' }), true);
  assert.equal(fn('state', { from: 'menu', to: 'playing' }), true, 'state→playing from menu → true（新局）');
  assert.equal(fn('state', { to: 'playing' }), true, 'state→playing from undefined → true');
  assert.equal(fn('state', { from: 'result', to: 'playing' }), true, '从非 paused 进入 playing → true');
  // 保留（C2）
  assert.equal(fn('state', { from: 'paused', to: 'playing' }), false, 'state→playing from paused → false（继续不清）');
  assert.equal(fn('state', { from: 'playing', to: 'paused' }), false, 'state→paused → false（暂停不清）');
  assert.equal(fn('state', { from: 'playing', to: 'result' }), false, 'state→result → false（结算保留新发现）');
  assert.equal(fn('state', { from: 'result', to: 'leaderboard' }), false);
  assert.equal(fn('state', { from: 'leaderboard', to: 'result' }), false);
  assert.equal(fn('state', undefined), false, 'state 无 payload → false');
  assert.equal(fn('state', null), false);
  assert.equal(fn('state', {}), false);
  // 其他事件一律 false
  for (const ev of ['flip', 'match', 'mismatch', 'tick', 'won', 'pause', 'resume', 'visibility', 'confirm', '', null, undefined, 'RESTART']) {
    assert.equal(fn(ev, { from: 'playing', to: 'menu' }), false, '非 restart/state 事件 → false: ' + String(ev));
  }
  // C2 生命周期模拟（main 的 roundHatches 规则）：暂停/继续/结算保留；新局/回菜单/重开清空
  const events = [
    ['state', { from: 'menu', to: 'playing' }],
    ['match', { cardIds: [0, 1] }],
    ['state', { from: 'playing', to: 'paused' }],
    ['state', { from: 'paused', to: 'playing' }],
    ['state', { from: 'playing', to: 'result' }],
    ['state', { from: 'result', to: 'menu' }],
    ['state', { from: 'menu', to: 'playing' }],
    ['restart', {}],
  ];
  let round = ['上一局物种'];
  const lengths = [];
  for (const pair of events) {
    const name = pair[0];
    const payload = pair[1];
    if (fn(name, payload)) round = [];
    if (name === 'match') round.push('本局新发现');
    lengths.push(round.length);
  }
  assert.deepEqual(lengths, [0, 1, 1, 1, 1, 0, 0, 0],
    'roundHatches：新局清空→match 入列→暂停保留→继续保留→结算保留→回菜单清空→新局清空→重开清空');
});
