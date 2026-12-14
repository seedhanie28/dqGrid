'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const schema = JSON.parse(fs.readFileSync(path.join(root, 'api.schema.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'release-manifest.json'), 'utf8'));
const index = JSON.parse(fs.readFileSync(path.join(root, 'llms-core-index.json'), 'utf8'));

assert.strictEqual(manifest.sourceOfTruth, 'src/dqgrid-core.js');
assert.strictEqual(manifest.apiSchema, 'api.schema.json');
assert.strictEqual(manifest.python.source, 'python');
assert.strictEqual(manifest.python.version, '2026.12.12.2');
assert.strictEqual(manifest.python.sbom, 'python/dqgrid/sbom.cdx.json');
assert.strictEqual(manifest.phpSbom, 'integrations/php/sbom.cdx.json');
assert.strictEqual(index.sourceOfTruth, manifest.sourceOfTruth);
assert(schema.properties.remote, 'schema should describe remote options');
assert(schema.properties.pivot, 'schema should describe pivot options');
assert(index.functions.some(function (fn) { return fn.name === '_fetchRemote'; }), 'AI index should expose remote implementation location');

for (const artifact of manifest.artifacts) {
  const file = path.join(root, artifact.path);
  assert(fs.existsSync(file), 'manifest artifact should exist: ' + artifact.path);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  assert.strictEqual(hash, artifact.sha256, 'manifest hash should match: ' + artifact.path);
}

const pythonAssets = path.join(root, '..', 'Release_2026.12.12_Python', 'dqgrid', 'assets');
const pythonAssetTargets = [path.join(root, 'python', 'dqgrid', 'assets'), pythonAssets];
for (const pythonAssets of pythonAssetTargets) {
  if (!fs.existsSync(pythonAssets)) continue;
  for (const name of ['dqgrid-core.js', 'dqgrid.js', 'dqgrid.css', 'jquery.min.js']) {
    const distHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'dist', name))).digest('hex');
    const pythonHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(pythonAssets, name))).digest('hex');
    assert.strictEqual(pythonHash, distHash, 'Python asset should match dist: ' + name);
  }
}

console.log('SCHEMA AND MANIFEST TEST PASSED');
