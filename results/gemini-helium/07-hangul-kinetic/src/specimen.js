/*
 * Specimen sheet view (?specimen=1) for 「밤낱체」 (Bamnatche).
 * Uses ONLY our custom stroke-data engine for all rendered Hangul glyphs,
 * headings, comparisons, and grids — strictly within the 3-color palette:
 *   #EFE9DC (hanji paper) · #0D121D (ink) · #D9784E (vermilion guide accent)
 */

import { CHOSEONG, JUNGSEONG } from './font-data.js';
import {
  getGlyphParts,
  drawGlyph,
  drawText,
  drawStrokes,
  verifyAll11172,
  measureText,
} from './font-engine.js';
import { PALETTE, POEM_LINES } from './scenes.js';

function getPoemUniqueSyllables() {
  const seen = new Set();
  const out = [];
  for (const line of POEM_LINES) {
    for (const ch of line) {
      const code = ch.charCodeAt(0);
      if (code >= 0xac00 && code <= 0xd7a3 && !seen.has(ch)) {
        seen.add(ch);
        out.push(ch);
      }
    }
  }
  return out;
}

const STRESS_GLYPHS = [
  '뷁','붾','쐍','뽧','꿻','읊','읫','희','믜','쁴','흖','찳',
  '쫾','밟','맑','삶','넓','핥','없','있','값','짧','닳','곬',
  '몫','앉','않','휉','뢀','쉻','쭗','펢','빱','땨','걽','뜷',
];

function sizeCanvasHiDPI(canvas, cssW, cssH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// Draw a section title banner entirely using our custom stroke engine (no system font!)
function renderCustomHeading(canvas, label, subNote = '') {
  const cssW = canvas.parentElement.clientWidth || 960;
  const cssH = 44;
  const ctx = sizeCanvasHiDPI(canvas, cssW, cssH);
  ctx.clearRect(0, 0, cssW, cssH);
  drawText(ctx, label, 0, 6, 26, PALETTE.INK, { tracking: 0.06, thicknessRatio: 0.095 });
  if (subNote) {
    const lw = measureText(label, 26, 0.06);
    drawText(ctx, subNote, lw + 16, 14, 15, PALETTE.DAWN, { tracking: 0.04, thicknessRatio: 0.092 });
  }
  ctx.strokeStyle = 'rgba(13, 18, 29, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, cssH - 4);
  ctx.lineTo(cssW, cssH - 4);
  ctx.stroke();
}

// Render a crisp specimen grid canvas
function renderGlyphGrid(canvas, chars, opts = {}) {
  const {
    cellMin = 84,
    cellAspect = 1.0,
    showBoxes = false,
    thicknessRatio = 0.090,
    highlightSet = null,
    showIndex = false,
  } = opts;
  const cssW = canvas.parentElement.clientWidth || 960;
  const cols = Math.max(4, Math.floor(cssW / cellMin));
  const cellW = cssW / cols;
  const cellH = cellW * cellAspect;
  const rows = Math.ceil(chars.length / cols);
  const cssH = Math.max(cellH, rows * cellH);

  const ctx = sizeCanvasHiDPI(canvas, cssW, cssH);
  ctx.fillStyle = PALETTE.HANJI;
  ctx.fillRect(0, 0, cssW, cssH);

  chars.forEach((ch, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = col * cellW;
    const y = row * cellH;
    const isHi = highlightSet && highlightSet.has(ch);

    // Subtle hairline cell border
    ctx.strokeStyle = isHi ? 'rgba(217, 120, 78, 0.55)' : 'rgba(13, 18, 29, 0.10)';
    ctx.lineWidth = isHi ? 1.3 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);

    // Inner subtle guide crosshair
    if (showBoxes) {
      ctx.strokeStyle = 'rgba(13, 18, 29, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x + cellW * 0.5, y + cellH * 0.12);
      ctx.lineTo(x + cellW * 0.5, y + cellH * 0.88);
      ctx.moveTo(x + cellW * 0.12, y + cellH * 0.5);
      ctx.lineTo(x + cellW * 0.88, y + cellH * 0.5);
      ctx.stroke();
    }

    const gSize = Math.min(cellW, cellH) * 0.68;
    const gx = x + (cellW - gSize) * 0.5;
    const gy = y + (cellH - gSize) * 0.46;
    drawGlyph(ctx, ch, gx, gy, gSize, isHi ? PALETTE.DAWN : PALETTE.INK, {
      showBoxes,
      boxColor: 'rgba(217, 120, 78, 0.55)',
      thicknessRatio,
    });

    if (showIndex) {
      drawText(ctx, String(idx + 1), x + 6, y + 5, 11, 'rgba(13,18,29,0.42)', {
        tracking: 0.05,
        thicknessRatio: 0.095,
      });
    }
  });
}

