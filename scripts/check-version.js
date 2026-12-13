'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const expected = String(pkg.version).split('-')[0];

const files = [
  'src/dqgrid-core.js',
  'dist/dqgrid-core.js',
  'dist/dqgrid.js',
  'dist/dqgrid.min.js',
  'dist/dqgrid.css',
  'dist/dqgrid.min.css',
  'dist/dqgrid-compat.js',
  'README.md'
];

const missing = [];
for (const relative of files) {
  const full = path.join(root, relative);
  if (!fs.existsSync(full)) {
    missing.push(`${relative}: file not found`);
    continue;
  }
  const text = fs.readFileSync(full, 'utf8');
  if (!text.includes(expected)) missing.push(`${relative}: missing ${expected}`);
}

const source = fs.readFileSync(path.join(root, 'src/dqgrid-core.js'), 'utf8');
if (!source.includes(`var VERSION = '${expected}'`)) {
  missing.push(`src/dqgrid-core.js: runtime VERSION is not ${expected}`);
}

const minifyScript = fs.readFileSync(path.join(root, 'scripts/minify.js'), 'utf8');
if (!minifyScript.includes('const RELEASE_VERSION') || !minifyScript.includes('package.json')) {
  missing.push('scripts/minify.js: build version is not derived from package.json');
}

if (missing.length) {
  console.error(`dqGrid version check failed for ${expected}`);
  for (const item of missing) console.error(`- ${item}`);
  process.exit(1);
}

console.log(`dqGrid version check passed: ${pkg.version} (runtime ${expected})`);
