'use strict';

/**
 * 关联牌组工厂：M3-01/02、REG-01
 * 权威：docs/spec/SPEC-dino.md §2.3/§3.2、§4；docs/arch/dino-design.md §3.4
 * 纯逻辑（Node 无 DOM）；固定种子 RNG；不 mock 内部函数。
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const RelatedDeck = require('../src/core/related-deck.js');
const Catalog = require('../src/core/catalog.js');
const { createSeededRng } = require('../src/core/rng.js');
const { createDeck } = require('../src/core/deck.js');

const { createRelatedDeck, supportsPairs } = RelatedDeck;
const PAIRS_SPEC = Catalog.RELATION_PAIRS.map(function (p) { return { speciesId: p.speciesId, faceIds: p.faceIds.slice() }; });

function make(pairs, seed, extra) {
  return createRelatedDeck(Object.assign({ pairs: pairs, rng: createSeededRng(seed == null ? 42 : seed) }, extra || {}));
}

function groupByPairId(cards) {
  const map = new Map();
  for (const card of cards) {
    if (!map.has(card.pairId)) map.set(card.pairId, []);
    map.get(card.pairId).push(card);
  }
  return map;
}

/** 一张牌对应的 RELATION_PAIRS 项（按两面集合匹配） */
function pairOfCards(cards, pairId) {
  const group = groupByPairId(cards).get(pairId);
  const ids = group.map(function (c) { return c.symbolId; }).sort();
  return PAIRS_SPEC.find(function (p) {
    return p.faceIds.slice().sort().join('|') === ids.join('|');
  });
}

test('M3-01 D1–D3 牌组结构：pairs=6/8/10 → 12/16/20 张；id 0..2n-1 唯一、pairId 0..n-1 各 2 张；仅 {id,pairId,symbolId}', function () {
  for (const pairs of [6, 8, 10]) {
    const cards = make(pairs, 7);
    assert.equal(cards.length, pairs * 2, 'pairs=' + pairs + ' 牌数必须为 2×pairs');
    assert.deepEqual(
      cards.map(function (c) { return c.id; }).sort(function (a, b) { return a - b; }),
      Array.from({ length: pairs * 2 }, function (_, i) { return i; }),
      'id 必须为 0..2n-1 的排列'
    );
    const groups = groupByPairId(cards);
    assert.equal(groups.size, pairs, 'pairId 数量应等于 pairs');
    for (let pid = 0; pid < pairs; pid += 1) {
      assert.equal(groups.has(pid), true, 'pairId 必须连续 0..n-1，缺少 ' + pid);
      assert.equal(groups.get(pid).length, 2, 'pairId=' + pid + ' 必须恰 2 张');
    }
    for (const card of cards) {
      assert.deepEqual(Object.keys(card).sort(), ['id', 'pairId', 'symbolId'], '卡片形状必须与经典一致（仅三字段）');
      assert.equal(typeof card.symbolId, 'string');
      assert.ok(card.symbolId.length > 0);
      assert.equal(Number.isInteger(card.id), true);
      assert.equal(Number.isInteger(card.pairId), true);
    }
  }
});

test('M3-01 同 pair 两面不同且同 speciesId：每对=恐龙面+关联面；10 对时 20 面全局唯一、不与经典 24 冲突', function () {
  // D3=10 对：使用全部 10 对
  const cards = make(10, 11);
  const groups = groupByPairId(cards);
  const allFaces = [];
  let dinoCount = 0;
  let envCount = 0;
  let relCount = 0;
  for (let pid = 0; pid < 10; pid += 1) {
    const group = groups.get(pid);
    const a = group[0].symbolId;
    const b = group[1].symbolId;
    assert.notEqual(a, b, '同 pair 两张牌的 symbolId 必须不同（不同面）');
    const faceA = Catalog.getFace(a);
    const faceB = Catalog.getFace(b);
    assert.ok(faceA && faceA.speciesId, 'face 不存在: ' + a);
    assert.ok(faceB && faceB.speciesId, 'face 不存在: ' + b);
    assert.equal(faceA.speciesId, faceB.speciesId, '同 pair 两面必须归属同一 speciesId');
    assert.equal(faceA.speciesId, faceB.speciesId);
    const matched = pairOfCards(cards, pid);
    assert.ok(matched, 'pairId=' + pid + ' 必须对应 SPEC §2.3 的 10 对之一');
    assert.equal(faceA.speciesId, matched.speciesId);
    allFaces.push(a, b);
    // 每对恰一张恐龙面（svg）+ 一张关联面（emoji）
    const kinds = [faceA.glyph.kind, faceB.glyph.kind].sort();
    assert.deepEqual(kinds, ['emoji', 'svg'], '每对必须=恐龙面(svg)+关联面(emoji)');
    dinoCount += 1;
    if (Catalog.FACES[matched.faceIds[1]].classic) envCount += 1;
    else relCount += 1;
  }
  assert.equal(allFaces.length, 20);
  assert.equal(new Set(allFaces).size, 20, '10 对 20 张牌的 symbolId 必须全局唯一');
  assert.equal(dinoCount, 10);
  assert.equal(envCount, 6, '10 对中 6 个关联面复用环境面');
  assert.equal(relCount, 4, '10 对中 4 个关联面为新增面');
  // 不与经典 24 冲突：经典 24 的 id 全集包含 18 恐龙 + 6 环境；关联对使用 10 恐龙 + 6 环境 + 4 新增
  const classicIds = new Set(Catalog.CLASSIC_SYMBOLS.map(function (s) { return s.id; }));
  for (const faceId of allFaces) {
    if (classicIds.has(faceId)) {
      assert.equal(Catalog.FACES[faceId].classic, true, '经典池内 face 必须 classic:true');
    } else {
      assert.equal(Catalog.FACES[faceId].classic, false, '新增关联面必须 classic:false: ' + faceId);
    }
  }
});

