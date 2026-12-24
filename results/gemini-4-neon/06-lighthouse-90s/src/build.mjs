#!/usr/bin/env node
// Zero-dependency bundler: combines out/src/* into self-contained file://-ready out/index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..');

const css = fs.readFileSync(path.join(__dirname, 'ui.css'), 'utf8');
const jsFiles = [
  'math3d.js',
  'oceanParams.js',
  'timeline.js',
  'geometry.js',
  'shaders.js',
  'renderer.js',
  'audio.js',
  'verify.js',
  'main.js',
];

const bundledJs = jsFiles
  .map((f) => {
    const content = fs.readFileSync(path.join(__dirname, f), 'utf8');
    // Escape closing script tags safely if any appear inside strings/comments
    return `// ===== ${f} =====\n${content.replace(/<\/script>/gi, '<\\/script>')}`;
  })
  .join('\n\n');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>등대가 깨어나는 90초</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="stage">
    <canvas id="glcanvas" width="1920" height="1080"></canvas>
  </div>

  <div id="controls" role="region" aria-label="Playback Controls">
    <div id="timeline-wrap" class="timeline-wrap">
      <div id="timeline-track" class="timeline-track">
        <div id="timeline-fill" class="timeline-fill"></div>
        <div id="timeline-thumb" class="timeline-thumb"></div>
      </div>
    </div>
    <div class="bar-row">
      <div class="bar-left">
        <button id="btn-play" class="btn btn-primary" type="button">Play</button>
        <span id="time-readout" class="time-readout">00:00.0 / 01:30.0</span>
        <span id="shot-pill" class="shot-pill">S01 · 24mm</span>
      </div>
      <div class="bar-right">
        <label class="speed-wrap" for="speed-slider">
          <span>Speed</span>
          <input id="speed-slider" type="range" min="0.25" max="2.0" step="0.25" value="1.0" />
          <span id="speed-val">1.00×</span>
        </label>
        <button id="btn-mute" class="btn" type="button">Sound</button>
        <button id="btn-hide" class="btn" type="button" title="Toggle UI (H)">UI (H)</button>
      </div>
    </div>
  </div>

  <script>
'use strict';
${bundledJs}
  </script>
</body>
</html>
`;

const outPath = path.join(outDir, 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
