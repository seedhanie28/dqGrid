'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Minimal DOM + jQuery stub to run dqgrid.js in pure Node.js without external npm packages
function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    style: {
      setProperty() {},
      removeProperty() {}
    },
    attrs: {},
    classes: new Set(),
    dataStore: {},
    children: [],
    innerHTML: '',
    scrollTop: 0,
    clientHeight: 400,
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { this.children = this.children.filter(x => x !== c); },
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
    removeAttribute(k) { delete this.attrs[k]; },
    click() {}
  };
  return el;
}

function makeJQ(selOrEl) {
  const els = Array.isArray(selOrEl) ? selOrEl : [typeof selOrEl === 'string' ? makeEl('div') : (selOrEl || makeEl('div'))];
  const api = {
    length: els.length,
    0: els[0],
    is() { return false; },
    empty() { els.forEach(e => { e.innerHTML = ''; e.children = []; }); return api; },
    html(v) { if (v === undefined) return els[0] ? els[0].innerHTML : ''; els.forEach(e => { e.innerHTML = String(v); }); return api; },
    text(v) { if (v === undefined) return ''; return api; },
    css() { return api; },
    attr(k, v) { if (v === undefined) return els[0] && els[0].attrs[k]; els.forEach(e => { e.attrs[k] = v; }); return api; },
    removeAttr(k) { els.forEach(e => { delete e.attrs[k]; }); return api; },
    addClass() { return api; },
    removeClass() { return api; },
    toggleClass() { return api; },
    show() { return api; },
    hide() { return api; },
    prop() { return api; },
    val() { return ''; },
    append() { return api; },
    find() { return makeJQ(makeEl('div')); },
    first() { return makeJQ(els[0]); },
    each(fn) { els.forEach((e, i) => fn.call(e, i, e)); return api; },
    on() { return api; },
    off() { return api; },
    scrollTop(v) { return v === undefined ? 0 : api; },
    height() { return 400; },
    outerWidth() { return 800; },
    outerHeight() { return 30; },
    offset() { return { top: 0, left: 0 }; },
    focus() { return api; },
    data(k, v) {
      if (v === undefined) return els[0] ? els[0].dataStore[k] : undefined;
      els.forEach(e => { e.dataStore[k] = v; });
      return api;
    },
    removeData(k) { els.forEach(e => { delete e.dataStore[k]; }); return api; }
  };
  return api;
}

const $ = function (s) { return makeJQ(s); };
$.extend = function (deep, target, ...sources) {
  let isDeep = false;
  let out = deep;
  let list = [target, ...sources];
  if (typeof deep === 'boolean') {
    isDeep = deep;
    out = target || {};
    list = sources;
  } else {
    out = deep || {};
  }
  for (const src of list) {
    if (!src || typeof src !== 'object') continue;
    for (const k of Object.keys(src)) {
      const val = src[k];
      if (isDeep && val && typeof val === 'object' && !Array.isArray(val)) {
        out[k] = $.extend(true, out[k] && typeof out[k] === 'object' ? out[k] : {}, val);
      } else {
        out[k] = val;
      }
    }
  }
  return out;
};
$.trim = (s) => String(s == null ? '' : s).trim();
$.fn = { jquery: '3.7.1' };

let lastBlob = null;
const sandbox = {
  window: null,
  document: {
    createElement: (t) => makeEl(t),
    body: makeEl('body'),
    currentScript: null
  },
  navigator: {},
  jQuery: $,
  $: $,
  Blob: class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts && opts.type;
      lastBlob = this;
    }
  },
  URL: {
    createObjectURL: () => 'blob:mock',
    revokeObjectURL: () => {}
  },
  Intl,
  Uint32Array,
  Uint8Array,
  TextEncoder,
  setTimeout,
  clearTimeout,
  requestAnimationFrame: (cb) => setTimeout(cb, 0),
  console
};
sandbox.window = sandbox;
sandbox.global = sandbox;

const coreCode = fs.readFileSync(path.join(__dirname, '..', 'dist', 'dqgrid-core.js'), 'utf8');
const loaderCode = fs.readFileSync(path.join(__dirname, '..', 'dist', 'dqgrid.js'), 'utf8');
vm.runInNewContext(coreCode, sandbox);
vm.runInNewContext(loaderCode, sandbox);

