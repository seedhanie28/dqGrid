/*!
 * dqGrid v2026.12.12
 * Lightweight Virtual-Scroll Data Grid + Pivot Table + Multi-Mode Filter
 * jQuery Compatibility: 1.8.x - 4.x
 */
(function (global, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory(global, require('jquery'));
  } else {
    factory(global, global.jQuery);
  }
})(typeof window !== 'undefined' ? window : this, function (global, $) {
  'use strict';

  if (!$) {
    throw new Error('dqGrid requires jQuery (1.8.x - 4.x).');
  }

  var VERSION = '2026.12.12';
  var JQUERY_SUPPORT = '1.8.x - 4.x';

  function escHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var NUM_FMT_CACHE = {};

  function getNumFmt(locale, decimals) {
    var loc = locale || 'en-US';
    var dec = decimals != null ? decimals : -1;
    var key = loc + '|' + dec;
    if (!NUM_FMT_CACHE[key] && typeof Intl !== 'undefined') {
      var opt = dec >= 0 ? { minimumFractionDigits: dec, maximumFractionDigits: dec } : {};
      NUM_FMT_CACHE[key] = new Intl.NumberFormat(loc, opt);
    }
    return NUM_FMT_CACHE[key] || null;
  }

  function formatDateValue(val, fmt) {
    if (val == null || val === '') return '';
    var d = val instanceof Date ? val : new Date(val);
    if (isNaN(d.getTime())) return String(val);
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var yyyy = String(d.getFullYear());
    var mm = pad(d.getMonth() + 1);
    var mmm = MONTHS_SHORT[d.getMonth()];
    var dd = pad(d.getDate());
    var hh = pad(d.getHours());
    var mi = pad(d.getMinutes());
    var ss = pad(d.getSeconds());
    var pattern = fmt || 'YYYY-MM-DD';
    return pattern
      .replace('YYYY', yyyy)
      .replace('MMM', mmm)
      .replace('MM', mm)
      .replace('DD', dd)
      .replace('HH', hh)
      .replace('mm', mi)
      .replace('ss', ss);
  }

  function formatCellValue(val, col) {
    if (val == null || val === '') return '';
    if (col.dateFormat) {
      return formatDateValue(val, col.dateFormat);
    }
    if (col.format) {
      var f = typeof col.format === 'string' ? { type: col.format } : col.format;
      var num = Number(val);
      if (isNaN(num)) return String(val);
      if (f.type === 'percent') {
        var decP = f.decimals != null ? f.decimals : 1;
        var nfP = getNumFmt(f.locale, decP);
        return (nfP ? nfP.format(num) : num.toFixed(decP)) + (f.suffix != null ? f.suffix : '%');
      }
      if (f.type === 'currency') {
        var decC = f.decimals != null ? f.decimals : 0;
        var nfC = getNumFmt(f.locale, decC);
        var pre = f.prefix != null ? f.prefix : (f.locale === 'id-ID' ? 'Rp ' : '$');
        return pre + (nfC ? nfC.format(num) : String(num));
      }
      var decN = f.decimals != null ? f.decimals : null;
      var nfN = getNumFmt(f.locale, decN);
      return (f.prefix || '') + (nfN ? nfN.format(num) : String(num)) + (f.suffix || '');
    }
    return String(val);
  }

  function copyTextFallback(text) {
    if (!text) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)['catch'](function () {
        execCopyFallback(text);
      });
      return;
    }
    execCopyFallback(text);
  }

  function execCopyFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {}
  }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var ctx = this;
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait);
    };
  }

  function scheduleFrame(fn) {
    var raf = global && global.requestAnimationFrame;
    return raf ? raf.call(global, fn) : setTimeout(fn, 16);
  }

  function parseHtmlTable($tbl) {
    var cols = [];
    var rows = [];
    $tbl.find('thead tr:first th, thead tr:first td').each(function (idx) {
      var title = $.trim($(this).text()) || ('Col ' + (idx + 1));
      var field = $(this).data('col') || ('col_' + idx);
      cols.push({ title: title, dataIndx: String(field) });
    });
    if (!cols.length) {
      $tbl.find('tbody tr:first td').each(function (idx) {
        cols.push({ title: 'Col ' + (idx + 1), dataIndx: 'col_' + idx });
      });
    }
    $tbl.find('tbody tr').each(function () {
      var obj = Object.create(null);
      $(this).find('td').each(function (idx) {
        if (cols[idx]) obj[cols[idx].dataIndx] = $.trim($(this).text());
      });
      rows.push(obj);
    });
    return { columns: cols, data: rows };
  }

  var UID_SEQ = 0;

  function dqGrid(el, options) {
    this._uid = ++UID_SEQ;
    this.$el = $(el);
    var parsedDom = null;
    if (this.$el.is('table') && (!options || (!options.columns && !options.data))) {
      parsedDom = parseHtmlTable(this.$el);
      var $host = $('<div class="dg-dom-host"></div>');
      this.$el.replaceWith($host);
      this.$el = $host;
    }

    var initData = parsedDom ? parsedDom.data : (options && Array.isArray(options.data) ? options.data : []);
    var safeOpts = options ? $.extend({}, options, { data: [] }) : {};
    if (parsedDom) safeOpts.columns = parsedDom.columns;

    this.opts = $.extend(true, {
      theme: 'bootstrap', // 'bootstrap' | 'tailwind' | 'jquery-ui' | 'fluent'
      colorScheme: '', // 'fluent-blue' | 'slate' | 'teal' | 'emerald' | 'indigo' | 'cyan' | 'violet' | 'amber' | 'rose' | 'graphite'
      accentColor: '', // optional custom hex e.g. '#0f6cbd'
      height: 400,
      rowHeight: 32,
      bufferRows: 6,
      dataMode: 'local', // 'local' | 'remote'
      virtualScroll: true, // true = virtual scroll across all local rows; false = paginated
      pageSize: 50,
      pageSizes: [25, 50, 100, 500],
      searchMode: 'none', // 'none' (modern AG-Grid default) | 'column-picker' | 'global' | 'both'
      columnFilter: 'popover', // 'popover' (default) | 'row' | false
      headerMenu: true,
      sortable: true,
      resizable: true,
      copyable: true,
      copyMenu: true,
      autoColumns: true,
      colVis: false,
      rowSelect: 'none', // 'none' | 'single' | 'multi'
      footerSummary: false,
      groupable: false,
      groupMode: false,
      groupBy: '',
      groupSubtotal: false,
      subtotalMode: 'group', // 'group' | 'page'
      stateSave: false,
      stateKey: '',
      export: {
        enabled: false,
        defaultFormat: 'csv', // 'csv' | 'json' | 'excel' | 'parquet'
        formats: ['csv', 'json'],
        fileName: 'dqgrid-export',
        sheetName: 'dqGrid Export',
        onlyFiltered: true,
        handlers: {}
      },
      pivot: {
        enabled: false,
        active: false,
        rows: [],
        cols: [],
        values: [],
        rowSubtotals: Object.create(null)
      },
      columns: [],
      data: [],
      remote: {
        url: '',
        method: 'POST',
        postData: null,
        getData: null,
        timeout: 15000,
        headers: null
      },
      loader: {
        enabled: true,
        text: 'Loading data...',
        image: ''
      },
      onRowClick: null
    }, safeOpts);

    this.state = {
      rawData: initData,
      viewIndices: null,
      pivotActive: !!(this.opts.pivot && this.opts.pivot.active),
      pivotRows: [],
      pivotCols: [],
      page: 1,
      pageSize: parseInt(this.opts.pageSize, 10) || 50,
      totalRecords: 0,
      sortBy: '',
      sortDir: 'asc',
      sortModel: [],
      globalSearch: '',
      pickerCol: '__ALL__',
      pickerSearch: '',
      colFilters: Object.create(null),
      hiddenCols: Object.create(null),
      selectedRows: Object.create(null),
      collapsedGroups: Object.create(null),
      groupedItems: null,
      groupModeActive: !!(this.opts.groupMode),
      activeCell: null,
      loading: false,
      remoteError: null,
      remoteRequestId: 0,
      remoteXhr: null
    };

    if (this.opts.autoColumns && (!this.opts.columns || !this.opts.columns.length) && initData.length) {
      this.opts.columns = this._autoBuildColumns(initData);
    }

    // Snapshot initial columns for Reset Columns in header menu
    this._initColsSnapshot = (this.opts.columns || []).map(function (c) {
      return $.extend(true, {}, c);
    });

    (this.opts.columns || []).forEach(function (c) {
      if (c.visible === false && c.dataIndx) {
        this.state.hiddenCols[c.dataIndx] = true;
      }
      if (Array.isArray(c.colModel)) {
        c.colModel.forEach(function (sub) {
          if (sub.visible === false && sub.dataIndx) {
            this.state.hiddenCols[sub.dataIndx] = true;
          }
        }, this);
      }
    }, this);

    this._loadState();
    this._init();
  }

  dqGrid.prototype._stateStorageKey = function () {
    return 'dqgrid_state_' + (this.opts.stateKey || this.$el.attr('id') || 'default');
  };

  dqGrid.prototype._loadState = function () {
    if (!this.opts.stateSave || typeof localStorage === 'undefined') return;
    try {
      var raw = localStorage.getItem(this._stateStorageKey());
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved.pageSize) this.state.pageSize = saved.pageSize;
      if (Array.isArray(saved.sortModel)) {
        this.state.sortModel = saved.sortModel;
        if (saved.sortModel[0]) {
          this.state.sortBy = saved.sortModel[0].col;
          this.state.sortDir = saved.sortModel[0].dir;
        }
      }
      if (saved.colFilters) this.state.colFilters = $.extend(Object.create(null), saved.colFilters);
      if (saved.hiddenCols) this.state.hiddenCols = $.extend(Object.create(null), this.state.hiddenCols, saved.hiddenCols);
    } catch (e) {}
  };

  dqGrid.prototype._saveState = function () {
    if (!this.opts.stateSave || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this._stateStorageKey(), JSON.stringify({
        pageSize: this.state.pageSize,
        sortModel: this.state.sortModel,
        colFilters: this.state.colFilters,
        hiddenCols: this.state.hiddenCols
      }));
    } catch (e) {}
  };

  dqGrid.prototype._flattenLeafColumns = function (cols, includeHidden) {
    var out = [];
    var hidden = this.state ? this.state.hiddenCols : {};
    var walk = function (list) {
      (list || []).forEach(function (c) {
        if (Array.isArray(c.colModel) && c.colModel.length) {
          walk(c.colModel);
        } else if (includeHidden || !hidden[c.dataIndx]) {
          out.push(c);
        }
      });
    };
    walk(cols);
    return out;
  };

  dqGrid.prototype._init = function () {
    var self = this;
    var themeCls = 'dg-theme-' + (this.opts.theme || 'bootstrap');
    var h = typeof this.opts.height === 'number' ? this.opts.height + 'px' : (this.opts.height || '400px');

    this.$el.empty();
    this.$wrap = $('<div class="dg-wrap ' + themeCls + '" tabindex="0"></div>').css({ height: h, outline: 'none' });
    this.setColorScheme(this.opts.colorScheme, this.opts.accentColor);
    this.$toolbar = $('<div class="dg-toolbar"></div>');
    this.$groupPanel = $('<div class="dg-group-panel"></div>');
    this.$mainArea = $('<div class="dg-main-area"></div>');
    this.$viewport = $('<div class="dg-viewport"></div>');
    this.$pivotPanel = $('<div class="dg-pivot-panel"></div>');
    this.$table = $('<table class="dg-table"><colgroup class="dg-colgroup"></colgroup><thead class="dg-thead"></thead><tbody class="dg-tbody"></tbody><tfoot class="dg-tfoot"></tfoot></table>');
    this.$colgroup = this.$table.find('.dg-colgroup');
    this.$thead = this.$table.find('.dg-thead');
    this.$tbody = this.$table.find('.dg-tbody');
    this.$tfoot = this.$table.find('.dg-tfoot');
    this.$tbodyEl = this.$tbody[0];
    this.$vpEl = this.$viewport[0];
    this.$footer = $('<div class="dg-footer"></div>');
    this.$loader = $('<div class="dg-loader-overlay"></div>');
    this.$colPopover = $('<div class="dg-col-popover"></div>');

    var ldr = this.opts.loader || {};
    var ldrVisual = ldr.image
      ? '<img src="' + escHtml(ldr.image) + '" alt="dqGrid Loader" style="width:44px;height:44px;display:block;">'
      : '<div class="dg-loader-matrix">' +
          '<span></span><span></span><span></span>' +
          '<span></span><span></span><span></span>' +
          '<span></span><span></span><span></span>' +
        '</div>';
    this.$loader.html(
      '<div class="dg-loader-card">' +
        ldrVisual +
        '<div class="dg-loader-brand">dqGrid</div>' +
        '<div class="dg-loader-text">' + escHtml(ldr.text || 'Loading data...') + '</div>' +
      '</div>'
    );

    this.$viewport.append(this.$table);
    this.$mainArea.append(this.$viewport, this.$pivotPanel);
    this.$wrap.append(this.$toolbar, this.$groupPanel, this.$mainArea, this.$footer, this.$loader, this.$colPopover);
    this.$el.append(this.$wrap);

    this._renderToolbar();
    this._renderGroupPanel();
    this._renderPivotPanel();
    this._bindEvents();

    if (this.opts.dataMode === 'remote') {
      this._fetchRemote();
    } else {
      this._rebuildIndices();
      this._renderHeader();
      this._renderBody();
      this._renderFooter();
    }
  };

  dqGrid.prototype._renderToolbar = function () {
    var sm = this.opts.searchMode;
    var leafCols = this._flattenLeafColumns(this.opts.columns).filter(function (c) { return c.dataIndx !== '__pb_actions'; });
    var leftHtml = '';

    if (sm === 'column-picker' || sm === 'both') {
      var colOpts = '<option value="__ALL__">All Columns</option>' + leafCols.map(function (c) {
        return '<option value="' + escHtml(c.dataIndx) + '">' + escHtml(c.title || c.dataIndx) + '</option>';
      }).join('');
      leftHtml += '<select class="dg-select dg-picker-col">' + colOpts + '</select>' +
        '<input type="text" class="dg-input dg-picker-input" placeholder="Search column..." style="width:170px;">';
    }

    if (sm === 'global' || sm === 'both') {
      leftHtml += '<input type="text" class="dg-input dg-global-input" placeholder="Quick search..." style="width:180px;">';
    }

    if (sm !== 'none') {
      leftHtml += '<button type="button" class="dg-btn dg-btn-clear" title="Clear filters">Clear</button>';
    }

    var rightHtml = '';
    if (this.opts.colVis) {
      var allLeaf = this._flattenLeafColumns(this.opts.columns, true).filter(function (c) { return c.dataIndx !== '__pb_actions'; });
      var cvItems = allLeaf.map(function (c) {
        var chk = !this.state.hiddenCols[c.dataIndx] ? 'checked' : '';
        return '<label class="dg-colvis-item"><input type="checkbox" class="dg-colvis-chk" data-col="' + escHtml(c.dataIndx) + '" ' + chk + '> ' + escHtml(c.title || c.dataIndx) + '</label>';
      }, this).join('');
      rightHtml += '<div class="dg-dropdown">' +
        '<button type="button" class="dg-btn dg-btn-colvis">Columns &#9662;</button>' +
        '<div class="dg-dropdown-menu dg-colvis-menu">' + cvItems + '</div>' +
      '</div>';
    }
    if (this.opts.export && this.opts.export.enabled) {
      var exp = this.opts.export;
      var defFmt = String(exp.defaultFormat || 'csv').toLowerCase();
      var fmts = Array.isArray(exp.formats) && exp.formats.length ? exp.formats : ['csv', 'json'];
      var fmtLabels = { csv: 'CSV (.csv)', json: 'JSON (.json)', excel: 'Excel (.xlsx)', parquet: 'Parquet (.parquet)' };
      var expItems = fmts.map(function (f) {
        var fl = String(f).toLowerCase();
        return '<button type="button" class="dg-dropdown-item dg-exp-opt" data-fmt="' + escHtml(fl) + '">' +
          '<span>' + escHtml(fmtLabels[fl] || fl.toUpperCase()) + '</span>' +
          (fl === defFmt ? '<small>Default</small>' : '') +
        '</button>';
      }).join('');
      rightHtml += '<div class="dg-dropdown dg-split-btn">' +
        '<button type="button" class="dg-btn dg-split-main dg-btn-export" data-fmt="' + escHtml(defFmt) + '">&#8681; ' + escHtml(defFmt.toUpperCase()) + '</button>' +
        '<button type="button" class="dg-btn dg-split-caret dg-btn-exp-menu" title="Choose export format">&#9662;</button>' +
        '<div class="dg-dropdown-menu dg-exp-menu">' + expItems + '</div>' +
      '</div>';
    }
    if (this.opts.groupable) {
      rightHtml += '<button type="button" class="dg-btn dg-btn-group-toggle ' + (this.state.groupModeActive ? 'dg-btn-active' : '') + '">Group</button>';
    }
    if (this.opts.pivot && this.opts.pivot.enabled) {
      rightHtml += '<button type="button" class="dg-btn dg-btn-pivot-toggle ' + (this.state.pivotActive ? 'dg-btn-active' : '') + '">Pivot</button>';
    }
    if (this.opts.copyable !== false && this.opts.copyMenu !== false) {
      var selExtra = this.opts.rowSelect === 'multi'
        ? '<button type="button" class="dg-dropdown-item dg-more-act" data-act="select-all">Select All Rows</button>' +
          '<button type="button" class="dg-dropdown-item dg-more-act" data-act="clear-sel">Clear Selection</button>' +
          '<div style="border-top:1px solid #e5e7eb;margin:3px 0;"></div>'
        : '';
      rightHtml += '<div class="dg-dropdown">' +
        '<button type="button" class="dg-btn dg-btn-more" title="Copy &amp; Selection Options">&#8943;</button>' +
        '<div class="dg-dropdown-menu dg-more-menu" style="min-width:195px;">' +
          selExtra +
          '<button type="button" class="dg-dropdown-item dg-more-act" data-act="copy-hdr">Copy with Headers</button>' +
          '<button type="button" class="dg-dropdown-item dg-more-act" data-act="copy-data">Copy Data Only</button>' +
          '<button type="button" class="dg-dropdown-item dg-more-act" data-act="copy-cols">Copy Column Names</button>' +
        '</div>' +
      '</div>';
    }
    rightHtml += '<button type="button" class="dg-btn dg-btn-refresh" title="Refresh">&#8635;</button>';

    if (!leftHtml && !rightHtml) {
      this.$toolbar.hide();
    } else {
      this.$toolbar.show().html(
        '<div class="dg-toolbar-left">' + leftHtml + '</div>' +
        '<div class="dg-toolbar-right">' + rightHtml + '</div>'
      );
    }
  };

  dqGrid.prototype._autoBuildColumns = function (rows) {
    if (!Array.isArray(rows) || !rows.length) return [];
    var sample = rows[0] || {};
    var keys = Object.keys(sample);
    var isoRe = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?/;
    return keys.map(function (k) {
      var val = sample[k];
      var title = k.replace(/_/g, ' ').replace(/\b\w/g, function (ch) { return ch.toUpperCase(); });
      var col = { title: title, dataIndx: k, width: 140 };
      if (typeof val === 'number') {
        col.align = 'right';
        if (k.toLowerCase() !== 'id' && k.toLowerCase() !== 'year') {
          col.format = 'number';
        } else {
          col.width = 80;
        }
      } else if (typeof val === 'string' && isoRe.test(val)) {
        col.dateFormat = 'YYYY-MM-DD';
        col.width = 120;
      }
      return col;
    });
  };

  dqGrid.prototype._runWithLoader = function (label, fn) {
    var self = this;
    if (this.state.rawData.length < 2000 && !this.state.pivotActive) {
      fn.call(this);
      return;
    }
    this.showLoader(label || 'Processing...');
    scheduleFrame(function () {
      setTimeout(function () {
        try {
          fn.call(self);
        } finally {
          self.hideLoader();
        }
      }, 20);
    });
  };

  dqGrid.prototype.setColorScheme = function (scheme, customHex) {
    if (!this.$wrap) return;
    if (scheme) {
      this.opts.colorScheme = scheme;
      this.$wrap.attr('data-color-scheme', scheme);
    } else {
      this.opts.colorScheme = '';
      this.$wrap.removeAttr('data-color-scheme');
    }
    if (customHex) {
      this.opts.accentColor = customHex;
      if (!scheme) this.$wrap.attr('data-color-scheme', 'custom');
      this.$wrap[0].style.setProperty('--dg-accent', customHex);
    } else {
      this.opts.accentColor = '';
      this.$wrap[0].style.removeProperty('--dg-accent');
    }
  };

  dqGrid.prototype._computePinnedOffsets = function (leafCols) {
    var offsets = Object.create(null);
    var leftAcc = 0;
    for (var i = 0; i < (leafCols || []).length; i++) {
      var c = leafCols[i];
      if (c.pinned === 'left') {
        offsets[c.dataIndx] = leftAcc;
        leftAcc += (c.width ? parseInt(c.width, 10) : 120);
      }
    }
    return offsets;
  };

  dqGrid.prototype._getGroupFields = function () {
    var g = this.opts.groupBy;
    if (Array.isArray(g)) return g.filter(Boolean);
    return g ? [String(g)] : [];
  };

  dqGrid.prototype._renderGroupPanel = function () {
    var active = !!(this.state.groupModeActive && !this.state.pivotActive);
    this.$groupPanel.toggleClass('dg-open', active);
    if (!active) return;

    var gFields = this._getGroupFields();
    var allLeaf = this._flattenLeafColumns(this.opts.columns, true);
    var sumControls =
      '<div class="dg-dropdown" style="margin-left:auto;">' +
        '<button type="button" class="dg-btn dg-btn-sum-cfg" style="height:24px;font-size:11px;padding:0 8px;">&Sigma; Summary &#9662;</button>' +
        '<div class="dg-dropdown-menu dg-sum-menu" style="min-width:230px;padding:8px 10px;">' +
          '<div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:6px;">Column Summary (Subtotal &amp; Total)</div>' +
          allLeaf.map(function (c) {
            var cur = typeof c.summary === 'string' ? c.summary : '';
            var opts = [
              ['', 'None'],
              ['sum', 'Sum'],
              ['avg', 'Avg'],
              ['min', 'Min'],
              ['max', 'Max'],
              ['count', 'Count'],
              ['distinct', 'Count Distinct']
            ].map(function (o) {
              return '<option value="' + o[0] + '" ' + (cur === o[0] ? 'selected' : '') + '>' + o[1] + '</option>';
            }).join('');
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;font-size:11.5px;">' +
              '<span>' + escHtml(c.title || c.dataIndx) + '</span>' +
              '<select class="dg-select dg-sum-sel" data-col="' + escHtml(c.dataIndx) + '" style="height:23px;font-size:11px;width:110px;">' + opts + '</select>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    if (!gFields.length) {
      this.$groupPanel.html(
        '<span class="dg-gp-hint">Drag a column header here (or click &#8862; on a column) to group</span>' +
        sumControls
      );
      return;
    }

    var titleMap = Object.create(null);
    allLeaf.forEach(function (c) { titleMap[c.dataIndx] = c.title || c.dataIndx; });

    var pills = gFields.map(function (f, idx) {
      return '<span class="dg-gp-pill">' + escHtml(titleMap[f] || f) +
        '<span class="dg-gp-pill-rm" data-idx="' + idx + '">&times;</span></span>';
    }).join(' <span style="color:#94a3b8;">&rsaquo;</span> ');

    this.$groupPanel.html(
      '<span style="font-weight:600;color:#475569;font-size:11.5px;">Grouped by:</span> ' + pills + sumControls
    );
  };

  dqGrid.prototype._renderPivotPanel = function () {
    if (!this.opts.pivot || !this.opts.pivot.enabled) return;
    var leafCols = this._flattenLeafColumns(this.opts.columns).filter(function (c) { return c.dataIndx !== '__pb_actions'; });
    var p = this.opts.pivot;
    p.rows = Array.isArray(p.rows) ? p.rows : [];
    p.cols = Array.isArray(p.cols) ? p.cols : [];
    p.values = Array.isArray(p.values) ? p.values : [];
    p.rowSubtotals = p.rowSubtotals || Object.create(null);

    var colMap = Object.create(null);
    leafCols.forEach(function (c) { colMap[c.dataIndx] = c; });

    var usedSet = Object.create(null);
    p.rows.forEach(function (f) { usedSet[f] = true; });
    p.cols.forEach(function (f) { usedSet[f] = true; });
    p.values.forEach(function (v) { if (v && v.field) usedSet[v.field] = true; });

    var fieldsHtml = leafCols.map(function (c) {
      var checked = usedSet[c.dataIndx] ? 'checked' : '';
      var title = escHtml(c.title || c.dataIndx);
      var fld = escHtml(c.dataIndx);
      return '<div class="dg-pv-field-item" draggable="true" data-field="' + fld + '">' +
        '<label class="dg-pv-field-label">' +
          '<input type="checkbox" class="dg-pv-chk" data-field="' + fld + '" ' + checked + '> ' +
          '<span title="' + title + '">' + title + '</span>' +
        '</label>' +
      '</div>';
    }).join('');

    var rowsPills = p.rows.length
      ? p.rows.map(function (f, idx) {
          var lbl = colMap[f] ? (colMap[f].title || f) : f;
          var subBtn = '<span class="dg-pv-pill-sub ' + (p.rowSubtotals[f] ? 'dg-on' : '') + '" data-field="' + escHtml(f) + '" title="Toggle Subtotal">&Sigma;</span>';
          return '<span class="dg-pv-pill" draggable="true" data-zone="rows" data-idx="' + idx + '" data-field="' + escHtml(f) + '">' +
            escHtml(lbl) + subBtn +
            '<span class="dg-pv-pill-rm" data-zone="rows" data-idx="' + idx + '">&times;</span></span>';
        }).join('')
      : '<span class="dg-pv-zone-empty">Drag field here</span>';

    var colsPills = p.cols.length
      ? p.cols.map(function (f, idx) {
          var lbl = colMap[f] ? (colMap[f].title || f) : f;
          return '<span class="dg-pv-pill" draggable="true" data-zone="cols" data-idx="' + idx + '" data-field="' + escHtml(f) + '">' +
            escHtml(lbl) +
            '<span class="dg-pv-pill-rm" data-zone="cols" data-idx="' + idx + '">&times;</span></span>';
        }).join('')
      : '<span class="dg-pv-zone-empty">Drag field here</span>';

    var valsPills = p.values.length
      ? p.values.map(function (v, idx) {
          var lbl = v.field ? (colMap[v.field] ? (colMap[v.field].title || v.field) : v.field) : 'Rows';
          var aggOpts = ['sum', 'count', 'distinct', 'avg', 'min', 'max'].map(function (a) {
            var txt = a === 'distinct' ? 'COUNT DISTINCT' : a.toUpperCase();
            return '<option value="' + a + '" ' + ((v.agg || 'sum') === a ? 'selected' : '') + '>' + txt + '</option>';
          }).join('');
          return '<span class="dg-pv-pill" draggable="true" data-zone="values" data-idx="' + idx + '" data-field="' + escHtml(v.field) + '">' +
            '<select class="dg-pv-pill-agg" data-idx="' + idx + '">' + aggOpts + '</select> ' +
            escHtml(lbl) +
            '<span class="dg-pv-pill-rm" data-zone="values" data-idx="' + idx + '">&times;</span></span>';
        }).join('')
      : '<span class="dg-pv-zone-empty">Drag field here</span>';

    this.$pivotPanel.toggleClass('dg-open', this.state.pivotActive).html(
      '<div class="dg-pv-head">' +
        '<span>PivotTable Fields</span>' +
        '<button type="button" class="dg-btn dg-pv-reset" style="height:22px;padding:0 7px;font-size:11px;">Reset</button>' +
      '</div>' +
      '<div class="dg-pv-body">' +
        '<div>' +
          '<div class="dg-pv-section-title">Choose Fields</div>' +
          '<div class="dg-pv-fields">' + fieldsHtml + '</div>' +
        '</div>' +
        '<div class="dg-pv-zones">' +
          '<div class="dg-pv-zone" data-zone="rows">' +
            '<div class="dg-pv-section-title">&#9776; Rows</div>' +
            '<div class="dg-pv-zone-list">' + rowsPills + '</div>' +
          '</div>' +
          '<div class="dg-pv-zone" data-zone="cols">' +
            '<div class="dg-pv-section-title">&#9707; Columns</div>' +
            '<div class="dg-pv-zone-list">' + colsPills + '</div>' +
          '</div>' +
          '<div class="dg-pv-zone" data-zone="values">' +
            '<div class="dg-pv-section-title">&Sigma; Values</div>' +
            '<div class="dg-pv-zone-list">' + valsPills + '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  };

  dqGrid.prototype._activeColumns = function () {
    return this.state.pivotActive ? this.state.pivotCols : this.opts.columns;
  };

  dqGrid.prototype._renderHeader = function () {
    var self = this;
    var cols = this._activeColumns();
    var leafCols = this._flattenLeafColumns(cols);

    var getDepth = function (list) {
      var d = 1;
      (list || []).forEach(function (c) {
        if (Array.isArray(c.colModel) && c.colModel.length) {
          d = Math.max(d, 1 + getDepth(c.colModel));
        }
    });
      return d;
    };

    var countLeaves = function (c) {
      if (!Array.isArray(c.colModel) || !c.colModel.length) return 1;
      var sum = 0;
      c.colModel.forEach(function (sub) { sum += countLeaves(sub); });
      return sum;
    };

    var showChk = (this.opts.rowSelect === 'multi' && !this.state.pivotActive);
    var maxDepth = getDepth(cols);
    var pinOffsets = this._computePinnedOffsets(leafCols);
    var headerRows = [];
    for (var r = 0; r < maxDepth; r++) headerRows.push('');

    if (showChk) {
      headerRows[0] += '<th class="dg-th dg-th-chk" rowspan="' + maxDepth + '"><input type="checkbox" class="dg-chk dg-chk-all" title="Select All"></th>';
    }

    var buildRows = function (list, depth) {
      (list || []).forEach(function (c) {
        if (Array.isArray(c.colModel) && c.colModel.length) {
          var span = countLeaves(c);
          headerRows[depth] += '<th class="dg-th" colspan="' + span + '" style="text-align:center;">' + escHtml(c.title) + '</th>';
          buildRows(c.colModel, depth + 1);
        } else {
          headerRows[depth] += self._thHtml(c, maxDepth - depth, pinOffsets[c.dataIndx]);
        }
      });
    };
    buildRows(cols, 0);

    var html = headerRows.map(function (rowStr) { return '<tr>' + rowStr + '</tr>'; }).join('');

    if (this.opts.columnFilter === 'row' && !this.state.pivotActive) {
      var chkFlt = showChk ? '<th class="dg-filter-th dg-th-chk"></th>' : '';
      html += '<tr>' + chkFlt + leafCols.map(function (c) {
        if (c.filter === false || c.dataIndx === '__pb_actions') {
          return '<th class="dg-filter-th"></th>';
        }
        var rawF = self.state.colFilters[c.dataIndx];
        var curVal = (rawF && typeof rawF === 'object') ? (rawF.val || '') : (rawF || '');
        return '<th class="dg-filter-th"><input type="text" class="dg-col-filter" data-col="' + escHtml(c.dataIndx) + '" value="' + escHtml(curVal) + '" placeholder="Filter..."></th>';
      }).join('') + '</tr>';
    }

    var colGroupHtml = (showChk ? '<col style="width:36px;">' : '') + leafCols.map(function (c) {
      var w = c.width ? parseInt(c.width, 10) : 120;
      return '<col style="width:' + w + 'px;">';
    }).join('');
    if (this.$colgroup) this.$colgroup.html(colGroupHtml);

    this.$table.find('.dg-thead').html(html);
  };

  dqGrid.prototype._thHtml = function (c, rowspan, pinLeft) {
    var canSort = this.opts.sortable && c.sortable !== false && c.dataIndx !== '__pb_actions';
    var sortEntry = null;
    var sortRank = '';
    for (var si = 0; si < this.state.sortModel.length; si++) {
      if (this.state.sortModel[si].col === c.dataIndx) {
        sortEntry = this.state.sortModel[si];
        if (this.state.sortModel.length > 1) sortRank = '<sup>' + (si + 1) + '</sup>';
        break;
      }
    }
    if (!sortEntry && this.state.sortBy === c.dataIndx) {
      sortEntry = { col: c.dataIndx, dir: this.state.sortDir };
    }
    var ind = sortEntry ? '<span class="dg-sort-ind">' + (sortEntry.dir === 'desc' ? '&#9660;' : '&#9650;') + sortRank + '</span>' : '';
    var gMode = this.state.groupModeActive && !this.state.pivotActive && c.groupable !== false && c.dataIndx !== '__pb_actions';
    var gFields = gMode ? this._getGroupFields() : [];
    var isGrouped = gMode && gFields.indexOf(c.dataIndx) !== -1;
    var grpBtn = gMode
      ? '<span class="dg-th-grp-btn ' + (isGrouped ? 'dg-on' : '') + '" data-col="' + escHtml(c.dataIndx) + '" title="' + (isGrouped ? 'Ungroup' : 'Group by this column') + '">&#8862;</span>'
      : '';
    var usePopFlt = (this.opts.columnFilter === 'popover' || this.opts.columnFilter === true) && !this.state.pivotActive && c.filter !== false && c.dataIndx !== '__pb_actions';
    var fltEntry = this.state.colFilters[c.dataIndx];
    var hasFlt = !!(fltEntry && ((typeof fltEntry === 'object' && fltEntry.val !== '') || (typeof fltEntry === 'string' && fltEntry !== '')));
    var fltIcon = usePopFlt
      ? '<span class="dg-th-icon dg-th-flt-btn ' + (hasFlt ? 'dg-on' : '') + '" data-col="' + escHtml(c.dataIndx) + '" title="Filter column">&#9776;</span>'
      : '';
    var menuIcon = (this.opts.headerMenu !== false && !this.state.pivotActive && c.dataIndx !== '__pb_actions')
      ? '<span class="dg-th-icon dg-th-menu-btn" data-col="' + escHtml(c.dataIndx) + '" title="Column menu">&#8942;</span>'
      : '';
    var actionsHtml = (fltIcon || menuIcon || grpBtn)
      ? '<span class="dg-th-actions">' + grpBtn + fltIcon + menuIcon + '</span>'
      : '';
    var resizer = (this.opts.resizable !== false && c.resizable !== false && c.dataIndx !== '__pb_actions')
      ? '<span class="dg-col-resizer" data-col="' + escHtml(c.dataIndx) + '"></span>'
      : '';
    var pinCls = pinLeft != null ? ' dg-pinned-left' : '';
    var pinStyle = pinLeft != null ? 'left:' + pinLeft + 'px;' : '';
    var w = c.width ? 'width:' + parseInt(c.width, 10) + 'px;' : '';
    var al = c.align ? 'text-align:' + escHtml(c.align) + ';' : '';
    return '<th class="dg-th ' + (canSort ? 'dg-th-sortable' : '') + pinCls + '" ' +
      (gMode ? 'draggable="true" ' : '') +
      (rowspan > 1 ? 'rowspan="' + rowspan + '" ' : '') +
      'data-col="' + escHtml(c.dataIndx) + '" style="' + w + al + pinStyle + '">' +
      actionsHtml + escHtml(c.title || c.dataIndx) + ind + resizer + '</th>';
  };

  dqGrid.prototype._rebuildIndices = function () {
    var raw = this.state.rawData;
    var n = raw.length;
    var gSearch = (this.state.globalSearch || '').toLowerCase().trim();
    var pSearch = (this.state.pickerSearch || '').toLowerCase().trim();
    var pCol = this.state.pickerCol;
    var colFlts = [];
    var k;

    for (k in this.state.colFilters) {
      if (Object.prototype.hasOwnProperty.call(this.state.colFilters, k)) {
        var rawFlt = this.state.colFilters[k];
        if (rawFlt && typeof rawFlt === 'object') {
          var fv = String(rawFlt.val == null ? '' : rawFlt.val).trim();
          var fv2 = String(rawFlt.val2 == null ? '' : rawFlt.val2).trim();
          if (fv || fv2) {
            var inList = rawFlt.op === 'in'
              ? fv.split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean)
              : null;
            colFlts.push({ col: k, op: rawFlt.op || 'contains', val: fv, val2: fv2, valLow: fv.toLowerCase(), inList: inList, isDate: !!rawFlt.isDate });
          }
        } else {
          var v = String(rawFlt || '').toLowerCase().trim();
          if (v) colFlts.push({ col: k, op: 'contains', val: v, valLow: v });
        }
      }
    }

    var hasFilter = colFlts.length > 0 || !!pSearch || !!gSearch;
    var sortList = (this.state.sortModel && this.state.sortModel.length)
      ? this.state.sortModel
      : (this.state.sortBy ? [{ col: this.state.sortBy, dir: this.state.sortDir }] : []);
    var hasSort = !!(sortList.length && !this.state.pivotActive);
    var groupFields = !this.state.pivotActive ? this._getGroupFields() : [];

    // Fast path for huge local datasets (1M - 2M+ rows) when no filter/sort/group is active
    if (!hasFilter && !hasSort && !groupFields.length) {
      this.state.viewIndices = null;
      this.state.groupedItems = null;
      this.state.totalRecords = n;
      if (this.state.pivotActive) {
        this._computePivot();
      }
      return;
    }

    var leafCols = this._flattenLeafColumns(this.opts.columns).filter(function (c) { return c.dataIndx !== '__pb_actions'; });
    var indices = [];
    var i, j, row, match, cellVal;

    if (!hasFilter) {
      indices = new Array(n);
      for (i = 0; i < n; i++) indices[i] = i;
    } else {
      for (i = 0; i < n; i++) {
        row = raw[i];
        match = true;

        for (j = 0; j < colFlts.length; j++) {
          var flt = colFlts[j];
          var rawVal = row[flt.col];
          var strLow = String(rawVal == null ? '' : rawVal).toLowerCase();
          var op = flt.op;
          var okF = true;
          if (op === 'contains') {
            okF = strLow.indexOf(flt.valLow) !== -1;
          } else if (op === 'starts') {
            okF = strLow.indexOf(flt.valLow) === 0;
          } else if (op === 'ends') {
            okF = strLow.slice(-flt.valLow.length) === flt.valLow;
          } else if (op === 'eq') {
            if (flt.isDate) {
              okF = formatDateValue(rawVal, 'YYYY-MM-DD') === flt.val;
            } else {
              var nA = Number(rawVal), nB = Number(flt.val);
              okF = (!isNaN(nA) && !isNaN(nB) && rawVal !== '') ? (nA === nB) : (strLow === flt.valLow);
            }
          } else if (op === 'in') {
            var cmpTarget = flt.isDate ? formatDateValue(rawVal, 'YYYY-MM-DD').toLowerCase() : strLow;
            okF = !!(flt.inList && flt.inList.indexOf(cmpTarget) !== -1);
          } else if (op === 'before' || op === 'after') {
            var dRow = formatDateValue(rawVal, 'YYYY-MM-DD');
            okF = dRow ? (op === 'before' ? dRow < flt.val : dRow > flt.val) : false;
          } else if (op === 'between') {
            if (flt.isDate) {
              var dBtw = formatDateValue(rawVal, 'YYYY-MM-DD');
              okF = !!dBtw && (!flt.val || dBtw >= flt.val) && (!flt.val2 || dBtw <= flt.val2);
            } else {
              var numB = Number(rawVal);
              if (isNaN(numB) || rawVal === '' || rawVal == null) okF = false;
              else okF = (flt.val === '' || numB >= Number(flt.val)) && (flt.val2 === '' || numB <= Number(flt.val2));
            }
          } else if (op === 'gt' || op === 'lt' || op === 'gte' || op === 'lte') {
            var numR = Number(rawVal), numT = Number(flt.val);
            if (isNaN(numR) || isNaN(numT) || rawVal === '') okF = false;
            else if (op === 'gt') okF = numR > numT;
            else if (op === 'lt') okF = numR < numT;
            else if (op === 'gte') okF = numR >= numT;
            else okF = numR <= numT;
          }
          if (!okF) { match = false; break; }
        }
        if (!match) continue;

        if (pSearch) {
          if (pCol && pCol !== '__ALL__') {
            cellVal = String(row[pCol] == null ? '' : row[pCol]).toLowerCase();
            if (cellVal.indexOf(pSearch) === -1) continue;
          } else {
            var foundP = false;
            for (j = 0; j < leafCols.length; j++) {
              cellVal = String(row[leafCols[j].dataIndx] == null ? '' : row[leafCols[j].dataIndx]).toLowerCase();
              if (cellVal.indexOf(pSearch) !== -1) { foundP = true; break; }
            }
            if (!foundP) continue;
          }
        }

        if (gSearch) {
          var foundG = false;
          for (j = 0; j < leafCols.length; j++) {
            cellVal = String(row[leafCols[j].dataIndx] == null ? '' : row[leafCols[j].dataIndx]).toLowerCase();
            if (cellVal.indexOf(gSearch) !== -1) { foundG = true; break; }
          }
          if (!foundG) continue;
        }

        indices.push(i);
      }
    }

    // Local sorting (single or multi-column)
    if (hasSort) {
      indices.sort(function (aIdx, bIdx) {
        for (var s = 0; s < sortList.length; s++) {
          var sCol = sortList[s].col;
          var dir = sortList[s].dir === 'desc' ? -1 : 1;
          var va = raw[aIdx][sCol];
          var vb = raw[bIdx][sCol];
          if (va == null && vb == null) continue;
          if (va == null) return -1 * dir;
          if (vb == null) return 1 * dir;
          var na = Number(va);
          var nb = Number(vb);
          if (!isNaN(na) && !isNaN(nb) && va !== '' && vb !== '') {
            if (na !== nb) return (na - nb) * dir;
          } else {
            var cmp = String(va).localeCompare(String(vb));
            if (cmp !== 0) return cmp * dir;
          }
        }
        return 0;
      });
    }

    this.state.viewIndices = indices;
    this.state.totalRecords = indices.length;
    this.state.groupedItems = null;

    if (this.state.pivotActive) {
      this._computePivot();
    } else if (groupFields.length) {
      this._buildGroupedItems(groupFields);
    }
  };

  dqGrid.prototype._computeColSummary = function (col, raw, rowIdxList) {
    var mode = col.summary;
    if (typeof mode === 'function') return String(mode(raw, rowIdxList));
    var len = rowIdxList ? rowIdxList.length : raw.length;
    var numFmt = typeof Intl !== 'undefined' ? new Intl.NumberFormat('en-US') : null;
    var fmt = function (v) { return numFmt ? numFmt.format(v) : String(v); };

    if (mode === 'count') return fmt(len);
    if (mode === 'distinct') {
    var seen = Object.create(null);
      var uniq = 0;
      for (var d = 0; d < len; d++) {
        var rr = raw[rowIdxList ? rowIdxList[d] : d];
        var dv = rr ? rr[col.dataIndx] : null;
        if (dv != null && dv !== '') {
          var key = String(dv);
          if (!seen[key]) { seen[key] = true; uniq++; }
        }
      }
      return fmt(uniq);
    }

    var sum = 0, cnt = 0, min = null, max = null;
    for (var i = 0; i < len; i++) {
      var r = raw[rowIdxList ? rowIdxList[i] : i];
      var val = r ? Number(r[col.dataIndx]) : NaN;
      if (!isNaN(val)) {
        sum += val;
        cnt++;
        if (min === null || val < min) min = val;
        if (max === null || val > max) max = val;
      }
    }
    var out = mode === 'avg' ? (cnt ? sum / cnt : 0) : (mode === 'min' ? (min === null ? 0 : min) : (mode === 'max' ? (max === null ? 0 : max) : sum));
    out = Math.round(out * 100) / 100;
    return fmt(out);
  };

  dqGrid.prototype._buildGroupedItems = function (groupFields) {
    var gFields = Array.isArray(groupFields) ? groupFields.filter(Boolean) : (groupFields ? [groupFields] : []);
    if (!gFields.length) { this.state.groupedItems = null; return; }

    var raw = this.state.rawData;
    var indices = this.state.viewIndices;
    var count = indices ? indices.length : raw.length;
    var leafCols = this._flattenLeafColumns(this._activeColumns());
    var sumCols = (this.opts.groupSubtotal && this.opts.subtotalMode !== 'page') ? leafCols.filter(function (c) { return !!c.summary; }) : [];
    var numFmt = typeof Intl !== 'undefined' ? new Intl.NumberFormat('en-US') : null;

    var titleMap = Object.create(null);
    leafCols.forEach(function (c) { titleMap[c.dataIndx] = c.title || c.dataIndx; });

    var allIdx = new Array(count);
    for (var i = 0; i < count; i++) allIdx[i] = indices ? indices[i] : i;

    var items = [];
    var self = this;

    var buildLevel = function (lvl, idxList, prefixKey) {
      var gf = gFields[lvl];
      var colTitle = titleMap[gf] || gf;
      var groups = Object.create(null);
      var order = [];

      for (var j = 0; j < idxList.length; j++) {
        var ridx = idxList[j];
        var r = raw[ridx];
        var val = String(r && r[gf] != null ? r[gf] : '(Blank)');
        if (!groups[val]) {
          groups[val] = [];
          order.push(val);
        }
        groups[val].push(ridx);
      }
      order.sort();

      for (var g = 0; g < order.length; g++) {
        var gk = order[g];
        var fullKey = prefixKey ? (prefixKey + '||' + gk) : gk;
        var gRows = groups[gk];
        var isCol = !!self.state.collapsedGroups[fullKey];
        items.push({ type: 'group', key: fullKey, label: gk, title: colTitle, level: lvl, count: gRows.length, collapsed: isCol });
        if (!isCol) {
          if (lvl < gFields.length - 1) {
            buildLevel(lvl + 1, gRows, fullKey);
          } else {
            for (var k = 0; k < gRows.length; k++) {
              items.push({ type: 'row', ridx: gRows[k] });
            }
          }
          if (sumCols.length) {
            var subVals = Object.create(null);
            for (var sc = 0; sc < sumCols.length; sc++) {
              subVals[sumCols[sc].dataIndx] = self._computeColSummary(sumCols[sc], raw, gRows);
            }
            items.push({ type: 'subtotal', key: gk, level: lvl, totals: subVals });
          }
        }
      }
    };

    buildLevel(0, allIdx, '');
    this.state.groupedItems = items;
    this.state.totalRecords = items.length;
  };

  dqGrid.prototype._computePivot = function () {
    var p = this.opts.pivot || {};
    var rowFields = Array.isArray(p.rows) ? p.rows.filter(Boolean) : [];
    var colFields = Array.isArray(p.cols) ? p.cols.filter(Boolean) : [];
    var valSpecs = (Array.isArray(p.values) && p.values.length)
      ? p.values
      : [{ field: '', agg: 'count' }];

    var raw = this.state.rawData;
    var indices = this.state.viewIndices;
    var count = indices ? indices.length : raw.length;

    if (!rowFields.length) {
      this.state.pivotRows = [];
      this.state.pivotCols = [{ title: 'Drag a field to Rows in the right panel', dataIndx: '_msg', width: 320 }];
      this.state.totalRecords = 0;
      return;
    }

    var allLeaf = this._flattenLeafColumns(this.opts.columns, true);
    var titleMap = Object.create(null);
    allLeaf.forEach(function (c) { titleMap[c.dataIndx] = c.title || c.dataIndx; });

    var SEP = '\u0001';
    var groups = Object.create(null);
    var rowMeta = Object.create(null);
    var rowKeys = [];
    var colTree = Object.create(null);
    var colPaths = Object.create(null);
    var rowDistAll = Object.create(null);
    var colDistAll = Object.create(null);
    var grandDistAll = valSpecs.map(function (vs) { return vs.agg === 'distinct' ? Object.create(null) : null; });
    var i, r, rf, cf, vf, rParts, cParts, rk, ck, v, num;

    for (i = 0; i < count; i++) {
      r = raw[indices ? indices[i] : i];

      rParts = [];
      for (rf = 0; rf < rowFields.length; rf++) {
        rParts.push(String(r[rowFields[rf]] == null ? '(Blank)' : r[rowFields[rf]]));
      }
      rk = rParts.join(SEP);

      if (!groups[rk]) {
        groups[rk] = Object.create(null);
        rowMeta[rk] = rParts;
        rowKeys.push(rk);
        rowDistAll[rk] = valSpecs.map(function (vs) { return vs.agg === 'distinct' ? Object.create(null) : null; });
      }

      if (colFields.length) {
        cParts = [];
        var node = colTree;
        for (cf = 0; cf < colFields.length; cf++) {
          var cv = String(r[colFields[cf]] == null ? '(Blank)' : r[colFields[cf]]);
          cParts.push(cv);
          if (!node[cv]) node[cv] = Object.create(null);
          node = node[cv];
        }
        ck = cParts.join(SEP);
        colPaths[ck] = cParts;
      } else {
        ck = '__VAL__';
        colPaths[ck] = [];
      }

      if (!groups[rk][ck]) {
        groups[rk][ck] = valSpecs.map(function (vs) {
          return { count: 0, sum: 0, min: null, max: null, distinct: vs.agg === 'distinct' ? Object.create(null) : null };
        });
      }

      var buckets = groups[rk][ck];
      for (vf = 0; vf < valSpecs.length; vf++) {
        var b = buckets[vf];
        b.count += 1;
        var fld = valSpecs[vf].field;
        v = fld ? r[fld] : 1;
        if (b.distinct && v != null && v !== '') {
          var sv = String(v);
          b.distinct[sv] = true;
          if (rowDistAll[rk][vf]) rowDistAll[rk][vf][sv] = true;
          if (grandDistAll[vf]) grandDistAll[vf][sv] = true;
          var cdKey = ck + SEP + vf;
          if (!colDistAll[cdKey]) colDistAll[cdKey] = Object.create(null);
          colDistAll[cdKey][sv] = true;
        }
        num = Number(v);
        if (!isNaN(num) && v !== '' && v != null) {
          b.sum += num;
          if (b.min === null || num < b.min) b.min = num;
          if (b.max === null || num > b.max) b.max = num;
        }
      }
    }

    rowKeys.sort();
    var numFmt = typeof Intl !== 'undefined' ? new Intl.NumberFormat('en-US') : null;
    var fmtNum = function (ui) {
      var n = Number(ui.cellData);
      return isNaN(n) ? escHtml(ui.cellData) : (numFmt ? numFmt.format(n) : String(n));
    };

    var evalBucket = function (b, agg) {
      if (!b || b.count === 0) return 0;
      if (agg === 'count') return b.count;
      if (agg === 'distinct') return b.distinct ? Object.keys(b.distinct).length : 0;
      if (agg === 'sum') return Math.round(b.sum * 100) / 100;
      if (agg === 'avg') return Math.round((b.sum / b.count) * 100) / 100;
      if (agg === 'min') return b.min === null ? 0 : b.min;
      if (agg === 'max') return b.max === null ? 0 : b.max;
      return b.count;
    };

    // 1. Build multi-column Row headers
    var pCols = rowFields.map(function (rfName, idx) {
      return {
        title: titleMap[rfName] || rfName,
        dataIndx: '__pv_r_' + idx,
        width: 150,
        align: 'left'
      };
    });

    // 2. Build multi-level Column headers recursively from colTree
    var leafColSpecs = []; // [{ ck, vi, dataIndx }]
    var colIdxSeq = 0;

    var valLabel = function (vs) {
      var agg = vs.agg === 'distinct' ? 'COUNT DISTINCT' : (vs.agg || 'count').toUpperCase();
      var lbl = vs.field ? (titleMap[vs.field] || vs.field) : 'Rows';
      return agg + ' of ' + lbl;
    };

    if (!colFields.length) {
      valSpecs.forEach(function (vs, vi) {
        var dx = '__pv_v_' + (colIdxSeq++);
        leafColSpecs.push({ ck: '__VAL__', vi: vi, dataIndx: dx });
        pCols.push({
          title: valLabel(vs),
          dataIndx: dx,
          width: 140,
          align: 'right',
          render: fmtNum
        });
      });
    } else {
      var buildTreeCols = function (node, pathArr) {
        var keys = Object.keys(node).sort();
        return keys.map(function (k) {
          var nextPath = pathArr.concat([k]);
          var childNode = node[k];
          if (Object.keys(childNode).length > 0) {
            return {
              title: k,
              colModel: buildTreeCols(childNode, nextPath)
            };
          }
          var ckFull = nextPath.join(SEP);
          if (valSpecs.length === 1) {
            var dx1 = '__pv_v_' + (colIdxSeq++);
            leafColSpecs.push({ ck: ckFull, vi: 0, dataIndx: dx1 });
            return {
              title: k,
              dataIndx: dx1,
              width: 125,
              align: 'right',
              render: fmtNum
            };
          }
          return {
            title: k,
            colModel: valSpecs.map(function (vs, vi) {
              var dxN = '__pv_v_' + (colIdxSeq++);
              leafColSpecs.push({ ck: ckFull, vi: vi, dataIndx: dxN });
              return {
                title: valLabel(vs),
                dataIndx: dxN,
                width: 120,
                align: 'right',
                render: fmtNum
              };
            })
          };
        });
      };
      pCols = pCols.concat(buildTreeCols(colTree, []));

      // Total column(s) per value spec
      if (valSpecs.length === 1) {
        pCols.push({ title: 'TOTAL', dataIndx: '__pv_tot_0', width: 130, align: 'right', render: fmtNum });
      } else {
        pCols.push({
          title: 'TOTAL',
          colModel: valSpecs.map(function (vs, vi) {
            return { title: valLabel(vs), dataIndx: '__pv_tot_' + vi, width: 125, align: 'right', render: fmtNum };
          })
        });
      }
    }

    // 3. Build Pivot Rows + Optional Per-Level Subtotals + Grand Total
    var rowSubtotals = p.rowSubtotals || {};
    var hasSub = rowFields.some(function (rf) { return !!rowSubtotals[rf]; });

    var grandLeafTotals = Object.create(null);
    var grandValTotals = valSpecs.map(function () { return 0; });

    var rawPivotRows = rowKeys.map(function (rkName) {
      var obj = { _parts: rowMeta[rkName] };
      var rPartsArr = rowMeta[rkName];
      for (var ri = 0; ri < rowFields.length; ri++) {
        obj['__pv_r_' + ri] = rPartsArr[ri];
      }
      var rowSums = valSpecs.map(function () { return 0; });

      for (var li = 0; li < leafColSpecs.length; li++) {
        var lc = leafColSpecs[li];
        var bArr = groups[rkName][lc.ck];
        var val = bArr ? evalBucket(bArr[lc.vi], valSpecs[lc.vi].agg || 'count') : 0;
        obj[lc.dataIndx] = val;
        rowSums[lc.vi] += Number(val) || 0;
        grandLeafTotals[lc.dataIndx] = (grandLeafTotals[lc.dataIndx] || 0) + (Number(val) || 0);
      }

      if (colFields.length) {
        for (var vi2 = 0; vi2 < valSpecs.length; vi2++) {
          if (valSpecs[vi2].agg === 'distinct') {
            obj['__pv_tot_' + vi2] = rowDistAll[rkName][vi2] ? Object.keys(rowDistAll[rkName][vi2]).length : 0;
          } else {
            var rt = Math.round(rowSums[vi2] * 100) / 100;
            obj['__pv_tot_' + vi2] = rt;
            grandValTotals[vi2] += rt;
          }
        }
      }
      return obj;
    });

    var pRows = [];
    if (!hasSub) {
      pRows = rawPivotRows;
    } else {
      var aggSlice = function (sliceRows, dx, agg) {
        if (!sliceRows.length) return 0;
        var a = (agg || 'sum').toLowerCase();
        if (a === 'min') {
          var mn = Number(sliceRows[0][dx]) || 0;
          for (var i = 1; i < sliceRows.length; i++) {
            var v = Number(sliceRows[i][dx]) || 0;
            if (v < mn) mn = v;
          }
          return Math.round(mn * 100) / 100;
        }
        if (a === 'max') {
          var mx = Number(sliceRows[0][dx]) || 0;
          for (var j = 1; j < sliceRows.length; j++) {
            var v2 = Number(sliceRows[j][dx]) || 0;
            if (v2 > mx) mx = v2;
          }
          return Math.round(mx * 100) / 100;
        }
        var sum = 0;
        for (var k = 0; k < sliceRows.length; k++) sum += Number(sliceRows[k][dx]) || 0;
        if (a === 'avg') return Math.round((sum / sliceRows.length) * 100) / 100;
        return Math.round(sum * 100) / 100; // sum or count
      };

      var emitSubtotal = function (lvl, labelVal, sliceRows) {
        var subObj = { __isSubtotal: true, __subLevel: lvl };
        for (var ri = 0; ri < rowFields.length; ri++) {
          subObj['__pv_r_' + ri] = ri === lvl ? (labelVal + ' Total') : '';
        }
        for (var li = 0; li < leafColSpecs.length; li++) {
          var lc = leafColSpecs[li];
          var agg = valSpecs[lc.vi] ? valSpecs[lc.vi].agg : 'sum';
          subObj[lc.dataIndx] = aggSlice(sliceRows, lc.dataIndx, agg);
        }
        if (colFields.length) {
          for (var vi = 0; vi < valSpecs.length; vi++) {
            var td = '__pv_tot_' + vi;
            subObj[td] = aggSlice(sliceRows, td, valSpecs[vi].agg);
          }
        }
        pRows.push(subObj);
      };

      var walkLevels = function (lvl, slice) {
        var hasSubAtLvl = !!rowSubtotals[rowFields[lvl]];
        if (lvl >= rowFields.length - 1) {
          for (var i = 0; i < slice.length; i++) {
            pRows.push(slice[i]);
            if (hasSubAtLvl) {
              emitSubtotal(lvl, slice[i]._parts[lvl], [slice[i]]);
            }
          }
          return;
        }
        var startIdx = 0;
        while (startIdx < slice.length) {
          var gVal = slice[startIdx]._parts[lvl];
          var endIdx = startIdx + 1;
          while (endIdx < slice.length && slice[endIdx]._parts[lvl] === gVal) {
            if (hasSubAtLvl) slice[endIdx]['__pv_r_' + lvl] = '';
            endIdx++;
          }
          var subSlice = slice.slice(startIdx, endIdx);
          walkLevels(lvl + 1, subSlice);
          if (hasSubAtLvl) {
            emitSubtotal(lvl, gVal, subSlice);
          }
          startIdx = endIdx;
        }
      };

      walkLevels(0, rawPivotRows);
    }

    if (pRows.length) {
      var totObj = { __isTotal: true, __pv_r_0: 'GRAND TOTAL' };
      for (var ri2 = 1; ri2 < rowFields.length; ri2++) totObj['__pv_r_' + ri2] = '';
      for (var li2 = 0; li2 < leafColSpecs.length; li2++) {
        var lc2 = leafColSpecs[li2];
        var dx = lc2.dataIndx;
        if (valSpecs[lc2.vi] && valSpecs[lc2.vi].agg === 'distinct') {
          var cdObj = colDistAll[lc2.ck + SEP + lc2.vi];
          totObj[dx] = cdObj ? Object.keys(cdObj).length : 0;
        } else {
          totObj[dx] = Math.round((grandLeafTotals[dx] || 0) * 100) / 100;
        }
      }
      if (colFields.length) {
        for (var vi3 = 0; vi3 < valSpecs.length; vi3++) {
          if (valSpecs[vi3].agg === 'distinct') {
            totObj['__pv_tot_' + vi3] = grandDistAll[vi3] ? Object.keys(grandDistAll[vi3]).length : 0;
          } else {
            totObj['__pv_tot_' + vi3] = Math.round(grandValTotals[vi3] * 100) / 100;
          }
        }
      }
      pRows.push(totObj);
    }

    this.state.pivotCols = pCols;
    this.state.pivotRows = pRows;
    this.state.totalRecords = pRows.length;
  };

  dqGrid.prototype._renderBody = function () {
    var tbodyEl = this.$tbodyEl;
    var leafCols = this._flattenLeafColumns(this._activeColumns());
    var isPivot = this.state.pivotActive;
    var showChk = (this.opts.rowSelect === 'multi' && !isPivot);
    var colSpan = Math.max(1, leafCols.length + (showChk ? 1 : 0));

    if (this.state.loading) {
      tbodyEl.innerHTML = '<tr><td colspan="' + colSpan + '" class="dg-empty">Loading data...</td></tr>';
      return;
    }

    if (this.state.remoteError) {
      tbodyEl.innerHTML = '<tr><td colspan="' + colSpan + '" class="dg-empty dg-error">' + escHtml(this.state.remoteError) + '</td></tr>';
      return;
    }

    var grouped = !isPivot ? this.state.groupedItems : null;
    var total = isPivot
      ? this.state.pivotRows.length
      : (grouped
        ? grouped.length
        : (this.opts.dataMode === 'remote'
          ? this.state.rawData.length
          : (this.state.viewIndices ? this.state.viewIndices.length : this.state.rawData.length)));

    if (total === 0) {
      tbodyEl.innerHTML = '<tr><td colspan="' + colSpan + '" class="dg-empty">No matching records found.</td></tr>';
      return;
    }

    var startIdx = 0;
    var endIdx = total;
    var topSpace = 0;
    var bottomSpace = 0;
    var rh = this.opts.rowHeight;
    var MAX_VIRTUAL_HEIGHT = 12000000;

    if (this.opts.dataMode === 'local' && this.opts.virtualScroll) {
      var scrollTop = this.$vpEl.scrollTop || 0;
      var vpH = this.$vpEl.clientHeight || 350;
      var visibleCount = Math.ceil(vpH / rh);
      var totalVirtualH = total * rh;

      if (totalVirtualH <= MAX_VIRTUAL_HEIGHT) {
        startIdx = Math.max(0, Math.floor(scrollTop / rh) - this.opts.bufferRows);
        endIdx = Math.min(total, startIdx + visibleCount + (this.opts.bufferRows * 2));
        topSpace = startIdx * rh;
        bottomSpace = Math.max(0, (total - endIdx) * rh);
      } else {
        var maxScroll = Math.max(1, MAX_VIRTUAL_HEIGHT - vpH);
        var scrollRatio = Math.min(1, Math.max(0, scrollTop / maxScroll));
        var maxStart = Math.max(0, total - visibleCount);
        var anchorIdx = Math.floor(scrollRatio * maxStart);
        startIdx = Math.max(0, anchorIdx - this.opts.bufferRows);
        endIdx = Math.min(total, startIdx + visibleCount + (this.opts.bufferRows * 2));
        var renderedH = (endIdx - startIdx) * rh;
        var remainingVirtual = Math.max(0, MAX_VIRTUAL_HEIGHT - renderedH);
        topSpace = Math.round(scrollRatio * remainingVirtual);
        bottomSpace = Math.max(0, remainingVirtual - topSpace);
      }
    } else if (this.opts.dataMode === 'local' && !this.opts.virtualScroll) {
      startIdx = (this.state.page - 1) * this.state.pageSize;
      endIdx = Math.min(total, startIdx + this.state.pageSize);
    }

    var html = '';
    var pinOffsets = this._computePinnedOffsets(leafCols);
    if (topSpace > 0) {
      html += '<tr><td colspan="' + colSpan + '" class="dg-spacer-td" style="height:' + topSpace + 'px;"></td></tr>';
    }

    for (var i = startIdx; i < endIdx; i++) {
      if (grouped) {
        var gItem = grouped[i];
        if (gItem.type === 'group') {
          var caret = gItem.collapsed ? '&#9656;' : '&#9662;';
          var indent = (gItem.level || 0) * 18;
          html += '<tr class="dg-tr dg-tr-group" data-gkey="' + escHtml(gItem.key) + '">' +
            '<td class="dg-td" colspan="' + colSpan + '" style="padding-left:' + (8 + indent) + 'px;">' +
              '<span class="dg-grp-caret">' + caret + '</span>' +
              escHtml(gItem.title) + ': <span>' + escHtml(gItem.label != null ? gItem.label : gItem.key) + '</span>' +
              '<span class="dg-grp-count">(' + gItem.count.toLocaleString() + ' items)</span>' +
            '</td></tr>';
          continue;
        }
        if (gItem.type === 'subtotal') {
          html += '<tr class="dg-tr dg-tr-subtotal">' + (showChk ? '<td class="dg-td dg-td-chk"></td>' : '');
          for (var sc = 0; sc < leafCols.length; sc++) {
            var sCol = leafCols[sc];
            var sAl = sCol.align ? 'text-align:' + escHtml(sCol.align) + ';' : '';
            var sVal = sc === 0 ? 'Subtotal' : (gItem.totals[sCol.dataIndx] != null ? gItem.totals[sCol.dataIndx] : '');
            html += '<td class="dg-td" style="' + sAl + '">' + escHtml(sVal) + '</td>';
          }
          html += '</tr>';
          continue;
        }
      }

      var realIdx = grouped ? grouped[i].ridx : (this.state.viewIndices ? this.state.viewIndices[i] : i);
      var rowObj = isPivot
        ? this.state.pivotRows[i]
        : (this.opts.dataMode === 'remote' ? this.state.rawData[i] : this.state.rawData[realIdx]);
      var rowIdx = isPivot ? i : (this.opts.dataMode === 'remote' ? i : realIdx);
      var trCls = rowObj && rowObj.__isTotal
        ? 'dg-tr dg-tr-total'
        : (rowObj && rowObj.__isSubtotal ? 'dg-tr dg-tr-subtotal' : 'dg-tr');
      if (!isPivot && this.state.selectedRows[rowIdx]) trCls += ' dg-selected';

      html += '<tr class="' + trCls + '" data-ridx="' + rowIdx + '">';
      if (showChk) {
        var chkAttr = this.state.selectedRows[rowIdx] ? 'checked' : '';
        html += '<td class="dg-td dg-td-chk"><input type="checkbox" class="dg-chk dg-chk-row" data-ridx="' + rowIdx + '" ' + chkAttr + '></td>';
      }
      for (var c = 0; c < leafCols.length; c++) {
        var col = leafCols[c];
        var cellData = rowObj ? rowObj[col.dataIndx] : '';
        var rendered = typeof col.render === 'function'
          ? col.render({ cellData: cellData, rowData: rowObj, rowIndx: rowIdx })
          : escHtml((col.format || col.dateFormat) ? formatCellValue(cellData, col) : cellData);
        var al = col.align ? 'text-align:' + escHtml(col.align) + ';' : '';
        var pLeft = pinOffsets[col.dataIndx];
        var pCls = pLeft != null ? ' dg-pinned-left' : '';
        var pSty = pLeft != null ? 'left:' + pLeft + 'px;' : '';
        var isActCell = this.state.activeCell && this.state.activeCell.rowIdx === rowIdx && this.state.activeCell.colIdx === c;
        if (isActCell) pCls += ' dg-cell-active';
        html += '<td class="dg-td' + pCls + '" data-cidx="' + c + '" style="' + al + pSty + '" title="' + escHtml(typeof col.render === 'function' ? '' : cellData) + '">' + rendered + '</td>';
      }
      html += '</tr>';
    }

    // Page subtotal (paginated mode only)
    if (!isPivot && this.opts.groupSubtotal && this.opts.subtotalMode === 'page' && !this.opts.virtualScroll) {
      var pSumCols = leafCols.filter(function (c) { return !!c.summary; });
      if (pSumCols.length) {
        var pageRowIndices = [];
        for (var pi = startIdx; pi < endIdx; pi++) {
          if (grouped) {
            if (grouped[pi].type === 'row') pageRowIndices.push(grouped[pi].ridx);
          } else {
            pageRowIndices.push(this.state.viewIndices ? this.state.viewIndices[pi] : pi);
          }
        }
        html += '<tr class="dg-tr dg-tr-subtotal">' + (showChk ? '<td class="dg-td dg-td-chk"></td>' : '');
        for (var pk = 0; pk < leafCols.length; pk++) {
          var pcol = leafCols[pk];
          var pAl = pcol.align ? 'text-align:' + escHtml(pcol.align) + ';' : '';
          var ptxt = '';
          if (pk === 0 && !pcol.summary) ptxt = 'Page Subtotal';
          else if (pcol.summary) {
            ptxt = this._computeColSummary(pcol, this.state.rawData, pageRowIndices);
          }
          html += '<td class="dg-td" style="' + pAl + '">' + escHtml(ptxt) + '</td>';
        }
        html += '</tr>';
      }
    }

    if (bottomSpace > 0) {
      html += '<tr><td colspan="' + colSpan + '" class="dg-spacer-td" style="height:' + bottomSpace + 'px;"></td></tr>';
    }

    tbodyEl.innerHTML = html;
    this._renderSummaryFooter();
  };

  dqGrid.prototype._renderSummaryFooter = function () {
    if (!this.opts.footerSummary || this.state.pivotActive) {
      this.$tfoot.empty();
      return;
    }
    var leafCols = this._flattenLeafColumns(this._activeColumns());
    var hasAny = leafCols.some(function (c) { return !!c.summary; });
    if (!hasAny) {
      this.$tfoot.empty();
      return;
    }

    var raw = this.state.rawData;
    var indices = this.state.viewIndices;
    var self = this;

    var showChk = (this.opts.rowSelect === 'multi' && !this.state.pivotActive);
    var cells = leafCols.map(function (c, idx) {
      var al = c.align ? 'text-align:' + escHtml(c.align) + ';' : '';
      if (!c.summary) {
        return '<td class="dg-td" style="' + al + '">' + (idx === 0 ? 'TOTAL' : '') + '</td>';
      }
      var txt = self._computeColSummary(c, raw, indices);
      return '<td class="dg-td" style="' + al + '">' + escHtml(txt) + '</td>';
    }).join('');

    this.$tfoot.html('<tr>' + (showChk ? '<td class="dg-td dg-td-chk"></td>' : '') + cells + '</tr>');
  };

  dqGrid.prototype._renderFooter = function () {
    var total = this.state.totalRecords;
    var isRemote = this.opts.dataMode === 'remote';
    var usePager = isRemote || !this.opts.virtualScroll;

    if (!usePager) {
      this.$footer.html(
        '<div>Total: <strong>' + total.toLocaleString() + '</strong> rows</div>' +
        '<div>dqGrid v' + VERSION + '</div>'
      );
      return;
    }

    var ps = this.state.pageSize;
    var totalPages = Math.max(1, Math.ceil(total / ps));
    if (this.state.page > totalPages) this.state.page = totalPages;
    var from = total === 0 ? 0 : ((this.state.page - 1) * ps) + 1;
    var to = Math.min(total, this.state.page * ps);

    var sizeOpts = (this.opts.pageSizes || [25, 50, 100]).map(function (s) {
      return '<option value="' + s + '" ' + (s === ps ? 'selected' : '') + '>' + s + '</option>';
    }).join('');

    this.$footer.html(
      '<div class="dg-pager">' +
        '<button type="button" class="dg-btn dg-pg-first" ' + (this.state.page <= 1 ? 'disabled' : '') + '>&laquo;</button>' +
        '<button type="button" class="dg-btn dg-pg-prev" ' + (this.state.page <= 1 ? 'disabled' : '') + '>&lsaquo;</button>' +
        '<span>Page <strong>' + this.state.page + '</strong> of ' + totalPages + '</span>' +
        '<button type="button" class="dg-btn dg-pg-next" ' + (this.state.page >= totalPages ? 'disabled' : '') + '>&rsaquo;</button>' +
        '<button type="button" class="dg-btn dg-pg-last" ' + (this.state.page >= totalPages ? 'disabled' : '') + '>&raquo;</button>' +
        '<select class="dg-select dg-pg-size ml-1">' + sizeOpts + '</select>' +
      '</div>' +
      '<div>Showing ' + from + ' to ' + to + ' of <strong>' + total.toLocaleString() + '</strong> items</div>'
    );
  };

  dqGrid.prototype._fetchRemote = function () {
    var self = this;
    var r = this.opts.remote || {};
    if (!r.url) return;

    var requestId = ++this.state.remoteRequestId;
    if (this.state.remoteXhr && typeof this.state.remoteXhr.abort === 'function') {
      try { this.state.remoteXhr.abort(); } catch (ignore) {}
    }
    this.state.loading = true;
    this.state.remoteError = null;
    this.showLoader((this.opts.loader && this.opts.loader.text) || 'Loading data...');
    this._renderBody();

    var payload = typeof r.postData === 'function' ? r.postData(this.getQueryState()) : this.getQueryState();
    var isCurrent = function () { return self.state.remoteRequestId === requestId; };
    var fail = function (message) {
      if (!isCurrent()) return;
      self.state.loading = false;
      self.state.remoteXhr = null;
      self.state.remoteError = message || 'Unable to load remote data.';
      self.hideLoader();
      self._renderBody();
      self._renderFooter();
    };
    var parseResponse = function (res) {
      var parsed = typeof r.getData === 'function' ? r.getData(res) : res;
      if (Array.isArray(parsed)) parsed = { data: parsed };
      if (!parsed || typeof parsed !== 'object') throw new Error('Remote response must be an object or array.');
      var rows = Array.isArray(parsed.rows) ? parsed.rows : (Array.isArray(parsed.data) ? parsed.data : null);
      if (!rows) throw new Error('Remote response must contain an array in data or rows.');
      var total = parsed.totalRecords != null ? parsed.totalRecords : (parsed.total != null ? parsed.total : rows.length);
      if (typeof total !== 'number' || !isFinite(total) || total < 0) {
        throw new Error('Remote response total must be a non-negative number.');
      }
      return { data: rows, totalRecords: Math.floor(total) };
    };
    var ajaxOptions = {
      url: r.url,
      type: r.method || 'POST',
      data: payload,
      dataType: 'json',
      timeout: Math.max(0, parseInt(r.timeout, 10) || 15000),
      headers: r.headers || undefined,
      success: function (res) {
        if (!isCurrent()) return;
        var parsed;
        try {
          parsed = parseResponse(res);
        } catch (err) {
          fail(err && err.message ? err.message : 'Invalid remote response.');
          return;
        }
        self.state.loading = false;
        self.state.remoteXhr = null;
        self.state.remoteError = null;
        self.hideLoader();
        self.state.rawData = parsed.data;
        self.state.totalRecords = parsed.totalRecords;
        self._renderHeader();
        self._renderBody();
        self._renderFooter();
      },
      error: function (xhr, textStatus) {
        if (!isCurrent()) return;
        if (textStatus === 'abort') {
          fail('Remote request was aborted.');
        } else if (textStatus === 'timeout') {
          fail('Remote request timed out.');
        } else {
          fail('Remote request failed.');
        }
      }
    };
    this.state.remoteXhr = $.ajax(ajaxOptions);
  };

  dqGrid.prototype._bindEvents = function () {
    var self = this;
    var rafPending = false;

    this.$viewport.on('scroll.dqgrid', function () {
      if (self.opts.dataMode !== 'local' || !self.opts.virtualScroll) return;
      if (rafPending) return;
      rafPending = true;
      scheduleFrame(function () {
        rafPending = false;
        self._renderBody();
      });
    });

    var triggerFilter = debounce(function () {
      self.state.page = 1;
      self._saveState();
      if (self.opts.dataMode === 'remote') {
        self._fetchRemote();
      } else {
        self._rebuildIndices();
        if (self.state.pivotActive) self._renderHeader();
        self.$viewport.scrollTop(0);
        self._renderBody();
        self._renderFooter();
      }
    }, 180);

    this.$wrap.on('input.dqgrid', '.dg-col-filter', function () {
      self.state.colFilters[$(this).data('col')] = $(this).val();
      triggerFilter();
    });

    this.$wrap.on('change.dqgrid', '.dg-picker-col', function () {
      self.state.pickerCol = $(this).val();
      if (self.state.pickerSearch) triggerFilter();
    });

    this.$wrap.on('input.dqgrid', '.dg-picker-input', function () {
      self.state.pickerSearch = $(this).val();
      triggerFilter();
    });

    this.$wrap.on('input.dqgrid', '.dg-global-input', function () {
      self.state.globalSearch = $(this).val();
      triggerFilter();
    });

    this.$wrap.on('click.dqgrid', '.dg-btn-clear', function () {
      self.state.colFilters = Object.create(null);
      self.state.globalSearch = '';
      self.state.pickerSearch = '';
      self.$wrap.find('.dg-col-filter, .dg-picker-input, .dg-global-input').val('');
      triggerFilter();
    });

    this.$wrap.on('click.dqgrid', '.dg-th-sortable', function (e) {
      var col = $(this).data('col');
      if (e.shiftKey && self.state.sortModel.length) {
        var found = false;
        for (var i = 0; i < self.state.sortModel.length; i++) {
          if (self.state.sortModel[i].col === col) {
            self.state.sortModel[i].dir = self.state.sortModel[i].dir === 'asc' ? 'desc' : 'asc';
            found = true;
            break;
          }
        }
        if (!found) self.state.sortModel.push({ col: col, dir: 'asc' });
      } else {
        var nextDir = (self.state.sortBy === col && self.state.sortDir === 'asc') ? 'desc' : 'asc';
        self.state.sortBy = col;
        self.state.sortDir = nextDir;
        self.state.sortModel = [{ col: col, dir: nextDir }];
      }
      self._saveState();
      if (self.opts.dataMode === 'remote') {
        self._fetchRemote();
      } else {
        self._rebuildIndices();
        self._renderHeader();
        self._renderBody();
      }
    });

    // Group expand / collapse
    this.$wrap.on('click.dqgrid', '.dg-tr-group', function () {
      var gkey = $(this).attr('data-gkey');
      if (gkey == null) return;
      if (self.state.collapsedGroups[gkey]) delete self.state.collapsedGroups[gkey];
      else self.state.collapsedGroups[gkey] = true;
      var gf = self._getGroupFields();
      if (gf.length) self._buildGroupedItems(gf);
      self._renderBody();
      self._renderFooter();
    });

    // Group Mode toggle, header button, and drag-to-group panel
    var applyGroupChange = function (newFields) {
      self.opts.groupBy = newFields;
      self.state.collapsedGroups = Object.create(null);
      self._renderGroupPanel();
      self._rebuildIndices();
      self._renderHeader();
      self._renderBody();
      self._renderFooter();
    };

    this.$wrap.on('click.dqgrid', '.dg-btn-group-toggle', function () {
      self.state.groupModeActive = !self.state.groupModeActive;
      $(this).toggleClass('dg-btn-active', self.state.groupModeActive);
      self._renderGroupPanel();
      self._renderHeader();
    });

    this.$wrap.on('click.dqgrid', '.dg-th-grp-btn', function (e) {
      e.stopPropagation();
      var col = $(this).data('col');
      var cur = self._getGroupFields();
      var idx = cur.indexOf(col);
      if (idx === -1) cur.push(col);
      else cur.splice(idx, 1);
      applyGroupChange(cur);
    });

    this.$wrap.on('click.dqgrid', '.dg-gp-pill-rm', function () {
      var idx = parseInt($(this).data('idx'), 10);
      var cur = self._getGroupFields();
      cur.splice(idx, 1);
      applyGroupChange(cur);
    });

    this.$wrap.on('dragstart.dqgrid', '.dg-th[draggable="true"]', function (e) {
      var dt = e.originalEvent && e.originalEvent.dataTransfer;
      if (dt) dt.setData('text/plain', $(this).data('col'));
    });

    this.$wrap.on('dragover.dqgrid', '.dg-group-panel', function (e) {
      e.preventDefault();
      $(this).addClass('dg-drag-over');
    });

    this.$wrap.on('dragleave.dqgrid', '.dg-group-panel', function () {
      $(this).removeClass('dg-drag-over');
    });

    this.$wrap.on('drop.dqgrid', '.dg-group-panel', function (e) {
      e.preventDefault();
      $(this).removeClass('dg-drag-over');
      var dt = e.originalEvent && e.originalEvent.dataTransfer;
      var col = dt ? dt.getData('text/plain') : '';
      if (!col) return;
      var cur = self._getGroupFields();
      if (cur.indexOf(col) === -1) {
        cur.push(col);
        applyGroupChange(cur);
      }
    });

    // Column Resize
    this.$wrap.on('mousedown.dqgrid', '.dg-col-resizer', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var $res = $(this).addClass('dg-resizing');
      var colName = $res.data('col');
      var leafCols = self._flattenLeafColumns(self._activeColumns());
      var colObj = null, colIdx = -1;
      for (var i = 0; i < leafCols.length; i++) {
        if (leafCols[i].dataIndx === colName) { colObj = leafCols[i]; colIdx = i; break; }
      }
      if (!colObj) return;
      var startX = e.pageX;
      var startW = colObj.width ? parseInt(colObj.width, 10) : $res.closest('th').outerWidth();

      $(document).on('mousemove.dqgrid_resize_' + self._uid, function (ev) {
        var newW = Math.max(45, startW + (ev.pageX - startX));
        colObj.width = newW;
        if (self.$colgroup) {
          self.$colgroup.find('col').eq(colIdx).css('width', newW + 'px');
        }
      });

      $(document).on('mouseup.dqgrid_resize_' + self._uid, function () {
        $res.removeClass('dg-resizing');
        $(document).off('.dqgrid_resize_' + self._uid);
        if (colObj.pinned === 'left') {
          self._renderHeader();
          self._renderBody();
        }
      });
    });

    // Active Cell + Row click & selection
    this.$wrap.on('click.dqgrid', '.dg-tbody .dg-td', function () {
      var $td = $(this);
      var ridx = parseInt($td.closest('tr').data('ridx'), 10);
      var cidx = parseInt($td.data('cidx'), 10);
      if (!isNaN(ridx) && !isNaN(cidx)) {
        self.$tbody.find('.dg-cell-active').removeClass('dg-cell-active');
        $td.addClass('dg-cell-active');
        self.state.activeCell = { rowIdx: ridx, colIdx: cidx, text: $.trim($td.text()) };
      }
    });

    this.$wrap.on('keydown.dqgrid', function (e) {
      if (self.opts.copyable === false) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) {
        var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        var sel = global.getSelection ? String(global.getSelection()) : '';
        if (sel) return; // let native text selection copy work

        var copyText = '';
        var selRows = self.getSelectedRows();
        if (selRows.length > 1) {
          var leafCols = self._flattenLeafColumns(self._activeColumns());
          copyText = selRows.map(function (r) {
            return leafCols.map(function (c) { return r[c.dataIndx] == null ? '' : String(r[c.dataIndx]); }).join('\t');
          }).join('\n');
        } else if (self.state.activeCell) {
          copyText = self.state.activeCell.text || '';
        }
        if (copyText) {
          copyTextFallback(copyText);
        }
      }
    });

    // Checkbox Select All & Per-Row
    this.$wrap.on('change.dqgrid', '.dg-chk-all', function () {
      if ($(this).is(':checked')) self.selectAll();
      else self.clearSelection();
    });

    this.$wrap.on('click.dqgrid', '.dg-chk-row', function (e) {
      e.stopPropagation();
      var ridx = parseInt($(this).data('ridx'), 10);
      if (isNaN(ridx)) return;
      if ($(this).is(':checked')) self.state.selectedRows[ridx] = true;
      else delete self.state.selectedRows[ridx];
      $(this).closest('tr').toggleClass('dg-selected', !!self.state.selectedRows[ridx]);
    });

    // DBeaver-style More / Copy Menu
    this.$wrap.on('click.dqgrid', '.dg-btn-more', function (e) {
      e.stopPropagation();
      self.$wrap.find('.dg-exp-menu, .dg-colvis-menu, .dg-sum-menu').removeClass('dg-open');
      self.$wrap.find('.dg-more-menu').toggleClass('dg-open');
    });

    this.$wrap.on('click.dqgrid', '.dg-more-act', function () {
      var act = $(this).data('act');
      self.$wrap.find('.dg-more-menu').removeClass('dg-open');
      if (act === 'select-all') self.selectAll();
      else if (act === 'clear-sel') self.clearSelection();
      else if (act === 'copy-hdr') self.copyToClipboard(true);
      else if (act === 'copy-data') self.copyToClipboard(false);
      else if (act === 'copy-cols') {
        var names = self.getColumnNames().map(function (c) { return c.title; }).join('\t');
        copyTextFallback(names);
      }
    });

    // Row click & selection
    this.$wrap.on('click.dqgrid', '.dg-tbody .dg-tr', function (e) {
      var ridx = parseInt($(this).data('ridx'), 10);
      if (isNaN(ridx)) return;
      if (self.opts.rowSelect && self.opts.rowSelect !== 'none' && !self.state.pivotActive) {
        if (self.opts.rowSelect === 'single') {
          self.state.selectedRows = Object.create(null);
          self.state.selectedRows[ridx] = true;
        } else if (self.opts.rowSelect === 'multi') {
          if (self.state.selectedRows[ridx]) delete self.state.selectedRows[ridx];
          else self.state.selectedRows[ridx] = true;
        }
        self._renderBody();
      }
      if (typeof self.opts.onRowClick === 'function') {
        self.opts.onRowClick({ rowIndx: ridx, rowData: self.getRowData(ridx), event: e });
      }
    });

    // Dropdown toggles (Export & ColVis)
    this.$wrap.on('click.dqgrid', '.dg-btn-sum-cfg', function (e) {
      e.stopPropagation();
      self.$wrap.find('.dg-exp-menu, .dg-colvis-menu').removeClass('dg-open');
      self.$wrap.find('.dg-sum-menu').toggleClass('dg-open');
    });

    this.$wrap.on('click.dqgrid', '.dg-sum-menu', function (e) {
      e.stopPropagation();
    });

    this.$wrap.on('change.dqgrid', '.dg-sum-sel', function () {
      var colName = $(this).data('col');
      var mode = $(this).val();
      var allLeaf = self._flattenLeafColumns(self.opts.columns, true);
      for (var i = 0; i < allLeaf.length; i++) {
        if (allLeaf[i].dataIndx === colName) {
          if (mode) allLeaf[i].summary = mode;
          else delete allLeaf[i].summary;
          break;
        }
      }
      var gf = self._getGroupFields();
      if (gf.length) self._buildGroupedItems(gf);
      self._renderBody();
      self._renderFooter();
    });

    this.$wrap.on('click.dqgrid', '.dg-btn-exp-menu', function (e) {
      e.stopPropagation();
      self.$wrap.find('.dg-colvis-menu').removeClass('dg-open');
      self.$wrap.find('.dg-exp-menu').toggleClass('dg-open');
    });

    this.$wrap.on('click.dqgrid', '.dg-btn-colvis', function (e) {
      e.stopPropagation();
      self.$wrap.find('.dg-exp-menu').removeClass('dg-open');
      self.$wrap.find('.dg-colvis-menu').toggleClass('dg-open');
    });

    this.$wrap.on('click.dqgrid', '.dg-colvis-menu', function (e) {
      e.stopPropagation();
    });

    $(document).on('click.dqgrid_' + this._uid, function () {
      self.$wrap.find('.dg-dropdown-menu').removeClass('dg-open');
      if (self.$colPopover) self.$colPopover.removeClass('dg-open');
    });

    this.$wrap.on('click.dqgrid', '.dg-col-popover', function (e) {
      e.stopPropagation();
    });

    // AG-Grid Style Header Filter Popover
    this.$wrap.on('click.dqgrid', '.dg-th-flt-btn', function (e) {
      e.stopPropagation();
      var colName = $(this).data('col');
      var leafCols = self._flattenLeafColumns(self._activeColumns(), true);
      var colObj = null;
      for (var i = 0; i < leafCols.length; i++) {
        if (leafCols[i].dataIndx === colName) { colObj = leafCols[i]; break; }
      }
      if (colObj) self._openFilterPopover($(this), colObj);
    });

    // AG-Grid Style Header Column Menu (⋮)
    this.$wrap.on('click.dqgrid', '.dg-th-menu-btn', function (e) {
      e.stopPropagation();
      var colName = $(this).data('col');
      var leafCols = self._flattenLeafColumns(self._activeColumns(), true);
      var colObj = null;
      for (var i = 0; i < leafCols.length; i++) {
        if (leafCols[i].dataIndx === colName) { colObj = leafCols[i]; break; }
      }
      if (colObj) self._openColMenu($(this), colObj);
    });

    this.$wrap.on('change.dqgrid', '.dg-colvis-chk', function () {
      var col = $(this).data('col');
      if ($(this).is(':checked')) delete self.state.hiddenCols[col];
      else self.state.hiddenCols[col] = true;
      self._saveState();
      self._renderHeader();
      self._renderBody();
    });

    this.$wrap.on('click.dqgrid', '.dg-btn-export', function () {
      self.exportData($(this).data('fmt') || 'csv');
    });

    this.$wrap.on('click.dqgrid', '.dg-exp-opt', function () {
      var fmt = $(this).data('fmt');
      self.$wrap.find('.dg-exp-menu').removeClass('dg-open');
      self.exportData(fmt);
    });

    this.$wrap.on('click.dqgrid', '.dg-btn-refresh', function () {
      self.refreshDataAndView();
    });

    this.$wrap.on('click.dqgrid', '.dg-btn-pivot-toggle', function () {
      self.state.pivotActive = !self.state.pivotActive;
      $(this).toggleClass('dg-btn-active', self.state.pivotActive);
      self.$pivotPanel.toggleClass('dg-open', self.state.pivotActive);
      self._runWithLoader('Building Pivot...', function () {
        this._rebuildIndices();
        this._renderHeader();
        this._renderBody();
        this._renderFooter();
      });
    });

    var applyPivotChange = function () {
      self._renderPivotPanel();
      self._runWithLoader('Updating Pivot...', function () {
        this._rebuildIndices();
        this._renderHeader();
        this._renderBody();
        this._renderFooter();
      });
    };

    var addFieldToZone = function (zone, field) {
      if (!field) return;
      var p = self.opts.pivot;
      if (zone === 'rows') {
        if (p.rows.indexOf(field) === -1) p.rows.push(field);
      } else if (zone === 'cols') {
        if (p.cols.indexOf(field) === -1) p.cols.push(field);
      } else if (zone === 'values') {
        var exists = p.values.some(function (v) { return v.field === field; });
        if (!exists) p.values.push({ field: field, agg: 'sum' });
      }
      applyPivotChange();
    };

    this.$wrap.on('click.dqgrid', '.dg-pv-qbtn', function () {
      addFieldToZone($(this).data('zone'), $(this).data('field'));
    });

    this.$wrap.on('change.dqgrid', '.dg-pv-chk', function () {
      var field = $(this).data('field');
      var checked = $(this).is(':checked');
      var p = self.opts.pivot;
      if (checked) {
        var sample = self.state.rawData[0] ? self.state.rawData[0][field] : null;
        var isNum = typeof sample === 'number' && field !== 'id';
        addFieldToZone(isNum ? 'values' : 'rows', field);
      } else {
        p.rows = p.rows.filter(function (f) { return f !== field; });
        p.cols = p.cols.filter(function (f) { return f !== field; });
        p.values = p.values.filter(function (v) { return v.field !== field; });
        applyPivotChange();
      }
    });

    this.$wrap.on('click.dqgrid', '.dg-pv-pill-rm', function () {
      var zone = $(this).data('zone');
      var idx = parseInt($(this).data('idx'), 10);
      self.opts.pivot[zone].splice(idx, 1);
      applyPivotChange();
    });

    this.$wrap.on('change.dqgrid', '.dg-pv-pill-agg', function () {
      var idx = parseInt($(this).data('idx'), 10);
      if (self.opts.pivot.values[idx]) {
        self.opts.pivot.values[idx].agg = $(this).val();
        applyPivotChange();
      }
    });

    this.$wrap.on('click.dqgrid', '.dg-pv-pill-sub', function (e) {
      e.stopPropagation();
      var fld = $(this).data('field');
      var p = self.opts.pivot;
      p.rowSubtotals = p.rowSubtotals || {};
      p.rowSubtotals[fld] = !p.rowSubtotals[fld];
      applyPivotChange();
    });

    this.$wrap.on('click.dqgrid', '.dg-pv-reset', function () {
      self.opts.pivot.rows = [];
      self.opts.pivot.cols = [];
      self.opts.pivot.values = [];
      self.opts.pivot.rowSubtotals = Object.create(null);
      applyPivotChange();
    });

    this.$wrap.on('dragstart.dqgrid', '.dg-pv-field-item', function (e) {
      var dt = e.originalEvent && e.originalEvent.dataTransfer;
      if (dt) {
        dt.setData('text/plain', JSON.stringify({
          field: $(this).data('field'),
          fromZone: null,
          fromIdx: -1
        }));
      }
    });

    this.$wrap.on('dragstart.dqgrid', '.dg-pv-pill', function (e) {
      var dt = e.originalEvent && e.originalEvent.dataTransfer;
      if (dt) {
        dt.setData('text/plain', JSON.stringify({
          field: $(this).data('field'),
          fromZone: $(this).data('zone'),
          fromIdx: parseInt($(this).data('idx'), 10)
        }));
      }
    });

    this.$wrap.on('dragover.dqgrid', '.dg-pv-zone', function (e) {
      e.preventDefault();
      $(this).addClass('dg-drag-over');
    });

    this.$wrap.on('dragleave.dqgrid', '.dg-pv-zone', function () {
      $(this).removeClass('dg-drag-over');
    });

    this.$wrap.on('drop.dqgrid', '.dg-pv-zone', function (e) {
      e.preventDefault();
      $(this).removeClass('dg-drag-over');
      var dt = e.originalEvent && e.originalEvent.dataTransfer;
      var rawTxt = dt ? dt.getData('text/plain') : '';
      if (!rawTxt) return;
      var info;
      try { info = JSON.parse(rawTxt); } catch (err) { info = { field: rawTxt, fromZone: null, fromIdx: -1 }; }
      var targetZone = $(this).data('zone');
      if (!info.field || !targetZone) return;

      var p = self.opts.pivot;
      if (info.fromZone && info.fromIdx >= 0 && Array.isArray(p[info.fromZone])) {
        p[info.fromZone].splice(info.fromIdx, 1);
      }
      addFieldToZone(targetZone, info.field);
    });

    this.$wrap.on('click.dqgrid', '.dg-pg-first', function () { self.state.page = 1; self._onPageChange(); });
    this.$wrap.on('click.dqgrid', '.dg-pg-prev', function () { if (self.state.page > 1) { self.state.page--; self._onPageChange(); } });
    this.$wrap.on('click.dqgrid', '.dg-pg-next', function () { self.state.page++; self._onPageChange(); });
    this.$wrap.on('click.dqgrid', '.dg-pg-last', function () { self.state.page = Math.max(1, Math.ceil(self.state.totalRecords / self.state.pageSize)); self._onPageChange(); });
    this.$wrap.on('change.dqgrid', '.dg-pg-size', function () { self.state.pageSize = parseInt($(this).val(), 10) || 50; self.state.page = 1; self._saveState(); self._onPageChange(); });
  };

  dqGrid.prototype._onPageChange = function () {
    if (this.opts.dataMode === 'remote') {
      this._fetchRemote();
    } else {
      this._renderBody();
      this._renderFooter();
    }
  };

  dqGrid.prototype.getQueryState = function () {
    var filters = [];
    for (var k in this.state.colFilters) {
      if (Object.prototype.hasOwnProperty.call(this.state.colFilters, k) && this.state.colFilters[k]) {
        filters.push({ field: k, value: this.state.colFilters[k] });
      }
    }
    return {
      page: this.state.page,
      per_page: this.state.pageSize,
      sort_by: this.state.sortBy,
      sort_dir: this.state.sortDir,
      search: this.state.globalSearch || this.state.pickerSearch || '',
      search_col: this.state.pickerCol,
      filters: filters
    };
  };

  dqGrid.prototype.getRowData = function (rowIndx) {
    return this.state.rawData[rowIndx] || null;
  };

  dqGrid.prototype.selectAll = function () {
    var indices = this.state.viewIndices;
    var len = indices ? indices.length : this.state.rawData.length;
    this.state.selectedRows = Object.create(null);
    for (var i = 0; i < len; i++) {
      this.state.selectedRows[indices ? indices[i] : i] = true;
    }
    this._renderBody();
  };

  dqGrid.prototype.clearSelection = function () {
    this.state.selectedRows = Object.create(null);
    this.$wrap.find('.dg-chk-all').prop('checked', false);
    this._renderBody();
  };

  dqGrid.prototype.getColumnNames = function () {
    return this._flattenLeafColumns(this._activeColumns()).map(function (c) {
      return { title: c.title || c.dataIndx, dataIndx: c.dataIndx };
    });
  };

  dqGrid.prototype.copyToClipboard = function (withHeaders) {
    var leafCols = this._flattenLeafColumns(this._activeColumns());
    var selRows = this.getSelectedRows();
    var lines = [];

    if (selRows.length) {
      if (withHeaders) {
        lines.push(leafCols.map(function (c) { return c.title || c.dataIndx; }).join('\t'));
      }
      selRows.forEach(function (r) {
        lines.push(leafCols.map(function (c) { return r[c.dataIndx] == null ? '' : String(r[c.dataIndx]); }).join('\t'));
      });
    } else if (this.state.activeCell) {
      var cObj = leafCols[this.state.activeCell.colIdx];
      if (withHeaders && cObj) lines.push(cObj.title || cObj.dataIndx);
      lines.push(this.state.activeCell.text || '');
    }

    var text = lines.join('\n');
    if (text) {
      copyTextFallback(text);
    }
    return text;
  };

  dqGrid.prototype.setData = function (rows) {
    this.state.rawData = Array.isArray(rows) ? rows : [];
    if (this.opts.autoColumns && (!this.opts.columns || !this.opts.columns.length) && this.state.rawData.length) {
      this.opts.columns = this._autoBuildColumns(this.state.rawData);
      this._renderToolbar();
      this._renderPivotPanel();
    }
    this._rebuildIndices();
    this._renderHeader();
    this._renderBody();
    this._renderFooter();
  };

  dqGrid.prototype.refreshDataAndView = function () {
    if (this.opts.dataMode === 'remote') {
      this._fetchRemote();
    } else {
      this._rebuildIndices();
      this._renderHeader();
      this._renderBody();
      this._renderFooter();
    }
  };

  dqGrid.prototype.showLoader = function (text) {
    if (this.opts.loader && this.opts.loader.enabled === false) return;
    if (text != null) {
      this.$loader.find('.dg-loader-text').text(String(text));
    }
    this.$loader.addClass('dg-open');
  };

  dqGrid.prototype.hideLoader = function () {
    this.$loader.removeClass('dg-open');
  };

  dqGrid.prototype._positionPopover = function ($anchor) {
    var wrapOff = this.$wrap.offset();
    var btnOff = $anchor.offset();
    var left = btnOff.left - wrapOff.left;
    var top = btnOff.top - wrapOff.top + $anchor.outerHeight() + 4;
    var wrapW = this.$wrap.outerWidth();
    var popW = this.$colPopover.outerWidth() || 225;
    if (left + popW > wrapW - 8) left = Math.max(6, wrapW - popW - 8);
    this.$colPopover.css({ top: top + 'px', left: left + 'px' }).addClass('dg-open');
  };

  dqGrid.prototype._openFilterPopover = function ($anchor, col) {
    var self = this;
    this.$wrap.find('.dg-dropdown-menu').removeClass('dg-open');

    var isDate = !!(col.dateFormat || col.type === 'date');
    var isNum = !isDate && !!(col.format || col.type === 'number' || col.align === 'right');
    var cur = this.state.colFilters[col.dataIndx];
    var curOp = (cur && typeof cur === 'object' && cur.op) ? cur.op : (isDate ? 'eq' : 'contains');
    var curVal = (cur && typeof cur === 'object') ? (cur.val || '') : (cur || '');
    var curVal2 = (cur && typeof cur === 'object') ? (cur.val2 || '') : '';

    var ops = isDate
      ? [['eq', 'Equals'], ['before', 'Before'], ['after', 'After'], ['between', 'Between'], ['in', 'In (a, b, c)'], ['contains', 'Contains']]
      : (isNum
        ? [['contains', 'Contains'], ['eq', 'Equals (=)'], ['in', 'In (1, 2, 3)'], ['gt', 'Greater than (>)'], ['lt', 'Less than (<)'], ['gte', '>= '], ['lte', '<='], ['between', 'Between']]
        : [['contains', 'Contains'], ['eq', 'Equals'], ['in', 'In (a, b, c)'], ['starts', 'Starts with'], ['ends', 'Ends with']]);

    var opHtml = ops.map(function (o) {
      return '<option value="' + o[0] + '" ' + (curOp === o[0] ? 'selected' : '') + '>' + o[1] + '</option>';
    }).join('');

    var inpType = (isDate && curOp !== 'contains' && curOp !== 'in') ? 'date' : 'text';
    var showVal2 = curOp === 'between';
    this.$colPopover.html(
      '<div class="dg-flt-pop-body">' +
        '<div style="font-weight:700;font-size:12px;color:#1e293b;">Filter: ' + escHtml(col.title || col.dataIndx) + '</div>' +
        '<select class="dg-select dg-pop-flt-op" style="width:100%;">' + opHtml + '</select>' +
        '<input type="' + inpType + '" class="dg-input dg-pop-flt-val" style="width:100%;" value="' + escHtml(curVal) + '" placeholder="' + (curOp === 'in' ? 'val1, val2, val3...' : (isDate ? 'YYYY-MM-DD' : (showVal2 ? 'From...' : 'Filter value...'))) + '">' +
        '<input type="' + inpType + '" class="dg-input dg-pop-flt-val2" style="width:100%;display:' + (showVal2 ? 'block' : 'none') + ';" value="' + escHtml(curVal2) + '" placeholder="' + (isDate ? 'YYYY-MM-DD' : 'To...') + '">' +
        '<div class="dg-flt-pop-actions">' +
          '<button type="button" class="dg-btn dg-pop-flt-clear">Reset</button>' +
          '<button type="button" class="dg-btn dg-btn-active dg-pop-flt-apply">Apply</button>' +
        '</div>' +
      '</div>'
    );
    this._positionPopover($anchor);
    this.$colPopover.find('.dg-pop-flt-val').focus();

    this.$colPopover.off('.pop').on('change.pop', '.dg-pop-flt-op', function () {
      var nextOp = $(this).val();
      if (isDate) {
        var nextType = (nextOp === 'contains' || nextOp === 'in') ? 'text' : 'date';
        self.$colPopover.find('.dg-pop-flt-val, .dg-pop-flt-val2').attr('type', nextType);
      }
      self.$colPopover.find('.dg-pop-flt-val').attr('placeholder', nextOp === 'in' ? 'val1, val2, val3...' : (nextOp === 'between' ? 'From...' : 'Filter value...'));
      self.$colPopover.find('.dg-pop-flt-val2').toggle(nextOp === 'between');
    }).on('click.pop', '.dg-pop-flt-apply', function () {
      var op = self.$colPopover.find('.dg-pop-flt-op').val();
      var val = self.$colPopover.find('.dg-pop-flt-val').val();
      var val2 = op === 'between' ? self.$colPopover.find('.dg-pop-flt-val2').val() : '';
      if ((val === '' || val == null) && (val2 === '' || val2 == null)) delete self.state.colFilters[col.dataIndx];
      else self.state.colFilters[col.dataIndx] = { op: op, val: val, val2: val2, isDate: isDate };
      self.$colPopover.removeClass('dg-open');
      self.state.page = 1;
      self._saveState();
      self._rebuildIndices();
      self._renderHeader();
      self._renderBody();
      self._renderFooter();
    }).on('click.pop', '.dg-pop-flt-clear', function () {
      delete self.state.colFilters[col.dataIndx];
      self.$colPopover.removeClass('dg-open');
      self.state.page = 1;
      self._saveState();
      self._rebuildIndices();
      self._renderHeader();
      self._renderBody();
      self._renderFooter();
    }).on('keydown.pop', '.dg-pop-flt-val', function (e) {
      if (e.key === 'Enter') self.$colPopover.find('.dg-pop-flt-apply').trigger('click');
    });
  };

  dqGrid.prototype._openColMenu = function ($anchor, col) {
    var self = this;
    this.$wrap.find('.dg-dropdown-menu').removeClass('dg-open');

    var isPinned = col.pinned === 'left';
    var gFields = this._getGroupFields();
    var isGrouped = gFields.indexOf(col.dataIndx) !== -1;
    var topCols = this.opts.columns || [];
    var topIdx = -1;
    for (var i = 0; i < topCols.length; i++) {
      if (topCols[i].dataIndx === col.dataIndx) { topIdx = i; break; }
    }

    var grpItem = (this.opts.groupable || this.state.groupModeActive)
      ? '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="group">' + (isGrouped ? '&#8862; Ungroup ' : '&#8862; Group by ') + escHtml(col.title || col.dataIndx) + '</button>'
      : '';

    this.$colPopover.html(
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="sort-asc">&uarr; Sort Ascending</button>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="sort-desc">&darr; Sort Descending</button>' +
      '<div class="dg-pop-sep"></div>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="pin">' + (isPinned ? '&#128204; Unpin Column' : '&#128204; Pin Left') + '</button>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="auto-one">&harr; Autosize This Column</button>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="auto-all">&harr; Autosize All Columns</button>' +
      (grpItem ? '<div class="dg-pop-sep"></div>' + grpItem : '') +
      '<div class="dg-pop-sep"></div>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="move-left" ' + (topIdx <= 0 ? 'disabled style="opacity:0.4;"' : '') + '>&larr; Move Left</button>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="move-right" ' + (topIdx < 0 || topIdx >= topCols.length - 1 ? 'disabled style="opacity:0.4;"' : '') + '>&rarr; Move Right</button>' +
      '<div class="dg-pop-sep"></div>' +
      '<button type="button" class="dg-dropdown-item dg-cm-act" data-act="reset-cols">&#8634; Reset Columns</button>'
    );
    this._positionPopover($anchor);

    this.$colPopover.off('.pop').on('click.pop', '.dg-cm-act', function () {
      var act = $(this).data('act');
      self.$colPopover.removeClass('dg-open');

      if (act === 'sort-asc' || act === 'sort-desc') {
        var dir = act === 'sort-asc' ? 'asc' : 'desc';
        self.state.sortBy = col.dataIndx;
        self.state.sortDir = dir;
        self.state.sortModel = [{ col: col.dataIndx, dir: dir }];
        self._saveState();
        self._rebuildIndices();
        self._renderHeader();
        self._renderBody();
      } else if (act === 'pin') {
        col.pinned = isPinned ? '' : 'left';
        self._renderHeader();
        self._renderBody();
      } else if (act === 'auto-one' || act === 'auto-all') {
        var targets = act === 'auto-one' ? [col] : self._flattenLeafColumns(self.opts.columns);
        var raw = self.state.rawData;
        var sampleMax = Math.min(raw.length, 40);
        targets.forEach(function (tc) {
          var maxLen = String(tc.title || tc.dataIndx).length;
          for (var s = 0; s < sampleMax; s++) {
            var valStr = String(raw[s] && raw[s][tc.dataIndx] != null ? raw[s][tc.dataIndx] : '');
            if (valStr.length > maxLen) maxLen = valStr.length;
          }
          tc.width = Math.min(360, Math.max(75, maxLen * 8 + 44));
        });
        self._renderHeader();
        self._renderBody();
      } else if (act === 'group') {
        var cur = self._getGroupFields();
        var gi = cur.indexOf(col.dataIndx);
        if (gi === -1) cur.push(col.dataIndx);
        else cur.splice(gi, 1);
        self.opts.groupBy = cur;
        self.state.collapsedGroups = Object.create(null);
        self._renderGroupPanel();
        self._rebuildIndices();
        self._renderHeader();
        self._renderBody();
        self._renderFooter();
      } else if (act === 'move-left' && topIdx > 0) {
        var tmpL = topCols[topIdx - 1];
        topCols[topIdx - 1] = topCols[topIdx];
        topCols[topIdx] = tmpL;
        self._renderHeader();
        self._renderBody();
      } else if (act === 'move-right' && topIdx >= 0 && topIdx < topCols.length - 1) {
        var tmpR = topCols[topIdx + 1];
        topCols[topIdx + 1] = topCols[topIdx];
        topCols[topIdx] = tmpR;
        self._renderHeader();
        self._renderBody();
      } else if (act === 'reset-cols' && self._initColsSnapshot) {
        self.opts.columns = self._initColsSnapshot.map(function (c) { return $.extend(true, {}, c); });
        self.state.hiddenCols = Object.create(null);
        self.state.colFilters = Object.create(null);
        self.state.sortBy = '';
        self.state.sortModel = [];
        self._rebuildIndices();
        self._renderHeader();
        self._renderBody();
        self._renderFooter();
      }
    });
  };

  dqGrid.prototype.getSelectedRows = function () {
    var out = [];
    for (var k in this.state.selectedRows) {
      if (Object.prototype.hasOwnProperty.call(this.state.selectedRows, k)) {
        var idx = parseInt(k, 10);
        if (!isNaN(idx) && this.state.rawData[idx]) out.push(this.state.rawData[idx]);
      }
    }
    return out;
  };

  // Minimal CRC32 + Uncompressed ZIP (STORE) + Styled OpenXML (.xlsx) Builder
  var CRC32_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function strToUtf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    var utf8 = unescape(encodeURIComponent(str));
    var arr = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
  }

  function makeZipBlob(entries, mime) {
    var localParts = [];
    var centralParts = [];
    var offset = 0;
    var u16 = function (v) { return [v & 0xFF, (v >>> 8) & 0xFF]; };
    var u32 = function (v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; };

    entries.forEach(function (ent) {
      var nameBytes = strToUtf8(ent.name);
      var dataBytes = typeof ent.data === 'string' ? strToUtf8(ent.data) : ent.data;
      var crc = crc32(dataBytes);
      var sz = dataBytes.length;

      var lh = new Uint8Array([
        0x50, 0x4B, 0x03, 0x04, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0
      ].concat(u32(crc), u32(sz), u32(sz), u16(nameBytes.length), [0, 0]));
      localParts.push(lh, nameBytes, dataBytes);

      var ch = new Uint8Array([
        0x50, 0x4B, 0x01, 0x02, 20, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0
      ].concat(u32(crc), u32(sz), u32(sz), u16(nameBytes.length), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], u32(offset)));
      centralParts.push(ch, nameBytes);

      offset += lh.length + nameBytes.length + sz;
    });

    var cSize = centralParts.reduce(function (a, b) { return a + b.length; }, 0);
    var eocd = new Uint8Array([
      0x50, 0x4B, 0x05, 0x06, 0, 0, 0, 0
    ].concat(u16(entries.length), u16(entries.length), u32(cSize), u32(offset), [0, 0]));

    return new Blob(localParts.concat(centralParts, [eocd]), { type: mime });
  }

  function cssRgbToHex(rgbStr, fallback) {
    if (!rgbStr) return fallback;
    var m = String(rgbStr).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) return fallback;
    var h = function (n) { var s = parseInt(n, 10).toString(16).toUpperCase(); return s.length < 2 ? '0' + s : s; };
    return h(m[1]) + h(m[2]) + h(m[3]);
  }

  function excelColName(idx) {
    var s = '';
    var n = idx + 1;
    while (n > 0) {
      var r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  dqGrid.prototype.exportData = function (format) {
    var self = this;
    var exp = this.opts.export || {};
    var fmt = String(format || exp.defaultFormat || 'csv').toLowerCase();
    var baseName = exp.fileName || 'dqgrid-export';
    var isPivot = this.state.pivotActive;
    var cols = this._flattenLeafColumns(this._activeColumns()).filter(function (c) {
      return c.dataIndx !== '__pb_actions';
    });

    var raw = this.state.rawData;
    var indices = (!exp.onlyFiltered && !isPivot) ? null : this.state.viewIndices;
    var total = isPivot
      ? this.state.pivotRows.length
      : (this.opts.dataMode === 'remote' ? raw.length : (indices ? indices.length : raw.length));

    var getRow = function (i) {
      if (isPivot) return self.state.pivotRows[i];
      return this.opts.dataMode === 'remote' ? raw[i] : raw[indices ? indices[i] : i];
    }.bind(this);

    // Custom / Server-side handler (e.g. Parquet or 1M-2M backend streaming)
    if (exp.handlers && typeof exp.handlers[fmt] === 'function') {
      exp.handlers[fmt]({
        format: fmt,
        fileName: baseName,
        totalRows: total,
        columns: cols,
        queryState: this.getQueryState(),
        grid: this
      });
      return;
    }

    if (fmt === 'parquet') {
      this.showLoader('Parquet requires export.handlers.parquet (see Docs)...');
      setTimeout(function () { self.hideLoader(); }, 1800);
      return;
    }

    this.showLoader('Exporting ' + fmt.toUpperCase() + ' (0%)...');

    var parts = [];
    var mime = 'text/csv;charset=utf-8;';
    var ext = 'csv';
    var CHUNK = 25000;
    var cursor = 0;

    var xmlEsc = function (v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    };
    var csvEsc = function (v) {
      var s = v == null ? '' : String(v);
      if (s.indexOf('"') !== -1 || s.indexOf(',') !== -1 || s.indexOf('\n') !== -1 || s.indexOf('\r') !== -1) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };

    if (fmt === 'json') {
      mime = 'application/json;charset=utf-8;';
      ext = 'json';
      parts.push('[\n');
    } else if (fmt === 'excel' || fmt === 'xls' || fmt === 'xlsx') {
      mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      ext = 'xlsx';
    } else {
      parts.push('\uFEFF' + cols.map(function (c) { return csvEsc(c.title || c.dataIndx); }).join(',') + '\r\n');
    }

    var finishExport = function () {
      var blob;
      if (fmt === 'excel' || fmt === 'xls' || fmt === 'xlsx') {
        var cs = global.getComputedStyle ? global.getComputedStyle(self.$wrap[0]) : null;
        var headHex = cssRgbToHex(cs ? cs.getPropertyValue('--dg-head-bg') : '', 'F8F9FA');
        var altHex = cssRgbToHex(cs ? cs.getPropertyValue('--dg-row-alt') : '', 'F4F7FB');
        var accentHex = cssRgbToHex(cs ? cs.getPropertyValue('--dg-accent') : '', '0F6CBD');
        var borderHex = 'E1E5EA';

        var $probe = self.$wrap.find('.dg-th:first');
        var thCs = ($probe.length && global.getComputedStyle) ? global.getComputedStyle($probe[0]) : null;
        if (thCs) headHex = cssRgbToHex(thCs.backgroundColor, headHex);

        var totalHex = 'E9F2FF';
        var stylesXml =
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts>' +
          '<fonts count="3">' +
            '<font><sz val="10"/><color rgb="FF242424"/><name val="Segoe UI"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FF24292F"/><name val="Segoe UI"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Segoe UI"/></font>' +
          '</fonts>' +
          '<fills count="5">' +
            '<fill><patternFill patternType="none"/></fill>' +
            '<fill><patternFill patternType="gray125"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF' + headHex + '"/></patternFill></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF' + altHex + '"/></patternFill></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF' + totalHex + '"/></patternFill></fill>' +
          '</fills>' +
          '<borders count="3">' +
            '<border><left style="thin"><color rgb="FF' + borderHex + '"/></left><right style="thin"><color rgb="FF' + borderHex + '"/></right><top style="thin"><color rgb="FF' + borderHex + '"/></top><bottom style="thin"><color rgb="FF' + borderHex + '"/></bottom></border>' +
            '<border><left style="thin"><color rgb="FF' + borderHex + '"/></left><right style="thin"><color rgb="FF' + borderHex + '"/></right><top style="thin"><color rgb="FF' + borderHex + '"/></top><bottom style="medium"><color rgb="FF' + accentHex + '"/></bottom></border>' +
            '<border><left style="thin"><color rgb="FF' + borderHex + '"/></left><right style="thin"><color rgb="FF' + borderHex + '"/></right><top style="medium"><color rgb="FF' + accentHex + '"/></top><bottom style="thin"><color rgb="FF' + borderHex + '"/></bottom></border>' +
          '</borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="8">' +
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
            '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
            '<xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
            '<xf numFmtId="164" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
            '<xf numFmtId="0" fontId="2" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
            '<xf numFmtId="164" fontId="2" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
          '</cellXfs>' +
          '</styleSheet>';

        var colsXml = '<cols>' + cols.map(function (c, ci) {
          var w = Math.max(10, Math.round((c.width || 120) / 7));
          return '<col min="' + (ci + 1) + '" max="' + (ci + 1) + '" width="' + w + '" customWidth="1"/>';
        }).join('') + '</cols>';

        var sheetXml =
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
          colsXml + '<sheetData>' +
          '<row r="1" ht="24" customHeight="1">' +
          cols.map(function (c, ci) {
            return '<c r="' + excelColName(ci) + '1" t="inlineStr" s="1"><is><t>' + xmlEsc(c.title || c.dataIndx) + '</t></is></c>';
          }).join('') +
          '</row>' +
          parts.join('') +
          '</sheetData></worksheet>';

        var sheetNm = String(exp.sheetName || 'dqGrid Export').replace(/[:\\/?*\[\]]/g, '').slice(0, 31) || 'Sheet1';
        blob = makeZipBlob([
          { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
          { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
          { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(sheetNm) + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
          { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
          { name: 'xl/styles.xml', data: stylesXml },
          { name: 'xl/worksheets/sheet1.xml', data: sheetXml }
        ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        ext = 'xlsx';
      } else {
        if (fmt === 'json') parts.push(']');
        blob = new Blob(parts, { type: mime });
      }

      if (typeof navigator !== 'undefined' && navigator.msSaveOrOpenBlob) {
        navigator.msSaveOrOpenBlob(blob, baseName + '.' + ext);
      } else {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = baseName + '.' + ext;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }
      self.hideLoader();
    };

    var stepChunk = function () {
      try {
        var end = Math.min(total, cursor + CHUNK);
        var buf = [];
        if (fmt === 'json') {
          for (var j = cursor; j < end; j++) {
            var row = getRow(j);
            var obj = Object.create(null);
            for (var c = 0; c < cols.length; c++) obj[cols[c].dataIndx] = row ? row[cols[c].dataIndx] : null;
            buf.push(JSON.stringify(obj));
          }
          if (buf.length) parts.push(buf.join(',\n') + (end < total ? ',\n' : '\n'));
        } else if (fmt === 'excel' || fmt === 'xls' || fmt === 'xlsx') {
          for (var ej = cursor; ej < end; ej++) {
            var erow = getRow(ej);
            var excelRowNum = ej + 2;
            var isTot = erow && (erow.__isTotal || erow.__isSubtotal);
            var isEven = (ej % 2) === 1;
            var cells = [];
            for (var ec = 0; ec < cols.length; ec++) {
              var ev = erow ? erow[cols[ec].dataIndx] : '';
              var isNum = typeof ev === 'number' && !isNaN(ev);
              var sIdx = isTot ? (isNum ? 7 : 6) : (isEven ? (isNum ? 5 : 4) : (isNum ? 3 : 2));
              var ref = excelColName(ec) + excelRowNum;
              if (isNum) {
                cells.push('<c r="' + ref + '" s="' + sIdx + '"><v>' + ev + '</v></c>');
              } else {
                cells.push('<c r="' + ref + '" t="inlineStr" s="' + sIdx + '"><is><t>' + xmlEsc(ev) + '</t></is></c>');
              }
            }
            buf.push('<row r="' + excelRowNum + '" ht="20" customHeight="1">' + cells.join('') + '</row>');
          }
          if (buf.length) parts.push(buf.join(''));
        } else {
          for (var cj = cursor; cj < end; cj++) {
            var crow = getRow(cj);
            var line = [];
            for (var cc = 0; cc < cols.length; cc++) line.push(csvEsc(crow ? crow[cols[cc].dataIndx] : ''));
            buf.push(line.join(','));
          }
          if (buf.length) parts.push(buf.join('\r\n') + '\r\n');
        }
        cursor = end;
        var pct = total ? Math.round((cursor / total) * 100) : 100;
        self.showLoader('Exporting ' + fmt.toUpperCase() + ' (' + pct + '%)...');
        if (cursor < total) {
          scheduleFrame(stepChunk);
        } else {
          finishExport();
        }
      } catch (err) {
        self.hideLoader();
      }
    };

    setTimeout(stepChunk, 30);
  };

  dqGrid.prototype.destroy = function () {
    this.state.remoteRequestId++;
    if (this.state.remoteXhr && typeof this.state.remoteXhr.abort === 'function') {
      try { this.state.remoteXhr.abort(); } catch (ignore) {}
    }
    this.state.remoteXhr = null;
    $(document).off('.dqgrid_' + this._uid);
    $(document).off('.dqgrid_resize_' + this._uid);
    this.$viewport.off('.dqgrid');
    this.$wrap.off('.dqgrid');
    this.$el.empty().removeData('dqGrid');
  };

  // jQuery Plugin Bridge (jQuery 1.8.x - 4.x)
  $.fn.dqGrid = function (optOrMethod, arg) {
    if (typeof optOrMethod === 'string') {
      var inst = this.first().data('dqGrid');
      if (!inst) return null;
      if (typeof inst[optOrMethod] === 'function') {
        return inst[optOrMethod](arg);
      }
      return null;
    }
    return this.each(function () {
      var $this = $(this);
      var old = $this.data('dqGrid');
      if (old) old.destroy();
      $this.data('dqGrid', new dqGrid(this, optOrMethod));
    });
  };

  dqGrid.VERSION = VERSION;
  dqGrid.JQUERY_SUPPORT = JQUERY_SUPPORT;
  dqGrid.__owner = 'Dani Anggoro P';
  global.dqGrid = dqGrid;

  return dqGrid;
});
