'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const components = [];

function createBom(name, version, license, ecosystemComponents, properties) {
  const sortedComponents = ecosystemComponents.slice().sort((a, b) => (a.purl || a.name).localeCompare(b.purl || b.name));
  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    version: 1,
    metadata: {
      component: {
        type: 'application',
        name,
        version,
        licenses: [{ license: { id: license } }]
      }
    },
    properties: properties || [],
    components: sortedComponents
  };
}

function packageComponent(type, name, requirement, scope) {
  const normalized = name.toLowerCase().replace(/_/g, '-');
  return {
    type: 'library',
    name,
    scope,
    purl: 'pkg:' + type + '/' + normalized,
    properties: [{ name: 'dqgrid:requirement', value: requirement }]
  };
}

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

const pythonProjectPath = path.join(root, 'python', 'pyproject.toml');
const pythonProject = fs.readFileSync(pythonProjectPath, 'utf8');
const pythonVersion = (pythonProject.match(/^version\s*=\s*"([^"]+)"/m) || [null, 'unknown'])[1];
const pythonComponents = [];
const buildRequires = (pythonProject.match(/requires\s*=\s*\["([^"]+)"\]/) || [])[1];
if (buildRequires) {
  const requirement = buildRequires.match(/^([A-Za-z0-9_.-]+)(.*)$/);
  pythonComponents.push(packageComponent('pypi', requirement[1], buildRequires, 'build'));
}
for (const match of pythonProject.matchAll(/^([A-Za-z0-9_.-]+)\s*=\s*\["([^"]+)"\]/gm)) {
  if (match[1] === 'requires' || match[1] === 'dependencies') continue;
  const requirement = match[2].match(/^([A-Za-z0-9_.-]+)(.*)$/);
  if (requirement) pythonComponents.push(packageComponent('pypi', requirement[1], match[2], 'optional'));
}
const pythonBom = createBom('dqgrid-python', pythonVersion, 'Apache-2.0', pythonComponents, [
  { name: 'dqgrid:runtime-dependencies', value: 'none' },
  { name: 'dqgrid:source', value: 'python/pyproject.toml' }
]);
fs.writeFileSync(path.join(root, 'python', 'dqgrid', 'sbom.cdx.json'), JSON.stringify(pythonBom, null, 2) + '\n', 'utf8');

const composer = JSON.parse(fs.readFileSync(path.join(root, 'composer.json'), 'utf8'));
const phpRequirement = composer.require && composer.require.php;
const phpComponents = phpRequirement ? [{
  type: 'platform',
  name: 'php',
  version: phpRequirement,
  properties: [{ name: 'dqgrid:requirement', value: phpRequirement }]
}] : [];
const phpBom = createBom(composer.name, String(pkg.version).split('-')[0], 'Apache-2.0', phpComponents, [
  { name: 'dqgrid:runtime-dependencies', value: phpComponents.length ? 'platform-only' : 'none' },
  { name: 'dqgrid:source', value: 'composer.json' }
]);
fs.writeFileSync(path.join(root, 'integrations', 'php', 'sbom.cdx.json'), JSON.stringify(phpBom, null, 2) + '\n', 'utf8');
console.log('Generated Python and PHP SBOMs');
