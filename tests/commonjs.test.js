'use strict';

const assert = require('assert');
const path = require('path');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/'
});
global.window = dom.window;
global.document = dom.window.document;

const jquery = require('jquery');
dom.window.jQuery = jquery;
const dqGrid = require(path.join('..', 'dist', 'dqgrid.js'));

assert.strictEqual(typeof dqGrid, 'function', 'CommonJS should export dqGrid');
assert.strictEqual(dqGrid.VERSION, '2026.12.12', 'CommonJS should expose the runtime release version');
assert.strictEqual(dqGrid.__owner, 'Dani Anggoro P', 'CommonJS export should retain the owner signature');
assert.strictEqual(typeof jquery.fn.dqGrid, 'function', 'CommonJS should register the jQuery bridge');

console.log('COMMONJS TEST PASSED');
