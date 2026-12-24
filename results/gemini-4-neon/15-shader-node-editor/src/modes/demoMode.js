// ?demo=1 Automated Guided Dissolve Shader Construction Mode.
// Starts from a completely empty canvas, spawns and connects every node step-by-step
// with an animated virtual cursor & live shader preview compilation.

import { createEmptyDoc, findNode } from '../core/graph.js';

export class DemoController {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.paused = false;
    this.speed = 1;
    this.stepIndex = 0;
    this.timer = 0;
    this.ids = {};
    this.steps = [];
    this.bannerEl = null;
  }

  start() {
    this.active = true;
    this.paused = false;
    this.stepIndex = 0;
    this.timer = 0;
    this.ids = {};

    // Start from a completely empty canvas!
    this.app.store.loadDoc(createEmptyDoc('디졸브 셰이더 제작 데모', false), true);
    this.app.preview3d.setMesh('sphere');
    this.app.updateMeshButtons('sphere');
    this.app.canvasView.panX = 110;
    this.app.canvasView.panY = 340;
    this.app.canvasView.zoom = 0.52;

    this._buildStoryboard();
    this._mountBanner();
    this._updateBanner('빈 화면에서 시작합니다 — 디졸브 셰이더를 노드 하나로 하나씩 쌓아볼게요.');
  }

  stop() {
    this.active = false;
    this.app.canvasView.demoOverlay = null;
    if (this.bannerEl) {
      this.bannerEl.remove();
      this.bannerEl = null;
    }
  }

  _buildStoryboard() {
    const S = [];
    const add = (key, type, x, y, extra, caption, dur = 0.72) => {
      S.push({
        kind: 'node',
        dur,
        caption,
        target: { x: x + 90, y: y + 40, label: `+ ${extra?.label || type}` },
        run: () => {
          const n = this.app.store.addNode(type, x, y, extra || {}, true);
          this.ids[key] = n.id;
          this.app.store.selectedNodeIds = new Set([n.id]);
          this.app.onSelectionChange();
        },
      });
    };
    const wire = (fromKey, fromPort, toKey, toPort, caption, dur = 0.58) => {
      S.push({
        kind: 'wire',
        dur,
        caption,
        fromKey,
        fromPort,
        toKey,
        toPort,
        run: () => {
          this.app.store.connect(this.ids[fromKey], fromPort, this.ids[toKey], toPort, true);
        },
      });
    };
    const com = (x, y, w, h, title, color, caption, dur = 0.55) => {
      S.push({
        kind: 'comment',
        dur,
        caption,
        target: { x: x + 80, y: y + 16, label: `코멘트: ${title}` },
        run: () => {
          this.app.store.addComment(x, y, w, h, title, color, true);
        },
      });
    };

    // 1. Master Output
    add('out', 'Output', 1580, -30, {
      params: { surfaceMode: 'lit', doubleSided: true, alphaClip: 0.45 },
      inputs: { roughness: 0.32, metallic: 0.38 },
    }, '1단계: 양면 렌더링과 알파 컷아웃을 켠 Surface Output 노드를 배치해요.', 0.9);

    // 2. Noise & Threshold
    add('uv', 'UV', 0, -180, {}, '2단계: 메시 표면의 UV 좌표를 가져옵니다.');
    add('fbm', 'FBM', 220, -200, { params: { octaves: 5 }, inputs: { scale: 3.8 }, label: 'Burn Noise' }, '3단계: 유기적인 연소 패턴을 만들 FBM 프랙탈 노이즈를 놓아요.');
    wire('uv', 'uv', 'fbm', 'uv', 'UV를 FBM 노이즈에 연결해요.');

    add('osc', 'SinTime', 220, -20, { inputs: { speed: 0.68, min: 0.22, max: 0.72, phase: -1.4 }, label: 'Dissolve Progress' }, '4단계: 시간에 따라 부드럽게 왕복하는 디졸브 임계값(SinTime)을 추가해요.');
    add('delta', 'Subtract', 460, -140, { label: 'Noise - Threshold' }, '5단계: 노이즈에서 임계값을 빼 경계 거리를 계산해요.');
    wire('fbm', 'out', 'delta', 'a', '노이즈 값을 Subtract A에 연결해요.');
    wire('osc', 'out', 'delta', 'b', '진행도 임계값을 Subtract B에 연결해요.');

    // 3. Alpha Cutout (Live dissolve starts immediately!)
    add('alpha', 'Smoothstep', 720, -10, { inputs: { edge0: 0.0, edge1: 0.02 }, label: 'Cutout Mask' }, '6단계: Smoothstep으로 선명한 알파 컷아웃 마스크를 만들어요.');
    wire('delta', 'out', 'alpha', 'x', '경계 거리 값을 Cutout Mask에 입력해요.');
    wire('alpha', 'out', 'out', 'alpha', '알파 마스크를 Output.Alpha에 연결하면 3D 구가 녹아내리기 시작해요!', 1.15);

    // 4. Burning Ember Rim
    add('band', 'Smoothstep', 720, -210, { inputs: { edge0: 0.0, edge1: 0.11 } }, '7단계: 녹는 경계선 바로 안쪽에 얇은 발광 띠를 뽑아내요.');
    wire('delta', 'out', 'band', 'x', '경계 거리를 Ember Band에 연결해요.');
    add('inv', 'OneMinus', 930, -210, {}, '8단계: OneMinus로 경계선 쪽이 1.0이 되도록 반전해요.');
    wire('band', 'out', 'inv', 'a', 'Ember Band 출력을 반전해요.');
    add('rim', 'Multiply', 1120, -160, { label: 'Ember Rim' }, '9단계: 알파 마스크와 곱해 살아남은 경계선만 남겨요.');
    wire('inv', 'out', 'rim', 'a', '반전된 띠를 Multiply A에 연결해요.');
    wire('alpha', 'out', 'rim', 'b', '알파 마스크를 Multiply B에 연결해요.');

    add('fire', 'Gradient', 1290, -210, {
      label: 'Ember Gradient',
      params: {
        stops: [
          { pos: 0.0, color: '#000000' },
          { pos: 0.25, color: '#7f1d1d' },
          { pos: 0.58, color: '#ea580c' },
          { pos: 0.84, color: '#facc15' },
          { pos: 1.0, color: '#ffffff' },
        ],
      },
    }, '10단계: 검정 → 진홍 → 주황 → 백열 노랑 불꽃 그라데이션을 배치해요.');
    wire('rim', 'out', 'fire', 't', 'Ember Rim 강도로 불꽃 색상을 샘플링해요.');

    add('boost', 'Multiply', 1420, -170, { inputs: { b: 3.2 }, label: 'HDR Ember Glow' }, '11단계: HDR 발광 배수(3.2)를 곱해 블룸 빛번짐을 살려요.');
    wire('fire', 'rgb', 'boost', 'a', '불꽃 색상을 HDR 증폭 노드에 연결해요.');
    wire('boost', 'out', 'out', 'emission', 'Output.Emission에 연결하면 타오르는 잉걸불 경계선이 완성돼요!', 1.25);

    // 5. Sculpted Stone Base & Charred Edge
    add('patina', 'FBM', 220, 170, { params: { octaves: 4 }, inputs: { scale: 7.0 }, label: 'Stone Patina' }, '12단계: 고체 표면에 석재·금속 질감을 더해줄 세부 FBM을 추가해요.');
    wire('uv', 'uv', 'patina', 'uv', 'UV를 석재 노이즈에 연결해요.');
    add('stone', 'Gradient', 460, 160, {
      label: 'Obsidian Bronze',
      params: {
        stops: [
          { pos: 0.0, color: '#1e2430' },
          { pos: 0.5, color: '#3b4559' },
          { pos: 1.0, color: '#707d94' },
        ],
      },
    }, '13단계: 흑요석·청동 톤의 표면 컬러 그라데이션을 놓아요.');
    wire('patina', 'out', 'stone', 't', '석재 패턴을 컬러 그라데이션에 연결해요.');

    add('char', 'Smoothstep', 720, 190, { inputs: { edge0: 0.04, edge1: 0.22 } }, '14단계: 불꽃 주변이 검게 그을리는 그을음 마스크를 만들어요.');
    wire('delta', 'out', 'char', 'x', '경계 거리를 그을음 마스크에 연결해요.');
    add('albedo', 'Multiply', 960, 170, { label: 'Charred Albedo' }, '15단계: 표면 색상과 그을음 마스크를 곱해 사실감을 높여요.');
    wire('stone', 'rgb', 'albedo', 'a', '석재 색상을 Multiply A에 연결해요.');
    wire('char', 'out', 'albedo', 'b', '그을음 마스크를 Multiply B에 연결해요.');
    wire('albedo', 'out', 'out', 'baseColor', 'Output.BaseColor에 연결해 재질을 입혀요.', 0.85);

    add('bump', 'NormalPerturb', 720, 310, { inputs: { strength: 0.35 } }, '16단계: NormalPerturb로 표면의 미세한 요철(범프)을 생성해요.');
    wire('patina', 'out', 'bump', 'height', '석재 높이를 범프 노멀에 연결해요.');
    wire('bump', 'normal', 'out', 'normal', 'Output.Normal에 연결해 빛 반사에 입체감을 더해요!', 0.9);

    // 6. Clean Comment Grouping
    com(-36, -265, 700, 315, '디졸브 노이즈 & 진행도', '#8b5cf6', '17단계: 코멘트 상자로 그래프를 보기 좋게 정리해요.');
    com(690, -265, 860, 335, '불타는 잉걸불 경계선 (HDR)', '#f97316', '잉걸불 발광 구간을 코멘트로 묶어요.');
    com(-36, 110, 1180, 270, '금속 석재 표면 재질', '#64748b', '디졸브 셰이더가 완성되었어요! 직접 노드를 만져보실 수 있어요.', 1.0);

    this.steps = S;
  }

  _mountBanner() {
    if (this.bannerEl) this.bannerEl.remove();
    const el = document.createElement('div');
    el.className = 'mode-banner demo-banner';
    el.innerHTML = `
      <div class="mode-banner-left">
        <span class="mode-pill">DEMO MODE</span>
        <span class="demo-progress">0 / ${this.steps.length}</span>
        <span class="demo-caption"></span>
      </div>
      <div class="mode-banner-actions">
        <button type="button" class="btn tiny" id="demo-pause">일시정지</button>
        <button type="button" class="btn tiny" id="demo-speed">1x</button>
        <button type="button" class="btn tiny" id="demo-replay">다시 보기</button>
        <button type="button" class="btn tiny primary" id="demo-exit">편집으로 전환</button>
      </div>
    `;
    document.body.appendChild(el);
    this.bannerEl = el;
    this.progressEl = el.querySelector('.demo-progress');
    this.captionEl = el.querySelector('.demo-caption');
    const pauseBtn = el.querySelector('#demo-pause');
    const speedBtn = el.querySelector('#demo-speed');

    pauseBtn.onclick = () => {
      this.paused = !this.paused;
      pauseBtn.textContent = this.paused ? '재생' : '일시정지';
    };
    speedBtn.onclick = () => {
      this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
      speedBtn.textContent = `${this.speed}x`;
    };
    el.querySelector('#demo-replay').onclick = () => this.start();
    el.querySelector('#demo-exit').onclick = () => this.stop();
  }

  _updateBanner(caption) {
    if (!this.bannerEl) return;
    this.progressEl.textContent = `${Math.min(this.stepIndex, this.steps.length)} / ${this.steps.length}`;
    this.captionEl.textContent = caption;
  }

  update(dt) {
    if (!this.active || this.paused) return;
    if (this.stepIndex >= this.steps.length) {
      this.app.canvasView.demoOverlay = null;
      return;
    }

    const step = this.steps[this.stepIndex];
    const dur = step.dur / this.speed;
    this.timer += dt;
    const t = Math.min(1, this.timer / dur);

    // Update animated ghost cursor or wire overlay before committing the step
    if (step.kind === 'wire') {
      const rA = this.app.canvasView.layoutMap.get(this.ids[step.fromKey]);
      const rB = this.app.canvasView.layoutMap.get(this.ids[step.toKey]);
      const pA = rA?.outPositions.get(step.fromPort);
      const pB = rB?.inPositions.get(step.toPort);
      if (pA && pB) {
        const ex = pA.x + (pB.x - pA.x) * t;
        const ey = pA.y + (pB.y - pA.y) * t;
        this.app.canvasView.demoOverlay = {
          wire: { x0: pA.x, y0: pA.y, x1: ex, y1: ey, color: '#38bdf8' },
          cursor: { x: ex, y: ey, label: '연결 중...' },
        };
      }
    } else if (step.target) {
      this.app.canvasView.demoOverlay = {
        cursor: { x: step.target.x, y: step.target.y, label: step.target.label },
      };
    }

    if (this.timer >= dur) {
      this.timer = 0;
      step.run();
      this.stepIndex++;
      this._updateBanner(step.caption);
      if (this.stepIndex >= this.steps.length) {
        this.app.canvasView.demoOverlay = null;
        this.app.canvasView.fitToView(64);
      }
    }
  }
}
