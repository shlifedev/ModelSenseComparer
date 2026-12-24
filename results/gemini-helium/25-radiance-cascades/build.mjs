#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');

const jsOrder = [
  'shaders.js',
  'levels.js',
  'audio.js',
  'engine.js',
  'game.js',
  'verify.js',
  'main.js',
];

const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');
const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const jsBundle = jsOrder
  .map((name) => {
    const content = fs.readFileSync(path.join(srcDir, name), 'utf8');
    return `// === ${name} ===\n${content}\n`;
  })
  .join('\n');

const safeJs = jsBundle.replace(/<\/script>/gi, '<\\/script>');
const output = template
  .replace('/*__STYLES__*/', () => css)
  .replace('/*__SCRIPT__*/', () => `(function(){\n'use strict';\n${safeJs}\n})();`);

const outPath = path.join(__dirname, 'index.html');
fs.writeFileSync(outPath, output, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(output, 'utf8') / 1024).toFixed(1)} KB)`);
