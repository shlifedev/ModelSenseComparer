/* Seeded 6.91M-point LiveOps Telemetry Engine
 * 5 regions × 400 servers × 12 metrics × 1,440 min (24h) = 6,912,000 Float32 points
 * Plus ring capacity for 360 live incoming minutes (total capacity 1,800 min).
 */
(function (global) {
  'use strict';

  const T_INIT = 1440; // 24 hours at 1-minute resolution
  const T_CAP = 1800;  // +6h capacity for continuous live streaming
  const NUM_REGIONS = 5;
  const SERVERS_PER_REGION = 80;
  const NUM_SERVERS = NUM_REGIONS * SERVERS_PER_REGION; // 400
  const NUM_METRICS = 12;
  const BASE_DAY_START_MIN = 3 * 60 + 15; // t=0 => Day1 03:15 KST, t=1439 => Day2 03:14 KST

  const REGIONS = [
    { id: 'ap-ne',   name: '서울/도쿄', short: 'AP-NE', tzShift: 0,    baseShare: 1.15 },
    { id: 'ap-se',   name: '싱가포르',  short: 'AP-SE', tzShift: -1,   baseShare: 0.96 },
    { id: 'us-west', name: '오레곤',    short: 'US-W',  tzShift: -16,  baseShare: 0.94 },
    { id: 'us-east', name: '버지니아',  short: 'US-E',  tzShift: -13,  baseShare: 1.02 },
    { id: 'eu-cent', name: '프랑크푸르트', short: 'EU-C', tzShift: -8,  baseShare: 0.93 },
  ];

  // Role allocation per region (sums to 80)
  const ROLE_LAYOUT = [
    { role: 'db',    prefix: 'db', label: 'DB',      count: 16 },
    { role: 'match', prefix: 'mm', label: '매치',    count: 16 },
    { role: 'game',  prefix: 'gs', label: '게임',    count: 40 },
    { role: 'gw',    prefix: 'gw', label: '게이트웨이', count: 8 },
  ];

  // 12 Game LiveOps Metrics
  const METRICS = [
    { id: 'ccu',               label: '동시 접속자',         unit: '명',    agg: 'sum',  decimals: 0, min: 0, max: 230000, warn: 165000, crit: 210000, lowerBad: false, scaleFmt: 'k', base: 295 },
    { id: 'db_conn_util',      label: 'DB 커넥션',          unit: '%',     agg: 'mean', decimals: 1, min: 0, max: 100,    warn: 78,     crit: 90,     lowerBad: false, base: 54 },
    { id: 'mm_wait_p95',       label: '매치 대기 p95',       unit: 's',     agg: 'mean', decimals: 1, min: 0, max: 45,     warn: 10,     crit: 18,     lowerBad: false, base: 4.1 },
    { id: 'mm_fail_rate',      label: '매치 실패율',         unit: '%',     agg: 'mean', decimals: 2, min: 0, max: 24,     warn: 1.8,    crit: 5.0,    lowerBad: false, base: 0.22 },
    { id: 'api_p95_ms',        label: 'API 지연 p95',       unit: 'ms',    agg: 'mean', decimals: 0, min: 0, max: 520,    warn: 95,     crit: 180,    lowerBad: false, base: 38 },
    { id: 'error_5xx_rate',    label: '5xx 오류율',         unit: '%',     agg: 'mean', decimals: 2, min: 0, max: 9,      warn: 0.5,    crit: 1.5,    lowerBad: false, base: 0.08 },
    { id: 'client_crash_rate', label: '클라 크래시율',       unit: '%',     agg: 'mean', decimals: 2, min: 0, max: 2.2,    warn: 0.9,    crit: 1.4,    lowerBad: false, base: 0.34 },
    { id: 'tick_p99_ms',       label: '틱 시간 p99',        unit: 'ms',    agg: 'mean', decimals: 1, min: 0, max: 35,     warn: 20,     crit: 27,     lowerBad: false, base: 12.6 },
    { id: 'cpu_util',          label: 'CPU 사용률',         unit: '%',     agg: 'mean', decimals: 1, min: 0, max: 100,    warn: 74,     crit: 86,     lowerBad: false, base: 42 },
    { id: 'mem_util',          label: '메모리 사용률',       unit: '%',     agg: 'mean', decimals: 1, min: 0, max: 100,    warn: 80,     crit: 90,     lowerBad: false, base: 57 },
    { id: 'net_pkt_loss',      label: '패킷 손실률',         unit: '%',     agg: 'mean', decimals: 2, min: 0, max: 1.5,    warn: 0.35,   crit: 0.9,    lowerBad: false, base: 0.05 },
    { id: 'login_qps',         label: '로그인 처리량',       unit: '/s',    agg: 'sum',  decimals: 0, min: 0, max: 620,    warn: 420,    crit: 560,    lowerBad: false, base: 0.56 },
  ];

  // GPU Cohorts for client crash segment analysis (Incident 2)
  const GPU_COHORTS = [
    { id: 'rtx4060',  name: 'RTX 4060',   share: 0.282, baseCrash: 0.32, hot: false },
    { id: 'rtx3060',  name: 'RTX 3060',   share: 0.312, baseCrash: 0.35, hot: false },
    { id: 'gtx1660',  name: 'GTX 1660',   share: 0.178, baseCrash: 0.40, hot: false },
    { id: 'rx6700xt', name: 'RX 6700 XT', share: 0.120, baseCrash: 0.34, hot: false },
    { id: 'applem2',  name: 'Apple M2',   share: 0.072, baseCrash: 0.28, hot: false },
    { id: 'rx7600',   name: 'RX 7600',    share: 0.036, baseCrash: 0.34, hot: true  },
  ];

  // Key timeline markers (deploys, events, batch jobs) — factual metadata only, no causal prose spoilers
  const MARKERS = [
    { id: 'm-cfg-0',  t: 310,  kind: 'deploy', label: 'server v1.42.0',    detail: '롤아웃 완료 100% · 게임 서버 정기 업데이트 (릴리즈 #412)' },
    { id: 'm-mnt-1',  t: 663,  kind: 'batch',  label: 'eu-c 수집기 점검',   detail: 'eu-cent 메트릭 에이전트 재시작 작업 (예상 15~20분)' },
    { id: 'm-dep-2',  t: 950,  kind: 'deploy', label: 'client v1.42.1',    detail: '클라이언트 핫픽스 배포 시작 (19:05→19:40 0%→100%)' },
    { id: 'm-evt-3',  t: 1065, kind: 'event',  label: '시즌 7 오픈 이벤트', detail: '라이브 이벤트 시작 · 주말 더블 XP 활성화 (21:00 KST)' },
    { id: 'm-bat-1',  t: 1409, kind: 'batch',  label: '정산 배치 #88',      detail: 'ap-ne 리전 야간 정산 배치 작업 시작 (02:44 KST)' },
  ];

  // Historical Data Quality Anomalies baked into the 24h dataset
  const DATA_GAPS = [
    { regionIdx: 4, metrics: [7, 10], t0: 665, t1: 683, label: '수신 끊김 (18분)', reason: 'eu-cent 수집기 점검 중 텔레메트리 누락' },
  ];
  const DATA_DELAYS = [
    { regionIdx: 2, metrics: [9], t0: 1436, t1: 1440, label: '지연 +3분', reason: 'us-west 수집 버퍼 지연' },
  ];

  // Fast deterministic PRNG (xorshift32)
  function createRng(seed) {
    let s = seed | 0 || 0x1337c0de;
    return function next() {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) * 2.3283064365386963e-10);
    };
  }

  function formatTime(t, showDay) {
    const abs = BASE_DAY_START_MIN + Math.round(t);
    const day = Math.floor(abs / 1440);
    const mOfDay = ((abs % 1440) + 1440) % 1440;
    const hh = String(Math.floor(mOfDay / 60)).padStart(2, '0');
    const mm = String(mOfDay % 60).padStart(2, '0');
    if (showDay && day === 0 && t < 1245) return `${hh}:${mm}`;
    return `${hh}:${mm}`;
  }

  function formatMetricValue(metric, val, scopeCount) {
    if (!Number.isFinite(val)) return '—';
    if (metric.id === 'ccu') {
      if (val >= 1000) return `${(val / 1000).toFixed(val >= 10000 ? 1 : 2)}k`;
      return `${Math.round(val)}`;
    }
    if (metric.id === 'login_qps') {
      return `${Math.round(val)}${metric.unit}`;
    }
    return `${val.toFixed(metric.decimals)}${metric.unit}`;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function sigmoid(x) {
    return 1 / (1 + Math.exp(-x));
  }

  // Build smooth scenario curves for all 1,800 minutes so live ticks continue naturally
  function buildCurves() {
    // regionCurves[r][m] = Float32Array(T_CAP)
    const regionBase = Array.from({ length: NUM_REGIONS }, () =>
      Array.from({ length: NUM_METRICS }, () => new Float32Array(T_CAP))
    );
    const clientV1421Share = new Float32Array(T_CAP);
    const gpuCrash = Array.from({ length: GPU_COHORTS.length }, () => new Float32Array(T_CAP));
    const gpuV1420 = Array.from({ length: GPU_COHORTS.length }, () => new Float32Array(T_CAP));
    const gpuV1421 = Array.from({ length: GPU_COHORTS.length }, () => new Float32Array(T_CAP));

    const rng = createRng(20260314);

    // Precompute diurnal waves and rollout curve
    for (let t = 0; t < T_CAP; t++) {
      // Client v1.42.1 rollout starts at t=950 (19:05), ramps to 100% by t=985 (19:40)
      if (t >= 950) {
        clientV1421Share[t] = clamp((t - 950) / 35, 0, 1);
      }

      // GPU crash curves (Incident 2)
      const rollout = clientV1421Share[t];
      for (let g = 0; g < GPU_COHORTS.length; g++) {
        const coh = GPU_COHORTS[g];
        const noise = (rng() - 0.5) * 0.06;
        const baseV0 = Math.max(0.12, coh.baseCrash + noise);
        const v1 = coh.hot
          ? (t >= 950 ? coh.baseCrash + 7.55 * (0.4 + 0.6 * clamp((t - 950) / 22, 0, 1)) + (rng() - 0.5) * 0.55 : baseV0)
          : Math.max(0.12, coh.baseCrash + 0.015 * rollout + noise);
        gpuV1420[g][t] = baseV0;
        gpuV1421[g][t] = v1;
        gpuCrash[g][t] = baseV0 * (1 - rollout) + v1 * rollout;
      }
    }

    // Blended fleet client crash baseline from GPU cohorts
    const blendedCrash = new Float32Array(T_CAP);
    for (let t = 0; t < T_CAP; t++) {
      let sum = 0;
      for (let g = 0; g < GPU_COHORTS.length; g++) {
        sum += gpuCrash[g][t] * GPU_COHORTS[g].share;
      }
      blendedCrash[t] = sum;
    }

    // Compute each region × metric curve (per-server mean unit)
    for (let r = 0; r < NUM_REGIONS; r++) {
      const reg = REGIONS[r];
      const share = reg.baseShare;

      for (let t = 0; t < T_CAP; t++) {
        // Local hour diurnal traffic factor
        const utcMin = BASE_DAY_START_MIN + t - 9 * 60;
        const localHour = (((utcMin / 60) + (9 + reg.tzShift)) % 24 + 24) % 24;
        const prime = Math.exp(-Math.pow((localHour - 21.0) / 4.2, 2));
        const morning = 0.25 * Math.exp(-Math.pow((localHour - 13.0) / 3.5, 2));
        const diurnal = 0.72 + 0.42 * prime + morning + 0.025 * Math.sin(t * 0.045 + r * 1.1);

        // Incident 3 (Event spike — healthy!) at t=1065..1145 across all regions
        let evtFactor = 0;
        if (t >= 1063) {
          const rise = clamp((t - 1065) / 14, 0, 1);
          const settle = t > 1135 ? Math.exp(-(t - 1135) / 55) : 1;
          evtFactor = Math.max(0, rise * settle);
        }

        // Incident 1 (ap-ne ONLY cascade starting t=1418, after batch at t=1409)
        let dbSurge = 0;
        let mmLag = 0;
        let errLag = 0;
        let ccuDrop = 0;
        if (r === 0 && t >= 1412) {
          // Subtle warm-up from batch at t=1409, then sharp exhaustion at t=1418
          dbSurge = 0.14 * clamp((t - 1412) / 6, 0, 1) + 0.86 * sigmoid((t - 1419.2) / 1.45);
          // +2m lag to matchmaking wait & API latency
          mmLag = sigmoid((t - 1421.4) / 1.6);
          // +4m lag to matchmaking fail & 5xx errors
          errLag = sigmoid((t - 1423.4) / 1.65);
          // +6m lag to CCU drop as frustrated players leave
          ccuDrop = sigmoid((t - 1425.4) / 2.2);
          // Slight plateau oscillation if live continues past t=1440
          if (t > 1465) {
            const tail = 1 - 0.15 * Math.sin((t - 1465) * 0.08);
            dbSurge = Math.min(1, dbSurge * tail);
          }
        }

        const ccuPerSrv = Math.max(
          90,
          (METRICS[0].base * share * diurnal) * (1 + 0.66 * evtFactor) * (1 - 0.30 * ccuDrop)
        );
        const loginPerSrv = Math.max(
          0.18,
          (METRICS[11].base * share * (0.8 + 0.35 * diurnal)) * (1 + 1.28 * evtFactor) * (1 - 0.44 * errLag)
        );
        const dbUtil = clamp(
          46 + 15 * diurnal * share + 10.5 * evtFactor + 37.5 * dbSurge,
          18, 99.6
        );
        const mmWait = clamp(
          3.4 + 1.3 * diurnal + 0.6 * evtFactor + 33.0 * mmLag,
          1.2, 44.5
        );
        const mmFail = clamp(
          0.18 + 0.08 * diurnal + 0.04 * evtFactor + 18.2 * errLag,
          0.02, 23.5
        );
        const apiP95 = clamp(
          32 + 12 * diurnal + 4.5 * evtFactor + 382 * mmLag,
          14, 510
        );
        const err5xx = clamp(
          0.06 + 0.03 * diurnal + 0.015 * evtFactor + 6.7 * errLag,
          0.01, 8.8
        );
        const crash = clamp(blendedCrash[t] + 0.015 * Math.sin(t * 0.07 + r), 0.1, 2.1);
        const tickP99 = clamp(
          11.2 + 2.4 * diurnal + 0.9 * evtFactor + 4.8 * mmLag * 0.35 + 0.35 * Math.sin(t * 0.29 + r * 2),
          6.5, 33
        );
        const cpu = clamp(
          31 + 17 * diurnal * share + 10.5 * evtFactor + 14.5 * dbSurge,
          12, 97
        );
        const mem = clamp(
          52 + 5.5 * diurnal + 3.2 * evtFactor + 8.5 * dbSurge,
          28, 96
        );
        const pktLoss = clamp(
          0.04 + 0.02 * diurnal + 0.008 * evtFactor + 0.18 * errLag + 0.004 * Math.cos(t * 0.37 + r),
          0.005, 1.4
        );

        const rc = regionBase[r];
        rc[0][t] = ccuPerSrv;
        rc[1][t] = dbUtil;
        rc[2][t] = mmWait;
        rc[3][t] = mmFail;
        rc[4][t] = apiP95;
        rc[5][t] = err5xx;
        rc[6][t] = crash;
        rc[7][t] = tickP99;
        rc[8][t] = cpu;
        rc[9][t] = mem;
        rc[10][t] = pktLoss;
        rc[11][t] = loginPerSrv;
      }
    }

    return { regionBase, clientV1421Share, gpuCrash, gpuV1420, gpuV1421 };
  }

  // Create hierarchical MIP pyramid over [sum, min, max, valid] arrays (length T_CAP)
  function createPyramid(len) {
    // Levels: 0=1m, 1=4m, 2=16m, 3=64m
    const factors = [1, 4, 16, 64];
    return factors.map((f) => {
      const n = Math.ceil(len / f);
      return {
        factor: f,
        len: n,
        sum: new Float64Array(n),
        min: new Float32Array(n),
        max: new Float32Array(n),
        valid: new Uint16Array(n),
      };
    });
  }

  function buildTelemetry() {
    const tStart = performance.now();
    const rng = createRng(903017);

    // Server metadata (400 servers)
    const servers = new Array(NUM_SERVERS);
    const serverBias = new Float32Array(NUM_SERVERS * NUM_METRICS);
    const serverGain = new Float32Array(NUM_SERVERS * NUM_METRICS);

    let si = 0;
    for (let r = 0; r < NUM_REGIONS; r++) {
      const rCode = REGIONS[r].id.replace('-', '');
      for (const spec of ROLE_LAYOUT) {
        for (let k = 1; k <= spec.count; k++) {
          const hostname = `${rCode}-${spec.prefix}-${String(k).padStart(2, '0')}`;
          servers[si] = {
            idx: si,
            regionIdx: r,
            regionId: REGIONS[r].id,
            role: spec.role,
            roleLabel: spec.label,
            hostname,
          };
          for (let m = 0; m < NUM_METRICS; m++) {
            const bi = si * NUM_METRICS + m;
            // Role-sensitive gain so DB nodes scream loudest on db_conn_util, MM nodes on mm_wait, etc.
            let g = 0.90 + rng() * 0.20;
            let b = (rng() - 0.5) * 0.04;
            if (m === 1 && spec.role === 'db') g = 1.04 + rng() * 0.08;
            if (m === 1 && spec.role !== 'db') g = 0.72 + rng() * 0.16;
            if ((m === 2 || m === 3) && spec.role === 'match') g = 1.06 + rng() * 0.10;
            if ((m === 4 || m === 5) && (spec.role === 'gw' || spec.role === 'match')) g = 1.05 + rng() * 0.12;
            if (m === 7 && spec.role === 'game') g = 1.04 + rng() * 0.10;
            serverGain[bi] = g;
            serverBias[bi] = b;
          }
          si++;
        }
      }
    }

    const curves = buildCurves();

    // Actual 6.91M-point Float32 storage: 12 arrays × (400 × 1800)
    const raw = Array.from({ length: NUM_METRICS }, () => new Float32Array(NUM_SERVERS * T_CAP));

    // Per-region & global level-0 aggregates
    const regionPyr = Array.from({ length: NUM_REGIONS }, () =>
      Array.from({ length: NUM_METRICS }, () => createPyramid(T_CAP))
    );
    const globalPyr = Array.from({ length: NUM_METRICS }, () => createPyramid(T_CAP));

    // Gap lookup flags per (region, metric, t)
    const isGap = Array.from({ length: NUM_REGIONS }, () =>
      Array.from({ length: NUM_METRICS }, () => new Uint8Array(T_CAP))
    );
    for (const g of DATA_GAPS) {
      for (const m of g.metrics) {
        for (let t = g.t0; t < g.t1; t++) {
          isGap[g.regionIdx][m][t] = 1;
        }
      }
    }
    const isDelayed = Array.from({ length: NUM_REGIONS }, () =>
      Array.from({ length: NUM_METRICS }, () => new Uint8Array(T_CAP))
    );
    for (const d of DATA_DELAYS) {
      for (const m of d.metrics) {
        for (let t = d.t0; t < d.t1; t++) {
          isDelayed[d.regionIdx][m][t] = 1;
        }
      }
    }

    // Fast inline noise constants per metric (fraction of value or abs)
    const noiseScale = [0.055, 0.042, 0.085, 0.16, 0.075, 0.17, 0.14, 0.06, 0.055, 0.028, 0.18, 0.07];
    const mMax = METRICS.map((x) => x.max);
    const mIsSum = METRICS.map((x) => x.agg === 'sum');

    // Fill initial 24 hours (T_INIT = 1440) -> 6,912,000 exact data points!
    function populateMinuteRange(tFrom, tTo) {
      // Inline xorshift32 state for maximum speed
      let xs = (0x9e3779b9 ^ (tFrom * 2654435761)) | 0 || 1;
      for (let m = 0; m < NUM_METRICS; m++) {
        const arr = raw[m];
        const mx = mMax[m];
        const ns = noiseScale[m];
        const isSum = mIsSum[m];
        const gp0 = globalPyr[m][0];

        for (let t = tFrom; t < tTo; t++) {
          let gSum = 0;
          let gMin = 1e9;
          let gMax = -1e9;
          let gValid = 0;

          for (let r = 0; r < NUM_REGIONS; r++) {
            const rp0 = regionPyr[r][m][0];
            if (isGap[r][m][t]) {
              rp0.sum[t] = 0;
              rp0.min[t] = NaN;
              rp0.max[t] = NaN;
              rp0.valid[t] = 0;
              const sStart = r * SERVERS_PER_REGION;
              for (let k = 0; k < SERVERS_PER_REGION; k++) {
                arr[(sStart + k) * T_CAP + t] = NaN;
              }
              continue;
            }

            const baseVal = curves.regionBase[r][m][t];
            const sStart = r * SERVERS_PER_REGION;
            let rSum = 0;
            let rMin = 1e9;
            let rMax = -1e9;

            for (let k = 0; k < SERVERS_PER_REGION; k++) {
              const s = sStart + k;
              const bi = s * NUM_METRICS + m;
              // Fast xorshift32 -> [-0.5, 0.5]
              xs ^= xs << 13;
              xs ^= xs >>> 17;
              xs ^= xs << 5;
              const n = ((xs >>> 0) * 2.3283064365386963e-10) - 0.5;
              let v = baseVal * serverGain[bi] * (1 + n * ns) + serverBias[bi] * baseVal;
              if (v < 0) v = 0;
              else if (v > mx && !isSum) v = mx;
              arr[s * T_CAP + t] = v;
              rSum += v;
              if (v < rMin) rMin = v;
              if (v > rMax) rMax = v;
            }

            rp0.sum[t] = rSum;
            rp0.min[t] = rMin;
            rp0.max[t] = rMax;
            rp0.valid[t] = SERVERS_PER_REGION;

            if (isSum) {
              gSum += rSum;
              if (rMin < gMin) gMin = rMin;
              if (rMax > gMax) gMax = rMax;
            } else {
              gSum += rSum;
              if (rMin < gMin) gMin = rMin;
              if (rMax > gMax) gMax = rMax;
            }
            gValid += SERVERS_PER_REGION;
          }

          gp0.sum[t] = gSum;
          gp0.min[t] = gValid > 0 ? gMin : NaN;
          gp0.max[t] = gValid > 0 ? gMax : NaN;
          gp0.valid[t] = gValid;
        }
      }
    }

    // Update MIP pyramid levels 1..3 for minute range [tFrom, tTo)
    function updatePyramids(tFrom, tTo) {
      function rollup(pyr) {
        for (let lv = 1; lv < pyr.length; lv++) {
          const prev = pyr[lv - 1];
          const cur = pyr[lv];
          const start = Math.floor(tFrom / cur.factor);
          const end = Math.min(cur.len, Math.ceil(tTo / cur.factor));
          const step = cur.factor / prev.factor;
          for (let i = start; i < end; i++) {
            const p0 = i * step;
            const p1 = Math.min(prev.len, p0 + step);
            let sum = 0;
            let min = 1e9;
            let max = -1e9;
            let valid = 0;
            for (let p = p0; p < p1; p++) {
              if (prev.valid[p] > 0) {
                sum += prev.sum[p];
                valid += prev.valid[p];
                if (prev.min[p] < min) min = prev.min[p];
                if (prev.max[p] > max) max = prev.max[p];
              }
            }
            cur.sum[i] = sum;
            cur.valid[i] = valid;
            cur.min[i] = valid > 0 ? min : NaN;
            cur.max[i] = valid > 0 ? max : NaN;
          }
        }
      }

      for (let m = 0; m < NUM_METRICS; m++) {
        rollup(globalPyr[m]);
        for (let r = 0; r < NUM_REGIONS; r++) {
          rollup(regionPyr[r][m]);
        }
      }
    }

    populateMinuteRange(0, T_INIT);
    updatePyramids(0, T_INIT);

    // Pre-build deterministic raw alerts & grouped incidents (same root cause collapsed into 1 group!)
    const rawAlerts = [];
    // Incident 1 (14 raw alerts in ap-ne collapsed into INC-301)
    const inc1Hosts = [
      ['apne-db-01', 'db_conn_util', '98.8%', 1419, 'crit'],
      ['apne-db-02', 'db_conn_util', '97.9%', 1419, 'crit'],
      ['apne-db-03', 'db_conn_util', '98.4%', 1419, 'crit'],
      ['apne-db-04', 'db_conn_util', '97.2%', 1420, 'crit'],
      ['apne-db-07', 'db_conn_util', '96.5%', 1420, 'crit'],
      ['apne-db-11', 'db_conn_util', '96.9%', 1420, 'crit'],
      ['apne-mm-01', 'mm_wait_p95',  '34.2s', 1421, 'crit'],
      ['apne-mm-02', 'mm_wait_p95',  '36.8s', 1421, 'crit'],
      ['apne-mm-05', 'mm_wait_p95',  '31.5s', 1422, 'crit'],
      ['apne-mm-01', 'mm_fail_rate', '17.4%', 1423, 'crit'],
      ['apne-mm-03', 'mm_fail_rate', '16.1%', 1423, 'crit'],
      ['apne-gw-01', 'api_p95_ms',   '412ms', 1422, 'warn'],
      ['apne-gw-02', 'error_5xx_rate','6.8%', 1424, 'crit'],
      ['apne-gw-04', 'login_qps',    '-42%',  1425, 'warn'],
    ];
    inc1Hosts.forEach(([host, metric, val, t, sev], i) => {
      rawAlerts.push({ id: `AL-10${i}`, groupId: 'INC-301', host, regionId: 'ap-ne', metric, val, t, sev });
    });

    // Incident 2 (3 raw alerts grouped into INC-302 — segment variance anomaly, NO GPU/patch spoiler!)
    [
      ['global', 'client_crash_rate', '편차 23.2×', 958, 'warn'],
      ['ap-ne',  'client_crash_rate', '상위 코호트 7.8%', 960, 'warn'],
      ['us-east','client_crash_rate', '상위 코호트 7.6%', 962, 'warn'],
    ].forEach(([host, metric, val, t, sev], i) => {
      rawAlerts.push({ id: `AL-20${i}`, groupId: 'INC-302', host, regionId: host === 'global' ? 'all' : host, metric, val, t, sev });
    });

    // Incident 3 (6 static threshold alerts grouped into INC-303 — NO false-positive spoiler!)
    [
      ['ap-ne',   'ccu',       '45.2k', 1072, 'warn'],
      ['ap-se',   'ccu',       '37.8k', 1073, 'warn'],
      ['us-west', 'ccu',       '36.1k', 1074, 'warn'],
      ['us-east', 'ccu',       '40.4k', 1073, 'warn'],
      ['eu-cent', 'ccu',       '36.7k', 1075, 'warn'],
      ['global',  'login_qps', '512/s', 1072, 'warn'],
    ].forEach(([host, metric, val, t, sev], i) => {
      rawAlerts.push({ id: `AL-30${i}`, groupId: 'INC-303', host, regionId: host === 'global' ? 'all' : host, metric, val, t, sev });
    });

    // Incident Groups (FACTUAL titles only — never reveal root cause in prose!)
    const incidents = [
      {
        id: 'INC-301',
        title: 'ap-ne · 지표 동시 이탈 (14건 묶음)',
        level: 'crit',
        regionId: 'ap-ne',
        tStart: 1418,
        tBrush0: 1412,
        tBrush1: 1430,
        focusMetric: 'db_conn_util',
        view0: 1400,
        view1: 1436,
        status: 'open', // open | ack | muted | fp | resolved
        groupRule: '리전 ap-ne · 7분 이내 연쇄 발생',
        memberCount: inc1Hosts.length,
        relatedAction: { label: '정산 배치 #88 일시정지', scope: 'ap-ne · 정산 배치 #88 (16개 DB 노드 연동)', desc: '배치 작업을 안전하게 일시정지하고 커넥션 유입을 차단합니다.', token: 'AP-NE' },
      },
      {
        id: 'INC-302',
        title: 'global · client_crash_rate 편차 (3건 묶음)',
        level: 'div',
        regionId: 'all',
        tStart: 950,
        tBrush0: 948,
        tBrush1: 995,
        focusMetric: 'client_crash_rate',
        view0: 938,
        view1: 1005,
        status: 'open',
        groupRule: 'client_crash_rate 세그먼트 분산 초과',
        memberCount: 3,
        relatedAction: { label: 'client v1.42.1 롤백 요청', scope: '전 리전 · 클라이언트 v1.42.1 배포 건', desc: '신규 클라이언트 버전을 이전 안정 버전(v1.42.0)으로 되돌리는 요청을 생성합니다.', token: '1.42.1' },
      },
      {
        id: 'INC-303',
        title: 'global · ccu / login 임계 초과 (6건 묶음)',
        level: 'warn',
        regionId: 'all',
        tStart: 1065,
        tBrush0: 1060,
        tBrush1: 1105,
        focusMetric: 'ccu',
        view0: 1050,
        view1: 1120,
        status: 'open',
        groupRule: '전 리전 동시 정적 임계 초과',
        memberCount: 6,
        relatedAction: { label: '임계 알람 15분 음소거', scope: '전 리전 · ccu / login_qps 정적 임계 규칙', desc: '15분 동안 동일 정적 임계 알람의 호출을 일시 음소거합니다.', token: 'MUTE' },
      },
    ];

    const genMs = Math.round(performance.now() - tStart);

    const store = {
      T_INIT,
      T_CAP,
      tLen: T_INIT,
      genMs,
      totalPoints: NUM_SERVERS * NUM_METRICS * T_INIT,
      REGIONS,
      ROLE_LAYOUT,
      METRICS,
      GPU_COHORTS,
      MARKERS,
      DATA_GAPS,
      DATA_DELAYS,
      servers,
      raw,
      regionPyr,
      globalPyr,
      isGap,
      isDelayed,
      curves,
      rawAlerts,
      incidents,
      formatTime,
      formatMetricValue,
      // Append 1 live minute across all 400 servers × 12 metrics (4,800 points)
      tickLive(simulatedOffline) {
        if (store.tLen >= T_CAP) return false;
        const t = store.tLen;
        if (simulatedOffline) {
          // Record NaN gap explicitly — never fake flatline!
          for (let m = 0; m < NUM_METRICS; m++) {
            const arr = raw[m];
            const gp0 = globalPyr[m][0];
            gp0.sum[t] = 0;
            gp0.min[t] = NaN;
            gp0.max[t] = NaN;
            gp0.valid[t] = 0;
            for (let r = 0; r < NUM_REGIONS; r++) {
              const rp0 = regionPyr[r][m][0];
              rp0.sum[t] = 0;
              rp0.min[t] = NaN;
              rp0.max[t] = NaN;
              rp0.valid[t] = 0;
              isGap[r][m][t] = 1;
              const sStart = r * SERVERS_PER_REGION;
              for (let k = 0; k < SERVERS_PER_REGION; k++) {
                arr[(sStart + k) * T_CAP + t] = NaN;
              }
            }
          }
        } else {
          populateMinuteRange(t, t + 1);
        }
        updatePyramids(t, t + 1);
        store.tLen = t + 1;
        store.totalPoints = NUM_SERVERS * NUM_METRICS * store.tLen;
        return true;
      },
      // Fast getter returning { val, min, max, valid, gap, delayed } for a region or all at level 0
      getMetricSeries(metricIdx, regionIdx, t0, t1) {
        const len = Math.max(0, t1 - t0);
        const out = new Float32Array(len);
        const metric = METRICS[metricIdx];
        const pyr0 = regionIdx < 0 ? globalPyr[metricIdx][0] : regionPyr[regionIdx][metricIdx][0];
        const isSum = metric.agg === 'sum';
        for (let i = 0; i < len; i++) {
          const t = t0 + i;
          if (t < 0 || t >= store.tLen || pyr0.valid[t] === 0) {
            out[i] = NaN;
          } else {
            out[i] = isSum ? pyr0.sum[t] : pyr0.sum[t] / pyr0.valid[t];
          }
        }
        return out;
      },
      getLatestValue(metricIdx, regionIdx) {
        const t = store.tLen - 1;
        for (let k = t; k >= Math.max(0, t - 20); k--) {
          const pyr0 = regionIdx < 0 ? globalPyr[metricIdx][0] : regionPyr[regionIdx][metricIdx][0];
          if (pyr0.valid[k] > 0) {
            return METRICS[metricIdx].agg === 'sum' ? pyr0.sum[k] : pyr0.sum[k] / pyr0.valid[k];
          }
        }
        return NaN;
      },
      getServerValue(serverIdx, metricIdx, t) {
        if (t < 0 || t >= store.tLen) return NaN;
        return raw[metricIdx][serverIdx * T_CAP + t];
      },
      getRegionIdToIndex(regionId) {
        if (!regionId || regionId === 'all') return -1;
        return REGIONS.findIndex((x) => x.id === regionId);
      },
      getThreshold(metricIdx, regionIdx, kind) {
        const m = METRICS[metricIdx];
        const base = kind === 'crit' ? m.crit : m.warn;
        if (m.agg === 'sum' && regionIdx >= 0) {
          return base / NUM_REGIONS;
        }
        return base;
      },
    };

    return store;
  }

  global.LiveOpsData = {
    buildTelemetry,
    formatTime,
    formatMetricValue,
    METRICS,
    REGIONS,
    GPU_COHORTS,
    NUM_REGIONS,
    NUM_SERVERS,
    SERVERS_PER_REGION,
    NUM_METRICS,
    T_INIT,
    T_CAP,
  };
})(window);
