'use strict';

/**
 * 存储键重定向与独立榜隔离：M3-04、REG-03/04、SYM-06、TH-10（M8 未交付：null 映射按通用 shim 契约测试，不涉及 daily 键/入口）
 * 权威：docs/spec/SPEC-dino.md §3.2/§3.3/§3.5、§4；docs/arch/dino-design.md §3.5
 * 纯逻辑（Node 无 DOM）；fake base storage + 真实 leaderboard/settings；不 mock 内部函数。
 * fix2（P2-04）补充：重定向键写失败读回（failed 键 mem 优先）、成功/remove/外部清空不复活旧值、isDegraded 透传不变。
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const storageModule = require('../src/storage.js');
const { createLeaderboard } = require('../src/core/leaderboard.js');
const { createSettings } = require('../src/core/settings.js');
const Config = require('../src/core/config.js');
const { createFakeStorage } = require('./helpers/fake-storage.js');

const { createStorage, createKeyRedirectStorage } = storageModule;
const FIXED_ISO = '2026-11-09T12:00:00.000Z';
const CLASSIC = 'mm.v1.leaderboard';
const ASSOC = 'mm.v1.leaderboard.assoc';
const SETTINGS = 'mm.v1.settings';
const DEX = 'mm.v1.dex';
const ASSOC_MAP = { 'mm.v1.leaderboard': 'mm.v1.leaderboard.assoc' };
const NULL_MAP = { 'mm.v1.leaderboard': null };

/** fake storage + isDegraded（base 契约：getItem/setItem/removeItem/isDegraded） */
function makeBase(options) {
  const opts = options || {};
  const base = createFakeStorage(opts);
  base.isDegraded = function () { return !!opts.degraded; };
  return base;
}

/** 可切换故障/外部操作的 base：模拟配额耗尽与恢复、外部写入/清空、读/删抛错（fix2 P2-04） */
function makeToggleBase(options) {
  const opts = options || {};
  const fs = createFakeStorage({ initial: opts.initial });
  let failSet = !!opts.failSet;
  let failGet = !!opts.failGet;
  let failRemove = !!opts.failRemove;
  let degraded = !!opts.degraded;
  return {
    data: fs.data,
    calls: fs.calls,
    getItem: function (k) { if (failGet) throw new Error('SecurityError: storage disabled'); return fs.getItem(k); },
    setItem: function (k, v) { if (failSet) throw new Error('QuotaExceededError: full'); fs.setItem(k, v); },
    removeItem: function (k) { if (failRemove) throw new Error('SecurityError: storage disabled'); fs.removeItem(k); },
    isDegraded: function () { return degraded; },
    raw: function (k) { return fs.raw(k); },
    setRaw: function (k, v) { fs.setRaw(k, v); },              // 外部写入（另一标签页）
    externalRemove: function (k) { fs.data.delete(k); },        // 外部清空（绕过 failRemove）
    setFailSet: function (v) { failSet = !!v; },
    setFailGet: function (v) { failGet = !!v; },
    setFailRemove: function (v) { failRemove = !!v; },
    setDegraded: function (v) { degraded = !!v; },
  };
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

function entry(over) {
  return Object.assign({ score: 1000, moves: 10, timeMs: 50000, stars: 3, completedAt: FIXED_ISO }, over || {});
}

test('M3-04 storage.js UMD：Node require 导出 createStorage 与 createKeyRedirectStorage；Node 无 localStorage 时 createStorage 降级内存可用', function () {
  assert.equal(typeof createStorage, 'function', 'storage.js 必须导出 createStorage（UMD）');
  assert.equal(typeof createKeyRedirectStorage, 'function', 'storage.js 必须导出 createKeyRedirectStorage（UMD）');

  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'storage.js'), 'utf8');
  assert.ok(src.includes('module.exports'), 'storage.js 必须含 UMD Node 导出');
  assert.ok(/MM\.Platform\.Storage\s*=/.test(src), 'storage.js 必须保留浏览器 MM.Platform.Storage 导出');

  const s = createStorage();
  assert.equal(typeof s.getItem, 'function');
  assert.equal(typeof s.setItem, 'function');
  assert.equal(typeof s.removeItem, 'function');
  assert.equal(typeof s.isDegraded, 'function');
  assert.equal(s.isDegraded(), true, 'Node 无 localStorage 应降级');
  assert.equal(s.getItem('mm.test.k'), null);
  s.setItem('mm.test.k', 'v');
  assert.equal(s.getItem('mm.test.k'), 'v');
  s.removeItem('mm.test.k');
  assert.equal(s.getItem('mm.test.k'), null);
});