const dqGrid = sandbox.dqGrid;
assert(dqGrid && dqGrid.VERSION, 'dqGrid should be exported');
assert.strictEqual(dqGrid.__owner, 'Dani Anggoro P', 'dqGrid owner signature should match');
assert(typeof $.fn.dqGrid === 'function', '$.fn.dqGrid should be registered');

const sampleRows = [
  { id: 1, name: 'Dani', region: 'Jakarta', category: 'Beverages', qty: 10, amount: 100000, joined_date: '2026-08-01' },
  { id: 2, name: 'Airi', region: 'Jakarta', category: 'Snacks', qty: 20, amount: 200000, joined_date: '2026-08-15' },
  { id: 3, name: 'Budi', region: 'Calamba', category: 'Beverages', qty: 30, amount: 300000, joined_date: '2026-09-01' },
  { id: 4, name: 'Citra', region: 'Calamba', category: 'Dairy', qty: 40, amount: 400000, joined_date: '2026-09-20' }
];

// 1. Auto-populate columns from JSON
const g1 = new dqGrid(makeEl('div'), { data: sampleRows, autoColumns: true });
assert.strictEqual(g1.opts.columns.length, 7, 'autoColumns should detect 7 columns');
assert.strictEqual(g1.opts.columns[6].dateFormat, 'YYYY-MM-DD', 'autoColumns should detect ISO date');

// 2. Date & Numeric filtering
g1.state.colFilters = { joined_date: { op: 'after', val: '2026-08-20', isDate: true } };
g1._rebuildIndices();
assert.strictEqual(g1.state.viewIndices.length, 2, 'Date filter "after 2026-08-20" should match 2 rows');

g1.state.colFilters = { amount: { op: 'gte', val: '300000', isDate: false } };
g1._rebuildIndices();
assert.strictEqual(g1.state.viewIndices.length, 2, 'Numeric filter ">= 300000" should match 2 rows');

g1.state.colFilters = { joined_date: { op: 'between', val: '2026-08-10', val2: '2026-09-05', isDate: true } };
g1._rebuildIndices();
assert.strictEqual(g1.state.viewIndices.length, 2, 'Date filter "between 2026-08-10 and 2026-09-05" should match 2 rows');

g1.state.colFilters = { amount: { op: 'between', val: '150000', val2: '350000', isDate: false } };
g1._rebuildIndices();
assert.strictEqual(g1.state.viewIndices.length, 2, 'Numeric filter "between 150000 and 350000" should match 2 rows');

g1.state.colFilters = { category: { op: 'in', val: 'Beverages, Dairy', isDate: false } };
g1._rebuildIndices();
assert.strictEqual(g1.state.viewIndices.length, 3, 'Text filter "IN Beverages, Dairy" should match 3 rows');
g1.state.colFilters = {};

// 3. Multi-level Grouping + Subtotals + Count Distinct
const g2 = new dqGrid(makeEl('div'), {
  data: sampleRows,
  groupBy: ['region'],
  groupSubtotal: true,
  footerSummary: true,
  columns: [
    { title: 'ID', dataIndx: 'id' },
    { title: 'Region', dataIndx: 'region', summary: 'distinct' },
    { title: 'Category', dataIndx: 'category', summary: 'distinct' },
    { title: 'Amount', dataIndx: 'amount', summary: 'sum' }
  ]
});
assert(g2.state.groupedItems.some(x => x.type === 'group' && x.label === 'Jakarta'), 'Should create Jakarta group');
assert(g2.state.groupedItems.some(x => x.type === 'subtotal'), 'Should create subtotal rows');
assert.strictEqual(g2._computeColSummary({ dataIndx: 'region', summary: 'distinct' }, sampleRows, null), '2', 'Count Distinct on region should be 2');
assert.strictEqual(g2._computeColSummary({ dataIndx: 'category', summary: 'distinct' }, sampleRows, null), '3', 'Count Distinct on category should be 3');

