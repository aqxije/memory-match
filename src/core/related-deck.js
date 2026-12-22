/* MM · 关联配对牌组（UMD，纯逻辑；SPEC-dino §2.3：恐龙面 + 关联面 = 同一 pairId） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./rng.js'), require('./catalog.js'));
  } else {
    root.MM = root.MM || {};
    root.MM.Core = root.MM.Core || {};
    root.MM.Core.RelatedDeck = factory(root.MM.Core.Rng, root.MM.Core.Catalog);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rng, Catalog) {
  'use strict';
  if (!Rng) { throw new Error('[MM] RelatedDeck requires MM.Core.Rng'); }
  if (!Catalog) { throw new Error('[MM] RelatedDeck requires MM.Core.Catalog'); }

  // M3 支持的对数：正整数且不超过 RELATION_PAIRS 长度（1..10；D1–D3 用 6/8/10；D4=18 → false）
  function supportsPairs(pairs) {
    var limit = Catalog.RELATION_PAIRS.length;
    return typeof pairs === 'number' && isFinite(pairs) && Math.floor(pairs) === pairs && pairs >= 1 && pairs <= limit;
  }

  // 复制关系对（不改原数组）→ rng 洗牌取前 pairs 对 → 每对两面 → 整体洗牌 → 赋 id
  // 返回与经典 deck 一致的形状 { id, pairId, symbolId }；同 pair 两面不同且同 speciesId；全牌 symbolId 唯一
  function createRelatedDeck(options) {
    options = options || {};
    var rng = options.rng;
    var pairs = options.pairs;
    if (typeof rng !== 'function') { throw new TypeError('[MM] createRelatedDeck requires rng function'); }
    var source = Array.isArray(options.relationPairs) ? options.relationPairs : Catalog.RELATION_PAIRS;
    if (!(pairs > 0) || Math.floor(pairs) !== pairs || pairs > source.length) {
      throw new RangeError('[MM] createRelatedDeck: pairs must be an integer in 1..' + source.length);
    }
    var copy = source.slice();
    Rng.shuffleInPlace(copy, rng);
    var picked = copy.slice(0, pairs);
    var cards = [];
    for (var i = 0; i < picked.length; i += 1) {
      var pair = picked[i];
      cards.push({ pairId: i, symbolId: pair.faceIds[0] });
      cards.push({ pairId: i, symbolId: pair.faceIds[1] });
    }
    Rng.shuffleInPlace(cards, rng);
    var out = [];
    for (var k = 0; k < cards.length; k += 1) {
      out.push({ id: k, pairId: cards[k].pairId, symbolId: cards[k].symbolId });
    }
    return out;
  }

  return { createRelatedDeck: createRelatedDeck, supportsPairs: supportsPairs };
});