test('M3-04 精确映射：mm.v1.leaderboard→mm.v1.leaderboard.assoc；set/get/remove 委托；settings/dex/未知键透传原键', function () {
  const base = makeBase({ initial: { [CLASSIC]: classicBoardRaw() } });
  const wrapper = createKeyRedirectStorage(base, ASSOC_MAP);

  // 写 leaderboard → 落 assoc 键，经典键逐字节不变
  wrapper.setItem(CLASSIC, '{"assoc":1}');
  assert.equal(base.raw(ASSOC), '{"assoc":1}', 'mm.v1.leaderboard 必须重定向写入 assoc 键');
  assert.equal(base.raw(CLASSIC), classicBoardRaw(), '经典 mm.v1.leaderboard 不得被写入');
  // 读 leaderboard → 读 assoc 键（经典旧榜不通过 assoc 实例暴露）
  assert.equal(wrapper.getItem(CLASSIC), '{"assoc":1}');
  // remove → 删 assoc 键，经典键不变
  wrapper.removeItem(CLASSIC);
  assert.equal(base.raw(ASSOC), null, 'remove 必须作用于 assoc 键');
  assert.equal(base.raw(CLASSIC), classicBoardRaw(), 'remove 不得触碰经典键');

  // 非映射键原样透传
  wrapper.setItem(SETTINGS, '{"version":1,"muted":true,"difficulty":"hard"}');
  assert.equal(base.raw(SETTINGS), '{"version":1,"muted":true,"difficulty":"hard"}', 'settings 必须共享原键');
  wrapper.setItem(DEX, '{"version":1,"discovered":{}}');
  assert.equal(base.raw(DEX), '{"version":1,"discovered":{}}', 'dex 键必须透传');
  wrapper.setItem('mm.v1.other', '{"x":1}');
  assert.equal(base.raw('mm.v1.other'), '{"x":1}', '未知键必须透传');
  wrapper.setItem('mm.unknown.key', 'u');
  assert.equal(base.raw('mm.unknown.key'), 'u', '未知键必须透传');
  assert.equal(wrapper.getItem(SETTINGS), base.raw(SETTINGS));
  assert.equal(wrapper.getItem('mm.unknown.key'), 'u');
});

test('M3-04 映射目标 null（会话内存）：写/读/删仅会话内存、不落盘；新 wrapper 读不到；透传键仍落盘', function () {
  const base = makeBase();
  const wrapper = createKeyRedirectStorage(base, NULL_MAP);

  wrapper.setItem(CLASSIC, '{"mem":1}');
  assert.equal(base.raw(CLASSIC), null, 'null 映射不得写入经典键');
  assert.equal(base.data.size, 0, 'null 映射不得产生任何落盘键');
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":1}', '同一 wrapper 内可读会话内存');
  wrapper.removeItem(CLASSIC);
  assert.equal(wrapper.getItem(CLASSIC), null);
  wrapper.setItem(CLASSIC, '{"mem":2}');

  const wrapper2 = createKeyRedirectStorage(base, NULL_MAP);
  assert.equal(wrapper2.getItem(CLASSIC), null, '新 wrapper 实例读不到上一实例的会话内存');

  // 非映射键仍透传落盘
  wrapper.setItem(SETTINGS, '{"version":1,"muted":false,"difficulty":"easy"}');
  assert.equal(base.raw(SETTINGS), '{"version":1,"muted":false,"difficulty":"easy"}');
  wrapper.removeItem(SETTINGS);
  assert.equal(base.raw(SETTINGS), null);
});