// 4. Pivot multi-level + COUNT DISTINCT
const g3 = new dqGrid(makeEl('div'), {
  data: sampleRows,
  pivot: {
    enabled: true,
    active: true,
    rows: ['region'],
    cols: ['category'],
    values: [{ field: 'name', agg: 'distinct' }]
  },
  columns: [
    { title: 'Region', dataIndx: 'region' },
    { title: 'Category', dataIndx: 'category' },
    { title: 'Name', dataIndx: 'name' }
  ]
});
const grandRow = g3.state.pivotRows[g3.state.pivotRows.length - 1];
assert.strictEqual(grandRow.__pv_r_0, 'GRAND TOTAL', 'Pivot should emit GRAND TOTAL');
assert.strictEqual(grandRow.__pv_tot_0, 4, 'Pivot COUNT DISTINCT GRAND TOTAL should be 4');

// 5. Pivot multi-level nested subtotals
const g3b = new dqGrid(makeEl('div'), {
  data: sampleRows,
  pivot: {
    enabled: true,
    active: true,
    rows: ['region', 'category'],
    cols: [],
    values: [{ field: 'amount', agg: 'sum' }],
    rowSubtotals: { region: true }
  },
  columns: [
    { title: 'Region', dataIndx: 'region' },
    { title: 'Category', dataIndx: 'category' },
    { title: 'Amount', dataIndx: 'amount' }
  ]
});
assert(g3b.state.pivotRows.some(r => r.__isSubtotal && r.__pv_r_0 === 'Jakarta Total'), 'Pivot should emit Jakarta Total subtotal row');

// 6. Page subtotal (paginated mode)
const gPage = new dqGrid(makeEl('div'), {
  data: sampleRows,
  virtualScroll: false,
  pageSize: 2,
  groupSubtotal: true,
  subtotalMode: 'page',
  columns: [
    { title: 'ID', dataIndx: 'id' },
    { title: 'Amount', dataIndx: 'amount', summary: 'sum' }
  ]
});
assert(gPage.$tbodyEl.innerHTML.indexOf('Page Subtotal') !== -1, 'Paginated subtotal should render Page Subtotal row');
assert(gPage.$tbodyEl.innerHTML.indexOf('300,000') !== -1, 'Page 1 subtotal (100k + 200k) should be 300,000');

// 7. 1,000,000-row init timing check (< 200ms)
const millionRows = new Array(1000000);
for (let m = 0; m < 1000000; m++) millionRows[m] = sampleRows[m % 4];
const t0 = Date.now();
const gMillion = new dqGrid(makeEl('div'), {
  data: millionRows,
  columns: [{ title: 'ID', dataIndx: 'id' }, { title: 'Amount', dataIndx: 'amount' }]
});
const initMs = Date.now() - t0;
assert.strictEqual(gMillion.state.totalRecords, 1000000, '1M rows should register 1,000,000 records');
assert(initMs < 200, `1M rows init should be < 200ms (got ${initMs}ms)`);

// 8. Compat preflight script check
const compatCode = fs.readFileSync(path.join(__dirname, '..', 'dist', 'dqgrid-compat.js'), 'utf8');
vm.runInNewContext(compatCode, sandbox);
assert(sandbox.dqGridCompat && typeof sandbox.dqGridCompat.verify === 'function', 'dqGridCompat.verify should exist');
const compatRep = sandbox.dqGridCompat.verify({ autoCleanup: false });
assert.strictEqual(compatRep.ok, true, 'dqGridCompat.verify should pass');

// 9. Select All & getColumnNames
g3.state.pivotActive = false;
g3.selectAll();
assert.strictEqual(g3.getSelectedRows().length, 4, 'selectAll should select all 4 rows');
assert.strictEqual(g3.getColumnNames().length, 3, 'getColumnNames should return 3 columns');

// 10. Styled XLSX export produces valid ZIP (PK\x03\x04)
g1.exportData('excel');
setTimeout(() => {
  assert(lastBlob && lastBlob.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Should produce XLSX MIME type');
  const firstBytes = lastBlob.parts[0];
  assert.strictEqual(firstBytes[0], 0x50, 'XLSX ZIP magic byte P');
  assert.strictEqual(firstBytes[1], 0x4B, 'XLSX ZIP magic byte K');
  console.log(`ALL 10 SMOKE TESTS PASSED! (1M rows init: ${initMs}ms)`);
}, 80);
