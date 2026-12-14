'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
}

function lineNumber(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

const sourcePath = 'src/dqgrid-core.js';
const source = fs.readFileSync(path.join(root, sourcePath), 'utf8');
const pythonProjectPath = 'python/pyproject.toml';
const pythonProject = fs.existsSync(path.join(root, pythonProjectPath))
  ? fs.readFileSync(path.join(root, pythonProjectPath), 'utf8')
  : '';
const pythonVersionMatch = pythonProject.match(/^version\s*=\s*"([^"]+)"/m);
const functions = [];
const fnRe = /dqGrid\.prototype\.([A-Za-z0-9_$]+)\s*=\s*function/g;
let match;
while ((match = fnRe.exec(source))) {
  functions.push({ name: match[1], line: lineNumber(source, match.index), kind: 'prototype' });
}

const functionIndex = {
  project: 'dqGrid',
  release: String(pkg.version).split('-')[0],
  sourceOfTruth: sourcePath,
  functions,
  searchHints: {
    grouping: ['_buildGroupedItems', '_computeColSummary'],
    pivot: ['_computePivot'],
    remote: ['_fetchRemote', 'getQueryState'],
    rendering: ['_renderHeader', '_renderBody', '_renderFooter'],
    lifecycle: ['_init', 'destroy']
  }
};
fs.writeFileSync(path.join(root, 'llms-core-index.json'), JSON.stringify(functionIndex, null, 2) + '\n', 'utf8');

const artifactPaths = [
  'dist/dqgrid-core.js',
  'dist/dqgrid.min.js',
  'dist/dqgrid.js',
  'dist/dqgrid.css',
  'dist/dqgrid.min.css',
  'dist/jquery.min.js',
  'dist/dqgrid-compat.js',
  sourcePath,
  'api.schema.json',
  'llms-core-index.json',
  'sbom.cdx.json',
  'python/dqgrid/sbom.cdx.json',
  'integrations/php/sbom.cdx.json'
];
const generatedFrom = {
  'dist/dqgrid-core.js': sourcePath,
  'dist/dqgrid.min.js': 'dist/dqgrid.js',
  'dist/dqgrid.min.css': 'dist/dqgrid.css',
  'dist/jquery.min.js': 'src/vendor/jquery.min.js',
  'llms-core-index.json': sourcePath
};
const artifacts = artifactPaths.filter((file) => fs.existsSync(path.join(root, file))).map((file) => ({
  path: file,
  sha256: sha256(file),
  generatedFrom: generatedFrom[file] || null
}));

const manifest = {
  project: 'dqGrid',
  release: String(pkg.version).split('-')[0],
  packageVersion: pkg.version,
  license: pkg.license,
  sourceOfTruth: sourcePath,
  buildCommand: 'npm run build',
  buildTool: 'esbuild',
  runtime: {
    core: 'dist/dqgrid-core.js',
    loader: 'dist/dqgrid.js',
    offlineJqueryFallback: 'dist/jquery.min.js'
  },
  apiSchema: 'api.schema.json',
  aiIndex: 'llms-core-index.json',
  sbom: 'sbom.cdx.json',
  sourceMap: 'docs/source-map.md',
  compatibilityMatrix: 'docs/COMPATIBILITY.md',
  supportPolicy: 'SUPPORT.md',
  apiStability: 'API-STABILITY.md',
  backwardCompatibility: 'BACKWARD-COMPATIBILITY.md',
  migrationGuide: 'MIGRATION.md',
  python: {
    source: 'python',
    version: pythonVersionMatch ? pythonVersionMatch[1] : null,
    buildCommand: 'python -m build python',
    sbom: 'python/dqgrid/sbom.cdx.json'
  },
  phpSbom: 'integrations/php/sbom.cdx.json',
  artifacts,
  pythonAssetTargets: [
    'python/dqgrid/assets',
    '../Release_2026.12.12_Python/dqgrid/assets',
    '../bridges/python/dqgrid/assets'
  ],
  budgets: {
    readableSourceBytes: source.length,
    coreBundleBytes: fs.statSync(path.join(root, 'dist/dqgrid-core.js')).size,
    note: 'Core bundle excludes jQuery; offline fallback is a separate local asset loaded by the loader.'
  }
};
fs.writeFileSync(path.join(root, 'release-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('Generated release-manifest.json and llms-core-index.json');