test('M3-04 isDegraded 透传 base（false/true）；classic 不包装 = base 原样', function () {
  const baseOk = makeBase({ degraded: false });
  const baseBad = makeBase({ degraded: true });
  assert.equal(createKeyRedirectStorage(baseOk, ASSOC_MAP).isDegraded(), false, 'isDegraded(false) 必须透传');
  assert.equal(createKeyRedirectStorage(baseBad, ASSOC_MAP).isDegraded(), true, 'isDegraded(true) 必须透传');
  assert.equal(createKeyRedirectStorage(baseBad, NULL_MAP).isDegraded(), true);

  // classic 不包装：直接使用 base，读写原键
  baseOk.setItem(CLASSIC, '{"classic":1}');
  assert.equal(baseOk.getItem(CLASSIC), '{"classic":1}');
  assert.equal(baseOk.raw(ASSOC), null);
});

test('M3-04 assoc 榜隔离：经重定向 + createLeaderboard 只写 assoc 键；经典键与 settings 逐字节不变；settings 共享', function () {
  const classicRaw = classicBoardRaw();
  const settingsRaw = JSON.stringify({ version: 1, muted: false, difficulty: 'hard' });
  const base = makeBase({ initial: { [CLASSIC]: classicRaw, [SETTINGS]: settingsRaw } });
  const wrapper = createKeyRedirectStorage(base, ASSOC_MAP);
  const lb = createLeaderboard({ storage: wrapper });

  const result = lb.add('easy', entry({ score: 1200, moves: 8, timeMs: 40000 }));
  assert.equal(result.isNewRecord, true, '空 assoc 榜 1200 分应为新纪录');
  assert.equal(lb.list('easy').length, 1);
  assert.equal(lb.best('easy'), 1200);
  assert.equal(base.raw(CLASSIC), classicRaw, '经典榜必须逐字节不变');
  assert.equal(base.raw(SETTINGS), settingsRaw, 'settings 不得被 assoc 榜写入');
  const assocRaw = JSON.parse(base.raw(ASSOC));
  assert.equal(assocRaw.version, 1);
  assert.equal(assocRaw.boards.easy.length, 1);
  assert.equal(assocRaw.boards.easy[0].score, 1200);
  for (const a of ['normal', 'hard', 'challenge']) assert.deepEqual(assocRaw.boards[a], [], 'assoc 其他难度应为空');

  // settings 共享同一原键
  const settings = createSettings({ storage: wrapper });
  settings.setMuted(true);
  assert.equal(JSON.parse(base.raw(SETTINGS)).muted, true, 'settings 必须写共享原键');
  assert.equal(base.raw(CLASSIC), classicRaw, 'settings 写入不得影响经典榜');

  // 经典实例（直接 base）不受 assoc 写入影响
  const classicLb = createLeaderboard({ storage: base });
  assert.equal(classicLb.best('easy'), 1300, '经典榜仍为预置 1300');
  assert.equal(classicLb.list('easy').length, 1);
});

