/* MM · 存储适配器（UMD：Node require / 浏览器 MM.Platform.Storage；localStorage 探测 + 内存降级 + 键重定向） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(typeof globalThis !== 'undefined' ? globalThis : this);
  } else {
    root.MM = root.MM || {};
    root.MM.Platform = root.MM.Platform || {};
    var api = factory(root);
    root.MM.Platform.Storage = { createStorage: api.createStorage, createKeyRedirectStorage: api.createKeyRedirectStorage };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  // localStorage 探测失败 / 读写抛异常 → 自动降级内存态（会话内有效）
  function createStorage() {
    var available = false;
    var degraded = false;
    var mem = Object.create(null);

    try {
      var ls = root.localStorage;
      if (ls) {
        ls.setItem('mm.probe', '1');
        ls.removeItem('mm.probe');
        available = true;
      }
    } catch (err) {
      available = false;
    }
    degraded = !available;

    function fallbackGet(key) {
      return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null;
    }

    return {
      getItem: function (key) {
        if (available) {
          try { return root.localStorage.getItem(key); } catch (err) { available = false; degraded = true; }
        }
        return fallbackGet(key);
      },
      setItem: function (key, value) {
        if (available) {
          try { root.localStorage.setItem(key, value); return; } catch (err) { available = false; degraded = true; }
        }
        mem[key] = String(value);
      },
      removeItem: function (key) {
        if (available) {
          try { root.localStorage.removeItem(key); } catch (err) { available = false; degraded = true; }
        }
        delete mem[key];
      },
      isDegraded: function () { return degraded || !available; }
    };
  }

  // 键重定向包装：仅精确命中 keyMap 的源键被改写为 目标键字符串 或 null（会话内存态，不落盘）；
  // 未命中键透传 base；settings/dex 等共享；isDegraded 透传 base。base 抛异常/缺方法时回退内存，不崩。
  function createKeyRedirectStorage(base, keyMap) {
    var map = keyMap || {};
    var mem = Object.create(null);
    var usable = !!(base && typeof base.getItem === 'function' && typeof base.setItem === 'function' && typeof base.removeItem === 'function');

    function hasOwn(key) { return Object.prototype.hasOwnProperty.call(map, key); }
    function readMem(key) { return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null; }
    function callBase(method, key, value) {
      if (!usable || typeof base[method] !== 'function') { return undefined; }
      try { return method === 'setItem' ? base.setItem(key, value) : base[method](key); } catch (err) { return undefined; }
    }
    function externalKey(key) {
      if (!hasOwn(key)) { return key; }
      var target = map[key];
      return target == null ? null : target;
    }

    return {
      getItem: function (key) {
        var k = externalKey(key);
        if (k == null) { return readMem(key); }
        var value = callBase('getItem', k);
        return value === undefined ? readMem(k) : value;
      },
      setItem: function (key, value) {
        var k = externalKey(key);
        if (k == null) { mem[key] = String(value); return; }
        if (callBase('setItem', k, value) === undefined) { mem[k] = String(value); }
      },
      removeItem: function (key) {
        var k = externalKey(key);
        if (k == null) { delete mem[key]; return; }
        callBase('removeItem', k);
        delete mem[k];
      },
      isDegraded: function () {
        if (!usable) { return true; }
        return typeof base.isDegraded === 'function' ? !!base.isDegraded() : false;
      }
    };
  }

  return { createStorage: createStorage, createKeyRedirectStorage: createKeyRedirectStorage };
});
