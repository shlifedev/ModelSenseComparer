// Typeface Specimen View (?specimen=1) for "낱자체" (Natja-che)
// Strictly uses the 3-color palette (NIGHT, PAPER, DAWN) and renders all Hangul glyphs,
// anatomical comparisons, and section titles via our custom stroke engine (zero system fonts!).

import { PALETTE, rgba } from './palette.js';
import { CHOSEONG, JUNGSEONG, getPoemUniqueSyllables, decomposeChar } from './hangul-decompose.js';
import { drawGlyph, drawTextLine, getCachedGlyph, getCharAdvance } from './stroke-renderer.js';

const COMPLEX_STRESS = [
  '의','희','끠','씌','읿','븨',
  '궤','쉐','뤠','뷁','쮏','휄',
  'ㅙ','뢕','흙','읊','삶','삷',
  '뚫','핥','넋','값','앓','뾗',
];

const CONTEXTUAL_BIEUP = [
  { ch: '바', tag: '세로·무받침' },
  { ch: '부', tag: '가로·무받침' },
  { ch: '봐', tag: '복합·무받침' },
  { ch: '밤', tag: '세로·받침' },
  { ch: '붕', tag: '가로·받침' },
  { ch: '뷁', tag: '복합·겹받침' },
  { ch: 'ㅂ', tag: '낱자' },
];

const PRESETS = [
  { label: '시 전체', text: '밤은 낱자로 내린다 지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ 흩어진 것들은 서로를 부르고 부르다 보면 말이 된다 말이 되면, 아침' },
  { label: 'ㅂ 비례', text: '밤 부 보 박 붕 밟 뷁 ㅂ' },
  { label: 'ㅢ·ㅞ', text: '의 희 끠 읿 궤 쉐 뷁 쮏 휄' },
  { label: '겹받침', text: '흙 읊 삶 넋 값 뚫 핥 앓 뾗 쓺' },
];

function setupHiDPI(canvas, cssW, cssH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function drawHeadingCanvas(canvas, title, darkMode) {
  const w = Math.max(260, canvas.parentElement ? canvas.parentElement.clientWidth : 640);
  const h = 38;
  const ctx = setupHiDPI(canvas, w, h);
  const fg = darkMode ? PALETTE.PAPER : PALETTE.NIGHT;
  ctx.clearRect(0, 0, w, h);
  // Subtle DAWN marker bar
  ctx.fillStyle = PALETTE.DAWN;
  ctx.fillRect(0, 9, 4, 20);
  drawTextLine(ctx, title, 14, h * 0.5, 22, {
    color: fg,
    align: 'left',
    baseline: 'middle',
    tracking: 0.12,
  });
}

function drawGlyphGrid(canvas, chars, opts) {
  const { cols, cellSize, darkMode, showGuides, highlightRole } = opts;
  const fg = darkMode ? PALETTE.PAPER : PALETTE.NIGHT;
  const bg = darkMode ? PALETTE.NIGHT : PALETTE.PAPER;
  const rows = Math.ceil(chars.length / cols);
  const gap = 8;
  const w = cols * cellSize + (cols - 1) * gap;
  const h = rows * cellSize + (rows - 1) * gap;
  const ctx = setupHiDPI(canvas, w, h);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * (cellSize + gap);
    const y = row * (cellSize + gap);

    // Subtle cell frame
    ctx.strokeStyle = rgba(darkMode ? 'PAPER' : 'NIGHT', 0.16);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);

    const pad = cellSize * 0.16;
    const gSize = cellSize - pad * 2;
    const gx = x + pad;
    const gy = y + pad;

    if (showGuides) {
      const g = getCachedGlyph(ch);
      ctx.save();
      ctx.strokeStyle = rgba('DAWN', 0.45);
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2, 2]);
      for (const p of g.parts) {
        ctx.strokeRect(
          gx + p.box.x * gSize,
          gy + p.box.y * gSize,
          p.box.w * gSize,
          p.box.h * gSize
        );
      }
      ctx.restore();
    }

    const partColors = highlightRole ? { [highlightRole]: PALETTE.DAWN } : null;
    drawGlyph(ctx, ch, gx, gy, gSize, {
      color: fg,
      partColors,
    });
  }
}

