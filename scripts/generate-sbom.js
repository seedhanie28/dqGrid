'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const components = [];

for (const [location, entry] of Object.entries(lock.packages || {})) {
  if (!location || !entry.version) continue;
  const name = location.replace(/^node_modules\//, '');
  const component = {
    type: 'library',
    name,
    version: entry.version,
    scope: entry.dev ? 'excluded' : 'required',
    purl: 'pkg:npm/' + name + '@' + entry.version
  };
  if (entry.license) component.licenses = [{ license: { id: entry.license } }];
  if (entry.integrity) component.properties = [{ name: 'dqgrid:integrity', value: entry.integrity }];
  components.push(component);
}

components.sort((a, b) => (a.purl || '').localeCompare(b.purl || ''));
const bom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  version: 1,
  metadata: {
    component: {
      type: 'application',
      name: pkg.name,
      version: pkg.version,
      licenses: [{ license: { id: pkg.license } }]
    }
  },
  components
};

fs.writeFileSync(path.join(root, 'sbom.cdx.json'), JSON.stringify(bom, null, 2) + '\n', 'utf8');
console.log('Generated sbom.cdx.json with ' + components.length + ' components');
