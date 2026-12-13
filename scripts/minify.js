'use strict';

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const RELEASE_VERSION = String(packageJson.version).split('-')[0];
const banner = `/*! dqGrid v${RELEASE_VERSION} | (c) 2026 Dani Anggoro P | Apache-2.0 */\n`;
const coreBanner = `/*! dqGrid Core v${RELEASE_VERSION} | (c) 2026 Dani Anggoro P | Apache-2.0 | Includes jQuery v3.7.1 (MIT) fallback */\n`;

async function transformJavaScript(source) {
  const result = await esbuild.transform(source, {
    minify: true,
    target: 'es2015',
    legalComments: 'inline',
    sourcemap: false
  });
  return result.code;
}

async function transformCss(source) {
  const result = await esbuild.transform(source, {
    loader: 'css',
    minify: true,
    legalComments: 'inline',
    sourcemap: false
  });
  return result.code;
}

async function main() {
  const srcPath = path.join(root, 'src', 'dqgrid-core.js');
  const outPath = path.join(root, 'dist', 'dqgrid-core.js');
  const jqPath = path.join(root, 'src', 'vendor', 'jquery.min.js');
  const source = fs.readFileSync(srcPath, 'utf8');
  const jqFallback = fs.existsSync(jqPath)
    ? 'if(typeof window!=="undefined"&&!window.jQuery&&!(typeof module==="object"&&module.exports)){\n' + fs.readFileSync(jqPath, 'utf8') + '\n}\n'
    : '';
  const coreMin = await transformJavaScript(jqFallback + source);
  fs.writeFileSync(outPath, coreBanner + coreMin, 'utf8');
  console.log('Core JS Original:', source.length, 'bytes -> Minified:', (coreBanner + coreMin).length, 'bytes');

  const loaderSrcPath = path.join(root, 'dist', 'dqgrid.js');
  const loaderOutPath = path.join(root, 'dist', 'dqgrid.min.js');
  const loaderSource = fs.readFileSync(loaderSrcPath, 'utf8');
  const loaderMin = await transformJavaScript(loaderSource);
  fs.writeFileSync(loaderOutPath, banner + loaderMin, 'utf8');
  console.log('Loader JS Original:', loaderSource.length, 'bytes -> Minified:', (banner + loaderMin).length, 'bytes');

  const cssSrcPath = path.join(root, 'dist', 'dqgrid.css');
  const cssOutPath = path.join(root, 'dist', 'dqgrid.min.css');
  const cssSource = fs.readFileSync(cssSrcPath, 'utf8');
  const cssMin = await transformCss(cssSource);
  fs.writeFileSync(cssOutPath, banner + cssMin, 'utf8');
  console.log('CSS Original:', cssSource.length, 'bytes -> Minified:', (banner + cssMin).length, 'bytes');
}

main().catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exitCode = 1;
});