// Render live user-input Hangul canvas with wrapping & optional construction boxes
function renderLivePreview(canvas, text, showBoxes) {
  const cssW = canvas.parentElement.clientWidth || 960;
  const chars = Array.from(text || '');
  const size = cssW < 540 ? 54 : 84;
  const gapX = size * 0.08;
  const gapY = size * 0.24;
  const padX = 16;
  const padY = 20;
  const usableW = Math.max(size, cssW - padX * 2);

  // Word/char wrap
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
    const adv = getGlyphParts(ch).adv * size + gapX;
    if (curLine.length > 0 && curW + adv > usableW) {
      lines.push(curLine);
      curLine = [ch];
      curW = adv;
    } else {
      curLine.push(ch);
      curW += adv;
    }
  }
  if (curLine.length > 0 || lines.length === 0) lines.push(curLine);

  const cssH = Math.max(size + padY * 2 + 16, padY * 2 + lines.length * (size + gapY) - gapY);
  const ctx = sizeCanvasHiDPI(canvas, cssW, cssH);
  ctx.fillStyle = PALETTE.HANJI;
  ctx.fillRect(0, 0, cssW, cssH);

  // Subtle baseline rules
  ctx.strokeStyle = 'rgba(13, 18, 29, 0.12)';
  ctx.lineWidth = 1;
  lines.forEach((ln, li) => {
    const ly = padY + li * (size + gapY);
    ctx.beginPath();
    ctx.moveTo(padX, ly + size * 0.94);
    ctx.lineTo(cssW - padX, ly + size * 0.94);
    ctx.stroke();

    let cx = padX;
    ln.forEach((ch) => {
      const g = getGlyphParts(ch);
      if (ch !== ' ') {
        drawGlyph(ctx, ch, cx, ly, size, PALETTE.INK, {
          showBoxes,
          boxColor: 'rgba(217, 120, 78, 0.65)',
          thicknessRatio: 0.090,
        });
      }
      cx += g.adv * size + gapX;
    });
  });
}

