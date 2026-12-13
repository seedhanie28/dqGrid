/*!
 * dqGrid Compat Preflight Checker v2026.08.01
 * Verifies jQuery (1.8.x - 4.x), dqgrid.css, and browser APIs.
 * Automatically removes itself from DOM & global scope once dqGrid loads cleanly.
 */
(function (global) {
  'use strict';

  var currentScript = document.currentScript;

  function parseVer(str) {
    var parts = String(str || '0.0.0').split('.');
    return {
      major: parseInt(parts[0], 10) || 0,
      minor: parseInt(parts[1], 10) || 0,
      patch: parseInt(parts[2], 10) || 0
    };
  }

  function cleanup() {
    if (currentScript && currentScript.parentNode) {
      currentScript.parentNode.removeChild(currentScript);
    }
    try {
      delete global.dqGridCompat;
    } catch (e) {
      global.dqGridCompat = undefined;
    }
  }

  function verify(options) {
    var opts = options || {};
    var errors = [];
    var warnings = [];

    // 1. jQuery check (1.8.x - 4.x)
    var $ = global.jQuery;
    var jqVer = ($ && $.fn && $.fn.jquery) ? $.fn.jquery : null;
    if (!$ || !jqVer) {
      errors.push('jQuery is not loaded.');
    } else {
      var v = parseVer(jqVer);
      if (v.major < 1 || (v.major === 1 && v.minor < 8) || v.major > 4) {
        errors.push('Unsupported jQuery version: ' + jqVer + ' (supported: 1.8.x - 4.x).');
      }
    }

    // 2. dGrid JS check
    if (!global.dqGrid || !$ || !$.fn || typeof $.fn.dqGrid !== 'function') {
      errors.push('dqgrid.js is not loaded or $.fn.dqGrid is missing.');
    }

    // 3. dqgrid.css check
    if (document.body) {
      var probe = document.createElement('div');
      probe.className = 'dg-wrap';
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      document.body.appendChild(probe);
      var cs = global.getComputedStyle ? global.getComputedStyle(probe) : null;
      if (cs && cs.display !== 'flex') {
        warnings.push('dqgrid.css may not be loaded (.dg-wrap display is "' + cs.display + '").');
      }
      document.body.removeChild(probe);
    }

    // 4. Browser API checks
    if (typeof global.Blob === 'undefined' || !global.URL || typeof global.URL.createObjectURL !== 'function') {
      warnings.push('Blob/URL.createObjectURL unavailable (CSV/JSON export disabled).');
    }

    var report = {
      ok: errors.length === 0,
      jquery: jqVer,
      dgrid: global.dqGrid ? global.dqGrid.VERSION : null,
      errors: errors,
      warnings: warnings,
      cleanedUp: false
    };

    if (report.ok && warnings.length === 0 && opts.autoCleanup !== false) {
      report.cleanedUp = true;
      if (typeof opts.onResult === 'function') opts.onResult(report);
      setTimeout(cleanup, 0);
      return report;
    }

    if (typeof opts.onResult === 'function') opts.onResult(report);
    return report;
  }

  global.dqGridCompat = {
    verify: verify,
    cleanup: cleanup
  };
})(typeof window !== 'undefined' ? window : this);
