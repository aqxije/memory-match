'use strict';

/**
 * 面目录与内容不变量：SYM-01/02/04/07/08、M1-02、M3-08、TH-04
 * 权威：docs/spec/SPEC-dino.md §2.1–§2.3、§4；docs/arch/dino-design.md §3.1
 * 约束：纯逻辑（Node 无 DOM）；只读 catalog/config，不 mock 内部函数。
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const Catalog = require('../src/core/catalog.js');
const Config = require('../src/core/config.js');

const { SPECIES, FACES, CLASSIC_SYMBOLS, RELATION_PAIRS, getFace, getSpecies, speciesIdsForCards } = Catalog;

// SPEC §2.1 冻结内容（顺序=图鉴顺序）
const SPECIES_SPEC = [
  { id: 'trex', name: '霸王龙', symbolId: 'dino-trex', color: '砖红', diet: '食肉', era: '白垩纪晚期', fact: '前爪只有两根手指，牙齿却很大' },
  { id: 'triceratops', name: '三角龙', symbolId: 'dino-triceratops', color: '橙黄', diet: '食草', era: '白垩纪晚期', fact: '头上的大盾牌像一把大扇子' },
  { id: 'stego', name: '剑龙', symbolId: 'dino-stego', color: '草绿', diet: '食草', era: '侏罗纪晚期', fact: '尾巴上的尖刺是它的防身武器' },
  { id: 'brachio', name: '腕龙', symbolId: 'dino-brachio', color: '天蓝', diet: '食草', era: '侏罗纪晚期', fact: '脖子很长，能吃到高高的树叶' },
  { id: 'ankylo', name: '甲龙', symbolId: 'dino-ankylo', color: '土黄', diet: '食草', era: '白垩纪晚期', fact: '尾巴像一把大锤子，背上披着铠甲' },
  { id: 'para', name: '副栉龙', symbolId: 'dino-para', color: '紫罗兰', diet: '食草', era: '白垩纪晚期', fact: '头上的长管像小号角，会「吹」出声音' },
  { id: 'raptor', name: '迅猛龙', symbolId: 'dino-raptor', color: '青绿', diet: '食肉', era: '白垩纪晚期', fact: '它其实和火鸡差不多大，身上长着羽毛' },
  { id: 'pachy', name: '肿头龙', symbolId: 'dino-pachy', color: '玫红', diet: '杂食', era: '白垩纪晚期', fact: '头顶鼓鼓的，像戴了一顶安全帽' },
  { id: 'maiasaura', name: '慈母龙', symbolId: 'dino-maiasaura', color: '珊瑚粉', diet: '食草', era: '白垩纪晚期', fact: '会照顾恐龙宝宝，是负责的好妈妈' },
  { id: 'oviraptor', name: '窃蛋龙', symbolId: 'dino-oviraptor', color: '孔雀蓝', diet: '杂食', era: '白垩纪晚期', fact: '名字的意思是「偷蛋贼」，其实它在孵自己的蛋' },
  { id: 'spino', name: '棘龙', symbolId: 'dino-spino', color: '墨绿', diet: '食肉', era: '白垩纪', fact: '背上的大帆像船帆，最爱吃鱼' },
  { id: 'allo', name: '异特龙', symbolId: 'dino-allo', color: '橄榄绿', diet: '食肉', era: '侏罗纪晚期', fact: '侏罗纪的厉害猎手，眼睛上方有小角' },
  { id: 'theri', name: '镰刀龙', symbolId: 'dino-theri', color: '浅紫', diet: '食草', era: '白垩纪晚期', fact: '三根长爪子像三把大镰刀' },
  { id: 'diplo', name: '梁龙', symbolId: 'dino-diplo', color: '灰蓝', diet: '食草', era: '侏罗纪晚期', fact: '尾巴又长又细，像一条长鞭子' },
  { id: 'iguanodon', name: '禽龙', symbolId: 'dino-iguanodon', color: '薄荷绿', diet: '食草', era: '白垩纪早期', fact: '大拇指上有一根小尖刺' },
  { id: 'plateo', name: '板龙', symbolId: 'dino-plateo', color: '芥末黄', diet: '食草', era: '三叠纪晚期', fact: '很早就出现的恐龙，能站起来吃树叶' },
  { id: 'dilo', name: '双脊龙', symbolId: 'dino-dilo', color: '紫红', diet: '食肉', era: '侏罗纪早期', fact: '头顶有两条高高的冠' },
  { id: 'cerato', name: '角鼻龙', symbolId: 'dino-cerato', color: '铁灰', diet: '食肉', era: '侏罗纪晚期', fact: '鼻子上长着一个小角' },
];

// SPEC §2.2 环境面（顺序即 CLASSIC_SYMBOLS 后 6 位）
const ENV_SPEC = [
  { id: 'egg', name: '恐龙蛋', emoji: '🥚', speciesId: 'oviraptor' },
  { id: 'palm', name: '棕榈树', emoji: '🌴', speciesId: 'brachio' },
  { id: 'leaf', name: '叶子', emoji: '🌿', speciesId: 'stego' },
  { id: 'fish', name: '小鱼', emoji: '🐟', speciesId: 'spino' },
  { id: 'meat', name: '肉排', emoji: '🥩', speciesId: 'trex' },
  { id: 'bone', name: '骨头', emoji: '🦴', speciesId: 'allo' },
];

// SPEC §2.2 新增关联面（classic:false）
const REL_SPEC = [
  { id: 'flower', name: '小花', emoji: '🌸', speciesId: 'triceratops' },
  { id: 'shield', name: '盾牌', emoji: '🛡️', speciesId: 'ankylo' },
  { id: 'track', name: '脚印', emoji: '🐾', speciesId: 'raptor' },
  { id: 'grass', name: '草穗', emoji: '🌾', speciesId: 'theri' },
];

// SPEC §2.3 10 对（顺序冻结）
const PAIRS_SPEC = [
  { speciesId: 'trex', faceIds: ['trex', 'meat'] },
  { speciesId: 'triceratops', faceIds: ['triceratops', 'flower'] },
  { speciesId: 'stego', faceIds: ['stego', 'leaf'] },
  { speciesId: 'brachio', faceIds: ['brachio', 'palm'] },
  { speciesId: 'ankylo', faceIds: ['ankylo', 'shield'] },
  { speciesId: 'raptor', faceIds: ['raptor', 'track'] },
  { speciesId: 'oviraptor', faceIds: ['oviraptor', 'egg'] },
  { speciesId: 'spino', faceIds: ['spino', 'fish'] },
  { speciesId: 'allo', faceIds: ['allo', 'bone'] },
  { speciesId: 'theri', faceIds: ['theri', 'grass'] },
];

const OLD_SYMBOL_NAMES = ['苹果', '香蕉', '葡萄', '草莓', '橘子', '西瓜', '胡萝卜', '玉米', '小狗', '小猫', '小兔', '熊猫', '狐狸', '青蛙', '猴子', '狮子', '星星', '月亮', '太阳', '彩虹', '气球', '礼物', '汽车'];
const OLD_SYMBOL_EMOJIS = ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉', '🥕', '🌽', '🐶', '🐱', '🐰', '🐼', '🦊', '🐸', '🐵', '🦁', '⭐', '🌙', '☀️', '🌈', '🎈', '🎁', '🚗'];
const OLD_SYMBOL_IDS = ['apple', 'banana', 'grape', 'strawberry', 'orange', 'watermelon', 'carrot', 'corn', 'dog', 'cat', 'rabbit', 'panda', 'fox', 'frog', 'monkey', 'lion', 'star', 'moon', 'sun', 'rainbow', 'balloon', 'gift', 'car'];

function speciesIdSet() {
  return new Set(SPECIES_SPEC.map(function (s) { return s.id; }));
}

test('SYM-01 18 物种与 SPEC §2.1 完全一致：id/中文名/symbolId/食性/年代/趣闻与冻结顺序', function () {
  assert.equal(SPECIES.length, 18, 'SPECIES 必须为 18 条');
  assert.deepEqual(SPECIES.map(function (s) { return s.id; }), SPECIES_SPEC.map(function (s) { return s.id; }), '顺序=SPEC 图鉴顺序');
  SPECIES.forEach(function (sp, i) {
    const expected = SPECIES_SPEC[i];
    assert.equal(sp.id, expected.id);
    assert.equal(sp.name, expected.name, sp.id + '.name');
    assert.equal(sp.symbolId, expected.symbolId, sp.id + '.symbolId');
    assert.equal(sp.diet, expected.diet, sp.id + '.diet');
    assert.equal(sp.era, expected.era, sp.id + '.era');
    assert.equal(sp.fact, expected.fact, sp.id + '.fact');
  });
});

test('SYM-01 物种字段合法：id 唯一小写、symbolId=dino-<id>、名称 2–4 字、食性/年代/主色/趣闻非空且趣闻≤30 字', function () {
  const ids = new Set();
  const names = new Set();
  const allowedDiets = new Set(['食草', '食肉', '杂食']);
  for (const sp of SPECIES) {
    assert.match(sp.id, /^[a-z]+$/, sp.id + ' 必须为英文小写');
    assert.equal(ids.has(sp.id), false, '物种 id 重复: ' + sp.id);
    ids.add(sp.id);
    assert.equal(sp.symbolId, 'dino-' + sp.id, sp.id + '.symbolId 必须为 dino-<id>');
    assert.equal(names.has(sp.name), false, '物种中文名重复: ' + sp.name);
    names.add(sp.name);
    assert.ok(sp.name.length >= 2 && sp.name.length <= 4, sp.name + ' 名称长度应为 2–4 字');
    assert.ok(allowedDiets.has(sp.diet), sp.id + ' 食性非法: ' + sp.diet);
    assert.match(sp.era, /^(白垩纪|侏罗纪|三叠纪)(早期|晚期)?$/, sp.id + ' 年代格式');
    assert.ok(typeof sp.color === 'string' && sp.color.length > 0, sp.id + ' 缺少主色锚点');
    assert.ok(typeof sp.fact === 'string' && sp.fact.length > 0, sp.id + ' 缺少趣闻');
    assert.ok(sp.fact.length <= 30, sp.id + ' 趣闻超过 30 字: ' + sp.fact.length);
  }
});

test('SYM-01 事实红线：18 只均为真恐龙（无翼龙/蛇颈龙/鱼龙/沧龙）、无电影桥段词', function () {
  const allText = SPECIES.map(function (s) { return [s.name, s.fact].join(' '); }).join(' ');
  for (const forbidden of ['翼龙', '蛇颈龙', '鱼龙', '沧龙', '猛犸', '剑齿虎']) {
    assert.equal(allText.includes(forbidden), false, '不得出现非恐龙/史前动物: ' + forbidden);
  }
  for (const cliche of ['喷毒', '大颈伞', '开门', '追车', '打霸王龙']) {
    assert.equal(allText.includes(cliche), false, '不得出现电影桥段: ' + cliche);
  }
});

test('SYM-08 旧符号/旧主题词无残留：旧 24 符号（除复用的 fish）不在池/FACES，无旧品牌/旧水果动物词', function () {
  // 旧 fish（🐟 小鱼）按 SPEC §2.2 复用为环境面，不视为残留
  for (const oldId of OLD_SYMBOL_IDS) {
    if (oldId === 'fish') continue;
    assert.equal(Object.prototype.hasOwnProperty.call(FACES, oldId), false, '旧符号 id 残留: ' + oldId);
    assert.equal(CLASSIC_SYMBOLS.some(function (s) { return s.id === oldId; }), false, '旧符号仍在经典池: ' + oldId);
  }
  const catalogText = JSON.stringify({ species: SPECIES, faces: FACES, pairs: RELATION_PAIRS });
  for (const word of ['记忆翻牌', '水果'].concat(OLD_SYMBOL_NAMES)) {
    assert.equal(catalogText.includes(word), false, 'catalog 残留旧主题词/旧符号名: ' + word);
  }
  for (const emoji of OLD_SYMBOL_EMOJIS) {
    assert.equal(catalogText.includes(emoji), false, 'catalog 残留旧符号 emoji: ' + emoji);
  }
});

test('SYM-02 FACES=28：18 恐龙面 + 6 环境面 + 4 关联面；face id 全局唯一；字段完整、classic 标志正确', function () {
  assert.equal(typeof FACES, 'object');
  assert.equal(Object.keys(FACES).length, 28, 'FACES 必须为 28 个');
  const speciesIds = speciesIdSet();
  const ids = new Set();
  for (const key of Object.keys(FACES)) {
    const face = FACES[key];
    assert.equal(face.id, key, 'face.id 必须等于键: ' + key);
    assert.equal(ids.has(face.id), false, 'face id 重复: ' + face.id);
    ids.add(face.id);
    assert.ok(typeof face.name === 'string' && face.name.length > 0, face.id + ' 缺少 name');
    assert.ok(speciesIds.has(face.speciesId), face.id + ' 的 speciesId 非法: ' + face.speciesId);
    assert.equal(typeof face.glyph, 'object', face.id + ' 缺少 glyph');
    assert.ok(face.glyph !== null);
    if (face.glyph.kind === 'svg') {
      assert.ok(typeof face.glyph.ref === 'string' && face.glyph.ref.length > 0, face.id + ' svg ref 非空');
    } else {
      assert.equal(face.glyph.kind, 'emoji', face.id + ' glyph.kind 必须为 svg/emoji');
      assert.ok(typeof face.glyph.text === 'string' && face.glyph.text.length > 0, face.id + ' emoji text 非空');
    }
    assert.equal(typeof face.classic, 'boolean', face.id + '.classic 必须为布尔');
  }
  const dinoFaces = Object.keys(FACES).filter(function (id) { return FACES[id].glyph.kind === 'svg'; });
  const envFaces = ENV_SPEC.map(function (e) { return e.id; });
  const relFaces = REL_SPEC.map(function (r) { return r.id; });
  assert.equal(dinoFaces.length, 18, '恐龙面必须 18 个（svg）');
  assert.equal(envFaces.length, 6);
  assert.equal(relFaces.length, 4);
  for (const e of ENV_SPEC) assert.equal(FACES[e.id].classic, true, '环境面必须 classic:true: ' + e.id);
  for (const r of REL_SPEC) assert.equal(FACES[r.id].classic, false, '新增关联面必须 classic:false: ' + r.id);
});

test('SYM-02 恐龙面与 18 物种一一对应：id=speciesId、svg ref=symbolId、classic:true', function () {
  for (const sp of SPECIES_SPEC) {
    const face = FACES[sp.id];
    assert.ok(face, '缺少恐龙面: ' + sp.id);
    assert.equal(face.name, sp.name);
    assert.equal(face.speciesId, sp.id);
    assert.equal(face.classic, true);
    assert.deepEqual(face.glyph, { kind: 'svg', ref: sp.symbolId });
  }
});

test('SYM-02 6 环境面归属与 emoji：egg🥚→oviraptor、palm🌴→brachio、leaf🌿→stego、fish🐟→spino、meat🥩→trex、bone🦴→allo', function () {
  for (const e of ENV_SPEC) {
    const face = FACES[e.id];
    assert.ok(face, '缺少环境面: ' + e.id);
    assert.equal(face.name, e.name);
    assert.equal(face.speciesId, e.speciesId);
    assert.equal(face.classic, true);
    assert.deepEqual(face.glyph, { kind: 'emoji', text: e.emoji });
  }
});

test('SYM-02 4 新增关联面归属与 emoji：flower🌸→triceratops、shield🛡️→ankylo、track🐾→raptor、grass🌾→theri（classic:false）', function () {
  for (const r of REL_SPEC) {
    const face = FACES[r.id];
    assert.ok(face, '缺少关联面: ' + r.id);
    assert.equal(face.name, r.name);
    assert.equal(face.speciesId, r.speciesId);
    assert.equal(face.classic, false);
    assert.deepEqual(face.glyph, { kind: 'emoji', text: r.emoji });
  }
});

test('SYM-02 CLASSIC_SYMBOLS=24=18 恐龙+6 环境（SPEC 顺序）；Config.SYMBOLS 同源（同一引用）', function () {
  assert.equal(CLASSIC_SYMBOLS.length, 24, '经典池必须 24 个');
  const expectedOrder = SPECIES_SPEC.map(function (s) { return s.id; }).concat(ENV_SPEC.map(function (e) { return e.id; }));
  assert.deepEqual(CLASSIC_SYMBOLS.map(function (s) { return s.id; }), expectedOrder, '经典池顺序=18 恐龙（SPECIES 顺序）+ 6 环境');
  for (const face of CLASSIC_SYMBOLS) {
    assert.deepEqual(face, FACES[face.id], '经典池元素应与 FACES 中同一 face 一致: ' + face.id);
  }
  assert.equal(Config.SYMBOLS, CLASSIC_SYMBOLS, 'config.SYMBOLS 必须与 catalog.CLASSIC_SYMBOLS 同一引用');
  assert.equal(Config.SYMBOLS.length, 24);
});

test('SYM-04 RELATION_PAIRS=10 与 SPEC §2.3 完全一致：10 物种/10 关联面互异、6 环境+4 新增、每对两面互异且同 speciesId', function () {
  assert.equal(RELATION_PAIRS.length, 10, 'RELATION_PAIRS 必须 10 对');
  const pairIds = new Set();
  const speciesSeen = new Set();
  const partnerFaces = [];
  RELATION_PAIRS.forEach(function (pair, i) {
    const expected = PAIRS_SPEC[i];
    assert.ok(typeof pair.id === 'string' && pair.id.length > 0, 'pair.id 非空');
    assert.equal(pairIds.has(pair.id), false, 'pair.id 重复: ' + pair.id);
    pairIds.add(pair.id);
    assert.equal(pair.speciesId, expected.speciesId, '第 ' + (i + 1) + ' 对 speciesId');
    assert.deepEqual(pair.faceIds, expected.faceIds, '第 ' + (i + 1) + ' 对 faceIds 必须与 SPEC §2.3 一致');
    assert.equal(speciesSeen.has(pair.speciesId), false, '10 对物种必须互异');
    speciesSeen.add(pair.speciesId);
    const dinoFace = FACES[pair.faceIds[0]];
    const partnerFace = FACES[pair.faceIds[1]];
    assert.ok(dinoFace, '恐龙面不存在: ' + pair.faceIds[0]);
    assert.ok(partnerFace, '关联面不存在: ' + pair.faceIds[1]);
    assert.notEqual(pair.faceIds[0], pair.faceIds[1], '同对两面必须不同');
    assert.equal(dinoFace.speciesId, pair.speciesId, '恐龙面必须属于该物种');
    assert.equal(partnerFace.speciesId, pair.speciesId, '关联面必须归属同一物种');
    partnerFaces.push(pair.faceIds[1]);
  });
  assert.equal(new Set(partnerFaces).size, 10, '10 个关联面必须互异');
  const envIds = ENV_SPEC.map(function (e) { return e.id; });
  const relIds = REL_SPEC.map(function (r) { return r.id; });
  const envCount = partnerFaces.filter(function (id) { return envIds.includes(id); }).length;
  const relCount = partnerFaces.filter(function (id) { return relIds.includes(id); }).length;
  assert.equal(envCount, 6, '10 对中 6 个关联面复用环境面');
  assert.equal(relCount, 4, '10 对中 4 个关联面为新增面');
});

test('SYM-01 10 对覆盖 10 个物种；其余 8 物种本期无关联面（D4 二期范围）', function () {
  const covered = new Set(RELATION_PAIRS.map(function (p) { return p.speciesId; }));
  const expectedCovered = new Set(PAIRS_SPEC.map(function (p) { return p.speciesId; }));
  assert.deepEqual(Array.from(covered).sort(), Array.from(expectedCovered).sort());
  assert.equal(covered.size, 10);
  const uncovered = SPECIES_SPEC.map(function (s) { return s.id; }).filter(function (id) { return !covered.has(id); });
  assert.deepEqual(uncovered.sort(), ['cerato', 'diplo', 'dilo', 'iguanodon', 'maiasaura', 'pachy', 'para', 'plateo'].sort(), '未覆盖 8 物种应为 SPEC 规定集合');
});

test('SYM-07 getFace/getSpecies：已知查表正确；未知 id 返回非空兜底且不抛（E8）', function () {
  assert.equal(getFace('trex').name, '霸王龙');
  assert.deepEqual(getFace('trex').glyph, { kind: 'svg', ref: 'dino-trex' });
  assert.equal(getFace('egg').name, '恐龙蛋');
  assert.deepEqual(getFace('egg').glyph, { kind: 'emoji', text: '🥚' });
  assert.equal(getFace('flower').speciesId, 'triceratops');
  assert.equal(getSpecies('trex').name, '霸王龙');
  assert.equal(getSpecies('trex').symbolId, 'dino-trex');
  assert.equal(getSpecies('no-such-species'), null);

  const unknown = getFace('no-such-face');
  assert.equal(unknown.id, 'no-such-face');
  assert.equal(unknown.name, '未知');
  assert.equal(unknown.speciesId, null);
  assert.deepEqual(unknown.glyph, { kind: 'emoji', text: '?' });
});

test('M1-02/M3-08 speciesIdsForCards：按 cardIds 顺序去重；恐龙/环境/关联面映射物种；关联对两面→同一物种；未知 face 跳过', function () {
  const cards = [
    { id: 0, symbolId: 'trex' },
    { id: 1, symbolId: 'meat' },
    { id: 2, symbolId: 'egg' },
    { id: 3, symbolId: 'flower' },
    { id: 4, symbolId: 'no-such-face' },
    { id: 5, symbolId: 'fish' },
  ];
  assert.deepEqual(speciesIdsForCards(cards, [0, 1]), ['trex'], '关联对两面只返回一个物种（去重）');
  assert.deepEqual(speciesIdsForCards(cards, [1, 0]), ['trex'], '顺序不同仍去重为一个物种');
  assert.deepEqual(speciesIdsForCards(cards, [2]), ['oviraptor'], '环境面归属物种');
  assert.deepEqual(speciesIdsForCards(cards, [3]), ['triceratops'], '新增关联面归属物种');
  assert.deepEqual(speciesIdsForCards(cards, [5]), ['spino'], '环境面 fish→棘龙');
  assert.deepEqual(speciesIdsForCards(cards, [4]), [], '未知 face 跳过');
  assert.deepEqual(speciesIdsForCards(cards, [0, 4, 2, 3]), ['trex', 'oviraptor', 'triceratops'], '过滤未知并保持 cardIds 顺序');
  assert.deepEqual(speciesIdsForCards(cards, [0, 1, 0]), ['trex'], '重复 cardIds 去重');
  // 10 对关联配对：每对两面映射同一 speciesId（供 main 每 match 只 collect 一次）
  for (const pair of PAIRS_SPEC) {
    const pairCards = [{ id: 0, symbolId: pair.faceIds[0] }, { id: 1, symbolId: pair.faceIds[1] }];
    assert.deepEqual(speciesIdsForCards(pairCards, [0, 1]), [pair.speciesId], '关联对应只映射一个物种: ' + pair.speciesId);
  }
});