test('M3-04/REG-04 assoc 榜语义：Top5/排序/最佳分/清空只清 assoc（经典键不变）；损坏 assoc 回退空、不影响经典；写抛异常内存降级不抛', function () {
  const classicRaw = classicBoardRaw();
  const base = makeBase({ initial: { [CLASSIC]: classicRaw } });
  const wrapper = createKeyRedirectStorage(base, ASSOC_MAP);
  const lb = createLeaderboard({ storage: wrapper });

  for (const score of [800, 1500, 1100, 900, 1300, 700]) {
    lb.add('easy', entry({ score: score, moves: 20 - Math.floor(score / 100), timeMs: 100000 - score }));
  }
  const list = lb.list('easy');
  assert.equal(list.length, 5, 'assoc 榜保留 Top5');
  assert.deepEqual(list.map(function (r) { return r.score; }), [1500, 1300, 1100, 900, 800], 'assoc 榜排序与经典一致');
  assert.equal(lb.best('easy'), 1500);
  assert.equal(base.raw(CLASSIC), classicRaw, '多次 assoc 写入后经典键仍逐字节不变');

  lb.clear('easy');
  const afterClear = JSON.parse(base.raw(ASSOC));
  assert.deepEqual(afterClear.boards.easy, [], '清空只清 assoc 当前难度');
  assert.equal(lb.list('easy').length, 0);
  assert.equal(lb.best('easy'), 0);
  assert.equal(base.raw(CLASSIC), classicRaw, '清空 assoc 不得影响经典键');

  // 损坏 assoc / version 不符 → 回退空榜；经典键不变
  for (const corrupt of ['{"version":1,"boards":', JSON.stringify({ version: 2, boards: { easy: [], normal: [], hard: [], challenge: [] } }), 'null']) {
    const base2 = makeBase({ initial: { [CLASSIC]: classicRaw, [ASSOC]: corrupt } });
    const lb2 = createLeaderboard({ storage: createKeyRedirectStorage(base2, ASSOC_MAP) });
    assert.deepEqual(lb2.list('easy'), [], '损坏 assoc 应回退空榜');
    assert.equal(lb2.best('easy'), 0);
    assert.equal(base2.raw(CLASSIC), classicRaw, '损坏 assoc 不得拖垮经典键');
    lb2.add('easy', entry({ score: 600 }));
    assert.equal(lb2.list('easy').length, 1, '损坏回退后仍可写入');
  }

  // 写抛异常：不抛、内存可见、经典键不变
  const base3 = makeBase({ throwOnSet: true, initial: { [CLASSIC]: classicRaw } });
  const lb3 = createLeaderboard({ storage: createKeyRedirectStorage(base3, ASSOC_MAP) });
  assert.doesNotThrow(function () { lb3.add('easy', entry({ score: 1000 })); });
  assert.equal(lb3.list('easy').length, 1, '写失败时 assoc 榜内存可见');
  assert.equal(base3.raw(CLASSIC), classicRaw, '写失败不得影响经典键');
});

test('M3-04 映射 null 的榜（会话内存）：经 createLeaderboard 写入仅内存、不落盘、无任何新键；新实例为空', function () {
  const base = makeBase({ initial: { [CLASSIC]: classicBoardRaw() } });
  const wrapper = createKeyRedirectStorage(base, NULL_MAP);
  const lb = createLeaderboard({ storage: wrapper });
  assert.doesNotThrow(function () { lb.add('normal', entry({ score: 1400 })); });
  assert.equal(lb.list('normal').length, 1, '会话内存榜可见');
  assert.equal(lb.best('normal'), 1400);
  assert.equal(base.raw(ASSOC), null, '不应写 assoc 键');
  assert.equal(base.raw(CLASSIC), classicBoardRaw(), '不应写经典键');
  assert.deepEqual(Array.from(base.data.keys()), [CLASSIC], '除预置经典键外不得产生任何新落盘键');
  lb.clear('normal');
  assert.equal(lb.list('normal').length, 0, '清空只作用于内存榜');

  // 新实例（同 base）为空
  const lb2 = createLeaderboard({ storage: createKeyRedirectStorage(base, NULL_MAP) });
  assert.deepEqual(lb2.list('normal'), [], '新实例内存榜应为空');
  assert.equal(lb2.best('normal'), 0);
});

