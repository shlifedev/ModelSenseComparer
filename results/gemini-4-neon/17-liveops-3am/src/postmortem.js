// Postmortem Markdown draft generator (builds structured report from live telemetry,
// alerts, correlated metrics, timeline markers, and timestamped engineer notes)
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function buildPostmortemMarkdown(state) {
    const engine = state.engine;
    const nowStr = CFG.formatTickFull(state.nowTick);
    const scopeStr =
      state.serverIndex >= 0
        ? `${CFG.SERVERS[state.serverIndex].id} (${state.region})`
        : state.region === 'ALL'
        ? 'Global (전 5개 리전 · 400대)'
        : `${state.region} (80대)`;

    const activeAlerts = state.alertGroups.filter((g) => g.status === 'active' || g.status === 'ack');
    const falsePos = state.alertGroups.filter((g) => g.status === 'false_positive');

    let statusSummary = '조사 진행 중';
    if (falsePos.length > 0 && activeAlerts.length === 0) {
      statusSummary = '오탐(False Positive) 분류 완료 — 실제 장애 없음';
    } else if (state.verdict && state.verdict.level === 'crit') {
      statusSummary = '긴급 장애 대응 중 (SEV-1 후보)';
    } else if (state.verdict && state.verdict.level === 'warn') {
      statusSummary = '부분 이상 / 경보 확인 중 (SEV-2 후보)';
    } else if (state.verdict && state.verdict.level === 'ok') {
      statusSummary = '정상 운영 확인';
    }

    const lines = [];
    lines.push(`# 라이브 운영 장애 대응 사후 보고서 (초안)`);
    lines.push('');
    lines.push(`- **작성 기준 시각**: ${nowStr} (시뮬레이션 시각)`);
    lines.push(`- **관측 범위**: ${scopeStr}`);
    lines.push(`- **현재 판독 상태**: ${statusSummary}`);
    lines.push(`- **공유 뷰 링크**: \`${state.getShareUrl()}\``);
    lines.push('');

    // 1. Alert Groups Summary
    lines.push(`## 1. 병합 경보 현황`);
    if (state.alertGroups.length === 0) {
      lines.push(`- 현재 활성 또는 최근 병합 경보 없음.`);
    } else {
      lines.push(`| 시각 | 범위 | 병합 경보 | 건수 | 상태 |`);
      lines.push(`|---|---|---|---|---|`);
      const stLabel = {
        active: '활성',
        ack: '확인됨(Ack)',
        false_positive: '오탐(FP)',
        resolved: '종료',
      };
      state.alertGroups.forEach((g) => {
        lines.push(
          `| ${CFG.formatTickHM(g.startTick)} | ${g.scope} | ${g.title} | ${g.count}건 | ${stLabel[g.status] || g.status} |`
        );
      });
    }
    lines.push('');

    // 2. Correlated Metrics Evidence (from brushed window or last 20m)
    const winStart = state.brushStart !== null ? state.brushStart : Math.max(state.historyStart, state.nowTick - 20);
    const winEnd = state.brushEnd !== null ? state.brushEnd : state.nowTick;
    const analysis =
      state.rangeAnalysis ||
      LiveOps.Analytics.analyzeRange(
        engine,
        state.primaryMetric,
        state.region,
        state.serverIndex,
        winStart,
        winEnd,
        state.historyStart
      );

    lines.push(
      `## 2. 주요 텔레메트리 근거 (${CFG.formatTickHM(winStart)} ~ ${CFG.formatTickHM(winEnd)}, ${winEnd - winStart + 1}분 구간)`
    );
    if (analysis && analysis.items.length > 0) {
      const top = analysis.items.slice(0, 6);
      lines.push(`| 순위 | 지표 | 기준선 평균 | 구간 피크 | 변화율 | 선행/후행 | 관련도 |`);
      lines.push(`|---:|---|---:|---:|---:|---|---:|`);
      top.forEach((it, idx) => {
        const lagStr = it.isPrimary
          ? '기준'
          : it.lag < 0
          ? `${it.lag}m 선행`
          : it.lag > 0
          ? `+${it.lag}m 후행`
          : '동시';
        const pctStr = `${it.pctChange >= 0 ? '+' : ''}${it.pctChange.toFixed(1)}%`;
        lines.push(
          `| ${idx + 1} | ${it.metric.name} | ${Number.isNaN(it.baseMean) ? '-' : it.metric.fmt(it.baseMean)} | ${
            Number.isNaN(it.winPeak) ? '-' : it.metric.fmt(it.winPeak)
          } | ${pctStr} | ${lagStr} | ${it.score} |`
        );
      });
      if (analysis.cohortSkew > 5) {
        const cm = engine.getCohortMatrix(winStart, winEnd);
        const topRow = cm.rows
          .filter((r) => !Number.isNaN(r.v1421))
          .sort((a, b) => b.v1421 - a.v1421)[0];
        lines.push('');
        lines.push(
          `> **클라이언트 코호트 편차 감지**: 최대 편중 ${analysis.cohortSkew.toFixed(1)}×` +
            (topRow
              ? ` (상위 이탈 셀: \`v1.42.1 × ${topRow.gpu.name}\` ${topRow.v1421.toFixed(2)}% vs \`v1.42.0\` ${topRow.v1420.toFixed(2)}%)`
              : '')
        );
      }
    }
    lines.push('');

    // 3. Unified Chronological Timeline (Markers + Alerts + Engineer Notes)
    lines.push(`## 3. 타임라인 (배포·이벤트 · 경보 · 대응 메모)`);
    const timelineItems = [];

    // Include markers within visible or last 6h window
    const minTlTick = Math.max(state.historyStart, winStart - 60);
    CFG.MARKERS.forEach((mk) => {
      if (mk.tick >= minTlTick && mk.tick <= state.nowTick) {
        timelineItems.push({
          tick: mk.tick,
          kind: mk.type === 'deploy' ? '배포' : '이벤트',
          text: `${mk.title} (${mk.detail})`,
        });
      }
    });

    state.alertGroups.forEach((g) => {
      if (g.startTick >= minTlTick && g.startTick <= state.nowTick) {
        timelineItems.push({
          tick: g.startTick,
          kind: '경보',
          text: `[${g.scope}] ${g.title} (${g.count}건 병합)`,
        });
      }
    });

    state.notes.forEach((n) => {
      timelineItems.push({
        tick: n.simTick,
        kind: `메모/${n.tag}`,
        text: `${n.text} _[${n.context}]_`,
      });
    });

    timelineItems.sort((a, b) => a.tick - b.tick);
    if (timelineItems.length === 0) {
      lines.push(`- 기록된 타임라인 항목 없음.`);
    } else {
      timelineItems.forEach((ev) => {
        lines.push(`- **${CFG.formatTickHM(ev.tick)}** \`[${ev.kind}]\` ${ev.text}`);
      });
    }
    lines.push('');

    // 4. Engineer Notes by Category
    lines.push(`## 4. 원인 분석 및 조치 내역`);
    const hypotheses = state.notes.filter((n) => n.tag === '가설' || n.tag === '오탐 확인');
    const actions = state.notes.filter((n) => n.tag === '조치');
    lines.push(`### 추정 원인 / 판정`);
    if (hypotheses.length > 0) {
      hypotheses.forEach((n) => lines.push(`- (${n.simTime}) ${n.text}`));
    } else {
      lines.push(`- _(대응 중 기록된 원인 가설을 작성해 주세요)_`);
    }
    lines.push('');
    lines.push(`### 수행한 조치`);
    if (actions.length > 0) {
      actions.forEach((n) => lines.push(`- (${n.simTime}) ${n.text}`));
    } else {
      lines.push(`- _(수행한 완화/복구 조치를 기록해 주세요)_`);
    }
    lines.push('');

    // 5. Follow-up Checklist
    lines.push(`## 5. 후속 재발 방지 액션 (Follow-up)`);
    lines.push(`- [ ] 근본 원인(Root Cause) 최종 검증 및 관련 코드/설정 변경 PR 링크`);
    lines.push(`- [ ] 경보 임계치·동적 기준선(예정 이벤트 반영 / 코호트 세그먼트 감시) 조정 여부 검토`);
    lines.push(`- [ ] 주간 라이브 운영 리뷰 회의 공유`);
    lines.push('');

    return lines.join('\n');
  }

  function downloadMarkdown(filename, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  LiveOps.Postmortem = {
    buildPostmortemMarkdown,
    downloadMarkdown,
  };
})(window);