function drawContextualComparison(canvas, darkMode, showGuides) {
  const fg = darkMode ? PALETTE.PAPER : PALETTE.NIGHT;
  const bg = darkMode ? PALETTE.NIGHT : PALETTE.PAPER;
  const containerW = Math.max(320, canvas.parentElement ? canvas.parentElement.clientWidth : 900);
  const cols = containerW < 620 ? 4 : CONTEXTUAL_BIEUP.length;
  const rows = Math.ceil(CONTEXTUAL_BIEUP.length / cols);
  const gap = 10;
  const cellW = Math.floor((containerW - (cols - 1) * gap) / cols);
  const cellH = Math.round(cellW * 1.24);
  const w = cols * cellW + (cols - 1) * gap;
  const h = rows * cellH + (rows - 1) * gap;

  const ctx = setupHiDPI(canvas, w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  CONTEXTUAL_BIEUP.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * (cellW + gap);
    const y = row * (cellH + gap);

    ctx.strokeStyle = rgba(darkMode ? 'PAPER' : 'NIGHT', 0.22);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);

    const gSize = Math.min(cellW * 0.72, cellH * 0.64);
    const gx = x + (cellW - gSize) * 0.5;
    const gy = y + cellH * 0.12;

    // Show structural guide boxes for ㅂ to reveal contextual proportion shifts!
    const glyph = getCachedGlyph(item.ch);
    ctx.save();
    for (const p of glyph.parts) {
      const isBieup = p.ch === 'ㅂ';
      if (isBieup || showGuides) {
        ctx.strokeStyle = isBieup ? rgba('DAWN', 0.62) : rgba(darkMode ? 'PAPER' : 'NIGHT', 0.20);
        ctx.lineWidth = isBieup ? 1.1 : 0.8;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(
          gx + p.box.x * gSize,
          gy + p.box.y * gSize,
          p.box.w * gSize,
          p.box.h * gSize
        );
      }
    }
    ctx.restore();

    drawGlyph(ctx, item.ch, gx, gy, gSize, {
      color: fg,
      partColors: { cho: PALETTE.DAWN, solo: PALETTE.DAWN },
    });

    // Label rendered in our custom Natja-che!
    drawTextLine(ctx, item.tag.replace(/·/g, ' '), x + cellW * 0.5, y + cellH * 0.88, Math.max(10, Math.min(13, cellW * 0.12)), {
      color: rgba(darkMode ? 'PAPER' : 'NIGHT', 0.72),
      align: 'center',
      baseline: 'middle',
      tracking: 0.06,
    });
  });
}

function drawLivePreview(canvas, text, darkMode, showGuides) {
  const fg = darkMode ? PALETTE.PAPER : PALETTE.NIGHT;
  const bg = darkMode ? PALETTE.NIGHT : PALETTE.PAPER;
  const containerW = Math.max(300, canvas.parentElement ? canvas.parentElement.clientWidth : 900);

  const chars = [...(text || '밤은 낱자로 내린다')];
  const glyphSize = containerW < 540 ? 54 : chars.length <= 10 ? 96 : chars.length <= 24 ? 72 : 56;
  const tracking = 0.10;
  const padX = 24;
  const padY = 26;
  const lineH = glyphSize * 1.42;
  const maxW = containerW - padX * 2;

  // Word/character wrapping layout
  const lines = [];
  let curLine = [];
  let curW = 0;

  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(curLine);
      curLine = [];
      curW = 0;
      continue;
    }
    const adv = (getCharAdvance(ch) + tracking) * glyphSize;
    if (curLine.length > 0 && curW + adv > maxW) {
      lines.push(curLine);
      curLine = [ch];
      curW = adv;
    } else {
      curLine.push(ch);
      curW += adv;
    }
  }
  if (curLine.length > 0) lines.push(curLine);

  const h = Math.max(150, padY * 2 + lines.length * lineH);
  const ctx = setupHiDPI(canvas, containerW, h);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, containerW, h);
  ctx.strokeStyle = rgba(darkMode ? 'PAPER' : 'NIGHT', 0.22);
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, containerW - 1, h - 1);

  for (let li = 0; li < lines.length; li++) {
    const lineChars = lines[li];
    let x = padX;
    const y = padY + li * lineH;

    // Subtle baseline guide
    if (showGuides) {
      ctx.strokeStyle = rgba('DAWN', 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, y + glyphSize);
      ctx.lineTo(containerW - padX, y + glyphSize);
      ctx.stroke();
    }

    for (let ci = 0; ci < lineChars.length; ci++) {
      const ch = lineChars[ci];
      const adv = getCharAdvance(ch) * glyphSize;
      if (ch !== ' ') {
        const gx = x + (adv - glyphSize) * 0.5;
        const info = decomposeChar(ch);
        if (showGuides && (info.kind === 'syllable' || info.kind === 'jamo')) {
          const g = getCachedGlyph(ch);
          ctx.save();
          ctx.strokeStyle = rgba(darkMode ? 'PAPER' : 'NIGHT', 0.14);
          ctx.lineWidth = 0.8;
          ctx.strokeRect(gx, y, glyphSize, glyphSize);
          ctx.strokeStyle = rgba('DAWN', 0.5);
          ctx.setLineDash([2, 2]);
          for (const p of g.parts) {
            ctx.strokeRect(
              gx + p.box.x * glyphSize,
              y + p.box.y * glyphSize,
              p.box.w * glyphSize,
              p.box.h * glyphSize
            );
          }
          ctx.restore();
        }
        drawGlyph(ctx, ch, gx, y, glyphSize, { color: fg });
      }
      x += adv + tracking * glyphSize;
    }
  }
}

