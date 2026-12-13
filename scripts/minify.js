'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const RELEASE_VERSION = String(packageJson.version).split('-')[0];
const srcPath = path.join(root, 'src', 'dqgrid-core.js');
const outPath = path.join(root, 'dist', 'dqgrid-core.js');
const src = fs.readFileSync(srcPath, 'utf8');

function minifyJS(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  let lastNonWs = '';
  const isWord = (c) => /[a-zA-Z0-9_$]/.test(c);
  const regexPrev = new Set(['', '(', '[', '{', ',', ';', ':', '=', '!', '&', '|', '?', '+', '-', '*', '/', '%', '~', '^', '<', '>', '\n']);

  while (i < n) {
    const c = code[i];
    const next = code[i + 1];

    if (c === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (c === "'" || c === '"') {
      const q = c;
      out += c;
      i++;
      while (i < n) {
        const sc = code[i];
        out += sc;
        if (sc === '\\' && i + 1 < n) {
          out += code[i + 1];
          i += 2;
          continue;
        }
        if (sc === q) { i++; break; }
        i++;
      }
      lastNonWs = q;
      continue;
    }
    if (c === '/' && (regexPrev.has(lastNonWs) || out.endsWith('return') || out.endsWith('typeof'))) {
      out += c;
      i++;
      let inClass = false;
      while (i < n) {
        const rc = code[i];
        out += rc;
        if (rc === '\\' && i + 1 < n) {
          out += code[i + 1];
          i += 2;
          continue;
        }
        if (rc === '[') inClass = true;
        else if (rc === ']') inClass = false;
        else if (rc === '/' && !inClass) { i++; break; }
        i++;
      }
      while (i < n && /[gimsuy]/.test(code[i])) { out += code[i]; i++; }
      lastNonWs = '/';
      continue;
    }
    if (/\s/.test(c)) {
      let hasNl = false;
      while (i < n && /\s/.test(code[i])) {
        if (code[i] === '\n') hasNl = true;
        i++;
      }
      if (i >= n) break;
      const nxt = code[i];
      if ((isWord(lastNonWs) && isWord(nxt)) || (lastNonWs === '+' && nxt === '+') || (lastNonWs === '-' && nxt === '-')) {
        out += ' ';
      } else if (hasNl && (isWord(lastNonWs) || lastNonWs === ')' || lastNonWs === ']' || lastNonWs === "'" || lastNonWs === '"') && (isWord(nxt) || nxt === '(' || nxt === '[')) {
        out += '\n';
      }
      continue;
    }

    out += c;
    lastNonWs = c;
    i++;
  }
  return out;
}

const banner = `/*! dqGrid Core v${RELEASE_VERSION} | (c) 2026 Dani Anggoro P | Apache-2.0 | Includes jQuery v3.7.1 (MIT) fallback */\n`;
const jqPath = path.join(root, 'src', 'vendor', 'jquery.min.js');
const jqFallback = fs.existsSync(jqPath)
  ? 'if(typeof window!=="undefined"&&!window.jQuery){\n' + fs.readFileSync(jqPath, 'utf8') + '\n}\n'
  : '';
const min = banner + jqFallback + minifyJS(src);
fs.writeFileSync(outPath, min, 'utf8');
console.log('Core JS Original:', src.length, 'bytes -> Minified:', min.length, 'bytes');

// Minify Loader -> dist/dqgrid.min.js
const loaderSrcPath = path.join(root, 'dist', 'dqgrid.js');
const loaderOutPath = path.join(root, 'dist', 'dqgrid.min.js');
const loaderSrc = fs.readFileSync(loaderSrcPath, 'utf8');
const loaderMin = `/*! dqGrid v${RELEASE_VERSION} | (c) 2026 Dani Anggoro P | Apache-2.0 */\n` + minifyJS(loaderSrc);
fs.writeFileSync(loaderOutPath, loaderMin, 'utf8');
console.log('Loader JS Original:', loaderSrc.length, 'bytes -> Minified:', loaderMin.length, 'bytes');

// Minify CSS -> dist/dqgrid.min.css
const cssSrcPath = path.join(root, 'dist', 'dqgrid.css');
const cssOutPath = path.join(root, 'dist', 'dqgrid.min.css');
const cssSrc = fs.readFileSync(cssSrcPath, 'utf8');
const cssMin = `/*! dqGrid v${RELEASE_VERSION} | (c) 2026 Dani Anggoro P | Apache-2.0 */\n` +
  cssSrc
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>+~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
fs.writeFileSync(cssOutPath, cssMin, 'utf8');
console.log('CSS Original:', cssSrc.length, 'bytes -> Minified:', cssMin.length, 'bytes');
