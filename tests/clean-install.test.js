'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dqgrid-clean-install-'));
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const pythonCommand = process.platform === 'win32' ? 'python' : 'python3';

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: 'pipe',
    shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(command)
  });
  if (result.status !== 0) {
    throw new Error([command].concat(args).join(' ') + '\n' + (result.error || '') + '\n' + (result.stdout || '') + (result.stderr || ''));
  }
  return (result.stdout || '').trim();
}

function fileExists(file) {
  assert(fs.existsSync(file), 'expected file: ' + file);
}

function commandAvailable(command) {
  const result = spawnSync(command, ['--version'], {
    encoding: 'utf8',
    stdio: 'pipe',
    shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(command)
  });
  return !result.error && result.status === 0;
}

function testNpmInstall() {
  const packDir = path.join(tempRoot, 'npm-pack');
  const appDir = path.join(tempRoot, 'npm-app');
  fs.mkdirSync(packDir);
  fs.mkdirSync(appDir);
  const packed = JSON.parse(run(npmCommand, ['pack', '--json', '--pack-destination', packDir], root));
  assert.strictEqual(packed.length, 1, 'npm pack should produce one tarball');
  const tarball = path.join(packDir, packed[0].filename);
  run(npmCommand, ['init', '-y'], appDir);
  run(npmCommand, ['install', '--ignore-scripts', '--no-audit', '--no-fund', tarball], appDir);
  const installed = JSON.parse(fs.readFileSync(path.join(appDir, 'node_modules', 'dqgrid', 'package.json'), 'utf8'));
  assert.strictEqual(installed.version, '2026.12.12-beta.2');
  fileExists(path.join(appDir, 'node_modules', 'dqgrid', 'dist', 'dqgrid.js'));
  fileExists(path.join(appDir, 'node_modules', 'dqgrid', 'dist', 'dqgrid-core.js'));
}

function testPythonInstall() {
  const distDir = path.join(tempRoot, 'python-dist');
  const venvDir = path.join(tempRoot, 'python-venv');
  fs.mkdirSync(distDir);
  run(pythonCommand, ['-m', 'build', '--outdir', distDir, 'python'], root);
  const wheel = fs.readdirSync(distDir).find((name) => name.endsWith('.whl'));
  assert(wheel, 'Python wheel should be built');
  run(pythonCommand, ['-m', 'venv', venvDir], root);
  const venvPython = process.platform === 'win32'
    ? path.join(venvDir, 'Scripts', 'python.exe')
    : path.join(venvDir, 'bin', 'python');
  run(venvPython, ['-m', 'pip', 'install', '--no-index', '--no-deps', path.join(distDir, wheel)], root);
  run(venvPython, ['-c', "from dqgrid import dqGrid; assert 'dqgrid' in dqGrid([{'value': 1}]).to_html()"], root);
}

function testComposerInstall() {
  const appDir = path.join(tempRoot, 'composer-app');
  fs.mkdirSync(appDir);
  fs.writeFileSync(path.join(appDir, 'composer.json'), JSON.stringify({
    require: { 'seedhanie28/dqgrid': 'dev-main' },
    repositories: [{ type: 'path', url: root, options: { symlink: false } }]
  }, null, 2));
  run('composer', ['install', '--no-interaction', '--no-dev', '--prefer-dist'], appDir);
  run('php', ['-r', "require 'vendor/autoload.php'; exit(class_exists('dqGrid\\\\dqGrid') ? 0 : 1);"], appDir);
}

testNpmInstall();
testPythonInstall();
if (commandAvailable('composer')) {
  testComposerInstall();
  console.log('CLEAN INSTALL TEST PASSED');
} else {
  console.warn('CLEAN INSTALL TEST PASSED for npm/Python; Composer skipped because composer is unavailable.');
}
