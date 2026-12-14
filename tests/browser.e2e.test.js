'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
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
    await page.addScriptTag({ path: path.join(__dirname, '..', 'dist', 'jquery.min.js') });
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

    const jqueryCompatibilityFixtures = [
      { label: 'jQuery 1.8.3', version: '1.8.3', url: 'https://code.jquery.com/jquery-1.8.3.min.js' },
      { label: 'jQuery 4.0.0', version: '4.0.0', url: 'https://code.jquery.com/jquery-4.0.0.min.js' }
    ];
    for (const fixture of jqueryCompatibilityFixtures) {
      const compatibilityPage = await browser.newPage();
      try {
        await compatibilityPage.setContent('<!doctype html><html><body><div id="compat-grid"></div></body></html>');
        const response = await fetch(fixture.url);
        assert.strictEqual(response.ok, true, fixture.label + ' fixture must be downloadable');
        await compatibilityPage.addScriptTag({ content: await response.text() });
        await compatibilityPage.addScriptTag({ path: path.join(__dirname, '..', 'dist', 'dqgrid-core.js') });
        const compatibilityResult = await compatibilityPage.evaluate(function () {
          var jq = window.jQuery;
          var grid = new window.dqGrid(document.getElementById('compat-grid'), {
            data: [{ name: 'compatibility', amount: 1 }],
            columns: [{ title: 'Name', dataIndx: 'name' }, { title: 'Amount', dataIndx: 'amount' }]
          });
          return { version: jq.fn.jquery, plugin: typeof jq.fn.dqGrid, rows: grid.state.rawData.length };
        });
        assert.strictEqual(compatibilityResult.version, fixture.version, fixture.label + ' must load the expected version');
        assert.strictEqual(compatibilityResult.plugin, 'function', fixture.label + ' must register dqGrid');
        assert.strictEqual(compatibilityResult.rows, 1, fixture.label + ' must initialize the grid');
      } finally {
        await compatibilityPage.close();
      }
    }

    const server = http.createServer(function (req, res) {
      const fileName = path.basename(String(req.url || '').split('?')[0]);
      const allowed = ['dqgrid.js', 'dqgrid-core.js', 'jquery.min.js'];
      if (allowed.indexOf(fileName) !== -1) {
        res.writeHead(200, { 'Content-Type': 'application/javascript' });
        res.end(fs.readFileSync(path.join(__dirname, '..', 'dist', fileName)));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><html><body><div id="fallback-grid"></div></body></html>');
    });
    await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
    const port = server.address().port;
    const fallbackPage = await browser.newPage();
    try {
      await fallbackPage.goto('http://127.0.0.1:' + port + '/fallback.html');
      await fallbackPage.addScriptTag({ url: 'http://127.0.0.1:' + port + '/dqgrid.js' });
      await fallbackPage.waitForFunction(function () {
        return window.dqGrid && !window.dqGrid._loading && window.jQuery && window.jQuery.fn && typeof window.jQuery.fn.dqGrid === 'function';
      });
      const fallbackReady = await fallbackPage.evaluate(function () {
        return !!(window.jQuery && window.jQuery.fn && window.jQuery.fn.dqGrid);
      });
      assert.strictEqual(fallbackReady, true, 'loader must load the local jQuery fallback when jQuery is absent');
    } finally {
      await fallbackPage.close();
      await new Promise(function (resolve) { server.close(resolve); });
    }
    console.log('BROWSER E2E TEST PASSED');
  } finally {
    await browser.close();
  }
})().catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exitCode = 1;
});
