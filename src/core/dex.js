/* MM · 图鉴元层（UMD，纯逻辑；独立键 mm.v1.dex，不进 Config.STORAGE_KEYS） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./catalog.js'));
  } else {
    root.MM = root.MM || {};
    root.MM.Core = root.MM.Core || {};
    root.MM.Core.Dex = factory(root.MM.Core.Catalog);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Catalog) {
  'use strict';
  if (!Catalog) { throw new Error('[MM] Dex requires MM.Core.Catalog'); }

  var DEX_STORAGE_KEY = 'mm.v1.dex';
  var STORAGE_VERSION = 1;

  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isCount(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 1; }
  function isKnown(id) { return typeof id === 'string' && !!Catalog.getSpecies(id); }

  function cloneDiscovered(src) {
    var out = {};
    Object.keys(src).forEach(function (id) {
      out[id] = { count: src[id].count, firstAt: src[id].firstAt };
    });
    return out;
  }

  // 图鉴：18 物种；首次 collect 记 count=1/firstAt；重复 count+1（幂等）；未知 id 忽略；旧档/损坏→空
  function createDex(options) {
    options = options || {};
    var storage = options.storage || null;
    var wallNow = options.wallNow || function () { return Date.now(); };
    var discovered = {};

    function sanitize(raw) {
      var next = {};
      if (!isPlainObject(raw) || raw.version !== STORAGE_VERSION || !isPlainObject(raw.discovered)) { return next; }
      Object.keys(raw.discovered).forEach(function (id) {
        if (!isKnown(id)) { return; }
        var item = raw.discovered[id];
        if (!isPlainObject(item) || !isCount(item.count) || typeof item.firstAt !== 'string') { return; }
        next[id] = { count: item.count, firstAt: item.firstAt };
      });
      return next;
    }

    function load() {
      if (!storage) { return; }
      var raw;
      try { raw = storage.getItem(DEX_STORAGE_KEY); } catch (err) { return; }
      if (raw === null || raw === undefined) { return; }
      var data;
      try { data = JSON.parse(raw); } catch (err) { return; }
      discovered = sanitize(data);
    }

    function persist() {
      if (!storage) { return; }
      try {
        storage.setItem(DEX_STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, discovered: discovered }));
      } catch (err) {
        // 配额/隐私模式：内存副本照常生效，不抛异常（M1-05）
      }
    }

    function isoNow() {
      var wall;
      try { wall = wallNow(); } catch (err) { wall = NaN; }
      return new Date(isFinite(wall) ? wall : 0).toISOString();
    }

    // 单数入参：每次配对成功由调用方先 speciesIdsForCards 去重，再逐个物种 collect
    function collect(speciesId) {
      if (!isKnown(speciesId)) { return { isNew: false, count: 0, firstAt: null }; }
      var entry = discovered[speciesId];
      var isNew = !entry;
      if (isNew) {
        entry = { count: 1, firstAt: isoNow() };
        discovered[speciesId] = entry;
      } else {
        entry.count += 1;
      }
      persist();
      return { isNew: isNew, count: entry.count, firstAt: entry.firstAt };
    }

    function has(speciesId) { return isKnown(speciesId) && !!discovered[speciesId]; }

    function get() { return { version: STORAGE_VERSION, discovered: cloneDiscovered(discovered) }; }

    // 清空：只移除 mm.v1.dex；removeItem 失败则写空结构/仅内存清空，不抛；不影响其他键
    function clear() {
      discovered = {};
      if (!storage) { return; }
      try {
        storage.removeItem(DEX_STORAGE_KEY);
      } catch (err) {
        try { storage.setItem(DEX_STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, discovered: {} })); } catch (err2) {}
      }
    }

    load();

    return { collect: collect, has: has, get: get, clear: clear };
  }

  return { DEX_STORAGE_KEY: DEX_STORAGE_KEY, createDex: createDex };
});
