/*!
 * dqGrid Loader v2026.08.01 | (c) 2026 Dani Anggoro P | Apache-2.0
 * Attach this file in HTML; dqgrid-core.js must reside in the same directory.
 */
(function (global, $) {
  'use strict';

  var EXPECTED_OWNER = 'Dani Anggoro P';

  function verifyCore() {
    if (!global.dqGrid || global.dqGrid.__owner !== EXPECTED_OWNER) {
      throw new Error('dqGrid integrity check failed: invalid or missing dqgrid-core.js.');
    }
  }

  // CommonJS / Node.js
  if (typeof module === 'object' && typeof module.exports === 'object') {
    var core = require('./dqgrid-core.js');
    if (!core || core.__owner !== EXPECTED_OWNER) {
      throw new Error('dqGrid integrity check failed: invalid dqgrid-core.js.');
    }
    module.exports = core;
    return;
  }

  if (!$) {
    throw new Error('dqGrid requires jQuery (1.8.x - 4.x).');
  }

  // If dqgrid-core.js was already loaded manually before dqgrid.js
  if (global.dqGrid && global.dqGrid.__owner) {
    verifyCore();
    return;
  }

  // Queue calls while dqgrid-core.js loads from the same folder
  var queue = [];
  var realPlugin = null;

  global.dqGrid = { VERSION: '2026.08.01', _loading: true };

  $.fn.dqGrid = function () {
    if (realPlugin) {
      return realPlugin.apply(this, arguments);
    }
    var args = Array.prototype.slice.call(arguments);
    queue.push({ ctx: this, args: args });
    return this;
  };

  function resolveBaseDir() {
    var cur = document.currentScript;
    if (!cur) {
      var scripts = document.getElementsByTagName('script');
      for (var i = scripts.length - 1; i >= 0; i--) {
        if (scripts[i].src && (scripts[i].src.indexOf('dqgrid.js') !== -1 || scripts[i].src.indexOf('dqgrid.min.js') !== -1)) {
          cur = scripts[i];
          break;
        }
      }
    }
    if (!cur || !cur.src) return '';
    return cur.src.replace(/[^/\\]+(\?.*)?$/, '');
  }

  var baseDir = resolveBaseDir();
  var s = document.createElement('script');
  s.src = baseDir + 'dqgrid-core.js';
  s.async = false;

  s.onload = function () {
    verifyCore();
    realPlugin = $.fn.dqGrid;
    for (var i = 0; i < queue.length; i++) {
      realPlugin.apply(queue[i].ctx, queue[i].args);
    }
    queue.length = 0;
  };

  s.onerror = function () {
    if (global.console && global.console.error) {
      global.console.error('dqGrid Error: Could not load dqgrid-core.js from "' + s.src + '". Ensure dqgrid-core.js is in the same folder as dqgrid.js.');
    }
  };

  (document.head || document.getElementsByTagName('head')[0] || document.documentElement).appendChild(s);
})(typeof window !== 'undefined' ? window : this, typeof window !== 'undefined' ? window.jQuery : null);