// Render dedicated '밤'의 ㅂ vs '부'의 ㅂ comparison card (directly proves contextual morphing!)
function renderBieupComparison(canvas) {
  const cssW = canvas.parentElement.clientWidth || 960;
  const cssH = cssW < 600 ? 300 : 210;
  const ctx = sizeCanvasHiDPI(canvas, cssW, cssH);
  ctx.fillStyle = PALETTE.HANJI;
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.strokeStyle = 'rgba(13, 18, 29, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cssW - 1, cssH - 1);

  const gBam = getGlyphParts('밤');
  const gBu = getGlyphParts('부');
  const bBam = gBam.parts[0]; // L_VERT
  const bBu = gBu.parts[0];   // L_HORIZ

  const s = cssW < 600 ? 86 : 122;
  const y = (cssH - s) * 0.5;

  // 1. '밤' full syllable with ㅂ highlighted in DAWN + guide box
  const x1 = cssW < 600 ? cssW * 0.16 - s * 0.5 : cssW * 0.16 - s * 0.5;
  drawGlyph(ctx, '밤', x1, y, s, PALETTE.INK, {
    showBoxes: true,
    boxColor: 'rgba(217,120,78,0.55)',
    partColors: { L: PALETTE.DAWN },
    thicknessRatio: 0.090,
  });

  // 2. '부' full syllable with ㅂ highlighted in DAWN + guide box
  const x2 = cssW < 600 ? cssW * 0.50 - s * 0.5 : cssW * 0.42 - s * 0.5;
  drawGlyph(ctx, '부', x2, y, s, PALETTE.INK, {
    showBoxes: true,
    boxColor: 'rgba(217,120,78,0.55)',
    partColors: { L: PALETTE.DAWN },
    thicknessRatio: 0.090,
  });

  // 3. Direct superimposed overlay of 밤-ㅂ (DAWN) vs 부-ㅂ (INK) sharing the EXACT center-bottom anchor
  //    at their real relative syllable widths (0.40 vs 0.66) so the difference jumps straight off the page!
  const x3 = cssW < 600 ? cssW * 0.83 - s * 0.5 : cssW * 0.74 - s * 0.5;
  ctx.strokeStyle = 'rgba(13, 18, 29, 0.16)';
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(x3, y, s, s);
  ctx.setLineDash([]);
  const bamAnchorDx = (0.5 - (bBam.box.x + bBam.box.w * 0.5)) * s;
  const bamAnchorDy = (0.72 - (bBam.box.y + bBam.box.h)) * s;
  const buAnchorDx  = (0.5 - (bBu.box.x + bBu.box.w * 0.5)) * s;
  const buAnchorDy  = (0.72 - (bBu.box.y + bBu.box.h)) * s;
  drawStrokes(ctx, bBu.strokes, x3 + buAnchorDx, y + buAnchorDy, s, PALETTE.INK, 1, 0.090);
  drawStrokes(ctx, bBam.strokes, x3 + bamAnchorDx, y + bamAnchorDy, s, PALETTE.DAWN, 1, 0.090);

  // Clean stroke-drawn legend beneath / beside
  const capSz = cssW < 600 ? 15 : 17;
  drawText(ctx, '0.40', x1 + s * 0.06, y + s + 6, capSz, PALETTE.DAWN, { tracking: 0.08 });
  drawText(ctx, '0.66', x2 + s * 0.30, y + s + 6, capSz, PALETTE.DAWN, { tracking: 0.08 });
}

