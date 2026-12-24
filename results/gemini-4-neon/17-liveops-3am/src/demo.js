// Interactive ?demo=1 Walkthrough for Incident 1 (Alarm -> Investigation -> Correlation -> Notes -> Postmortem)
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});

  class DemoController {
    constructor(state, ui) {
      this.state = state;
      this.ui = ui;
      this.stepIndex = 0;
      this.autoPlaying = true;
      this.timer = null;

      this.steps = [
        {
          title: '1/6 · 새벽 02:54 기상 — 3초 전체 판독',
          desc: '상단 상태 배지와 5개 리전 400대 맵에서 KR-SEOUL의 DB-PX·MATCH 티어만 붉게 이탈하고 나머지 4개 리전은 정상임을 즉시 확인합니다.',
          durationMs: 4200,
          run: () => {
            this.ui.closeAllModals();
            this.state.applyScenario('1', { skipUrl: true });
            this.state.demoActive = true;
            this.state.livePaused = true;
            this.state.syncUrl();
            this.state.emit('full');
          },
        },
        {
          title: '2/6 · 병합 경보 포커스 및 리전 줌인',
          desc: '동일 원인으로 묶인 [KR-SEOUL 연관 지표 이탈] 병합 경보를 열어 KR-SEOUL 80대 시계열로 바로 집중합니다.',
          durationMs: 4000,
          run: () => {
            this.ui.closeAllModals();
            this.state.focusAlertGroup('grp-kr-cluster', { autoBrush: false, loadMetrics: true });
          },
        },
        {
          title: '3/6 · 이상 구간 드래그 선택 → 상관 지표 자동 순위',
          desc: '02:42~02:54 구간을 선택하면 같은 시간대에 튄 12개 지표가 관련도와 선행/후행 시각 순으로 정렬됩니다. DB 커넥션 풀이 2분 선행(-2m)함을 확인합니다.',
          durationMs: 4600,
          run: () => {
            this.ui.closeAllModals();
            this.state.setBrush(1902, 1914);
          },
        },
        {
          title: '4/6 · 멀티 레인 인과 비교 & DB 프록시 서버 드릴다운',
          desc: 'DB 커넥션 풀과 CCU를 비교 레인으로 겹쳐 02:44 DB 포화 → 02:46 매치 지연 → 02:50 CCU 이탈의 인과 순서를 확인하고, kr-dbpx-01 서버로 드릴다운합니다.',
          durationMs: 4800,
          run: () => {
            this.ui.closeAllModals();
            this.state.metrics = ['match_p99', 'db_conn_pct', 'ccu'];
            this.state.setServer(64); // kr-dbpx-01
            this.state.setBrush(1902, 1914);
            this.state.emit('full');
          },
        },
        {
          title: '5/6 · 경보 확인(Ack) 및 대응 타임라인 메모 기록',
          desc: '대응 중 확인한 관측과 가설, 완화 조치를 시각과 현재 관제 컨텍스트가 자동 첨부된 메모로 남깁니다.',
          durationMs: 4200,
          run: () => {
            this.ui.closeAllModals();
            this.state.setRegion('KR-SEOUL');
            this.state.setAlertStatus('grp-kr-cluster', 'ack');
            this.state.setActiveTab('notes');
            if (this.state.notes.length === 0) {
              this.state.addNote(
                'KR-SEOUL kr-dbpx-01..08 커넥션 풀 02:44부터 100% 포화 확인 (매치 p99 대비 2분 선행)',
                '관찰',
                { noUndo: true }
              );
              this.state.addNote(
                'DB 커넥션 고갈로 매치메이킹 대기열 적체 및 02:50 이후 CCU 이탈 발생',
                '가설',
                { noUndo: true }
              );
              this.state.addNote(
                'KR 리전 유휴 커넥션 강제 회수 및 DB 프록시 풀 상한 임시 증설 개시',
                '조치',
                { noUndo: true }
              );
            }
          },
        },
        {
          title: '6/6 · 마크다운 사후 보고서 초안 생성 완료',
          desc: '수집된 경보, 상관 지표 표, 타임라인, 대응 메모가 하나의 마크다운 사후 보고서 초안으로 즉시 조립됩니다.',
          durationMs: 0,
          run: () => {
            this.ui.openPostmortemModal();
          },
        },
      ];
    }

    start() {
      this.state.demoActive = true;
      this.stepIndex = 0;
      this.autoPlaying = true;
      this._runCurrent();
    }

    stop() {
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      this.state.demoActive = false;
      this.state.livePaused = false;
      this.renderDock();
      this.state.syncUrl();
    }

    next() {
      if (this.stepIndex < this.steps.length - 1) {
        this.stepIndex++;
        this._runCurrent();
      }
    }

    prev() {
      if (this.stepIndex > 0) {
        this.stepIndex--;
        this._runCurrent();
      }
    }

    toggleAuto() {
      this.autoPlaying = !this.autoPlaying;
      if (this.autoPlaying) {
        this._scheduleNext();
      } else if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.renderDock();
    }

    _runCurrent() {
      if (this.timer) clearTimeout(this.timer);
      const step = this.steps[this.stepIndex];
      if (!step) return;
      step.run();
      this.renderDock();
      this._scheduleNext();
    }

    _scheduleNext() {
      if (this.timer) clearTimeout(this.timer);
      if (!this.autoPlaying || !this.state.demoActive) return;
      const step = this.steps[this.stepIndex];
      if (step && step.durationMs > 0 && this.stepIndex < this.steps.length - 1) {
        this.timer = setTimeout(() => {
          this.next();
        }, step.durationMs);
      }
    }

    renderDock() {
      const dock = document.getElementById('demo-dock');
      if (!dock) return;
      if (!this.state.demoActive) {
        dock.classList.remove('is-active');
        return;
      }
      dock.classList.add('is-active');
      const step = this.steps[this.stepIndex];
      dock.innerHTML = `
        <div class="demo-head">
          <span class="demo-step-badge">DEMO TOUR · 사건 1 워크스루</span>
          <button type="button" class="btn btn-xs" id="demo-exit">직접 조작하기 ✕</button>
        </div>
        <div class="demo-title">${step.title}</div>
        <div class="demo-desc">${step.desc}</div>
        <div class="demo-controls">
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn btn-xs" id="demo-prev" ${this.stepIndex === 0 ? 'disabled' : ''}>← 이전</button>
            <button type="button" class="btn btn-xs" id="demo-toggle">${this.autoPlaying ? '❚❚ 일시정지' : '▶ 자동 재생'}</button>
            <button type="button" class="btn btn-xs btn-primary" id="demo-next" ${this.stepIndex === this.steps.length - 1 ? 'disabled' : ''}>다음 →</button>
          </div>
          <span class="mono" style="font-size:11px;color:var(--text-muted);">${this.stepIndex + 1} / ${this.steps.length}</span>
        </div>
      `;

      dock.querySelector('#demo-exit').onclick = () => this.stop();
      dock.querySelector('#demo-prev').onclick = () => { this.autoPlaying = false; this.prev(); };
      dock.querySelector('#demo-next').onclick = () => { this.autoPlaying = false; this.next(); };
      dock.querySelector('#demo-toggle').onclick = () => this.toggleAuto();
    }
  }

  LiveOps.DemoController = DemoController;
})(window);
