'use strict';

/**
 * 图鉴元层：M1-01..05、M1-02/M3-08 归属、REG-03 旧档
 * 权威：docs/spec/SPEC-dino.md §3.1、§4.3；docs/arch/dino-design.md §3.6
 * 纯逻辑（Node 无 DOM）；fake storage 注入；wallNow 固定；不 mock 内部函数。
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const { createDex } = require('../src/core/dex.js');
const Catalog = require('../src/core/catalog.js');
const { createFakeStorage } = require('./helpers/fake-storage.js');

const DEX_KEY = 'mm.v1.dex';
const FIXED_WALL = Date.parse('2026-11-09T12:00:00.000Z');
const FIXED_ISO = '2026-11-09T12:00:00.000Z';

function makeDex(storage, wallMs) {
  const wall = wallMs == null ? FIXED_WALL : wallMs;
  return createDex({
    storage: storage,
    wallNow: function () { return wall; },
  });
}

function rawSnapshot(storage) {
  const out = {};
  for (const [key, value] of storage.data.entries()) out[key] = value;
  return out;
}

test('M1-01 初始/旧档：无 mm.v1.dex → get() 空图鉴、has=false；不写其他键（旧档键逐字节不变）', function () {
  const storage = createFakeStorage({
    initial: {
      'mm.v1.leaderboard': JSON.stringify({ version: 1, boards: { easy: [], normal: [], hard: [], challenge: [] } }),
      'mm.v1.settings': JSON.stringify({ version: 1, muted: true, difficulty: 'hard' }),
    },
  });
  const before = rawSnapshot(storage);
  const dex = makeDex(storage);

  assert.deepEqual(dex.get(), { version: 1, discovered: {} });
  assert.equal(dex.has('trex'), false);
  assert.equal(rawSnapshot(storage)[DEX_KEY], undefined, '读取不应写入 mm.v1.dex');
  assert.equal(rawSnapshot(storage)['mm.v1.leaderboard'], before['mm.v1.leaderboard']);
  assert.equal(rawSnapshot(storage)['mm.v1.settings'], before['mm.v1.settings']);
});

test('M1-01 首次收集：collect(speciesId) 单数 → {isNew:true,count:1,firstAt:wallNow ISO}；has/get 正确', function () {
  const storage = createFakeStorage();
  const dex = makeDex(storage);

  const first = dex.collect('trex');
  assert.equal(first.isNew, true);
  assert.equal(first.count, 1);
  assert.equal(first.firstAt, FIXED_ISO);
  assert.equal(dex.has('trex'), true);
  assert.equal(dex.has('stego'), false);
  assert.deepEqual(dex.get(), { version: 1, discovered: { trex: { count: 1, firstAt: FIXED_ISO } } });
});

test('M1-01 重复收集幂等：再 collect 同一物种 → isNew:false、count+1、firstAt 不变、已发现数不变', function () {
  const storage = createFakeStorage();
  const dex = makeDex(storage);
  dex.collect('trex');

  const second = dex.collect('trex');
  assert.equal(second.isNew, false);
  assert.equal(second.count, 2);
  assert.equal(second.firstAt, FIXED_ISO, 'firstAt 必须保留首次时间');
  const third = dex.collect('trex');
  assert.equal(third.isNew, false);
  assert.equal(third.count, 3);
  const discovered = dex.get().discovered;
  assert.equal(Object.keys(discovered).length, 1, '重复收集不得重复计入已发现');
  assert.deepEqual(discovered.trex, { count: 3, firstAt: FIXED_ISO });
});

test('M1-01 未知/非法 speciesId：collect 忽略不写、返回 {isNew:false,count:0,firstAt:null}、不抛', function () {
  const storage = createFakeStorage();
  const dex = makeDex(storage);
  dex.collect('trex');

  for (const bad of ['no-such-species', '', null, undefined, 'fish']) {
    // 注意：'fish' 是环境面 id，不是 speciesId；speciesId 为 spino，应被忽略
    let result;
    assert.doesNotThrow(function () { result = dex.collect(bad); }, 'collect(' + String(bad) + ') 不得抛异常');
    assert.equal(result.isNew, false, String(bad) + ' 不应解锁');
    assert.equal(result.count, 0, String(bad) + ' count 应为 0');
    assert.equal(result.firstAt, null, String(bad) + ' firstAt 应为 null');
  }
  assert.deepEqual(Object.keys(dex.get().discovered), ['trex'], '未知 id 不得写入');
});

test('M1-02/M3-08 环境/关联面归属：10 对（6 环境+4 新增）经 speciesIdsForCards 映射物种；关联对两面只 +1；环境元素不入库', function () {
  const storage = createFakeStorage();
  const dex = makeDex(storage);

  for (const pair of Catalog.RELATION_PAIRS) {
    const cards = [
      { id: 0, symbolId: pair.faceIds[0] },
      { id: 1, symbolId: pair.faceIds[1] },
    ];
    const speciesIds = Catalog.speciesIdsForCards(cards, [0, 1]);
    assert.deepEqual(speciesIds, [pair.speciesId], '关联对两面必须去重为同一物种: ' + pair.speciesId);
    const result = dex.collect(speciesIds[0]);
    assert.equal(result.isNew, true, pair.speciesId + ' 首次应解锁');
    assert.equal(result.count, 1, pair.speciesId + ' 每 match 只 +1（两面不重复计数）');
  }
  // 环境对（同面两张，如 🥚🥚）→ 归属物种；环境面本身不入库
  const envCards = [{ id: 0, symbolId: 'egg' }, { id: 1, symbolId: 'egg' }];
  const envSpecies = Catalog.speciesIdsForCards(envCards, [0, 1]);
  assert.deepEqual(envSpecies, ['oviraptor']);
  assert.equal(dex.collect(envSpecies[0]).count, 2, '第二局/第二次 match 同物种 count+1');
  const discovered = dex.get().discovered;
  assert.equal(Object.prototype.hasOwnProperty.call(discovered, 'egg'), false, '环境元素本身不得入库');
  assert.equal(Object.keys(discovered).length, 10, '10 对正好解锁 10 个物种');
  // 再跑一整轮 10 对：每物种 count 再 +1
  for (const pair of Catalog.RELATION_PAIRS) {
    const result = dex.collect(pair.speciesId);
    assert.equal(result.isNew, false);
    assert.equal(result.count, (pair.speciesId === 'oviraptor' ? 2 : 1) + 1);
  }
});

test('M1-03 持久化与 schema：同 storage 重建保留；mm.v1.dex={version:1,discovered:{id:{count,firstAt}}}；firstAt 取首次时间', function () {
  const storage = createFakeStorage();
  const dex1 = makeDex(storage, FIXED_WALL);
  dex1.collect('trex');
  dex1.collect('trex');
  dex1.collect('stego');

  const raw = JSON.parse(storage.raw(DEX_KEY));
  assert.deepEqual(raw, {
    version: 1,
    discovered: {
      trex: { count: 2, firstAt: FIXED_ISO },
      stego: { count: 1, firstAt: FIXED_ISO },
    },
  });

  const later = FIXED_WALL + 3600000;
  const dex2 = makeDex(storage, later);
  assert.equal(dex2.has('trex'), true);
  assert.equal(dex2.has('stego'), true);
  assert.deepEqual(dex2.get().discovered.trex, { count: 2, firstAt: FIXED_ISO });
  const again = dex2.collect('trex');
  assert.equal(again.isNew, false);
  assert.equal(again.count, 3);
  assert.equal(again.firstAt, FIXED_ISO, '重建后重复收集不得改写 firstAt');
  const fresh = dex2.collect('brachio');
  assert.equal(fresh.isNew, true);
  assert.equal(fresh.count, 1);
  assert.equal(fresh.firstAt, new Date(later).toISOString(), '新物种 firstAt 取当前注入时间');
});

test('M1-03 损坏 JSON/非对象/version 不符/结构错 → 空图鉴回退不抛、可正常收集', function () {
  const cases = [
    { name: '非法 JSON', raw: '{"version":1,"discovered":' },
    { name: '非对象（字符串）', raw: '"hello"' },
    { name: '数组', raw: '[]' },
    { name: 'version 不符', raw: '{"version":2,"discovered":{"trex":{"count":1,"firstAt":"' + FIXED_ISO + '"}}}' },
    { name: 'discovered 非对象', raw: '{"version":1,"discovered":[]}' },
    { name: 'discovered 缺失', raw: '{"version":1}' },
    { name: 'null', raw: 'null' },
  ];
  for (const c of cases) {
    const storage = createFakeStorage({ initial: { [DEX_KEY]: c.raw } });
    let dex;
    assert.doesNotThrow(function () { dex = makeDex(storage); }, c.name + ' 初始化不得抛异常');
    assert.deepEqual(dex.get(), { version: 1, discovered: {} }, c.name + ' 应回退空图鉴');
    assert.equal(dex.has('trex'), false, c.name + ' 不应保留脏数据');
    const result = dex.collect('trex');
    assert.equal(result.isNew, true, c.name + ' 回退后可正常收集');
  }
});

test('M1-03 单条非法：未知 species / count 非正整数 / firstAt 非字符串 → 丢弃该条、其余保留', function () {
  const rawState = {
    version: 1,
    discovered: {
      trex: { count: 1, firstAt: FIXED_ISO },
      nope: { count: 2, firstAt: FIXED_ISO },
      stego: { count: 0, firstAt: FIXED_ISO },
      brachio: { count: -1, firstAt: FIXED_ISO },
      allo: { count: 1.5, firstAt: FIXED_ISO },
      diplo: { count: '2', firstAt: FIXED_ISO },
      pachy: null,
      para: { count: 2, firstAt: 123 },
      maiasaura: 'bad',
    },
  };
  const storage = createFakeStorage({ initial: { [DEX_KEY]: JSON.stringify(rawState) } });
  const dex = makeDex(storage);
  assert.deepEqual(dex.get().discovered, { trex: { count: 1, firstAt: FIXED_ISO } }, '仅保留合法条目');
  assert.equal(dex.has('trex'), true);
  assert.equal(dex.has('stego'), false);
  assert.equal(dex.has('nope'), false);
  // 丢弃后重新收集合法物种可正常累加
  const result = dex.collect('trex');
  assert.equal(result.count, 2);
});

test('M1-03 写抛异常：不抛、内存收集可见、has/get 正常、可继续累加', function () {
  const storage = createFakeStorage({ throwOnSet: true });
  const dex = makeDex(storage);
  let result;
  assert.doesNotThrow(function () { result = dex.collect('trex'); });
  assert.equal(result.isNew, true);
  assert.equal(result.count, 1);
  assert.equal(dex.has('trex'), true);
  assert.deepEqual(dex.get().discovered.trex, { count: 1, firstAt: FIXED_ISO });
  assert.doesNotThrow(function () { dex.collect('stego'); });
  assert.equal(dex.has('stego'), true);
  const again = dex.collect('trex');
  assert.equal(again.count, 2, '写失败后内存态仍可累加');
  assert.equal(storage.raw(DEX_KEY), null, '写失败时不应出现半截数据');
});

test('M1-03 get() 返回副本：修改返回值不影响内部状态与存储', function () {
  const storage = createFakeStorage();
  const dex = makeDex(storage);
  dex.collect('trex');

  const snapshot = dex.get();
  snapshot.discovered.trex.count = 999;
  snapshot.discovered.stego = { count: 9, firstAt: FIXED_ISO };
  snapshot.version = 42;

  const fresh = dex.get();
  assert.equal(fresh.version, 1);
  assert.deepEqual(fresh.discovered, { trex: { count: 1, firstAt: FIXED_ISO } });
  assert.equal(JSON.parse(storage.raw(DEX_KEY)).discovered.trex.count, 1, '存储不得被外部修改污染');
});

test('M1-04/REG-03 clear：内存与 mm.v1.dex 清空；经典榜/settings/assoc/daily 键逐字节不变', function () {
  const classicBoard = JSON.stringify({
    version: 1,
    boards: {
      easy: [{ score: 1300, moves: 9, timeMs: 42000, stars: 3, completedAt: FIXED_ISO }],
      normal: [], hard: [], challenge: [],
    },
  });
  const initial = {
    'mm.v1.leaderboard': classicBoard,
    'mm.v1.settings': JSON.stringify({ version: 1, muted: true, difficulty: 'hard' }),
    'mm.v1.leaderboard.assoc': JSON.stringify({ version: 1, boards: { easy: [], normal: [], hard: [], challenge: [] } }),
    'mm.v1.daily': JSON.stringify({ version: 1, days: { '2026-11-09': { bestScore: 900, stars: 2, moves: 8, timeMs: 30000, completedAt: FIXED_ISO, plays: 1 } } }),
  };
  const storage = createFakeStorage({ initial: initial });
  const dex = makeDex(storage);
  dex.collect('trex');
  dex.collect('stego');
  assert.ok(storage.raw(DEX_KEY), '收集后应写入 mm.v1.dex');

  dex.clear();
  assert.deepEqual(dex.get(), { version: 1, discovered: {} }, '内存图鉴应清空');
  assert.equal(dex.has('trex'), false);
  assert.equal(storage.raw(DEX_KEY), null, 'mm.v1.dex 应被移除');
  for (const key of Object.keys(initial)) {
    assert.equal(storage.raw(key), initial[key], key + ' 必须逐字节不变');
  }
  assert.equal(storage.raw('mm.v1.leaderboard'), classicBoard);
});

test('M1-04 clear 异常与重收：removeItem 抛异常不抛、内存清空、其他键不变；清空后可重收（count 从 1、firstAt 更新）', function () {
  const classicRaw = JSON.stringify({ version: 1, boards: { easy: [], normal: [], hard: [], challenge: [] } });
  const storage = createFakeStorage({ throwOnRemove: true, initial: { 'mm.v1.leaderboard': classicRaw } });
  const dex = makeDex(storage);
  dex.collect('trex');

  assert.doesNotThrow(function () { dex.clear(); }, 'removeItem 抛异常时 clear 不得抛');
  assert.deepEqual(dex.get(), { version: 1, discovered: {} }, '内存应清空');
  assert.equal(dex.has('trex'), false);
  // 删除失败允许「写空结构」或「仅内存清空」；落盘不得残留旧图鉴（design §3.6）
  const rawAfter = storage.raw(DEX_KEY);
  const parsedAfter = rawAfter == null ? null : JSON.parse(rawAfter);
  assert.ok(
    rawAfter === null || (parsedAfter && parsedAfter.discovered && Object.keys(parsedAfter.discovered).length === 0),
    '删除失败后落盘不得残留旧图鉴（允许移除或写空结构），实际: ' + rawAfter
  );
  assert.equal(storage.raw('mm.v1.leaderboard'), classicRaw, '经典榜等其他键必须逐字节不变');

  const later = FIXED_WALL + 7200000;
  let dex2;
  assert.doesNotThrow(function () { dex2 = makeDex(storage, later); });
  const re = dex2.collect('trex');
  assert.equal(re.isNew, true, '清空后重新收集应为首次');
  assert.equal(re.count, 1, 'count 从 1 重新计');
  assert.equal(re.firstAt, new Date(later).toISOString(), 'firstAt 更新为新时间');
});

test('M1-06 18 槽/全齐：收集全部 18 物种 → discovered 18 键；仅存 {count,firstAt}，无奖励/等级/断签/未知字段', function () {
  const storage = createFakeStorage();
  const dex = makeDex(storage);
  for (const sp of Catalog.SPECIES) {
    const result = dex.collect(sp.id);
    assert.equal(result.isNew, true, sp.id + ' 首次应解锁');
    assert.equal(result.count, 1);
  }
  const state = dex.get();
  assert.deepEqual(Object.keys(state).sort(), ['discovered', 'version']);
  assert.equal(Object.keys(state.discovered).length, 18);
  assert.deepEqual(Object.keys(state.discovered).sort(), Catalog.SPECIES.map(function (s) { return s.id; }).sort());
  for (const sp of Catalog.SPECIES) {
    assert.deepEqual(Object.keys(state.discovered[sp.id]).sort(), ['count', 'firstAt'], sp.id + ' 条目仅含 count/firstAt');
    assert.equal(state.discovered[sp.id].count, 1);
    assert.equal(state.discovered[sp.id].firstAt, FIXED_ISO);
  }
  const raw = JSON.parse(storage.raw(DEX_KEY));
  assert.equal(raw.version, 1);
  assert.equal(Object.keys(raw.discovered).length, 18);
  // 无奖励/等级/断签/连续天数等字段
  const serialized = JSON.stringify(raw);
  for (const forbidden of ['reward', 'level', 'streak', 'continuous', 'badge', '奖励', '等级', '断签', '连续']) {
    assert.equal(serialized.includes(forbidden), false, '不得写入字段: ' + forbidden);
  }
});

test('M1-05 存储缺失/降级与隔离：storage=null 或 get/set/remove 抛异常 → 内存态可收集不抛；不写任何排行榜/设置键', function () {
  // storage 缺失
  const dexNull = createDex({ storage: null, wallNow: function () { return FIXED_WALL; } });
  let r1;
  assert.doesNotThrow(function () { r1 = dexNull.collect('trex'); });
  assert.equal(r1.isNew, true);
  assert.equal(dexNull.has('trex'), true);
  assert.doesNotThrow(function () { dexNull.collect('trex'); dexNull.get(); dexNull.clear(); });
  assert.deepEqual(dexNull.get().discovered, {});

  // storage 全部抛异常
  const storage = createFakeStorage({ throwOnGet: true, throwOnSet: true, throwOnRemove: true });
  let dex;
  assert.doesNotThrow(function () { dex = makeDex(storage); }, 'get 抛异常时初始化不得抛');
  let r2;
  assert.doesNotThrow(function () { r2 = dex.collect('stego'); });
  assert.equal(r2.isNew, true);
  assert.equal(dex.has('stego'), true);
  assert.deepEqual(dex.get().discovered.stego, { count: 1, firstAt: FIXED_ISO });
  assert.doesNotThrow(function () { dex.clear(); });
  assert.deepEqual(dex.get().discovered, {});
  // 不写任何排行榜/设置键
  for (const key of ['mm.v1.leaderboard', 'mm.v1.leaderboard.assoc', 'mm.v1.settings', 'mm.v1.daily']) {
    assert.equal(storage.raw(key), null, 'dex 不得写入 ' + key);
  }
});