test('M3-01 同 seed 可复现；不同 seed 牌序不同；不改 RELATION_PAIRS（前后 deepEqual）；rng 使用注入源', function () {
  const before = JSON.stringify(Catalog.RELATION_PAIRS);
  const a = make(8, 42);
  const b = make(8, 42);
  assert.deepEqual(a, b, '同 seed 两次结果必须完全一致');
  const c = make(8, 43);
  assert.notDeepEqual(a, c, '不同 seed 应产生不同牌组');
  assert.equal(JSON.stringify(Catalog.RELATION_PAIRS), before, 'createRelatedDeck 不得修改 RELATION_PAIRS');

  // 牌序/选择由注入 rng 决定：同一 rng 序列重建 → 同结果；调用后原数组未被改写
  for (const pairs of [6, 8, 10]) {
    const first = createRelatedDeck({ pairs: pairs, rng: createSeededRng(2026) });
    const second = createRelatedDeck({ pairs: pairs, rng: createSeededRng(2026) });
    assert.deepEqual(first, second, 'pairs=' + pairs + ' 同 seed 可复现');
  }
});

test('M3-02 抽取规则：对 RELATION_PAIRS 副本 rng 洗牌取前 pairs；D1/D2 为 10 对子集，D3 含全部 10 对且每对恰 1 组两面；同 seed 同子集', function () {
  // D3=10 对：必含全部 10 对
  const d3 = make(10, 5);
  const d3Species = new Set();
  for (let pid = 0; pid < 10; pid += 1) {
    const matched = pairOfCards(d3, pid);
    assert.ok(matched);
    d3Species.add(matched.speciesId);
  }
  assert.equal(d3Species.size, 10, 'D3 必须使用全部 10 对（10 个不同物种）');
  assert.deepEqual(Array.from(d3Species).sort(), PAIRS_SPEC.map(function (p) { return p.speciesId; }).sort());

  for (const pairs of [6, 8]) {
    const cards = make(pairs, 5);
    const species = new Set();
    for (let pid = 0; pid < pairs; pid += 1) {
      const matched = pairOfCards(cards, pid);
      assert.ok(matched, 'pairId=' + pid + ' 不合法');
      species.add(matched.speciesId);
    }
    assert.equal(species.size, pairs, 'pairs=' + pairs + ' 必须使用 ' + pairs + ' 个互异物种');
    for (const sid of species) {
      assert.ok(PAIRS_SPEC.some(function (p) { return p.speciesId === sid; }), sid + ' 不在 RELATION_PAIRS 中');
    }
    // 同 seed 同子集
    const again = make(pairs, 5);
    const speciesAgain = new Set();
    for (let pid = 0; pid < pairs; pid += 1) speciesAgain.add(pairOfCards(again, pid).speciesId);
    assert.deepEqual(Array.from(speciesAgain).sort(), Array.from(species).sort(), '同 seed 同子集');
  }

  // D1/D2 多 seed 下 10 对均可被抽中（非固定子集）
  const union = new Set();
  for (let seed = 1; seed <= 40; seed += 1) {
    const cards = make(6, seed);
    for (let pid = 0; pid < 6; pid += 1) union.add(pairOfCards(cards, pid).speciesId);
  }
  assert.equal(union.size, 10, 'D1 多 seed 应可覆盖全部 10 对（非固定子集）');
});

