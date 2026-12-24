// Sleek Translucent Telemetry HUD, Interactive Sun Drag Pad, Debug View Switcher,
// Judge Shot Presets (1..6 + East Twilight), and 90s Demo Timeline Controls.

import { DEBUG_MODES } from './constants.js';
import { dot3, normalize3, localENU } from './math.js';
import { SHOTS } from './presets.js';

function formatAltitude(m) {
  if (m >= 1000000) return `${(m / 1000).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} km`;
  if (m >= 10000) return `${(m / 1000).toFixed(1)} km`;
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  if (m >= 20) return `${m.toFixed(1)} m`;
  return `${m.toFixed(2)} m`;
}

function formatSpeed(mps) {
  if (mps >= 10000) return `${(mps / 1000).toFixed(1)} km/s`;
  if (mps >= 1000) return `${(mps / 1000).toFixed(2)} km/s`;
  return `${mps.toFixed(1)} m/s`;
}

function formatSize(m) {
  if (m >= 10000) return `${(m / 1000).toFixed(1)} km`;
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  if (m >= 10) return `${m.toFixed(1)} m`;
  return `${m.toFixed(2)} m`;
}

export class HudUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.visible = true;
    this._buildDom();
    this._bindSunPad();
  }

  _buildDom() {
    const root = document.createElement('div');
    root.id = 'hud-root';
    root.innerHTML = `
      <div class="hud-panel hud-top-left">
        <div class="hud-title">PLANET DESCENT <span class="hud-badge">R = 6,000 km · WebGL2</span></div>
        <div class="hud-metrics">
          <div class="metric"><span class="k">FPS</span><span class="v" id="m-fps">--</span></div>
          <div class="metric"><span class="k">Frame</span><span class="v" id="m-frame">-- ms</span></div>
          <div class="metric"><span class="k">GPU</span><span class="v" id="m-gpu">-- ms</span></div>
          <div class="metric"><span class="k">Altitude (AGL)</span><span class="v accent" id="m-alt">--</span></div>
          <div class="metric"><span class="k">Speed</span><span class="v" id="m-spd">--</span></div>
          <div class="metric"><span class="k">Patches / LOD</span><span class="v" id="m-lod">--</span></div>
          <div class="metric"><span class="k">Min Patch</span><span class="v" id="m-patch">--</span></div>
          <div class="metric"><span class="k">RTE Precision</span><span class="v good" id="m-prec">--</span></div>
          <div class="metric"><span class="k">Sun Elev</span><span class="v" id="m-sun">--</span></div>
        </div>
      </div>

      <div class="hud-panel hud-top-right">
        <div class="hud-section-label">Debug View (Keys 0–4)</div>
        <div class="btn-row" id="debug-btns">
          <button data-mode="0" class="active">Final</button>
          <button data-mode="1">Patch LOD</button>
          <button data-mode="2">Depth</button>
          <button data-mode="3">Atmo Only</button>
          <button data-mode="4">Clouds Only</button>
        </div>

        <div class="hud-section-label" style="margin-top:10px">Camera Shots (?shot=1..6)</div>
        <div class="btn-grid" id="shot-btns">
          <button data-shot="1">1 궤도</button>
          <button data-shot="2">2 대기 가장자리</button>
          <button data-shot="3">3 구름 위</button>
          <button data-shot="4">4 구름 아래 산맥</button>
          <button data-shot="5">5 해변 노을</button>
          <button data-shot="6">6 지표면 2m</button>
          <button data-shot="7" class="wide">동쪽 박명 (Earth's Shadow / Belt of Venus)</button>
        </div>

        <div class="hud-section-label" style="margin-top:10px">Sun Direction (Drag Pad or Right-Drag Sky)</div>
        <div class="sun-pad-wrap">
          <canvas id="sun-pad" width="144" height="72"></canvas>
          <div class="sun-pad-info">
            <div id="sun-readout">Elev: --°</div>
            <div class="sun-hint">Drag dot to scrub<br>Noon ↔ Sunset ↔ Twilight</div>
            <label class="exp-row">EV <input id="exp-slider" type="range" min="-2.0" max="2.0" step="0.1" value="0.0"><span id="exp-val">0.0</span></label>
          </div>
        </div>

        <div class="hud-controls-hint">
          <b>WASD</b> Fly · <b>Q/E</b> Up/Down · <b>Drag</b> Look · <b>Shift+Drag / R-Drag</b> Sun · <b>Wheel</b> Speed · <b>R</b> Level · <b>H</b> Hide HUD
        </div>
      </div>

      <div class="hud-panel hud-bottom" id="demo-bar">
        <button id="demo-toggle" class="demo-btn">▶ 90s Demo (?demo=1)</button>
        <div class="demo-track-wrap">
          <div class="demo-phase" id="demo-phase">Free Flight</div>
          <input id="demo-scrubber" type="range" min="0" max="90" step="0.05" value="0">
        </div>
        <div class="demo-time" id="demo-time">00.0 / 90.0s</div>
      </div>
    `;
    document.body.appendChild(root);
    this.root = root;

    this.elFps = root.querySelector('#m-fps');
    this.elFrame = root.querySelector('#m-frame');
    this.elGpu = root.querySelector('#m-gpu');
    this.elAlt = root.querySelector('#m-alt');
    this.elSpd = root.querySelector('#m-spd');
    this.elLod = root.querySelector('#m-lod');
    this.elPatch = root.querySelector('#m-patch');
    this.elPrec = root.querySelector('#m-prec');
    this.elSun = root.querySelector('#m-sun');
    this.elSunReadout = root.querySelector('#sun-readout');
    this.sunCanvas = root.querySelector('#sun-pad');
    this.sunCtx = this.sunCanvas.getContext('2d');

    this.elDemoToggle = root.querySelector('#demo-toggle');
    this.elDemoPhase = root.querySelector('#demo-phase');
    this.elDemoScrub = root.querySelector('#demo-scrubber');
    this.elDemoTime = root.querySelector('#demo-time');
    this.elExpSlider = root.querySelector('#exp-slider');
    this.elExpVal = root.querySelector('#exp-val');

    // Debug mode buttons
    this.debugButtons = Array.from(root.querySelectorAll('#debug-btns button'));
    for (const btn of this.debugButtons) {
      btn.addEventListener('click', () => {
        this.cb.onDebugMode(parseInt(btn.dataset.mode, 10));
      });
    }

    // Shot buttons
    this.shotButtons = Array.from(root.querySelectorAll('#shot-btns button'));
    for (const btn of this.shotButtons) {
      btn.addEventListener('click', () => {
        this.cb.onSelectShot(parseInt(btn.dataset.shot, 10));
      });
    }

    // Demo controls
    this.elDemoToggle.addEventListener('click', () => this.cb.onDemoToggle());
    this.elDemoScrub.addEventListener('input', () => {
      this.cb.onDemoScrub(parseFloat(this.elDemoScrub.value));
    });

    // Exposure trim
    this.elExpSlider.addEventListener('input', () => {
      const v = parseFloat(this.elExpSlider.value);
      this.elExpVal.textContent = (v >= 0 ? '+' : '') + v.toFixed(1);
      this.cb.onExposureOffset(v);
    });

    // Keyboard shortcuts: 0-4 debug views, H toggle HUD, 1-6 + Alt? No, keep 0-4 for debug and F-keys or UI for shots
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyH') {
        this.visible = !this.visible;
        this.root.style.display = this.visible ? '' : 'none';
      } else if (e.code >= 'Digit0' && e.code <= 'Digit4' && !e.shiftKey) {
        this.cb.onDebugMode(parseInt(e.code.slice(5), 10));
      }
    });
  }

  _bindSunPad() {
    let dragging = false;
    const updateFromPointer = (e) => {
      const rect = this.sunCanvas.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      // u: azimuth 0..360 deg (left=East 0, center=West 180, right=East 360)
      // v: elevation +75 deg (top) .. -15 deg (bottom)
      const azimDeg = u * 360.0;
      const elevDeg = 75.0 - v * 90.0;
      this.cb.onSetSunLocal(azimDeg, elevDeg);
    };

    this.sunCanvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      this.sunCanvas.setPointerCapture(e.pointerId);
      updateFromPointer(e);
    });
    this.sunCanvas.addEventListener('pointermove', (e) => {
      if (dragging) updateFromPointer(e);
    });
    this.sunCanvas.addEventListener('pointerup', () => { dragging = false; });
    this.sunCanvas.addEventListener('pointercancel', () => { dragging = false; });
  }

  setActiveDebugMode(mode) {
    for (const btn of this.debugButtons) {
      btn.classList.toggle('active', parseInt(btn.dataset.mode, 10) === mode);
    }
  }

  setActiveShot(shotId) {
    for (const btn of this.shotButtons) {
      btn.classList.toggle('active', parseInt(btn.dataset.shot, 10) === shotId);
    }
  }

  _drawSunPad(azimDeg, elevDeg) {
    const ctx = this.sunCtx;
    const w = this.sunCanvas.width;
    const h = this.sunCanvas.height;

    // Sky/horizon gradient on pad
    const horizonY = (75.0 / 90.0) * h;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#132a52');
    grad.addColorStop(0.75, '#466894');
    grad.addColorStop(0.83, '#c86a3a');
    grad.addColorStop(0.86, '#1c2030');
    grad.addColorStop(1.0, '#0a0d16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Horizon dashed line (0 deg)
    ctx.strokeStyle = 'rgba(255,210,160,0.55)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compass ticks (E, N, W, S)
    ctx.fillStyle = 'rgba(220,235,255,0.6)';
    ctx.font = '9px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('E', 3, h - 3);
    ctx.fillText('N', w * 0.25 - 3, h - 3);
    ctx.fillText('W', w * 0.5 - 4, h - 3);
    ctx.fillText('S', w * 0.75 - 3, h - 3);

    // Sun dot
    const sx = (((azimDeg % 360) + 360) % 360) / 360.0 * w;
    const sy = Math.max(4, Math.min(h - 4, ((75.0 - elevDeg) / 90.0) * h));
    ctx.beginPath();
    ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = elevDeg >= 0 ? 'rgba(255, 220, 120, 0.35)' : 'rgba(220, 120, 160, 0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = elevDeg >= 0 ? '#ffe680' : '#ff8ca8';
    ctx.fill();
  }

  update(stats) {
    this.elFps.textContent = stats.fps.toFixed(1);
    this.elFrame.textContent = `${stats.frameMs.toFixed(2)} ms`;
    this.elGpu.textContent = stats.gpuMs !== null
      ? `${stats.gpuMs.toFixed(2)} ms`
      : (stats.gpuTimerAvailable ? 'warming...' : 'N/A (ext off)');
    this.elAlt.textContent = formatAltitude(stats.altitudeAGL);
    this.elSpd.textContent = formatSpeed(stats.speed);
    this.elLod.textContent = `${stats.patchCount} / L${stats.maxLod}`;
    this.elPatch.textContent = formatSize(stats.minPatchWidth);

    // Real RTE Float32 precision at camera distance (~patchWidth * 2^-23)
    const precMm = Math.max(0.001, stats.minPatchWidth * 0.5 * 1.192e-7 * 1000.0);
    this.elPrec.textContent = precMm < 1.0 ? `${(precMm * 1000).toFixed(1)} µm` : `${precMm.toFixed(2)} mm`;

    // Local solar azimuth & elevation relative to camera's sub-planet ENU frame
    const enu = localENU(stats.camPos);
    const sinE = Math.max(-1, Math.min(1, dot3(stats.sunDir, enu.up)));
    const elevDeg = Math.asin(sinE) * 180.0 / Math.PI;
    const azimRad = Math.atan2(dot3(stats.sunDir, enu.north), dot3(stats.sunDir, enu.east));
    const azimDeg = ((azimRad * 180.0 / Math.PI) + 360.0) % 360.0;

    this.elSun.textContent = `${elevDeg >= 0 ? '+' : ''}${elevDeg.toFixed(1)}°`;
    this.elSunReadout.textContent = `Elev ${elevDeg >= 0 ? '+' : ''}${elevDeg.toFixed(1)}° · Az ${azimDeg.toFixed(0)}°`;
    this._drawSunPad(azimDeg, elevDeg);

    // Demo bar
    if (stats.demoActive) {
      this.elDemoToggle.textContent = stats.demoPaused ? '▶ Resume' : '⏸ Pause';
      this.elDemoPhase.textContent = stats.demoPhase;
      this.elDemoScrub.value = stats.demoTime.toFixed(2);
      this.elDemoTime.textContent = `${stats.demoTime.toFixed(1)} / 90.0s`;
    } else {
      this.elDemoToggle.textContent = '▶ 90s Demo';
      this.elDemoPhase.textContent = stats.activeShot ? SHOTS[stats.activeShot].name : 'Free Flight';
      this.elDemoTime.textContent = `${stats.demoTime.toFixed(1)} / 90.0s`;
    }
  }
}
