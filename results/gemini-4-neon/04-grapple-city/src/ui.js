// Minimal Game HUD, F3 Real-Time Physics Telemetry Graphs (Rope Length Error & Mechanical Energy),
// Mode/Course/District Selector Menu, and Start Overlay.

import { DISTRICT_LABELS, STATES } from './config.js';
import { getDistrictAt } from './city.js';

const STATE_LABELS = {
  [STATES.GROUND]: 'RUN',
  [STATES.AIR]: 'AIR',
  [STATES.SWING]: 'SWING',
  [STATES.WALL_RUN]: 'WALL RUN',
  [STATES.DIVE]: 'DIVE',
  [STATES.AIR_DASH]: 'DASH',
  [STATES.ROLL]: 'ROLL',
};

function fmtTime(sec) {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`;
}

export class GameUI {
  constructor(root, callbacks = {}) {
    this.root = root;
    this.callbacks = callbacks;
    this.telemetryVisible = false;
    this.menuOpen = false;
    this.helpVisible = true;
    this.startDismissed = false;

    // Telemetry ring buffer (last 480 samples ~ 8s at 60Hz)
    this.maxSamples = 480;
    this.ropeErrHistory = [];
    this.energyHistory = [];
    this.keHistory = [];
    this.peHistory = [];
    this.peakRopeErrCm = 0;
    this.fpsSmooth = 60;

    this._buildDOM();
  }

  _buildDOM() {
    this.root.innerHTML = `
      <!-- Center Minimal Reticle -->
      <div id="hud-reticle" class="reticle">
        <div class="reticle-dot"></div>
        <div class="reticle-ring"></div>
      </div>

      <!-- Top-Center Time Attack Bar (hidden in Free Roam) -->
      <div id="hud-race" class="hud-race hidden">
        <div class="race-title" id="race-title"></div>
        <div class="race-row">
          <span class="race-timer" id="race-timer">00:00.00</span>
          <span class="race-cp" id="race-cp">0 / 10</span>
          <span class="race-delta" id="race-delta"></span>
        </div>
        <div class="race-pb" id="race-pb"></div>
      </div>

      <!-- Course Finish Banner -->
      <div id="hud-finish" class="hud-finish hidden">
        <div class="finish-kicker" id="finish-kicker">COURSE COMPLETE</div>
        <div class="finish-time" id="finish-time">00:00.00</div>
        <div class="finish-sub" id="finish-sub"></div>
        <div class="finish-actions">
          <button class="ui-btn primary" id="btn-finish-retry">다시 달리기 (고스트 대전) [R]</button>
          <button class="ui-btn" id="btn-finish-menu">코스 선택 [Tab]</button>
        </div>
      </div>

      <!-- Top-Left Demo Mode Pill (only in ?demo=1) -->
      <div id="hud-demo" class="hud-demo hidden">
        <span class="demo-dot"></span>
        <span id="demo-label">DEMO · 00:00 · AIRBORNE</span>
      </div>

      <!-- Bottom-Right Minimal Speedometer & Dash Pip -->
      <div id="hud-speed" class="hud-speed">
        <div class="speed-state" id="hud-state">AIR</div>
        <div class="speed-num-row">
          <span class="speed-num" id="hud-speed-num">0</span>
          <span class="speed-unit">km/h</span>
        </div>
        <div class="speed-meta">
          <span class="dash-pip" id="hud-dash-pip" title="Air Dash Ready"></span>
          <span class="dash-label" id="hud-dash-label">DASH</span>
          <span class="alt-label" id="hud-alt">0m</span>
        </div>
      </div>

      <!-- Bottom-Left Minimal District Tag + Subtle Control Strip -->
      <div id="hud-corner" class="hud-corner">
        <div class="district-tag" id="hud-district">금융가 · Financial Core</div>
        <div class="hint-strip" id="hud-hints">
          <span><b>LMB / E</b> 갈고리</span>
          <span><b>Shift / RMB</b> 감아올리기</span>
          <span><b>Space</b> 점프 · 벽차기 · 발사</span>
          <span><b>Q / F</b> 공중 대시</span>
          <span><b>C / Ctrl</b> 급강하 · 구르기</span>
          <span><b>Tab</b> 모드</span>
          <span><b>F3</b> 물리 그래프</span>
        </div>
      </div>

      <!-- F3 Real-Time Physics Telemetry Graphs -->
      <div id="hud-f3" class="hud-f3 hidden">
        <div class="f3-header">
          <span>F3 PHYSICS TELEMETRY</span>
          <span id="f3-fps">60 FPS</span>
        </div>
        <div class="f3-stats" id="f3-stats"></div>
        <div class="f3-chart-block">
          <div class="f3-chart-head">
            <span>로프 길이 오차 (Rope Length Error)</span>
            <span id="f3-rope-val">0.000 cm</span>
          </div>
          <canvas id="f3-rope-canvas" width="340" height="96"></canvas>
        </div>
        <div class="f3-chart-block">
          <div class="f3-chart-head">
            <span>총 역학적 에너지 (E = KE + PE)</span>
            <span id="f3-energy-val">0 J/kg</span>
          </div>
          <canvas id="f3-energy-canvas" width="340" height="106"></canvas>
        </div>
      </div>

      <!-- Initial Crisp Launch Overlay -->
      <div id="start-overlay" class="start-overlay">
        <div class="start-card">
          <div class="start-kicker">3D PROCEDURAL CITY GRAPPLE SWING</div>
          <h1>GRAPPLE CITY</h1>
          <p class="start-sub">빌딩 숲을 가르는 진짜 진자 물리 그래플 스윙</p>
          <div class="start-quick-grid">
            <div><b>좌클릭 / E</b><span>건물 면·모서리 갈고리</span></div>
            <div><b>Shift / 우클릭</b><span>로프 감아올리기 (가속)</span></div>
            <div><b>Space</b><span>발사 점프 · 벽 차기</span></div>
            <div><b>C / Ctrl</b><span>급강하 · 착지 구르기</span></div>
            <div><b>Q / F / 우클릭</b><span>공중 대시</span></div>
            <div><b>Gamepad</b><span>RT 갈고리 · LT 감기 · A/B/X</span></div>
          </div>
          <div class="start-actions">
            <button class="ui-btn primary large" id="btn-start-play">바로 날아오르기</button>
            <button class="ui-btn large" id="btn-start-courses">타임어택 코스</button>
          </div>
        </div>
      </div>

      <!-- Mode / Course / District Menu (Tab / Esc) -->
      <div id="menu-overlay" class="menu-overlay hidden">
        <div class="menu-card">
          <div class="menu-head">
            <h2>모드 & 코스 선택</h2>
            <button class="ui-close" id="btn-menu-close">✕</button>
          </div>

          <div class="menu-section">
            <div class="menu-label">자유 비행 (구역별 즉시 이동)</div>
            <div class="menu-grid-4">
              <button class="menu-tile" data-district="financial"><b>금융가</b><span>초고층 유리 협곡</span></button>
              <button class="menu-tile" data-district="redev"><b>재개발 지구</b><span>크레인 · 콘크리트</span></button>
              <button class="menu-tile" data-district="harbor"><b>항만 지구</b><span>부두 · 갠트리 · 바다</span></button>
              <button class="menu-tile" data-district="midtown"><b>미드타운</b><span>테라스 · 벽 달리기</span></button>
            </div>
          </div>

          <div class="menu-section">
            <div class="menu-label">타임어택 3코스 (최고 기록 고스트 대전)</div>
            <div class="menu-course-list" id="menu-course-list"></div>
          </div>

          <div class="menu-footer">
            <div class="menu-seed-row">
              <span>도시 시드:</span>
              <input type="number" id="menu-seed-input" class="seed-input" />
              <button class="ui-btn small" id="btn-apply-seed">재생성</button>
            </div>
            <div class="menu-toggles">
              <button class="ui-btn small" id="btn-toggle-f3">F3 그래프</button>
              <button class="ui-btn small" id="btn-toggle-mute">소리 켜짐 [M]</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.reticleEl = this.root.querySelector('#hud-reticle');
    this.raceEl = this.root.querySelector('#hud-race');
    this.raceTitleEl = this.root.querySelector('#race-title');
    this.raceTimerEl = this.root.querySelector('#race-timer');
    this.raceCpEl = this.root.querySelector('#race-cp');
    this.raceDeltaEl = this.root.querySelector('#race-delta');
    this.racePbEl = this.root.querySelector('#race-pb');

    this.finishEl = this.root.querySelector('#hud-finish');
    this.finishKickerEl = this.root.querySelector('#finish-kicker');
    this.finishTimeEl = this.root.querySelector('#finish-time');
    this.finishSubEl = this.root.querySelector('#finish-sub');

    this.demoEl = this.root.querySelector('#hud-demo');
    this.demoLabelEl = this.root.querySelector('#demo-label');

    this.stateEl = this.root.querySelector('#hud-state');
    this.speedNumEl = this.root.querySelector('#hud-speed-num');
    this.dashPipEl = this.root.querySelector('#hud-dash-pip');
    this.altEl = this.root.querySelector('#hud-alt');
    this.districtEl = this.root.querySelector('#hud-district');
    this.hintsEl = this.root.querySelector('#hud-hints');

    this.f3El = this.root.querySelector('#hud-f3');
    this.f3FpsEl = this.root.querySelector('#f3-fps');
    this.f3StatsEl = this.root.querySelector('#f3-stats');
    this.f3RopeValEl = this.root.querySelector('#f3-rope-val');
    this.f3EnergyValEl = this.root.querySelector('#f3-energy-val');
    this.ropeCanvas = this.root.querySelector('#f3-rope-canvas');
    this.energyCanvas = this.root.querySelector('#f3-energy-canvas');
    this.ropeCtx = this.ropeCanvas.getContext('2d');
    this.energyCtx = this.energyCanvas.getContext('2d');

    this.startEl = this.root.querySelector('#start-overlay');
    this.menuEl = this.root.querySelector('#menu-overlay');
    this.courseListEl = this.root.querySelector('#menu-course-list');
    this.seedInputEl = this.root.querySelector('#menu-seed-input');
    this.muteBtnEl = this.root.querySelector('#btn-toggle-mute');

    this._bindButtons();
  }

  _bindButtons() {
    this.root.querySelector('#btn-start-play').addEventListener('click', () => {
      this.dismissStart();
      this.callbacks.onStartPlay?.();
    });
    this.root.querySelector('#btn-start-courses').addEventListener('click', () => {
      this.dismissStart();
      this.setMenuOpen(true);
    });
    this.root.querySelector('#btn-menu-close').addEventListener('click', () => {
      this.setMenuOpen(false);
    });
    this.root.querySelector('#btn-finish-retry').addEventListener('click', () => {
      this.finishEl.classList.add('hidden');
      this.callbacks.onRestart?.();
    });
    this.root.querySelector('#btn-finish-menu').addEventListener('click', () => {
      this.finishEl.classList.add('hidden');
      this.setMenuOpen(true);
    });

    this.root.querySelectorAll('[data-district]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dist = btn.getAttribute('data-district');
        this.setMenuOpen(false);
        this.callbacks.onSelectDistrict?.(dist);
      });
    });

    this.root.querySelector('#btn-apply-seed').addEventListener('click', () => {
      const val = parseInt(this.seedInputEl.value, 10);
      if (Number.isFinite(val)) {
        this.setMenuOpen(false);
        this.callbacks.onChangeSeed?.(val);
      }
    });

    this.root.querySelector('#btn-toggle-f3').addEventListener('click', () => {
      this.toggleTelemetry();
    });
    this.muteBtnEl.addEventListener('click', () => {
      this.callbacks.onToggleMute?.();
    });
  }

  dismissStart() {
    this.startDismissed = true;
    this.startEl.classList.add('hidden');
  }

  setDemoModeUI(enabled) {
    this.demoEl.classList.toggle('hidden', !enabled);
    if (enabled) this.dismissStart();
  }

  setMuteLabel(muted) {
    this.muteBtnEl.textContent = muted ? '소리 꺼짐 [M]' : '소리 켜짐 [M]';
  }

  toggleHelp() {
    this.helpVisible = !this.helpVisible;
    this.hintsEl.classList.toggle('hidden', !this.helpVisible);
  }

  toggleTelemetry() {
    this.telemetryVisible = !this.telemetryVisible;
    this.f3El.classList.toggle('hidden', !this.telemetryVisible);
    return this.telemetryVisible;
  }

  setMenuOpen(open) {
    this.menuOpen = open;
    this.menuEl.classList.toggle('hidden', !open);
    if (open) {
      this.callbacks.onMenuOpened?.();
    } else {
      this.callbacks.onMenuClosed?.();
    }
  }

  populateCourses(courses, getBestTimeFn, currentSeed) {
    this.seedInputEl.value = String(currentSeed);
    this.courseListEl.innerHTML = courses.map((c) => {
      const pb = getBestTimeFn(c.id);
      const pbStr = pb != null ? `PB ${fmtTime(pb)} · 고스트 활성` : '기록 없음 · 완주 시 고스트 생성';
      return `
        <button class="course-row" data-course="${c.id}">
          <div>
            <div class="course-name">${c.name}</div>
            <div class="course-sub">${c.subtitle}</div>
          </div>
          <div class="course-pb">${pbStr}</div>
        </button>
      `;
    }).join('');

    this.courseListEl.querySelectorAll('[data-course]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-course');
        this.setMenuOpen(false);
        this.callbacks.onSelectCourse?.(id);
      });
    });
  }

  update(dt, player, courseState, demoStats) {
    const safeDt = Math.max(1e-4, dt);
    this.fpsSmooth += (Math.min(240, 1 / safeDt) - this.fpsSmooth) * 0.08;

    // 1. Minimal reticle feedback (subtle lock ring when building target is ready)
    const hasLock = !player.ropeActive && !!player.currentTarget;
    this.reticleEl.classList.toggle('locked', hasLock);
    this.reticleEl.classList.toggle('swinging', player.ropeActive);

    // 2. Speedometer, state & dash readiness
    const kmh = Math.round(player.speed * 3.6);
    this.speedNumEl.textContent = String(kmh);
    this.stateEl.textContent = STATE_LABELS[player.state] || player.state;
    this.stateEl.dataset.state = player.state;
    this.dashPipEl.classList.toggle('ready', player.airDashCharges > 0);
    this.altEl.textContent = `${Math.max(0, Math.round(player.y - 0.9))}m`;

    // 3. District label
    const distKey = getDistrictAt(player.x, player.z);
    this.districtEl.textContent = DISTRICT_LABELS[distKey] || distKey;

    // 4. Time Attack HUD & Finish Card
    if (courseState && courseState.active && courseState.course) {
      this.raceEl.classList.remove('hidden');
      this.raceTitleEl.textContent = courseState.course.name;
      this.raceTimerEl.textContent = fmtTime(courseState.finished ? courseState.finishTime : courseState.elapsed);
      this.raceCpEl.textContent = `${courseState.currentIndex} / ${courseState.checkpoints.length}`;

      if (courseState.splitDelta != null) {
        const sign = courseState.splitDelta <= 0 ? '' : '+';
        this.raceDeltaEl.textContent = `${sign}${courseState.splitDelta.toFixed(2)}s`;
        this.raceDeltaEl.className = `race-delta ${courseState.splitDelta <= 0 ? 'ahead' : 'behind'}`;
      } else {
        this.raceDeltaEl.textContent = '';
      }

      if (courseState.bestTime != null) {
        this.racePbEl.textContent = `최고 기록 ${fmtTime(courseState.bestTime)} · 고스트 주행 중`;
      } else {
        this.racePbEl.textContent = '첫 완주 시 최고 기록 고스트 저장';
      }

      if (courseState.finished && this.finishEl.classList.contains('hidden')) {
        this.finishEl.classList.remove('hidden');
        this.finishKickerEl.textContent = courseState.isNewRecord ? 'NEW PERSONAL BEST · 고스트 갱신!' : 'COURSE COMPLETE';
        this.finishTimeEl.textContent = fmtTime(courseState.finishTime);
        this.finishSubEl.textContent = courseState.bestTime != null
          ? `최고 기록: ${fmtTime(courseState.bestTime)}`
          : '';
      }
    } else {
      this.raceEl.classList.add('hidden');
      this.finishEl.classList.add('hidden');
    }

    // 5. Demo mode badge
    if (demoStats && demoStats.active) {
      const m = Math.floor(demoStats.elapsed / 60);
      const s = Math.floor(demoStats.elapsed % 60);
      const airText = demoStats.touchedGround ? 'TOUCHED' : 'AIRBORNE';
      this.demoLabelEl.textContent =
        `DEMO · ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} · ${airText} · ` +
        `스윙 ${demoStats.swingCount} · 벽달리기 ${demoStats.wallRunCount} · 급강하 ${demoStats.diveCount}`;
    }

    // 6. Record telemetry samples (always record lightweight history so opening F3 shows immediate trend!)
    const ropeErrCm = player.ropeActive ? player.ropeLengthError * 100 : 0;
    if (ropeErrCm > this.peakRopeErrCm) this.peakRopeErrCm = ropeErrCm;

    this.ropeErrHistory.push(ropeErrCm);
    this.energyHistory.push(player.totalEnergy);
    this.keHistory.push(player.kineticEnergy);
    this.peHistory.push(player.potentialEnergy);
    if (this.ropeErrHistory.length > this.maxSamples) {
      this.ropeErrHistory.shift();
      this.energyHistory.shift();
      this.keHistory.shift();
      this.peHistory.shift();
    }

    // Draw F3 live graphs only when visible
    if (this.telemetryVisible) {
      this._renderTelemetry(player, ropeErrCm);
    }
  }

  _renderTelemetry(player, ropeErrCm) {
    this.f3FpsEl.textContent = `${Math.round(this.fpsSmooth)} FPS`;

    const wraps = Math.max(0, player.ropeAnchors.length - 1);
    const anchorId = player.ropeActive && player.ropeAnchors[0] ? `#${player.ropeAnchors[0].buildingId}` : '—';
    const eDriftPct = player.ropeActive && player.energyRef > 1
      ? ((player.totalEnergy - player.energyRef) / player.energyRef) * 100
      : 0;

    this.f3StatsEl.innerHTML =
      `<span>상태 <b>${player.state}</b></span>` +
      `<span>속도 <b>${player.speed.toFixed(1)} m/s</b></span>` +
      `<span>로프 <b>${player.ropeActive ? player.ropeLength.toFixed(1) + 'm' : '—'}</b> (꺾임 ${wraps})</span>` +
      `<span>부착 건물 <b>${anchorId}</b></span>`;

    this.f3RopeValEl.textContent = `${ropeErrCm.toFixed(4)} cm (peak ${this.peakRopeErrCm.toFixed(4)} cm)`;
    this.f3EnergyValEl.textContent = `${player.totalEnergy.toFixed(1)} J/kg (${eDriftPct >= 0 ? '+' : ''}${eDriftPct.toFixed(2)}%)`;

    // --- Graph 1: Rope Length Error (cm) with 1.0 cm limit line ---
    const rCtx = this.ropeCtx;
    const rw = this.ropeCanvas.width;
    const rh = this.ropeCanvas.height;
    rCtx.clearRect(0, 0, rw, rh);
    rCtx.fillStyle = 'rgba(10, 16, 26, 0.86)';
    rCtx.fillRect(0, 0, rw, rh);

    const maxScaleCm = Math.max(1.2, ...this.ropeErrHistory) * 1.1;
    // Reference 1.0 cm threshold line
    const limitY = rh - (1.0 / maxScaleCm) * (rh - 14) - 6;
    rCtx.strokeStyle = 'rgba(255, 92, 92, 0.65)';
    rCtx.setLineDash([4, 4]);
    rCtx.beginPath();
    rCtx.moveTo(0, limitY);
    rCtx.lineTo(rw, limitY);
    rCtx.stroke();
    rCtx.setLineDash([]);
    rCtx.fillStyle = 'rgba(255, 130, 130, 0.85)';
    rCtx.font = '10px monospace';
    rCtx.fillText('1.00 cm limit', 6, Math.max(12, limitY - 3));

    // Plot error trace
    if (this.ropeErrHistory.length > 1) {
      rCtx.strokeStyle = '#4df4ff';
      rCtx.lineWidth = 1.8;
      rCtx.beginPath();
      for (let i = 0; i < this.ropeErrHistory.length; i++) {
        const x = (i / (this.maxSamples - 1)) * rw;
        const y = rh - (this.ropeErrHistory[i] / maxScaleCm) * (rh - 14) - 6;
        if (i === 0) rCtx.moveTo(x, y);
        else rCtx.lineTo(x, y);
      }
      rCtx.stroke();
    }

    // --- Graph 2: Total Mechanical Energy (E = KE + PE) ---
    const eCtx = this.energyCtx;
    const ew = this.energyCanvas.width;
    const eh = this.energyCanvas.height;
    eCtx.clearRect(0, 0, ew, eh);
    eCtx.fillStyle = 'rgba(10, 16, 26, 0.86)';
    eCtx.fillRect(0, 0, ew, eh);

    let eMax = 100;
    for (let i = 0; i < this.energyHistory.length; i++) {
      if (this.energyHistory[i] > eMax) eMax = this.energyHistory[i];
    }
    eMax *= 1.12;

    const plotSeries = (arr, color, lineWidth = 1.6) => {
      if (arr.length < 2) return;
      eCtx.strokeStyle = color;
      eCtx.lineWidth = lineWidth;
      eCtx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const x = (i / (this.maxSamples - 1)) * ew;
        const y = eh - (arr[i] / eMax) * (eh - 18) - 6;
        if (i === 0) eCtx.moveTo(x, y);
        else eCtx.lineTo(x, y);
      }
      eCtx.stroke();
    };

    plotSeries(this.peHistory, 'rgba(72, 232, 168, 0.65)', 1.2);
    plotSeries(this.keHistory, 'rgba(255, 186, 73, 0.72)', 1.2);
    plotSeries(this.energyHistory, '#5cf2ff', 2.1);

    // Legend
    eCtx.font = '10px monospace';
    eCtx.fillStyle = '#5cf2ff'; eCtx.fillText('E_total', 6, 12);
    eCtx.fillStyle = '#ffba49'; eCtx.fillText('KE', 62, 12);
    eCtx.fillStyle = '#48e8a8'; eCtx.fillText('PE', 88, 12);
    eCtx.fillStyle = 'rgba(200,220,240,0.6)';
    eCtx.fillText(`${Math.round(eMax)} J/kg`, ew - 64, 12);
  }
}