test('M3-04/TH-10 键约束：STORAGE_KEYS 仍恰两键；无 mm.v1.dino.*；新键不进 config；assoc 键由 main 重定向装配', function () {
  assert.deepEqual(Config.CONSTANTS.STORAGE_KEYS, {
    leaderboard: 'mm.v1.leaderboard',
    settings: 'mm.v1.settings',
  }, 'CONSTANTS.STORAGE_KEYS 必须保持恰两键');

  const root = path.resolve(__dirname, '..');
  const srcDir = path.join(root, 'src');
  const files = [path.join(root, 'index.html')];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(full);
    }
  })(srcDir);
  const joined = files.map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');
  assert.equal(joined.includes('mm.v1.dino.'), false, '全仓不得出现 mm.v1.dino.* 键体系');

  const configText = fs.readFileSync(path.join(srcDir, 'core', 'config.js'), 'utf8');
  for (const key of [DEX, ASSOC]) {
    assert.equal(configText.includes(key), false, '新键不得写进 config.js: ' + key);
  }
  const storageSrc = fs.readFileSync(path.join(srcDir, 'storage.js'), 'utf8');
  assert.ok(storageSrc.includes('createKeyRedirectStorage'), 'storage.js 必须实现 createKeyRedirectStorage');
  // 新键常量归属：dex.js 定义 mm.v1.dex；assoc 键由 main 装配（shim 映射）；M8 未交付 → 无 daily 键/模块
  const dexSrc = fs.readFileSync(path.join(srcDir, 'core', 'dex.js'), 'utf8');
  assert.ok(dexSrc.includes(DEX), 'dex.js 必须定义 mm.v1.dex');
  const indexSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(indexSrc.includes('src/storage.js'), 'index.html 必须加载 storage.js');
});


test('M3-04 重定向写失败读回：setItem 抛错后 getItem 读回 mem（不返回 null，即使 base 为 null/旧值）；写恢复成功清 failed/mem；getItem 抛错回退 mem；isDegraded 透传不变', function () {
  const base = makeToggleBase({ failSet: true, initial: { [CLASSIC]: classicBoardRaw() } });
  const wrapper = createKeyRedirectStorage(base, ASSOC_MAP);

  // ① 写失败 → mem 读回，不返回 null
  wrapper.setItem(CLASSIC, '{"mem":1}');
  assert.equal(base.raw(ASSOC), null, '写失败不落盘（assoc 键未写）');
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":1}', 'setItem 抛错后 getItem 必须读回刚写入的 mem 值（不返回 null）');
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":1}', '重复读回稳定');

  // 写失败键 mem 优先：即使 base 有旧 assoc 值也不被覆盖
  base.setRaw(ASSOC, '{"stale":0}');
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":1}', '写失败键读回以 mem 为准（不被 base 旧值覆盖）');

  // ② 写恢复成功 → 清 failed/mem，以 base 为准；外部写入/清空可见（不复活旧 mem）
  base.setFailSet(false);
  wrapper.setItem(CLASSIC, '{"real":2}');
  assert.equal(base.raw(ASSOC), '{"real":2}', '恢复后成功落盘');
  assert.equal(wrapper.getItem(CLASSIC), '{"real":2}', '写成功后读 base 新值');
  base.setRaw(ASSOC, '{"external":3}');
  assert.equal(wrapper.getItem(CLASSIC), '{"external":3}', '写成功后外部写入可见（不复活 mem）');
  base.externalRemove(ASSOC);
  assert.equal(wrapper.getItem(CLASSIC), null, '写成功后外部清空可见（不复活 mem）');

  // ③ base.getItem 抛错：failed 键回退 mem；无 mem 键 → null 不抛
  base.setFailSet(true);
  wrapper.setItem(CLASSIC, '{"mem":4}');
  base.setFailGet(true);
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":4}', 'base.getItem 抛错回退 mem');
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":4}', 'failed 键后续读仍 mem');
  assert.equal(wrapper.getItem(SETTINGS), null, 'base.getItem 抛错且无 mem → null 不抛');

  // ④ isDegraded 透传不变（写失败/读抛错不影响）
  assert.equal(wrapper.isDegraded(), false, 'isDegraded 透传 base=false');
  base.setDegraded(true);
  assert.equal(wrapper.isDegraded(), true, 'isDegraded 透传 base=true');
  // base 不可用（缺 getItem/setItem/removeItem）→ 视为降级 true；仅缺 isDegraded 方法 → 视为未降级 false（透传约定：base 提供 isDegraded）
  assert.equal(createKeyRedirectStorage(null, ASSOC_MAP).isDegraded(), true, 'base=null（不可用）→ true');
  assert.equal(createKeyRedirectStorage({}, ASSOC_MAP).isDegraded(), true, 'base 缺存储方法（不可用）→ true');
  const noIsDegraded = makeToggleBase();
  delete noIsDegraded.isDegraded;
  assert.equal(createKeyRedirectStorage(noIsDegraded, ASSOC_MAP).isDegraded(), false, 'base 缺 isDegraded 方法 → false（不误报降级）');
  assert.equal(createKeyRedirectStorage(makeToggleBase({ degraded: true }), ASSOC_MAP).isDegraded(), true);
});

