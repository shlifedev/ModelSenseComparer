// Real-time statistical correlation, lead/lag onset detection, regional concentration,
// cohort skew detection, and root-cause alert grouping (pure telemetry, zero prose spoilers!)
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  // Compute baseline statistics over [baseStart, baseEnd] ignoring NaN
  function computeStats(arr, start, end) {
    let sum = 0;
    let sumSq = 0;
    let cnt = 0;
    let min = Infinity;
    let max = -Infinity;
    for (let t = start; t <= end; t++) {
      const v = arr[t];
      if (Number.isNaN(v)) continue;
      sum += v;
      sumSq += v * v;
      if (v < min) min = v;
      if (v > max) max = v;
      cnt++;
    }
    if (cnt === 0) return { mean: NaN, std: NaN, min: NaN, max: NaN, count: 0 };
    const mean = sum / cnt;
    const variance = Math.max(0, sumSq / cnt - mean * mean);
    return { mean, std: Math.sqrt(variance), min, max, count: cnt };
  }

  // Scale-invariant onset detector anchored immediately before [start..end] so diurnal drift
  // never creates spurious lead/lag. Finds first tick in [start..end] crossing 25% of excursion.
  function findOnsetTick(arr, start, end, anchorMean, peakVal, effStd) {
    const excursion = peakVal - anchorMean;
    if (Math.abs(excursion) < effStd * 1.5) return -1;
    const sign = excursion >= 0 ? 1 : -1;
    const threshold = Math.max(Math.abs(excursion) * 0.25, effStd * 0.55);
    for (let t = start; t <= end; t++) {
      const v = arr[t];
      if (Number.isNaN(v)) continue;
      if ((v - anchorMean) * sign >= threshold) return t;
    }
    return -1;
  }

  // Cross-correlation between normalized series A and B over [t0, t1] across lags [-maxLag..+maxLag]
  // lag < 0 means B leads A (B moves before A)
  function crossCorrelate(arrA, arrB, t0, t1, maxLag, cap) {
    let bestR = 0;
    let bestLag = 0;

    for (let lag = -maxLag; lag <= maxLag; lag++) {
      let sumA = 0, sumB = 0, n = 0;
      for (let t = t0; t <= t1; t++) {
        const tb = t + lag;
        if (tb < 0 || tb >= cap) continue;
        const a = arrA[t];
        const b = arrB[tb];
        if (Number.isNaN(a) || Number.isNaN(b)) continue;
        sumA += a;
        sumB += b;
        n++;
      }
      if (n < 3) continue;
      const mA = sumA / n;
      const mB = sumB / n;
      let cov = 0, varA = 0, varB = 0;
      for (let t = t0; t <= t1; t++) {
        const tb = t + lag;
        if (tb < 0 || tb >= cap) continue;
        const a = arrA[t];
        const b = arrB[tb];
        if (Number.isNaN(a) || Number.isNaN(b)) continue;
        const da = a - mA;
        const db = b - mB;
        cov += da * db;
        varA += da * da;
        varB += db * db;
      }
      const denom = Math.sqrt(varA * varB);
      if (denom < 1e-9) continue;
      const r = cov / denom;
      // Slight tie-breaker preferring smaller absolute lag
      const adj = Math.abs(r) - Math.abs(lag) * 0.004;
      const bestAdj = Math.abs(bestR) - Math.abs(bestLag) * 0.004;
      if (adj > bestAdj) {
        bestR = r;
        bestLag = lag;
      }
    }
    return { r: bestR, lag: bestLag };
  }

  // Analyze selected time window [t0, t1] and rank all 12 metrics by relevance + lead/lag
  function analyzeRange(engine, primaryMetricId, regionId, serverIndex, t0, t1, historyStart) {
    const start = Math.max(historyStart, Math.floor(Math.min(t0, t1)));
    const end = Math.min(engine.generatedUpTo, Math.floor(Math.max(t0, t1)));
    if (end - start < 1) return null;

    // Baseline window for magnitude/std (30m before selection) + immediate anchor (5m at window start) for onset
    let baseEnd = start - 1;
    let baseStart = Math.max(historyStart, baseEnd - 30);
    if (baseEnd - baseStart < 6) {
      baseStart = historyStart;
      baseEnd = Math.min(engine.generatedUpTo, historyStart + 30);
    }
    const anchorStart = Math.max(historyStart, start - 4);
    const anchorEnd = start;

    const primSeries = engine.getSeries(primaryMetricId, regionId, serverIndex);
    const primCfg = CFG.METRIC_BY_ID[primaryMetricId];
    const primBase = computeStats(primSeries.values, baseStart, baseEnd);
    const primAnchor = computeStats(primSeries.values, anchorStart, anchorEnd);
    const primWin = computeStats(primSeries.values, start, end);
    const primRef = Number.isNaN(primAnchor.mean) ? primBase.mean : primAnchor.mean;
    const primPeak =
      Math.abs(primWin.max - primRef) >= Math.abs(primWin.min - primRef)
        ? primWin.max
        : primWin.min;
    const primScaleMult = primCfg.agg === 'sum' ? (serverIndex >= 0 ? 1 : regionId === 'ALL' ? 400 : 80) : 1;
    const primEffStd = Math.max(primBase.std || 0, primCfg.minSigma * primScaleMult);
    const primOnset = findOnsetTick(primSeries.values, start, end, primRef, primPeak, primEffStd);

    const items = [];

    for (let i = 0; i < CFG.METRICS.length; i++) {
      const mCfg = CFG.METRICS[i];
      const ser = engine.getSeries(mCfg.id, regionId, serverIndex);
      const base = computeStats(ser.values, baseStart, baseEnd);
      const win = computeStats(ser.values, start, end);

      if (win.count === 0 || Number.isNaN(base.mean)) {
        items.push({
          metric: mCfg,
          score: 0,
          r: 0,
          lag: 0,
          peakZ: 0,
          pctChange: 0,
          baseMean: NaN,
          winPeak: NaN,
          winMean: NaN,
          missing: true,
          spark: [],
        });
        continue;
      }

      const scaleMult = mCfg.agg === 'sum' ? (serverIndex >= 0 ? 1 : regionId === 'ALL' ? 400 : 80) : 1;
      const effStd = Math.max(base.std || 0, mCfg.minSigma * scaleMult);
      const anchor = computeStats(ser.values, anchorStart, anchorEnd);
      const refMean = Number.isNaN(anchor.mean) ? base.mean : anchor.mean;

      // Peak deviation in the window relative to immediate pre-window anchor
      const upDiff = win.max - refMean;
      const dnDiff = win.min - refMean;
      const peakVal = Math.abs(upDiff) >= Math.abs(dnDiff) ? win.max : win.min;
      const peakDiff = peakVal - refMean;
      const peakZ = peakDiff / effStd;
      const pctChange = Math.abs(refMean) > 1e-6 ? (peakDiff / Math.abs(refMean)) * 100 : 0;

      // Cross-correlation with primary metric
      let r = 1.0;
      let lag = 0;
      if (mCfg.id !== primaryMetricId) {
        const cc = crossCorrelate(primSeries.values, ser.values, start, end, 8, CFG.TIMELINE.CAPACITY);
        r = cc.r;
        lag = cc.lag;

        // Refine lead/lag using scale-invariant 25%-excursion onset timing anchored right before selection
        const mOnset = findOnsetTick(ser.values, start, end, refMean, peakVal, effStd);
        if (primOnset >= 0 && mOnset >= 0 && Math.abs(mOnset - primOnset) <= 10) {
          lag = mOnset - primOnset; // negative = this metric started BEFORE primary!
        }
      }

      // Composite relevance score (0..100): requires actual movement in window + co-movement
      const absZ = Math.abs(peakZ);
      const magScore = Math.min(1, absZ / 5.5);
      const corrScore = Math.abs(r);
      let score;
      if (mCfg.id === primaryMetricId) {
        score = Math.min(100, Math.round((0.45 + 0.55 * magScore) * 100));
      } else if (absZ < 1.35) {
        // Flat metrics stay low even if random noise happens to correlate
        score = Math.round(magScore * 28 + corrScore * 12);
      } else {
        score = Math.min(99, Math.round((0.55 * magScore + 0.45 * corrScore) * 100));
      }

      // Compact sparkline samples (up to 32 points across [start, end])
      const spark = [];
      const steps = Math.min(32, end - start + 1);
      for (let k = 0; k < steps; k++) {
        const idx = start + Math.round((k / Math.max(1, steps - 1)) * (end - start));
        spark.push(ser.values[idx]);
      }

      items.push({
        metric: mCfg,
        isPrimary: mCfg.id === primaryMetricId,
        score,
        r,
        lag,
        peakZ,
        pctChange,
        baseMean: refMean,
        winPeak: peakVal,
        winMean: win.mean,
        missing: false,
        spark,
      });
    }

    // Sort: highest score first, tie-break by earliest lead (most negative lag) then |peakZ|
    items.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (Math.abs(a.peakZ) >= 2.5 && Math.abs(b.peakZ) >= 2.5 && a.lag !== b.lag) {
        return a.lag - b.lag;
      }
      return Math.abs(b.peakZ) - Math.abs(a.peakZ);
    });

    // Regional concentration breakdown (when viewing ALL)
    const regionContrib = [];
    if (regionId === 'ALL' && serverIndex < 0) {
      let totalAbsZ = 0;
      for (let r = 0; r < CFG.REGIONS.length; r++) {
        const reg = CFG.REGIONS[r];
        const rSer = engine.getSeries(primaryMetricId, reg.id, -1);
        const rBase = computeStats(rSer.values, baseStart, baseEnd);
        const rWin = computeStats(rSer.values, start, end);
        const rMult = primCfg.agg === 'sum' ? 80 : 1;
        const rStd = Math.max(rBase.std || 0, primCfg.minSigma * rMult);
        const upD = rWin.max - rBase.mean;
        const dnD = rWin.min - rBase.mean;
        const pk = Math.abs(upD) >= Math.abs(dnD) ? rWin.max : rWin.min;
        const z = Number.isNaN(rBase.mean) || rWin.count === 0 ? 0 : (pk - rBase.mean) / rStd;
        totalAbsZ += Math.abs(z);
        regionContrib.push({
          region: reg,
          z,
          peak: pk,
          base: rBase.mean,
        });
      }
      regionContrib.forEach((rc) => {
        rc.share = totalAbsZ > 0.1 ? Math.abs(rc.z) / totalAbsZ : 0.2;
      });
      regionContrib.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
    }

    // Cohort skew check across [start, end]
    let maxSkew = 1.0;
    for (let t = start; t <= end; t++) {
      if (engine.cohortSkew[t] > maxSkew) maxSkew = engine.cohortSkew[t];
    }

    // Nearby markers inside or just before the brushed window
    const relatedMarkers = CFG.MARKERS.filter((mk) => mk.tick >= start - 20 && mk.tick <= end + 5);

    return {
      start,
      end,
      durationMin: end - start + 1,
      items,
      regionContrib,
      cohortSkew: maxSkew,
      relatedMarkers,
    };
  }

  // Generate factual, root-cause-grouped alerts up to `nowTick` (no text spoilers!)
  function computeAlertGroups(engine, nowTick, historyStart, alertOverrides) {
    const groups = [];
    const overrides = alertOverrides || {};

    // Check Incident 1 cluster (KR-SEOUL DB/Match/CCU) — active from tick 1905+
    if (nowTick >= 1905 && historyStart <= 1905) {
      const tDb = 1904;
      const tMatch = 1906;
      const tCcu = 1910;
      const curDb = engine.regP95[1 * 5 + 0][nowTick];
      const curMatch = engine.regP95[0 * 5 + 0][nowTick];
      const curSucc = engine.regMean[4 * 5 + 0][nowTick];
      const curCcu = engine.regSum[2 * 5 + 0][nowTick];
      const baseCcu = engine.regSum[2 * 5 + 0][1895];
      const ccuDeltaPct = baseCcu ? ((curCcu - baseCcu) / baseCcu) * 100 : 0;

      const children = [
        {
          id: 'al-kr-db',
          metricId: 'db_conn_pct',
          severity: 'crit',
          startTick: tDb,
          title: `DB 커넥션 풀 ${curDb.toFixed(0)}% 도달`,
          detail: 'kr-dbpx-01..08 외 풀 점유율 상한선 초과',
        },
      ];
      if (nowTick >= tMatch) {
        children.push({
          id: 'al-kr-match',
          metricId: 'match_p99',
          severity: 'crit',
          startTick: tMatch,
          title: `매치메이킹 p99 ${Math.round(curMatch)}ms`,
          detail: `기준선(42ms) 대비 ${(curMatch / 42).toFixed(1)}×`,
        });
      }
      if (nowTick >= 1907) {
        children.push({
          id: 'al-kr-succ',
          metricId: 'match_success',
          severity: 'warn',
          startTick: 1907,
          title: `매치 성사율 ${curSucc.toFixed(1)}% 하락`,
          detail: '임계치 96.5% 하회',
        });
      }
      if (nowTick >= tCcu) {
        children.push({
          id: 'al-kr-ccu',
          metricId: 'ccu',
          severity: 'warn',
          startTick: tCcu,
          title: `리전 동시접속자 ${ccuDeltaPct.toFixed(1)}% 변동`,
          detail: `직전 대비 ${Math.round(curCcu - baseCcu).toLocaleString('ko-KR')}명`,
        });
      }

      const id = 'grp-kr-cluster';
      groups.push({
        id,
        severity: 'crit',
        status: overrides[id] || 'active',
        scope: 'KR-SEOUL',
        region: 'KR-SEOUL',
        primaryMetric: 'match_p99',
        compareMetrics: ['match_p99', 'db_conn_pct', 'ccu'],
        startTick: tDb,
        brushStart: tDb - 2,
        brushEnd: nowTick,
        viewMode: 'timeline',
        title: `KR-SEOUL 연관 지표 이탈`,
        subtitle: `동일 리전·시간대 ${children.length}건 병합`,
        count: children.length,
        children,
      });
    }

    // Check Incident 2 cluster (Client Telemetry Segment Skew) — active 00:35..02:02, resolved after hotfix
    if (nowTick >= 1775 && historyStart <= 1865) {
      const isOngoing = nowTick < 1862;
      const refTick = isOngoing ? nowTick : 1810;
      const curSkew = engine.cohortSkew[refTick];
      const curGlobalCrash = engine.globMean[5][refTick];
      const id = 'grp-client-skew';
      const children = [
        {
          id: 'al-cli-skew',
          metricId: 'client_crash',
          severity: 'warn',
          startTick: 1775,
          title: `크래시 분포 편차 ${curSkew.toFixed(1)}× 감지`,
          detail: `전체 평균 ${curGlobalCrash.toFixed(2)}% (정상 범위), 하위 세그먼트 집중`,
        },
        {
          id: 'al-cli-tail',
          metricId: 'client_crash',
          severity: 'info',
          startTick: 1778,
          title: `신규 빌드 크래시 리포트 급증`,
          detail: '코호트 매트릭스에서 세그먼트 분포 확인 필요',
        },
      ];
      groups.push({
        id,
        severity: isOngoing ? 'warn' : 'info',
        status: overrides[id] || (isOngoing ? 'active' : 'resolved'),
        scope: 'Client Telemetry',
        region: 'ALL',
        primaryMetric: 'client_crash',
        compareMetrics: ['client_crash'],
        startTick: 1775,
        brushStart: 1768,
        brushEnd: Math.min(nowTick, 1815),
        viewMode: 'cohort',
        title: `클라이언트 크래시 세그먼트 편차`,
        subtitle: isOngoing
          ? `전체 평균은 미세 변동 · ${children.length}건 병합`
          : `종료됨 (00:35~02:02) · ${children.length}건 병합`,
        count: children.length,
        children,
      });
    }

    // Check Incident 3 cluster (Global CCU static threshold) — triggers at tick 1507+
    if (nowTick >= 1507 && historyStart <= 1655) {
      const isOngoing = nowTick <= 1645;
      const refTick = isOngoing ? nowTick : 1530;
      const curCcu = engine.globSum[2][refTick];
      const baseCcu = engine.globSum[2][1492];
      const pct = baseCcu ? ((curCcu - baseCcu) / baseCcu) * 100 : 0;
      const id = 'grp-global-ccu';

      const children = [
        {
          id: 'al-ccu-rule',
          metricId: 'ccu',
          severity: 'warn',
          startTick: 1507,
          title: `전역 CCU 정적 임계치 초과 (+${pct.toFixed(0)}%)`,
          detail: `기준선 대비 급증 (${Math.round(curCcu).toLocaleString('ko-KR')}명)`,
        },
        {
          id: 'al-net-rule',
          metricId: 'net_mbps',
          severity: 'info',
          startTick: 1509,
          title: `전역 네트워크 인입량 동반 증가`,
          detail: '5개 리전 균등 상승 · 5xx/지연 변화 없음',
        },
      ];

      groups.push({
        id,
        severity: isOngoing ? 'warn' : 'info',
        status: overrides[id] || (isOngoing ? 'active' : 'resolved'),
        scope: 'Global (5 리전)',
        region: 'ALL',
        primaryMetric: 'ccu',
        compareMetrics: ['ccu', 'match_p99', 'err_5xx'],
        startTick: 1507,
        brushStart: 1498,
        brushEnd: Math.min(nowTick, 1535),
        viewMode: 'timeline',
        title: `전역 CCU 급증 경보`,
        subtitle: isOngoing ? `임계치 규칙 트리거 · ${children.length}건 병합` : `종료됨 (20:07~22:25) · ${children.length}건 병합`,
        count: children.length,
        children,
      });
    }

    // Check Telemetry Gap notice if EU gap is in recent window
    if (nowTick >= 1822 && historyStart <= 1831) {
      const isOngoing = nowTick <= 1831;
      const id = 'grp-eu-gap';
      groups.push({
        id,
        severity: 'stale',
        status: overrides[id] || (isOngoing ? 'active' : 'resolved'),
        scope: 'EU-FRANKFURT',
        region: 'EU-FRANKFURT',
        primaryMetric: 'match_p99',
        compareMetrics: ['match_p99'],
        startTick: 1822,
        brushStart: 1818,
        brushEnd: 1835,
        viewMode: 'timeline',
        title: `EU-FRANKFURT 메트릭 수집 끊김`,
        subtitle: isOngoing ? '수집기 무응답 · 정상 아님 (데이터 누락)' : '01:22~01:31 (10분 누락 이력)',
        count: 1,
        children: [
          {
            id: 'al-eu-missing',
            metricId: 'match_p99',
            severity: 'stale',
            startTick: 1822,
            title: 'EU 리전 80대 메트릭 수신 중단',
            detail: '누락 구간은 빗금 처리 (0으로 보간하지 않음)',
          },
        ],
      });
    }

    // Sort: active crit > active warn > active stale > acked/false_positive/resolved, then newest first
    const rankStatus = (s) => (s === 'active' ? 0 : s === 'ack' ? 1 : 2);
    const rankSev = (s) => (s === 'crit' ? 0 : s === 'warn' ? 1 : s === 'stale' ? 2 : 3);
    groups.sort((a, b) => {
      const ds = rankStatus(a.status) - rankStatus(b.status);
      if (ds !== 0) return ds;
      const dv = rankSev(a.severity) - rankSev(b.severity);
      if (dv !== 0) return dv;
      return b.startTick - a.startTick;
    });

    return groups;
  }

  // Compute top-level 3-second Triage Verdict (strictly factual, never writing prose answers!)
  function computeVerdict(engine, nowTick, feedMode, alertGroups) {
    if (feedMode === 'disconnected') {
      return {
        level: 'stale',
        shape: '⊘',
        headline: '텔레메트리 연결 끊김 · 실시간 상태 판독 불가',
        detail: `마지막 유효 시각 ${CFG.formatTickHM(nowTick)} · 정상 상태로 오인 주의`,
      };
    }

    // Count abnormal regions & servers at nowTick
    const abnormalRegions = [];
    let totalCrit = 0;
    let totalWarn = 0;
    let totalStale = 0;

    for (let r = 0; r < CFG.REGIONS.length; r++) {
      let rCrit = 0, rWarn = 0, rStale = 0;
      const base = r * CFG.SERVERS_PER_REGION;
      for (let ls = 0; ls < CFG.SERVERS_PER_REGION; ls++) {
        const st = engine.getServerStatus(base + ls, nowTick, feedMode);
        if (st === 2) rCrit++;
        else if (st === 1) rWarn++;
        else if (st === -1) rStale++;
      }
      totalCrit += rCrit;
      totalWarn += rWarn;
      totalStale += rStale;
      if (rCrit > 0 || rWarn >= 4) {
        abnormalRegions.push({ region: CFG.REGIONS[r], crit: rCrit, warn: rWarn });
      }
    }

    const skew = engine.cohortSkew[nowTick];
    const activeAlerts = alertGroups.filter((g) => g.status === 'active');

    if (totalCrit > 0) {
      const regNames = abnormalRegions.map((a) => a.region.id).join(', ');
      return {
        level: 'crit',
        shape: '◆',
        headline: `이상 감지 · ${regNames} (긴급 ${totalCrit}대 / 주의 ${totalWarn}대)`,
        detail: `나머지 ${CFG.REGIONS.length - abnormalRegions.length}개 리전 정상 범위${skew > 5 ? ' · 클라이언트 코호트 편차 동반' : ''}`,
      };
    }

    if (skew > 5) {
      return {
        level: 'warn',
        shape: '▲',
        headline: `클라이언트 코호트 편차 감지 (${skew.toFixed(0)}× 편중)`,
        detail: `서버 5/5 리전 정상 범위 · 전체 평균 크래시 ${engine.globMean[5][nowTick].toFixed(2)}%`,
      };
    }

    if (activeAlerts.length > 0) {
      const top = activeAlerts[0];
      return {
        level: 'warn',
        shape: '▲',
        headline: `경보 ${activeAlerts.length}건 활성 · ${top.title}`,
        detail: `서버 오류·지연 이탈 0/5 리전 · 시간축 이벤트/지표 확인`,
      };
    }

    if (totalStale > 0 || feedMode === 'delayed') {
      return {
        level: 'stale',
        shape: '⊘',
        headline: feedMode === 'delayed' ? '데이터 수신 지연 (+45s)' : `일부 리전 수집 누락 (${totalStale}대)`,
        detail: '지연·미수신 구간은 빗금으로 구분됨',
      };
    }

    return {
      level: 'ok',
      shape: '●',
      headline: '전 리전 정상 운영 중 (5/5 리전 · 400대)',
      detail: '활성 경보 없음 · 1분 간격 실시간 수집 중',
    };
  }

  LiveOps.Analytics = {
    computeStats,
    analyzeRange,
    computeAlertGroups,
    computeVerdict,
  };
})(window);
