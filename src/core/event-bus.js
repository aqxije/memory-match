/* MM · 事件总线（UMD，纯逻辑；从 game.js 纯搬移，语义逐条保持） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MM = root.MM || {};
    root.MM.Core = root.MM.Core || {};
    root.MM.Core.EventBus = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 逐订阅者 try/catch；通配 *；派发期间禁止改状态（isDispatching）；订阅返回取消函数
  function createEventBus(options) {
    options = options || {};
    var onError = typeof options.onError === 'function' ? options.onError : function () {};
    var listeners = Object.create(null);
    var dispatching = false;

    function subscribe(event, handler) {
      if (typeof handler !== 'function') { throw new TypeError('[MM] subscribe requires a function'); }
      var list = listeners[event] || (listeners[event] = []);
      list.push(handler);
      var active = true;
      return function unsubscribe() {
        if (!active) { return; }
        active = false;
        var i = list.indexOf(handler);
        if (i !== -1) { list.splice(i, 1); }
      };
    }

    function emit(event, payload) {
      var direct = listeners[event] ? listeners[event].slice() : [];
      var wild = listeners['*'] ? listeners['*'].slice() : [];
      dispatching = true;
      try {
        var i;
        for (i = 0; i < direct.length; i += 1) {
          try { direct[i](payload, event); } catch (err) { onError(err, event); }
        }
        for (i = 0; i < wild.length; i += 1) {
          try { wild[i](payload, event); } catch (err) { onError(err, event); }
        }
      } finally {
        dispatching = false;
      }
    }

    function isDispatching() { return dispatching; }

    return { subscribe: subscribe, emit: emit, isDispatching: isDispatching };
  }

  return { createEventBus: createEventBus };
});