export function mountSpecimen(root) {
  document.title = '밤낱체 견본 — 낱자로 내리는 밤';
  document.documentElement.style.background = PALETTE.HANJI;
  document.body.style.background = PALETTE.HANJI;
  document.body.style.height = 'auto';
  document.documentElement.style.height = 'auto';
  root.innerHTML = '';
  root.className = 'specimen-root';

  const poemUnique = getPoemUniqueSyllables();
  const report = verifyAll11172();
  let showBoxes = true;
  let currentPage = 0;
  const pageSize = 120;
  const totalPages = Math.ceil(11172 / pageSize);

  const shell = document.createElement('div');
  shell.className = 'specimen-shell';

  // Header
  const header = document.createElement('header');
  header.className = 'sp-header';
  const titleCanvas = document.createElement('canvas');
  titleCanvas.className = 'sp-title-canvas';
  header.appendChild(titleCanvas);

  const backLink = document.createElement('a');
  backLink.href = '?t=0';
  backLink.className = 'sp-btn';
  backLink.setAttribute('aria-label', 'Play 60s film');
  backLink.textContent = '← 60s';
  header.appendChild(backLink);
  shell.appendChild(header);

  // Live typing bar
  const liveWrap = document.createElement('section');
  liveWrap.className = 'sp-section';
  const liveHead = document.createElement('canvas');
  liveWrap.appendChild(liveHead);

  const controls = document.createElement('div');
  controls.className = 'sp-controls';
  const input = document.createElement('input');
  input.id = 'specimen-input';
  input.type = 'text';
  input.value = '밤부 뷁붾쐍뽧꿻읊읫희';
  input.setAttribute('placeholder', '여기에 아무 한글이나 입력해 보세요 (현대 한글 11,172자)');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');

  const boxBtn = document.createElement('button');
  boxBtn.type = 'button';
  boxBtn.id = 'toggle-boxes';
  boxBtn.className = 'sp-btn sp-btn-active';
  boxBtn.textContent = 'BOX';

  const presetWrap = document.createElement('div');
  presetWrap.className = 'sp-presets';
  ['밤은 낱자로 내린다', '뷁붾쐍뽧꿻읊읫희', '믜쁴흖찳쫾밟맑삶'].forEach((sample) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sp-chip';
    b.textContent = sample;
    b.onclick = () => {
      input.value = sample;
      renderLivePreview(liveCanvas, input.value, showBoxes);
    };
    presetWrap.appendChild(b);
  });

  controls.appendChild(input);
  controls.appendChild(boxBtn);
  liveWrap.appendChild(controls);
  liveWrap.appendChild(presetWrap);

  const liveCanvas = document.createElement('canvas');
  liveCanvas.id = 'specimen-live-canvas';
  liveCanvas.className = 'sp-canvas-block';
  liveWrap.appendChild(liveCanvas);
  shell.appendChild(liveWrap);

  // '밤' vs '부' comparison
  const cmpWrap = document.createElement('section');
  cmpWrap.className = 'sp-section';
  const cmpHead = document.createElement('canvas');
  const cmpCanvas = document.createElement('canvas');
  cmpCanvas.id = 'specimen-bieup-canvas';
  cmpCanvas.className = 'sp-canvas-block';
  cmpWrap.appendChild(cmpHead);
  cmpWrap.appendChild(cmpCanvas);
  shell.appendChild(cmpWrap);

  // Section: 19 Choseong
  const cWrap = document.createElement('section');
  cWrap.className = 'sp-section';
  const cHead = document.createElement('canvas');
  const cCanvas = document.createElement('canvas');
  cCanvas.id = 'specimen-choseong-canvas';
  cCanvas.className = 'sp-canvas-block';
  cWrap.appendChild(cHead);
  cWrap.appendChild(cCanvas);
  shell.appendChild(cWrap);

  // Section: 21 Jungseong
  const vWrap = document.createElement('section');
  vWrap.className = 'sp-section';
  const vHead = document.createElement('canvas');
  const vCanvas = document.createElement('canvas');
  vCanvas.id = 'specimen-jungseong-canvas';
  vCanvas.className = 'sp-canvas-block';
  vWrap.appendChild(vHead);
  vWrap.appendChild(vCanvas);
  shell.appendChild(vWrap);

  // Section: Poem Syllables
  const pWrap = document.createElement('section');
  pWrap.className = 'sp-section';
  const pHead = document.createElement('canvas');
  const pCanvas = document.createElement('canvas');
  pCanvas.id = 'specimen-poem-canvas';
  pCanvas.className = 'sp-canvas-block';
  pWrap.appendChild(pHead);
  pWrap.appendChild(pCanvas);
  shell.appendChild(pWrap);

  // Section: Stress Test (Complex vowels + Double batchim)
  const sWrap = document.createElement('section');
  sWrap.className = 'sp-section';
  const sHead = document.createElement('canvas');
  const sCanvas = document.createElement('canvas');
  sCanvas.id = 'specimen-stress-canvas';
  sCanvas.className = 'sp-canvas-block';
  sWrap.appendChild(sHead);
  sWrap.appendChild(sCanvas);
  shell.appendChild(sWrap);

  // Section: All 11,172 Syllables Explorer + Verification Counter
  const allWrap = document.createElement('section');
  allWrap.className = 'sp-section';
  const allHead = document.createElement('canvas');
  const pager = document.createElement('div');
  pager.className = 'sp-pager';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'sp-btn';
  prevBtn.textContent = '‹';
  const pageInfo = document.createElement('span');
  pageInfo.className = 'sp-page-info';
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'sp-btn';
  nextBtn.textContent = '›';
  const jumpInput = document.createElement('input');
  jumpInput.type = 'number';
  jumpInput.min = '1';
  jumpInput.max = String(totalPages);
  jumpInput.value = '1';
  jumpInput.className = 'sp-jump';
  jumpInput.setAttribute('aria-label', 'Page number');
  pager.appendChild(prevBtn);
  pager.appendChild(pageInfo);
  pager.appendChild(jumpInput);
  pager.appendChild(nextBtn);
  const allCanvas = document.createElement('canvas');
  allCanvas.id = 'specimen-all-canvas';
  allCanvas.className = 'sp-canvas-block';
  allWrap.appendChild(allHead);
  allWrap.appendChild(pager);
  allWrap.appendChild(allCanvas);
  shell.appendChild(allWrap);

  // Expose sanity report on window for automated checking
  window.__BAMNATCHE_VERIFY__ = report;
  window.__BAMNATCHE_POEM_SYLLABLES__ = poemUnique;

  root.appendChild(shell);

  function renderAllPage() {
    const startIdx = currentPage * pageSize;
    const chars = [];
    for (let i = 0; i < pageSize && startIdx + i < 11172; i++) {
      chars.push(String.fromCharCode(0xac00 + startIdx + i));
    }
    pageInfo.textContent = `${currentPage + 1} / ${totalPages} (${0xac00 + startIdx}–${0xac00 + startIdx + chars.length - 1})`;
    jumpInput.value = String(currentPage + 1);
    renderGlyphGrid(allCanvas, chars, { cellMin: 64, showBoxes, thicknessRatio: 0.088 });
  }

  function redrawAll() {
    const hw = titleCanvas.parentElement.clientWidth - 96 || 600;
    const tCtx = sizeCanvasHiDPI(titleCanvas, Math.max(240, hw), 62);
    tCtx.clearRect(0, 0, hw, 62);
    drawText(tCtx, '밤낱체', 0, 8, 42, PALETTE.INK, { tracking: 0.08, thicknessRatio: 0.095 });
    drawText(tCtx, '11172', measureText('밤낱체', 42, 0.08) + 20, 22, 22, PALETTE.DAWN, { tracking: 0.06 });

    renderCustomHeading(liveHead, '직접 써 보기', '');
    renderLivePreview(liveCanvas, input.value, showBoxes);

    renderCustomHeading(cmpHead, '밤과 부의 ㅂ 비교', '');
    renderBieupComparison(cmpCanvas);

    renderCustomHeading(cHead, '자음 19', '');
    renderGlyphGrid(cCanvas, CHOSEONG, { cellMin: 82, showBoxes, showIndex: true, thicknessRatio: 0.092 });

    renderCustomHeading(vHead, '모음 21', '');
    renderGlyphGrid(vCanvas, JUNGSEONG, { cellMin: 82, showBoxes, showIndex: true, thicknessRatio: 0.092 });

    renderCustomHeading(pHead, '시의 음절', String(poemUnique.length));
    renderGlyphGrid(pCanvas, poemUnique, {
      cellMin: 86,
      showBoxes,
      highlightSet: new Set(['밤', '부', '흩', '말', '침']),
      thicknessRatio: 0.090,
    });

    renderCustomHeading(sHead, '겹받침 · 복합모음', String(STRESS_GLYPHS.length));
    renderGlyphGrid(sCanvas, STRESS_GLYPHS, { cellMin: 82, showBoxes, thicknessRatio: 0.088 });

    renderCustomHeading(allHead, '현대 한글 전체', `${report.ok}/${report.total}`);
    renderAllPage();
  }

  input.addEventListener('input', () => renderLivePreview(liveCanvas, input.value, showBoxes));
  input.addEventListener('compositionend', () => renderLivePreview(liveCanvas, input.value, showBoxes));

  boxBtn.addEventListener('click', () => {
    showBoxes = !showBoxes;
    boxBtn.classList.toggle('sp-btn-active', showBoxes);
    redrawAll();
  });

  prevBtn.addEventListener('click', () => {
    currentPage = (currentPage - 1 + totalPages) % totalPages;
    renderAllPage();
  });
  nextBtn.addEventListener('click', () => {
    currentPage = (currentPage + 1) % totalPages;
    renderAllPage();
  });
  jumpInput.addEventListener('change', () => {
    const p = Math.max(1, Math.min(totalPages, parseInt(jumpInput.value, 10) || 1));
    currentPage = p - 1;
    renderAllPage();
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redrawAll, 120);
  });

  redrawAll();
}