export function mountSpecimenView(rootEl, onBackToFilm) {
  let darkMode = false; // Default Warm Paper specimen sheet (editorial daylight)
  let showGuides = false;
  let currentText = '밤은 낱자로 내린다 뷁 쮏 읿 흙 읊 삶';

  const poemSyllables = getPoemUniqueSyllables();

  rootEl.innerHTML = `
    <div class="spec-wrap" id="spec-wrap">
      <header class="spec-header">
        <div class="spec-title-box">
          <canvas id="spec-hero-title"></canvas>
        </div>
        <div class="spec-actions">
          <button class="spec-btn" id="spec-guides-btn" type="button" aria-label="구조선 토글">
            <canvas class="spec-btn-canvas" data-label="구조선"></canvas>
          </button>
          <button class="spec-btn" id="spec-theme-btn" type="button" aria-label="배경 반전">
            <canvas class="spec-btn-canvas" data-label="밤·아침"></canvas>
          </button>
          <button class="spec-btn spec-btn-accent" id="spec-back-btn" type="button" aria-label="영상으로 돌아가기">
            <canvas class="spec-btn-canvas" data-label="영상 보기"></canvas>
          </button>
        </div>
      </header>

      <section class="spec-section">
        <canvas class="spec-heading" data-title="직접 입력 — 현대 한글 11172자"></canvas>
        <div class="spec-input-row">
          <input id="specimen-input" class="spec-input" type="text" value="${currentText}" autocomplete="off" spellcheck="false" aria-label="한글 입력" />
        </div>
        <div class="spec-presets" id="spec-presets"></div>
        <canvas id="spec-live-canvas" class="spec-canvas"></canvas>
      </section>

      <section class="spec-section">
        <canvas class="spec-heading" data-title="벌식 비례 비교 — 밤의 ㅂ 과 부의 ㅂ"></canvas>
        <canvas id="spec-context-canvas" class="spec-canvas"></canvas>
      </section>

      <section class="spec-section">
        <canvas class="spec-heading" data-title="자음 19"></canvas>
        <canvas id="spec-cho-canvas" class="spec-canvas"></canvas>
      </section>

      <section class="spec-section">
        <canvas class="spec-heading" data-title="모음 21"></canvas>
        <canvas id="spec-jung-canvas" class="spec-canvas"></canvas>
      </section>

      <section class="spec-section">
        <canvas class="spec-heading" data-title="시의 모든 음절"></canvas>
        <canvas id="spec-poem-canvas" class="spec-canvas"></canvas>
      </section>

      <section class="spec-section">
        <canvas class="spec-heading" data-title="겹받침 · 복합모음 검증"></canvas>
        <canvas id="spec-stress-canvas" class="spec-canvas"></canvas>
      </section>
    </div>
  `;

  const wrap = rootEl.querySelector('#spec-wrap');
  const inputEl = rootEl.querySelector('#specimen-input');
  const presetsEl = rootEl.querySelector('#spec-presets');
  const guidesBtn = rootEl.querySelector('#spec-guides-btn');
  const themeBtn = rootEl.querySelector('#spec-theme-btn');
  const backBtn = rootEl.querySelector('#spec-back-btn');

  // Build preset buttons with custom canvas labels
  PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'spec-chip';
    const c = document.createElement('canvas');
    c.className = 'spec-chip-canvas';
    c.dataset.label = preset.label;
    btn.appendChild(c);
    btn.addEventListener('click', () => {
      currentText = preset.text;
      inputEl.value = currentText;
      drawLivePreview(rootEl.querySelector('#spec-live-canvas'), currentText, darkMode, showGuides);
    });
    presetsEl.appendChild(btn);
  });

  function drawAllButtons() {
    rootEl.querySelectorAll('.spec-btn-canvas, .spec-chip-canvas').forEach((c) => {
      const label = c.dataset.label || '';
      const isChip = c.classList.contains('spec-chip-canvas');
      const isAccent = c.parentElement.classList.contains('spec-btn-accent');
      const isActive = c.parentElement.classList.contains('is-active');
      const fontSize = isChip ? 13 : 14;
      const w = Math.max(64, [...label].length * fontSize * 1.15 + 16);
      const h = isChip ? 26 : 30;
      const ctx = setupHiDPI(c, w, h);
      ctx.clearRect(0, 0, w, h);
      let color = darkMode ? PALETTE.PAPER : PALETTE.NIGHT;
      if (isAccent || isActive) color = PALETTE.NIGHT;
      drawTextLine(ctx, label, w * 0.5, h * 0.5, fontSize, {
        color,
        align: 'center',
        baseline: 'middle',
        tracking: 0.08,
      });
    });
  }

  function renderAll() {
    wrap.classList.toggle('is-dark', darkMode);
    document.body.style.background = darkMode ? PALETTE.NIGHT : PALETTE.PAPER;
    guidesBtn.classList.toggle('is-active', showGuides);

    // Hero title canvas
    const heroCanvas = rootEl.querySelector('#spec-hero-title');
    const heroW = Math.min(440, Math.max(240, wrap.clientWidth - 40));
    const heroCtx = setupHiDPI(heroCanvas, heroW, 56);
    heroCtx.clearRect(0, 0, heroW, 56);
    drawTextLine(heroCtx, '낱자체 견본', 0, 28, 34, {
      color: darkMode ? PALETTE.PAPER : PALETTE.NIGHT,
      align: 'left',
      baseline: 'middle',
      tracking: 0.12,
      colorFn: (ch, i) => (i < 2 ? PALETTE.DAWN : (darkMode ? PALETTE.PAPER : PALETTE.NIGHT)),
    });

    // Section headings
    rootEl.querySelectorAll('.spec-heading').forEach((c) => {
      drawHeadingCanvas(c, c.dataset.title, darkMode);
    });

    drawAllButtons();

    // Live tester
    drawLivePreview(rootEl.querySelector('#spec-live-canvas'), currentText, darkMode, showGuides);

    // Contextual comparison (밤 vs 부)
    drawContextualComparison(rootEl.querySelector('#spec-context-canvas'), darkMode, showGuides);

    // Responsive grid columns
    const cw = Math.max(300, wrap.clientWidth - 4);
    const colsStd = cw >= 920 ? 10 : cw >= 640 ? 7 : 5;
    const cellStd = Math.floor((cw - (colsStd - 1) * 8) / colsStd);

    // 19 Consonants
    drawGlyphGrid(rootEl.querySelector('#spec-cho-canvas'), CHOSEONG, {
      cols: colsStd, cellSize: cellStd, darkMode, showGuides,
    });

    // 21 Vowels
    drawGlyphGrid(rootEl.querySelector('#spec-jung-canvas'), JUNGSEONG, {
      cols: colsStd, cellSize: cellStd, darkMode, showGuides,
    });

    // All 33 unique poem syllables (+ standalone ㅂ ㅏ ㅁ)
    drawGlyphGrid(rootEl.querySelector('#spec-poem-canvas'), [...poemSyllables, 'ㅂ', 'ㅏ', 'ㅁ'], {
      cols: colsStd, cellSize: cellStd, darkMode, showGuides,
    });

    // Complex stress grid (겹받침 · ㅢ · ㅞ)
    const colsStress = cw >= 920 ? 8 : cw >= 640 ? 6 : 4;
    const cellStress = Math.floor((cw - (colsStress - 1) * 8) / colsStress);
    drawGlyphGrid(rootEl.querySelector('#spec-stress-canvas'), COMPLEX_STRESS, {
      cols: colsStress, cellSize: cellStress, darkMode, showGuides,
    });
  }

  inputEl.addEventListener('input', (e) => {
    currentText = e.target.value;
    drawLivePreview(rootEl.querySelector('#spec-live-canvas'), currentText, darkMode, showGuides);
  });

  guidesBtn.addEventListener('click', () => {
    showGuides = !showGuides;
    renderAll();
  });

  themeBtn.addEventListener('click', () => {
    darkMode = !darkMode;
    renderAll();
  });

  backBtn.addEventListener('click', () => {
    onBackToFilm();
  });

  const onResize = () => renderAll();
  window.addEventListener('resize', onResize);
  renderAll();

  return () => {
    window.removeEventListener('resize', onResize);
  };
}