test('M3-04 重定向生命周期：setItem 成功/removeItem/外部写入/外部清空不复活旧值；写失败后 removeItem 读回 null；base.remove 抛错读回 null；未命中键透传', function () {
  const base = makeToggleBase();
  const wrapper = createKeyRedirectStorage(base, ASSOC_MAP);

  // A. 写成功 → 外部写入/清空可见，不复活旧值
  wrapper.setItem(CLASSIC, '{"v":1}');
  assert.equal(base.raw(ASSOC), '{"v":1}');
  base.setRaw(ASSOC, '{"v":2}');
  assert.equal(wrapper.getItem(CLASSIC), '{"v":2}', '外部写入可见（不返回旧值）');
  base.externalRemove(ASSOC);
  assert.equal(wrapper.getItem(CLASSIC), null, '外部清空后不复活过期值');
  assert.equal(base.raw(ASSOC), null);

  // B. removeItem 清 base+mem；写失败后 removeItem → 读回 null（不复活 mem）
  wrapper.setItem(CLASSIC, '{"v":3}');
  wrapper.removeItem(CLASSIC);
  assert.equal(base.raw(ASSOC), null);
  assert.equal(wrapper.getItem(CLASSIC), null);
  base.setFailSet(true);
  wrapper.setItem(CLASSIC, '{"mem":4}');
  assert.equal(wrapper.getItem(CLASSIC), '{"mem":4}', '写失败后 mem 可见');
  wrapper.removeItem(CLASSIC);
  assert.equal(wrapper.getItem(CLASSIC), null, '写失败后 removeItem 必须清 mem → 读回 null（不复活）');
  assert.equal(base.raw(ASSOC), null, '写失败后 removeItem 也不产生 base 写入');

  // C. base.removeItem 抛错：不抛；内存已清且标记 failed → 读回 null（不返回 base 旧值/不复活）
  base.setFailSet(false);
  wrapper.setItem(CLASSIC, '{"v":5}');
  assert.equal(base.raw(ASSOC), '{"v":5}');
  base.setFailRemove(true);
  assert.doesNotThrow(function () { wrapper.removeItem(CLASSIC); }, 'base.removeItem 抛错时 removeItem 不得抛');
  assert.equal(wrapper.getItem(CLASSIC), null, 'base.remove 抛错时读回 null，不复活旧值');
  base.setFailRemove(false);
  // 恢复：再次成功写入 → 正常读 base 新值
  wrapper.setItem(CLASSIC, '{"v":6}');
  assert.equal(wrapper.getItem(CLASSIC), '{"v":6}', 'remove 失败标记后成功写入恢复');
  assert.equal(base.raw(ASSOC), '{"v":6}');

  // D. 未命中键仍直通 base（写/读/删）
  wrapper.setItem(SETTINGS, '{"muted":true}');
  assert.equal(base.raw(SETTINGS), '{"muted":true}', 'settings 透传原键');
  assert.equal(wrapper.getItem(SETTINGS), '{"muted":true}');
  wrapper.removeItem(SETTINGS);
  assert.equal(base.raw(SETTINGS), null);
  assert.equal(wrapper.getItem(SETTINGS), null);
});
