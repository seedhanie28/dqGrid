'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async function run() {
  const defaultExecutable = chromium.executablePath();
  const chromiumBuild = /chromium_headless_shell-(\d+)/.exec(defaultExecutable);
  const bundledChrome = chromiumBuild
    ? path.join(path.dirname(path.dirname(defaultExecutable)), '..', 'chromium-' + chromiumBuild[1], 'chrome-win64', 'chrome.exe')
    : '';
  const systemChrome = process.env.PLAYWRIGHT_CHROME_PATH || path.join(process.env.PROGRAMFILES || '', 'Google', 'Chrome', 'Application', 'chrome.exe');
  const executablePath = fs.existsSync(bundledChrome) ? bundledChrome : (fs.existsSync(systemChrome) ? systemChrome : undefined);
  const browser = await chromium.launch({
    headless: true,
    executablePath
  });
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html><body><div id="grid"></div><div id="remote-grid"></div></body></html>');
    await page.addStyleTag({ path: path.join(__dirname, '..', 'dist', 'dqgrid.css') });
    await page.addScriptTag({ path: path.join(__dirname, '..', 'dist', 'dqgrid-core.js') });
    await page.addScriptTag({ path: path.join(__dirname, '..', 'dist', 'dqgrid-compat.js') });

    const result = await page.evaluate(function () {
      var compatibility = window.dqGridCompat.verify({ autoCleanup: false });
      var grouped = new window.dqGrid(document.getElementById('grid'), {
        data: [
          { kind: '__proto__', value: 1, html: '<img src=x onerror="window.__dqGridXss = true">' },
          { kind: 'constructor', value: 2, html: '<script>window.__dqGridXss = true</script>' }
        ],
        columns: [
          { title: 'Kind', dataIndx: 'kind' },
          { title: 'Value', dataIndx: 'value' },
          { title: 'HTML', dataIndx: 'html' }
        ],
        groupBy: ['kind'],
        groupSubtotal: true
      });

      var pivot = new window.dqGrid(document.createElement('div'), {
        data: [
          { row: '__proto__', col: '__proto__', amount: 1 },
          { row: 'constructor', col: 'constructor', amount: 2 }
        ],
        columns: [
          { title: 'Row', dataIndx: 'row' },
          { title: 'Col', dataIndx: 'col' },
          { title: 'Amount', dataIndx: 'amount' }
        ],
        pivot: { enabled: true, active: true, rows: ['row'], cols: ['col'], values: [{ field: 'amount', agg: 'sum' }] }
      });

      var ajaxCalls = [];
      window.jQuery.ajax = function (options) {
        var request = {
          aborted: false,
          abort: function () {
            this.aborted = true;
            if (options.error) options.error({}, 'abort', 'abort');
          }
        };
        ajaxCalls.push({ options: options, request: request });
        return request;
      };

      var remote = new window.dqGrid(document.getElementById('remote-grid'), {
        dataMode: 'remote',
        remote: { url: '/rows', timeout: 3210 },
        columns: [{ title: 'Name', dataIndx: 'name' }]
      });
      remote._fetchRemote();
      ajaxCalls[0].options.success({ data: [{ name: 'stale' }], total: 1 });
      ajaxCalls[1].options.success({ data: [{ name: 'fresh' }], total: 1 });
      remote._fetchRemote();
      ajaxCalls[2].options.success({ data: 'not-an-array', total: 1 });

      return {
        compatibilityOk: compatibility.ok,
        groupLabels: grouped.state.groupedItems.filter(function (item) { return item.type === 'group'; }).map(function (item) { return item.label; }),
        pivotRows: pivot.state.pivotRows.length,
        xssFlag: window.__dqGridXss || false,
        escapedCell: document.getElementById('grid').innerHTML.indexOf('&lt;img') !== -1,
        timeout: ajaxCalls[0].options.timeout,
        firstAborted: ajaxCalls[0].request.aborted,
        freshPresent: remote.state.rawData[0] && remote.state.rawData[0].name === 'fresh',
        invalidResponseError: remote.state.remoteError
      };
    });

    assert.deepStrictEqual(result.groupLabels.sort(), ['__proto__', 'constructor'].sort(), 'grouping must support prototype-like keys');
    assert.strictEqual(result.compatibilityOk, true, 'compatibility preflight should pass in a real browser');
    assert(result.pivotRows >= 2, 'pivot must support prototype-like keys');
    assert.strictEqual(result.xssFlag, false, 'cell content must not execute HTML event handlers or scripts');
    assert.strictEqual(result.escapedCell, true, 'cell content must be HTML escaped');
    assert.strictEqual(result.timeout, 3210, 'remote timeout should be passed to jQuery AJAX');
    assert.strictEqual(result.firstAborted, true, 'a newer remote request should abort the previous request');
    assert.strictEqual(result.freshPresent, true, 'fresh remote response should win over stale response');
    assert.match(result.invalidResponseError, /array/i, 'malformed remote response should be surfaced');

    const existingJqueryPage = await browser.newPage();
    await existingJqueryPage.setContent('<!doctype html><html><body><div id="existing-jquery-grid"></div></body></html>');
    await existingJqueryPage.addScriptTag({ path: path.join(__dirname, '..', 'src', 'vendor', 'jquery.min.js') });
    await existingJqueryPage.evaluate(function () { window.__dqGridJqBefore = window.jQuery; });
    await existingJqueryPage.addScriptTag({ path: path.join(__dirname, '..', 'dist', 'dqgrid-core.js') });
    const nonConflict = await existingJqueryPage.evaluate(function () {
      return window.jQuery === window.__dqGridJqBefore && typeof window.jQuery.fn.dqGrid === 'function';
    });
    assert.strictEqual(nonConflict, true, 'existing jQuery must be reused without replacement');
    await existingJqueryPage.close();
    console.log('BROWSER E2E TEST PASSED');
  } finally {
    await browser.close();
  }
})().catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exitCode = 1;
});
