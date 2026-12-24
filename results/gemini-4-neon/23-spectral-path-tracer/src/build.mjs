#!/usr/bin/env node
// Zero-dependency bundler: builds standalone out/index.html from out/src/*
// Works directly via file:// with zero external network requests.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(__dirname, rel), 'utf8');
}

const template = read('index.template.html');
const css = read('styles.css');

const shaders = {
  common: read('shaders/common.glsl'),
  lut: read('shaders/lut.glsl'),
  pathtrace: read('shaders/pathtrace.glsl'),
  caustics: read('shaders/caustics.glsl'),
  denoise: read('shaders/denoise.glsl'),
  display: read('shaders/display.glsl'),
  verify: read('shaders/verify.glsl'),
};

const jsModules = [
  'spectral-data.js',
  'bvh.js',
  'geometry.js',
  'scenes.js',
  'renderer.js',
  'verify.js',
  'main.js',
];

const shaderBundle = `window.SHADER_SOURCES = ${JSON.stringify(shaders)};\n`;
const jsBundle = shaderBundle + jsModules.map((f) => `\n// ===== ${f} =====\n${read(f)}`).join('\n');

// Escape closing </script> tags safely inside inline script
const safeJs = jsBundle.replace(/<\/script>/gi, '<\\/script>');

const html = template
  .replace('/* __INLINE_CSS__ */', () => css)
  .replace('/* __INLINE_JS__ */', () => safeJs);

const dest = path.join(outDir, 'index.html');
fs.writeFileSync(dest, html, 'utf8');
console.log(`Built ${dest} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
