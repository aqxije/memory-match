/* MM · 内容目录（UMD，纯数据 + 查表，无 DOM；SPEC-dino §2 冻结内容） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MM = root.MM || {};
    root.MM.Core = root.MM.Core || {};
    root.MM.Core.Catalog = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 18 物种（SPEC §2.1；顺序=图鉴顺序；color 为色系锚点，美术可在同色系微调）
  var SPECIES = [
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
    { id: 'cerato', name: '角鼻龙', symbolId: 'dino-cerato', color: '铁灰', diet: '食肉', era: '侏罗纪晚期', fact: '鼻子上长着一个小角' }
  ];

  var SPECIES_BY_ID = Object.create(null);
  SPECIES.forEach(function (s) { SPECIES_BY_ID[s.id] = s; });

  // 28 面（SPEC §2.2）：18 恐龙面 + 6 环境面（classic:true）+ 4 新增关联面（classic:false）
  var FACES = {};

  // 18 恐龙面：id === speciesId；glyph 为 SVG sprite 引用；进入经典池
  SPECIES.forEach(function (s) {
    FACES[s.id] = {
      id: s.id,
      name: s.name,
      speciesId: s.id,
      glyph: { kind: 'svg', ref: s.symbolId },
      classic: true
    };
  });

  // 6 环境面（classic:true，进经典 24 池；同时是 6 个 M3 关联面）
  var ENV_FACES = [
    { id: 'egg', name: '恐龙蛋', speciesId: 'oviraptor', text: '🥚' },
    { id: 'palm', name: '棕榈树', speciesId: 'brachio', text: '🌴' },
    { id: 'leaf', name: '叶子', speciesId: 'stego', text: '🌿' },
    { id: 'fish', name: '小鱼', speciesId: 'spino', text: '🐟' },
    { id: 'meat', name: '肉排', speciesId: 'trex', text: '🥩' },
    { id: 'bone', name: '骨头', speciesId: 'allo', text: '🦴' }
  ];
  ENV_FACES.forEach(function (f) {
    FACES[f.id] = { id: f.id, name: f.name, speciesId: f.speciesId, glyph: { kind: 'emoji', text: f.text }, classic: true };
  });

  // 4 新增关联面（classic:false，仅 M3；emoji 不画 SVG）
  var REL_FACES = [
    { id: 'flower', name: '小花', speciesId: 'triceratops', text: '🌸' },
    { id: 'shield', name: '盾牌', speciesId: 'ankylo', text: '🛡️' },
    { id: 'track', name: '脚印', speciesId: 'raptor', text: '🐾' },
    { id: 'grass', name: '草穗', speciesId: 'theri', text: '🌾' }
  ];
  REL_FACES.forEach(function (f) {
    FACES[f.id] = { id: f.id, name: f.name, speciesId: f.speciesId, glyph: { kind: 'emoji', text: f.text }, classic: false };
  });

  // 经典 24 池：18 恐龙面（SPECIES 顺序）+ 6 环境面（egg,palm,leaf,fish,meat,bone）
  var CLASSIC_SYMBOLS = SPECIES.map(function (s) { return FACES[s.id]; });
  ['egg', 'palm', 'leaf', 'fish', 'meat', 'bone'].forEach(function (id) { CLASSIC_SYMBOLS.push(FACES[id]); });

  // M3 10 对关联配对（SPEC §2.3，固定顺序）：[恐龙面, 关联面]；10 物种互异、10 关联面互异
  var RELATION_PAIRS = [
    { id: 'trex', speciesId: 'trex', faceIds: ['trex', 'meat'] },
    { id: 'triceratops', speciesId: 'triceratops', faceIds: ['triceratops', 'flower'] },
    { id: 'stego', speciesId: 'stego', faceIds: ['stego', 'leaf'] },
    { id: 'brachio', speciesId: 'brachio', faceIds: ['brachio', 'palm'] },
    { id: 'ankylo', speciesId: 'ankylo', faceIds: ['ankylo', 'shield'] },
    { id: 'raptor', speciesId: 'raptor', faceIds: ['raptor', 'track'] },
    { id: 'oviraptor', speciesId: 'oviraptor', faceIds: ['oviraptor', 'egg'] },
    { id: 'spino', speciesId: 'spino', faceIds: ['spino', 'fish'] },
    { id: 'allo', speciesId: 'allo', faceIds: ['allo', 'bone'] },
    { id: 'theri', speciesId: 'theri', faceIds: ['theri', 'grass'] }
  ];

  var UNKNOWN_FACE = { name: '未知', glyph: { kind: 'emoji', text: '?' }, speciesId: null };

  // 未知 face 兜底：非空、不抛；id 为传入值，speciesId=null（不标 classic）
  function getFace(id) {
    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(FACES, id)) { return FACES[id]; }
    return { id: id, name: UNKNOWN_FACE.name, glyph: UNKNOWN_FACE.glyph, speciesId: UNKNOWN_FACE.speciesId };
  }

  // 未知物种返回 null（design §3.1：Species | null）
  function getSpecies(id) {
    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SPECIES_BY_ID, id)) { return SPECIES_BY_ID[id]; }
    return null;
  }

  // 由牌组卡片 + 命中的卡片 id 列表 → 去重后的 speciesId 数组（按 cardIds 顺序；未知 face 跳过）
  function speciesIdsForCards(cards, cardIds) {
    var out = [];
    if (!Array.isArray(cards) || !Array.isArray(cardIds)) { return out; }
    var byId = Object.create(null);
    var i;
    for (i = 0; i < cards.length; i += 1) {
      var c = cards[i];
      if (c && c.id != null) { byId[String(c.id)] = c; }
    }
    var seen = Object.create(null);
    for (i = 0; i < cardIds.length; i += 1) {
      var card = byId[String(cardIds[i])];
      if (!card || card.symbolId == null) { continue; }
      var face = getFace(card.symbolId);
      var sid = face.speciesId;
      if (!sid || !getSpecies(sid) || seen[sid]) { continue; }
      seen[sid] = true;
      out.push(sid);
    }
    return out;
  }

  return {
    SPECIES: SPECIES,
    FACES: FACES,
    CLASSIC_SYMBOLS: CLASSIC_SYMBOLS,
    RELATION_PAIRS: RELATION_PAIRS,
    getFace: getFace,
    getSpecies: getSpecies,
    speciesIdsForCards: speciesIdsForCards
  };
});
