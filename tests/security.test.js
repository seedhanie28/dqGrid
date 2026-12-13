'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'dqgrid-core.js'), 'utf8');

assert(source.includes('Object.create(null)'), 'data-keyed maps should use null-prototype objects');
assert(source.includes('escHtml(this.state.remoteError)'), 'remote errors must be HTML-escaped before rendering');
assert(source.includes('timeout: Math.max(0, parseInt(r.timeout, 10) || 15000)'), 'remote requests must have a timeout');
assert(source.includes('self.state.remoteRequestId === requestId'), 'remote responses must be race-protected');
assert(source.includes('Array.isArray(parsed.rows)'), 'remote rows must be validated as an array');

// Guard against accidentally reintroducing the vulnerable grouping pattern.
assert(!/var\s+(groups|colTree|rowMeta|colPaths|rowDistAll|colDistAll)\s*=\s*\{\s*\}/.test(source), 'grouping/pivot maps must not use normal object prototypes');

console.log('SECURITY STATIC TEST PASSED');
