// Interactive HUD, controls, Physical/Cinematic comparison explanations,
// and real-time Bardeen Kerr shadow asymmetry visualizer + explanation card.

(function (global) {
  'use strict';

  const KP = global.KerrPhysics;

  class KerrUI {
    constructor(controller, renderer, opts = {}) {
      this.ctrl = controller;
      this.renderer = renderer;
      this.showShadowGuide = false;
      this.panelCollapsed = !!opts.startCollapsed;
      this.onRunVerify = opts.onRunVerify || null;

      this.el = {
        panel: document.getElementById('control-panel'),
        panelToggle: document.getElementById('panel-toggle-btn'),
        spinSlider: document.getElementById('spin-slider'),
        spinValue: document.getElementById('spin-value'),
        spinPresets: document.querySelectorAll('[data-spin]'),
        modeBtns: document.querySelectorAll('[data-obs-mode]'),
        orbitControls: document.getElementById('orbit-controls'),
        orbitRSlider: document.getElementById('orbit-r-slider'),
        orbitRVal: document.getElementById('orbit-r-val'),
        infallControls: document.getElementById('infall-controls'),
        infallPauseBtn: document.getElementById('infall-pause-btn'),
        infallResetBtn: document.getElementById('infall-reset-btn'),
        infallHorizonBtn: document.getElementById('infall-horizon-btn'),
        infallStatus: document.getElementById('infall-status'),
        renderModeBtns: document.querySelectorAll('[data-render-mode]'),
        renderModeExplain: document.getElementById('render-mode-explain'),
        diskToggle: document.getElementById('disk-toggle'),
        shadowGuideToggle: document.getElementById('shadow-guide-toggle'),
        tourBtn: document.getElementById('tour-btn'),
        verifyBtn: document.getElementById('verify-btn'),
        shotBtns: document.querySelectorAll('[data-shot]'),
        shadowCard: document.getElementById('shadow-explain-card'),
        shadowExplainText: document.getElementById('shadow-explain-text'),
        shadowMetrics: document.getElementById('shadow-metrics'),
        shadowSvg: document.getElementById('shadow-overlay-svg'),
        hudTelemetry: document.getElementById('hud-telemetry'),
        hudTourBanner: document.getElementById('hud-tour-banner'),
        horizonAlert: document.getElementById('horizon-alert'),
      };

      this._bindEvents();
      this._applyPanelState();
      this.syncFromController();
    }

    _applyPanelState() {
      if (!this.el.panel) return;
      this.el.panel.classList.toggle('collapsed', this.panelCollapsed);
      if (this.el.panelToggle) {
        this.el.panelToggle.textContent = this.panelCollapsed ? '제어 패널 열기' : '접기';
      }
    }

    _bindEvents() {
      if (this.el.panelToggle) {
        this.el.panelToggle.addEventListener('click', () => {
          this.panelCollapsed = !this.panelCollapsed;
          this._applyPanelState();
        });
      }

      if (this.el.spinSlider) {
        this.el.spinSlider.addEventListener('input', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.setSpin(parseFloat(this.el.spinSlider.value));
          this.syncFromController();
        });
      }

      this.el.spinPresets.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.setSpin(parseFloat(btn.dataset.spin));
          this.syncFromController();
        });
      });

      this.el.modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.setMode(btn.dataset.obsMode);
          this.syncFromController();
        });
      });

      if (this.el.orbitRSlider) {
        this.el.orbitRSlider.addEventListener('input', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.orbitR = parseFloat(this.el.orbitRSlider.value);
          this.ctrl.markDirty();
          this.syncFromController();
        });
      }

      if (this.el.infallPauseBtn) {
        this.el.infallPauseBtn.addEventListener('click', () => {
          this.ctrl.infallPaused = !this.ctrl.infallPaused;
          this.ctrl.markDirty();
          this.syncFromController();
        });
      }

      if (this.el.infallResetBtn) {
        this.el.infallResetBtn.addEventListener('click', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.resetInfall();
          this.syncFromController();
        });
      }

      if (this.el.infallHorizonBtn) {
        this.el.infallHorizonBtn.addEventListener('click', () => {
          this.ctrl.noteUserInteraction();
          const { rPlus } = KP.horizonRadii(this.ctrl.spin);
          this.ctrl.advanceInfallToRadius(rPlus * 0.78);
          this.syncFromController();
        });
      }

      this.el.renderModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.cinematicMode = btn.dataset.renderMode === 'cinematic';
          this.ctrl.markDirty();
          this.syncFromController();
        });
      });

      if (this.el.diskToggle) {
        this.el.diskToggle.addEventListener('change', () => {
          this.ctrl.noteUserInteraction();
          this.ctrl.showDisk = this.el.diskToggle.checked;
          this.ctrl.shotMode = this.ctrl.showDisk ? 0 : 4;
          this.ctrl.markDirty();
          this.syncFromController();
        });
      }

      if (this.el.shadowGuideToggle) {
        this.el.shadowGuideToggle.addEventListener('change', () => {
          this.showShadowGuide = this.el.shadowGuideToggle.checked;
          this.updateShadowGuide();
        });
      }

      if (this.el.tourBtn) {
        this.el.tourBtn.addEventListener('click', () => {
          if (this.ctrl.tourActive) {
            this.ctrl.stopTour();
          } else {
            this.ctrl.startTour();
          }
          this.syncFromController();
        });
      }

      if (this.el.verifyBtn) {
        this.el.verifyBtn.addEventListener('click', () => {
          if (this.onRunVerify) this.onRunVerify();
        });
      }

      this.el.shotBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = parseInt(btn.dataset.shot, 10);
          this.ctrl.applyShotPreset(n);
          this.syncFromController();
        });
      });
    }

    syncFromController() {
      const c = this.ctrl;
      if (this.el.spinSlider) this.el.spinSlider.value = String(c.spin);
      if (this.el.spinValue) this.el.spinValue.textContent = c.spin.toFixed(3);

      this.el.spinPresets.forEach((btn) => {
        const val = parseFloat(btn.dataset.spin);
        btn.classList.toggle('active', Math.abs(val - c.spin) < 0.005);
      });

      this.el.modeBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.obsMode === c.mode);
      });

      if (this.el.orbitControls) {
        this.el.orbitControls.classList.toggle('hidden', c.mode !== 'orbit');
        const rIsco = KP.computeISCO(c.spin, true);
        this.el.orbitRSlider.min = Math.max(rIsco, 3.2).toFixed(2);
        this.el.orbitRSlider.value = c.orbitR.toFixed(2);
        this.el.orbitRVal.textContent = `${c.orbitR.toFixed(2)} M`;
      }

      if (this.el.infallControls) {
        this.el.infallControls.classList.toggle('hidden', c.mode !== 'infall');
        if (this.el.infallPauseBtn) {
          this.el.infallPauseBtn.textContent = c.infallPaused ? '낙하 재개' : '일시정지';
        }
      }

      this.el.renderModeBtns.forEach((btn) => {
        const isCin = btn.dataset.renderMode === 'cinematic';
        btn.classList.toggle('active', isCin === c.cinematicMode);
      });

      if (this.el.renderModeExplain) {
        if (!c.cinematicMode) {
          this.el.renderModeExplain.innerHTML =
            '<strong>물리 모드 (GR):</strong> 상대론적 도플러 비밍(<em>I ∝ g⁴</em>)과 중력 적색편이를 그대로 계산합니다. 관측자 쪽으로 다가오는 왼쪽 원반이 훨씬 밝고 푸르게, 멀어지는 오른쪽은 어둡고 붉게 보입니다.';
        } else {
          this.el.renderModeExplain.innerHTML =
            '<strong>영화 모드 (Interstellar 방식):</strong> 좌우 밝기 차이를 만드는 도플러 비밍(<em>g⁴</em>)과 색상 편이를 제거하고 대칭 온도·중력 음영만 남겨 원반 전체 형태를 고르게 보여줍니다.';
        }
      }

      if (this.el.diskToggle) this.el.diskToggle.checked = c.showDisk;
      if (this.el.tourBtn) {
        this.el.tourBtn.textContent = c.tourActive ? '60초 투어 중지' : '60초 카메라 투어';
        this.el.tourBtn.classList.toggle('active', c.tourActive);
      }

      this.updateShadowExplanation();
      this.updateShadowGuide();
    }

    updateShadowExplanation() {
      const c = this.ctrl;
      const a = c.spin;
      const thetaRad = (c.telemetry.thetaDeg * Math.PI) / 180;
      const sinT = Math.sin(thetaRad);
      const { rPro, rRetro } = KP.equatorialPhotonOrbits(a);
      const contour = KP.bardeenShadowContour(a, thetaRad, 120);

      let text;
      if (a < 0.05) {
        text = '회전(a ≈ 0)이 없으므로 시공간이 구대칭이며, 어떤 시점에서 보아도 그림자는 반지름 √27 M (≈ 5.20M)의 완전한 원입니다.';
      } else if (sinT < 0.28) {
        text = `회전은 빠르지만(a = ${a.toFixed(3)}) 극축 가까이(θ = ${c.telemetry.thetaDeg.toFixed(0)}°)에서 내려다보고 있어 회전축 대칭 때문에 그림자가 다시 둥글게 보입니다. 시점을 적도(θ → 90°)로 내리면 D자 변형이 드러납니다.`;
      } else {
        text = `프레임 끌림(frame dragging)으로 회전 방향(왼쪽)을 따라 도는 순행 광자는 r = ${rPro.toFixed(2)}M까지 가까이 스쳐 지나갈 수 있어 왼쪽 그림자가 안쪽으로 납작해지고(D자형), 회전을 거스르는 오른쪽 역행 광자는 r = ${rRetro.toFixed(2)}M 바깥으로 밀려 오른쪽으로 쏠립니다.`;
      }

      if (this.el.shadowExplainText) this.el.shadowExplainText.textContent = text;
      if (this.el.shadowMetrics) {
        this.el.shadowMetrics.innerHTML =
          `<span>순행 광자궤도 <b>${rPro.toFixed(2)}M</b></span>` +
          `<span>역행 광자궤도 <b>${rRetro.toFixed(2)}M</b></span>` +
          `<span>중심 이동 <b>+${contour.shiftX.toFixed(2)}M</b></span>` +
          `<span>편평률 <b>${(contour.flattening * 100).toFixed(1)}%</b></span>`;
      }
    }

    updateShadowGuide() {
      const svg = this.el.shadowSvg;
      if (!svg) return;
      if (!this.showShadowGuide || this.ctrl.mode !== 'free' || Math.abs(this.ctrl.lookYaw) > 0.05 || Math.abs(this.ctrl.lookPitch) > 0.05) {
        svg.classList.add('hidden');
        return;
      }
      svg.classList.remove('hidden');

      const w = svg.clientWidth || window.innerWidth;
      const h = svg.clientHeight || window.innerHeight;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

      const a = this.ctrl.spin;
      const rCam = this.ctrl.r;
      const thetaRad = this.ctrl.theta;
      const contour = KP.bardeenShadowContour(a, thetaRad, 140);

      // Map impact parameters (alpha, beta) to screen pixels using exact finite-r angular scale
      const tanHalfFov = Math.tan(0.5 * this.ctrl.fov);
      const lapseApprox = Math.sqrt(Math.max(0.05, 1 - (2 * rCam) / (rCam * rCam + a * a)));
      const radToPx = (0.5 * h) / tanHalfFov;

      const project = (alpha, beta) => {
        const sinAngX = Math.max(-0.98, Math.min(0.98, (alpha * lapseApprox) / rCam));
        const sinAngY = Math.max(-0.98, Math.min(0.98, (beta * lapseApprox) / rCam));
        const tx = sinAngX / Math.sqrt(Math.max(0.02, 1 - sinAngX * sinAngX));
        const ty = sinAngY / Math.sqrt(Math.max(0.02, 1 - sinAngY * sinAngY));
        return [0.5 * w + tx * radToPx, 0.5 * h - ty * radToPx];
      };

      const dKerr = contour.points.map((pt, idx) => {
        const [px, py] = project(pt.alpha, pt.beta);
        return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      }).join(' ') + ' Z';

      // Reference Schwarzschild sqrt(27) M circle
      const rCrit0 = Math.sqrt(27);
      const [rxEdge] = project(rCrit0, 0);
      const rPx0 = Math.abs(rxEdge - 0.5 * w);

      const [leftX, midY] = project(contour.alphaMin, 0);
      const [rightX] = project(contour.alphaMax, 0);

      svg.innerHTML = `
        <g fill="none" stroke-linecap="round">
          <circle cx="${(0.5 * w).toFixed(1)}" cy="${(0.5 * h).toFixed(1)}" r="${rPx0.toFixed(1)}"
            stroke="rgba(255,255,255,0.28)" stroke-width="1.2" stroke-dasharray="5 5" />
          <path d="${dKerr}" stroke="#58d5ff" stroke-width="1.8" />
          <line x1="${(0.5 * w).toFixed(1)}" y1="${(0.5 * h - rPx0 - 18).toFixed(1)}"
                x2="${(0.5 * w).toFixed(1)}" y2="${(0.5 * h + rPx0 + 18).toFixed(1)}"
            stroke="rgba(255,255,255,0.16)" stroke-width="1" />
        </g>
        <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11">
          <text x="${(0.5 * w + 8).toFixed(1)}" y="${(0.5 * h - rPx0 - 6).toFixed(1)}" fill="rgba(255,255,255,0.68)">회전축 (+z) · 점선: a=0 (√27 M)</text>
          <text x="${(leftX - 8).toFixed(1)}" y="${(midY - 8).toFixed(1)}" text-anchor="end" fill="#7ce3ff">순행측 (프레임 끌림, D자 평탄)</text>
          <text x="${(rightX + 8).toFixed(1)}" y="${(midY - 8).toFixed(1)}" text-anchor="start" fill="#ffae70">역행측 (바깥 쏠림)</text>
        </g>
      `;
    }

    updateFrameHUD(fps) {
      const c = this.ctrl;
      const t = c.telemetry;
      const w = this.renderer.width;
      const h = this.renderer.height;
      const spp = this.renderer.sampleCount;
      const maxSpp = this.renderer.maxRefineSamples;

      if (this.el.hudTelemetry) {
        const speedStr = t.insideHorizon
          ? '지평선 내부 (r < r₊)'
          : (t.beta > 0.005 ? `v = ${(t.beta).toFixed(3)}c (γ=${t.gamma.toFixed(2)})` : 'ZAMO 정지 기준틀');
        const refineStr = c.isMoving
          ? '실시간 추적'
          : (spp >= maxSpp ? `고화질 완료 ${spp}/${maxSpp} spp` : `화질 향상 ${spp}/${maxSpp} spp`);

        this.el.hudTelemetry.innerHTML =
          `<span><b>${w}×${h}</b> · <b>${fps.toFixed(0)} FPS</b></span>` +
          `<span>${refineStr}</span>` +
          `<span>a = <b>${c.spin.toFixed(3)}</b> · r<sub>+</sub> = ${t.rPlus.toFixed(2)}M · ISCO = ${t.rIsco.toFixed(2)}M</span>` +
          `<span>r = <b>${t.r.toFixed(2)}M</b> · θ = ${t.thetaDeg.toFixed(1)}° · ${speedStr}</span>`;
      }

      if (this.el.hudTourBanner) {
        if (c.tourActive && t.tourPhaseLabel) {
          this.el.hudTourBanner.classList.remove('hidden');
          const sec = c.tourTime.toFixed(1).padStart(4, '0');
          this.el.hudTourBanner.textContent = `60초 자동 카메라 워크 [${sec}s / 60.0s] · ${t.tourPhaseLabel}`;
        } else {
          this.el.hudTourBanner.classList.add('hidden');
        }
      }

      if (this.el.horizonAlert) {
        if (c.mode === 'infall' && t.insideHorizon) {
          this.el.horizonAlert.classList.remove('hidden');
          this.el.horizonAlert.innerHTML =
            `사건의 지평선 통과 완료 (r = ${t.r.toFixed(3)}M &lt; r<sub>+</sub> = ${t.rPlus.toFixed(3)}M · τ = ${t.infallTau.toFixed(2)}M) — 유입 커-쉴드 좌표계로 깨짐 없이 내부 시야 적분 중`;
        } else {
          this.el.horizonAlert.classList.add('hidden');
        }
      }

      if (this.el.infallStatus && c.mode === 'infall') {
        this.el.infallStatus.textContent = t.insideHorizon
          ? `지평선 내부 낙하 중 · r = ${t.r.toFixed(3)}M (r₊ = ${t.rPlus.toFixed(3)}M)`
          : `외부 자유낙하 중 · r = ${t.r.toFixed(2)}M → r₊ = ${t.rPlus.toFixed(2)}M (v = ${t.beta.toFixed(3)}c)`;
      }

      if (c.tourActive) {
        if (this.el.spinSlider) this.el.spinSlider.value = String(c.spin);
        if (this.el.spinValue) this.el.spinValue.textContent = c.spin.toFixed(3);
      }

      if (this.showShadowGuide) {
        this.updateShadowGuide();
      }
      this.updateShadowExplanation();
    }
  }

  global.KerrUI = KerrUI;
})(typeof window !== 'undefined' ? window : globalThis);