test('M3-01 supportsPairs：整数 1..10 → true（含 6/8/10）；18/0/负/非整数/字符串/null → false', function () {
  for (let n = 1; n <= 10; n += 1) {
    assert.equal(supportsPairs(n), true, 'supportsPairs(' + n + ') 应为 true（design：正整数且 ≤10）');
  }
  for (const n of [6, 8, 10]) assert.equal(supportsPairs(n), true);
  assert.equal(supportsPairs(18), false, 'D4（18 对）不支持 → false');
  for (const bad of [0, -1, -6, 11, 12, 18, 100, 6.5, 8.1, NaN, Infinity, '6', '8', null, undefined, {}]) {
    assert.equal(supportsPairs(bad), false, 'supportsPairs(' + String(bad) + ') 应为 false');
  }
});

test('M3-01 边界：pairs=11/0/负/非整数 → RangeError；rng 非函数 → TypeError；pairs=1 可用；D4=18 抛 RangeError', function () {
  for (const badPairs of [11, 18, 0, -1, -6, 6.5, 8.1, NaN, Infinity, '6', null, undefined]) {
    assert.throws(function () {
      createRelatedDeck({ pairs: badPairs, rng: createSeededRng(1) });
    }, RangeError, 'pairs=' + String(badPairs) + ' 必须抛 RangeError');
  }
  const goodRng = createSeededRng(1);
  for (const badRng of [undefined, null, 42, 'fn', {}, []]) {
    assert.throws(function () {
      createRelatedDeck({ pairs: 6, rng: badRng });
    }, TypeError, 'rng=' + String(badRng) + ' 必须抛 TypeError');
  }
  // pairs=1：1 对 2 张
  const one = createRelatedDeck({ pairs: 1, rng: goodRng });
  assert.equal(one.length, 2);
  assert.deepEqual(one.map(function (c) { return c.pairId; }), [0, 0]);
  assert.notEqual(one[0].symbolId, one[1].symbolId);
  assert.ok(pairOfCards(one, 0), '1 对也必须来自 RELATION_PAIRS');
});

test('M3-01 自定义 relationPairs 参数：按传入集合抽取（不改入参）；默认使用 Catalog.RELATION_PAIRS', function () {
  const subset = Catalog.RELATION_PAIRS.slice(0, 3);
  const snapshot = JSON.stringify(subset);
  const cards = createRelatedDeck({ pairs: 2, rng: createSeededRng(9), relationPairs: subset });
  assert.equal(cards.length, 4);
  const allowed = new Set();
  for (const p of subset) for (const f of p.faceIds) allowed.add(f);
  for (const c of cards) assert.ok(allowed.has(c.symbolId), '自定义集合外 symbolId: ' + c.symbolId);
  assert.equal(JSON.stringify(subset), snapshot, '不得修改传入的 relationPairs');
  // 自定义集合不足时抛 RangeError
  assert.throws(function () {
    createRelatedDeck({ pairs: 4, rng: createSeededRng(9), relationPairs: subset });
  }, RangeError, 'pairs 超过自定义关系对数应抛 RangeError');
});

test('REG-01/M3-01 经典牌组回归：createDeck 仍同 pair 同 symbolId、固定 seed 与基线逐字节一致；两工厂互不影响', function () {
  // 经典牌组基线（v1.0 / Phase 1 固定 seed=42, pairs=6）
  const expected = [
    [0, 5, 'bone'], [1, 0, 'palm'], [2, 1, 'meat'], [3, 1, 'meat'], [4, 2, 'ankylo'],
    [5, 2, 'ankylo'], [6, 3, 'plateo'], [7, 3, 'plateo'], [8, 4, 'para'], [9, 5, 'bone'],
    [10, 4, 'para'], [11, 0, 'palm'],
  ];
  const classic = createDeck({ pairs: 6, rng: createSeededRng(42) });
  assert.deepEqual(classic.map(function (c) { return [c.id, c.pairId, c.symbolId]; }), expected, '经典 createDeck 固定 seed 牌组必须与基线一致');
  // 同 pair 同 symbolId
  for (let pid = 0; pid < 6; pid += 1) {
    const group = classic.filter(function (c) { return c.pairId === pid; });
    assert.equal(group.length, 2);
    assert.equal(group[0].symbolId, group[1].symbolId, '经典牌组同 pair 仍必须同 symbolId');
  }
  // 调用关联牌组工厂不影响经典牌组结果
  make(10, 42);
  const classicAgain = createDeck({ pairs: 6, rng: createSeededRng(42) });
  assert.deepEqual(classicAgain.map(function (c) { return [c.id, c.pairId, c.symbolId]; }), expected, '关联工厂不得影响经典 createDeck');
});
