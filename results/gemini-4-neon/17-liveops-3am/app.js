/* 3AM LiveOps Control Room — Bundled from src/ (2026-12-24T02:09:55.565Z) */

/* === config.js === */
// Core domain configuration: 5 regions, 400 servers, 12 metrics, 8 GPU cohorts, markers, scenarios
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});

  // Timeline parameters:
  // CAPACITY = 2048 ticks (1-minute resolution)
  // Base epoch: tick 0 = 2026-12-22 19:00 KST (UTC+9 treated as local display clock)
  // Tick 480  = 2026-12-23 03:00
  // Tick 1500 = 2026-12-23 20:00 (Incident 3: Winter Raid Event starts)
  // Tick 1770 = 2026-12-24 00:30 (Incident 2: Client Patch v1.42.1 deploys)
  // Tick 1822 = 2026-12-24 01:22 (EU-FRANKFURT collector gap 10m: 1822..1831)
  // Tick 1904 = 2026-12-24 02:44 (Incident 1: KR-SEOUL DB pool exhaustion starts)
  // Tick 1920 = 2026-12-24 03:00 (Default 3AM wake-up timestamp)
  const TIMELINE = {
    CAPACITY: 2048,
    WINDOW_MINUTES: 1440, // 24 hours visible history
    INITIAL_PREGEN: 1921, // ticks 0..1920 pre-generated on startup
    EPOCH_UTC_MS: Date.UTC(2026, 11, 22, 19, 0, 0), // formatted directly in UTC as KST wall-clock
    TICK_MS: 60000,
    LIVE_INTERVAL_MS: 2500, // 1 simulated minute every 2.5s in live mode
  };

  const REGIONS = [
    { id: 'KR-SEOUL', code: 'kr', label: '서울', short: 'KR', az: 'ap-northeast-2', tzOffsetHrs: 0, baseWeight: 1.18 },
    { id: 'JP-TOKYO', code: 'jp', label: '도쿄', short: 'JP', az: 'ap-northeast-1', tzOffsetHrs: 0, baseWeight: 1.02 },
    { id: 'SG-SINGAPORE', code: 'sg', label: '싱가포르', short: 'SG', az: 'ap-southeast-1', tzOffsetHrs: -1, baseWeight: 0.90 },
    { id: 'US-WEST', code: 'us', label: '오레곤', short: 'US', az: 'us-west-2', tzOffsetHrs: -17, baseWeight: 1.05 },
    { id: 'EU-FRANKFURT', code: 'eu', label: '프랑크푸르트', short: 'EU', az: 'eu-central-1', tzOffsetHrs: -8, baseWeight: 0.95 },
  ];

  // 80 servers per region (400 total): 16 cols x 5 rows layout
  // Rows 0-2: 48 game servers
  // Row 3:    16 match servers
  // Row 4:    8 dbpx servers (cols 0-7) + 8 gw servers (cols 8-15)
  const SERVERS_PER_REGION = 80;
  const TOTAL_SERVERS = REGIONS.length * SERVERS_PER_REGION; // 400

  const SERVER_ROLES = [
    { id: 'game', label: 'GAME', name: '게임 월드', count: 48, startOffset: 0 },
    { id: 'match', label: 'MATCH', name: '매치메이킹', count: 16, startOffset: 48 },
    { id: 'dbpx', label: 'DB-PX', name: 'DB 프록시', count: 8, startOffset: 64 },
    { id: 'gw', label: 'GW', name: '게이트웨이', count: 8, startOffset: 72 },
  ];

  function buildServers() {
    const list = [];
    let gid = 0;
    for (let r = 0; r < REGIONS.length; r++) {
      const reg = REGIONS[r];
      let localIdx = 0;
      for (let ri = 0; ri < SERVER_ROLES.length; ri++) {
        const role = SERVER_ROLES[ri];
        for (let k = 0; k < role.count; k++) {
          const num = String(k + 1).padStart(2, '0');
          list.push({
            index: gid,
            localIndex: localIdx,
            row: Math.floor(localIdx / 16),
            col: localIdx % 16,
            id: `${reg.code}-${role.id}-${num}`,
            regionIndex: r,
            regionId: reg.id,
            role: role.id,
            roleLabel: role.label,
            roleName: role.name,
            shard: `s${(k % 4) + 1}`,
          });
          gid++;
          localIdx++;
        }
      }
    }
    return list;
  }

  const SERVERS = buildServers();

  // 12 live-ops metrics
  // agg: 'sum' for ccu/db_queue when aggregating global/region, 'mean' or 'p95' otherwise
  // dir: 'high' (bad when high), 'low' (bad when low), 'load' (volume/throughput)
  const METRICS = [
    {
      id: 'match_p99',
      index: 0,
      name: '매치메이킹 지연 p99',
      short: '매치 p99',
      unit: 'ms',
      agg: 'p95',
      dir: 'high',
      base: 42,
      minVal: 8,
      maxVal: 3200,
      warn: 160,
      crit: 450,
      minSigma: 6,
      category: 'sli',
      fmt: (v) => (v >= 1000 ? (v / 1000).toFixed(2) + 's' : Math.round(v) + 'ms'),
    },
    {
      id: 'db_conn_pct',
      index: 1,
      name: 'DB 커넥션 풀 사용률',
      short: 'DB 풀',
      unit: '%',
      agg: 'p95',
      dir: 'high',
      base: 44,
      minVal: 5,
      maxVal: 100,
      warn: 82,
      crit: 94,
      minSigma: 3.5,
      category: 'saturation',
      fmt: (v) => v.toFixed(1) + '%',
    },
    {
      id: 'ccu',
      index: 2,
      name: '동시접속자 (CCU)',
      short: 'CCU',
      unit: '명',
      agg: 'sum',
      dir: 'load',
      base: 310, // per server -> ~24,800 per region, ~124,000 global
      minVal: 0,
      maxVal: 1200,
      warn: 999999,
      crit: 999999,
      minSigma: 12,
      category: 'traffic',
      fmt: (v) => {
        if (v >= 100000) return (v / 1000).toFixed(1) + 'k';
        if (v >= 10000) return (v / 1000).toFixed(2) + 'k';
        return Math.round(v).toLocaleString('ko-KR');
      },
    },
    {
      id: 'db_queue',
      index: 3,
      name: 'DB 쿼리 대기열',
      short: 'DB 대기열',
      unit: 'req',
      agg: 'p95',
      dir: 'high',
      base: 6,
      minVal: 0,
      maxVal: 900,
      warn: 75,
      crit: 200,
      minSigma: 3.5,
      category: 'saturation',
      fmt: (v) => Math.round(v) + ' req',
    },
    {
      id: 'match_success',
      index: 4,
      name: '매치 성사율',
      short: '매치 성사',
      unit: '%',
      agg: 'mean',
      dir: 'low',
      base: 99.5,
      minVal: 40,
      maxVal: 100,
      warn: 96.5,
      crit: 90.0,
      minSigma: 0.35,
      category: 'sli',
      fmt: (v) => v.toFixed(1) + '%',
    },
    {
      id: 'client_crash',
      index: 5,
      name: '클라이언트 크래시율',
      short: '크래시율',
      unit: '%',
      agg: 'mean',
      dir: 'high',
      base: 0.18,
      minVal: 0,
      maxVal: 18,
      warn: 1.2,
      crit: 3.0,
      minSigma: 0.04,
      category: 'client',
      fmt: (v) => v.toFixed(2) + '%',
    },
    {
      id: 'err_5xx',
      index: 6,
      name: 'API 5xx 에러율',
      short: '5xx 에러',
      unit: '%',
      agg: 'mean',
      dir: 'high',
      base: 0.04,
      minVal: 0,
      maxVal: 15,
      warn: 0.7,
      crit: 2.0,
      minSigma: 0.03,
      category: 'sli',
      fmt: (v) => v.toFixed(2) + '%',
    },
    {
      id: 'tick_p99',
      index: 7,
      name: '게임 틱 처리 p99',
      short: '틱 p99',
      unit: 'ms',
      agg: 'p95',
      dir: 'high',
      base: 14.2,
      minVal: 4,
      maxVal: 60,
      warn: 24,
      crit: 32,
      minSigma: 1.2,
      category: 'sli',
      fmt: (v) => v.toFixed(1) + 'ms',
    },
    {
      id: 'cpu_pct',
      index: 8,
      name: 'CPU 사용률',
      short: 'CPU',
      unit: '%',
      agg: 'mean',
      dir: 'high',
      base: 38,
      minVal: 5,
      maxVal: 100,
      warn: 82,
      crit: 92,
      minSigma: 3,
      category: 'resource',
      fmt: (v) => v.toFixed(1) + '%',
    },
    {
      id: 'mem_pct',
      index: 9,
      name: '메모리 사용률',
      short: '메모리',
      unit: '%',
      agg: 'mean',
      dir: 'high',
      base: 55,
      minVal: 10,
      maxVal: 100,
      warn: 85,
      crit: 94,
      minSigma: 2,
      category: 'resource',
      fmt: (v) => v.toFixed(1) + '%',
    },
    {
      id: 'net_mbps',
      index: 10,
      name: '네트워크 대역폭',
      short: '네트워크',
      unit: 'Mbps',
      agg: 'mean',
      dir: 'load',
      base: 210,
      minVal: 10,
      maxVal: 1200,
      warn: 760,
      crit: 920,
      minSigma: 14,
      category: 'traffic',
      fmt: (v) => Math.round(v) + ' Mbps',
    },
    {
      id: 'pkt_loss',
      index: 11,
      name: '패킷 손실률',
      short: '패킷 손실',
      unit: '%',
      agg: 'mean',
      dir: 'high',
      base: 0.08,
      minVal: 0,
      maxVal: 12,
      warn: 1.0,
      crit: 2.5,
      minSigma: 0.04,
      category: 'sli',
      fmt: (v) => v.toFixed(2) + '%',
    },
  ];

  const METRIC_BY_ID = {};
  METRICS.forEach((m) => {
    METRIC_BY_ID[m.id] = m;
  });

  // 8 GPU cohorts x 2 client versions for Client Crash Matrix
  const GPU_COHORTS = [
    { id: 'rtx4060', name: 'NVIDIA RTX 4060', vendor: 'NVIDIA', share: 0.245 },
    { id: 'rtx3060', name: 'NVIDIA RTX 3060', vendor: 'NVIDIA', share: 0.210 },
    { id: 'rtx4070', name: 'NVIDIA RTX 4070', vendor: 'NVIDIA', share: 0.165 },
    { id: 'gtx1660s', name: 'NVIDIA GTX 1660 Super', vendor: 'NVIDIA', share: 0.120 },
    { id: 'rx6700xt', name: 'AMD RX 6700 XT', vendor: 'AMD', share: 0.095 },
    { id: 'rtx4080', name: 'NVIDIA RTX 4080', vendor: 'NVIDIA', share: 0.064 },
    { id: 'arc750', name: 'Intel Arc A750', vendor: 'Intel', share: 0.055 },
    { id: 'rx7800xt', name: 'AMD RX 7800 XT', vendor: 'AMD', share: 0.046 }, // affected in v1.42.1
  ];

  const CLIENT_VERSIONS = [
    { id: 'v1.42.0', label: 'v1.42.0 (이전)' },
    { id: 'v1.42.1', label: 'v1.42.1 (신규)' },
  ];

  // Factual timeline markers (Deploys & Scheduled Events — never spoiling conclusions!)
  const MARKERS = [
    {
      id: 'ev-daily-reset',
      type: 'event',
      tick: 840, // 2026-12-23 09:00
      endTick: 870,
      title: '일일 퀘스트 초기화',
      scope: 'ALL',
      detail: '정기 스케줄 · 글로벌 동시 초기화',
    },
    {
      id: 'dep-billing',
      type: 'deploy',
      tick: 1160, // 2026-12-23 14:20
      title: 'billing-api v2.14.0',
      scope: 'ALL',
      detail: '결제 서비스 무중단 롤링 배포 · 변경 파일 4건',
    },
    {
      id: 'ev-winter-raid',
      type: 'event',
      tick: 1500, // 2026-12-23 20:00
      endTick: 1650, // 22:30
      title: '이벤트: 겨울 레이드 시즌 오픈',
      scope: 'ALL',
      detail: '예정 라이브 이벤트 · 전 리전 동시 개방 (20:00~22:30)',
    },
    {
      id: 'dep-anticheat',
      type: 'deploy',
      tick: 1635, // 2026-12-23 22:15
      title: 'anti-cheat rules #892',
      scope: 'ALL',
      detail: '보안 룰셋 핫리로드 · 재시작 없음',
    },
    {
      id: 'ev-rank-cutoff',
      type: 'event',
      tick: 1740, // 2026-12-24 00:00
      endTick: 1755,
      title: '주간 랭킹 집계',
      scope: 'ALL',
      detail: '정기 랭킹 스냅샷 실행',
    },
    {
      id: 'dep-client-1421',
      type: 'deploy',
      tick: 1770, // 2026-12-24 00:30
      title: '클라이언트 패치 v1.42.1',
      scope: 'ALL',
      detail: '렌더러 셰이더 캐시 업데이트 · 전 리전 점진 배포',
    },
    {
      id: 'dep-client-1421-hf',
      type: 'deploy',
      tick: 1855, // 2026-12-24 01:55
      title: '클라이언트 핫픽스 v1.42.1-hf1',
      scope: 'ALL',
      detail: '렌더러 폴백 경로 패치 배포 (전 리전 점진 적용)',
    },
  ];

  // Telemetry gap definitions (baked into underlying Float32Arrays as NaN)
  const TELEMETRY_GAPS = [
    {
      id: 'gap-sg-gw',
      regionIndex: 2, // SG-SINGAPORE
      roles: ['gw'],
      startTick: 1270, // 16:10
      endTick: 1278,   // 16:18 (9 min)
      label: 'SG 게이트웨이 수집기 응답 없음 (9분)',
    },
    {
      id: 'gap-eu-all',
      regionIndex: 4, // EU-FRANKFURT
      roles: null, // all 80 servers
      startTick: 1822, // 01:22
      endTick: 1831,   // 01:31 (10 min)
      label: 'EU-FRANKFURT 메트릭 수집 끊김 (10분)',
    },
  ];

  // Scenario presets (each starts right after its incident begins, with full 1440m 24h history behind it!)
  const SCENARIOS = {
    default: {
      id: 'default',
      label: '전체 (03:00)',
      nowTick: 1920,
      viewSpan: 90,
      region: 'ALL',
      metrics: ['match_p99'],
      viewMode: 'timeline',
    },
    '1': {
      id: '1',
      label: '시나리오 1',
      nowTick: 1914, // 02:54 (10m after DB pool onset at 02:44, 4m after CCU drop starts)
      viewSpan: 60,
      region: 'ALL',
      metrics: ['match_p99'],
      viewMode: 'timeline',
    },
    '2': {
      id: '2',
      label: '시나리오 2',
      nowTick: 1790, // 00:50 (20m after client patch v1.42.1 at 00:30)
      viewSpan: 90,
      region: 'ALL',
      metrics: ['client_crash'],
      viewMode: 'timeline',
    },
    '3': {
      id: '3',
      label: '시나리오 3',
      nowTick: 1514, // 20:14 (14m after Winter Raid event starts at 20:00)
      viewSpan: 60,
      region: 'ALL',
      metrics: ['ccu'],
      viewMode: 'timeline',
    },
  };

  function tickToDate(tick) {
    return new Date(TIMELINE.EPOCH_UTC_MS + tick * TIMELINE.TICK_MS);
  }

  function formatTickHM(tick) {
    const d = tickToDate(tick);
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function formatTickFull(tick) {
    const d = tickToDate(tick);
    const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    const da = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${mo}-${da} ${hh}:${mm}`;
  }

  LiveOps.CONFIG = {
    TIMELINE,
    REGIONS,
    SERVERS_PER_REGION,
    TOTAL_SERVERS,
    SERVER_ROLES,
    SERVERS,
    METRICS,
    METRIC_BY_ID,
    GPU_COHORTS,
    CLIENT_VERSIONS,
    MARKERS,
    TELEMETRY_GAPS,
    SCENARIOS,
    tickToDate,
    formatTickHM,
    formatTickFull,
  };
})(window);


/* === prng.js === */
// Deterministic PRNG (mulberry32) and fast precomputed Gaussian-like noise LUT
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 65,536 precomputed standard-normal-ish samples (sum of 3 uniforms, zero-mean, std ~1)
  const LUT_SIZE = 65536;
  const LUT_MASK = LUT_SIZE - 1;
  const NOISE_LUT = new Float32Array(LUT_SIZE);

  (function initLUT() {
    const rng = mulberry32(0x3a401105);
    for (let i = 0; i < LUT_SIZE; i++) {
      // Bates/Irwin-Hall approximation to N(0, 1)
      const g = (rng() + rng() + rng() - 1.5) * 2.0;
      NOISE_LUT[i] = g;
    }
  })();

  // Smooth deterministic drift wave
  function smoothWave(t, period, phase) {
    return Math.sin(((t + phase) / period) * Math.PI * 2);
  }

  LiveOps.PRNG = {
    mulberry32,
    NOISE_LUT,
    LUT_MASK,
    smoothWave,
  };
})(window);


/* === dataEngine.js === */
// High-performance 6.912M+ point seeded telemetry engine (Float32Array)
// Stores 400 servers x 12 metrics x up to 2048 ticks (~39 MB),
// precomputes regional & global rollups (mean/p95/min/max/validCount),
// GPU x Client Version cohort telemetry, and supports real-time streaming + stale/gap states.
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;
  const { mulberry32, NOISE_LUT, LUT_MASK } = LiveOps.PRNG;

  const CAP = CFG.TIMELINE.CAPACITY; // 2048
  const NUM_METRICS = CFG.METRICS.length; // 12
  const NUM_REGIONS = CFG.REGIONS.length; // 5
  const NUM_SERVERS = CFG.TOTAL_SERVERS; // 400
  const SRV_PER_REG = CFG.SERVERS_PER_REGION; // 80
  const NUM_GPUS = CFG.GPU_COHORTS.length; // 8

  class DataEngine {
    constructor() {
      const tStart = performance.now();

      // Raw server-level telemetry: raw[m] = Float32Array(NUM_SERVERS * CAP)
      // Layout: metric -> serverIndex * CAP + tick (contiguous per server for ultra-fast time slicing)
      this.raw = new Array(NUM_METRICS);
      for (let m = 0; m < NUM_METRICS; m++) {
        this.raw[m] = new Float32Array(NUM_SERVERS * CAP);
        this.raw[m].fill(NaN);
      }

      // Region rollups: regMean/regP95/regMin/regMax/regSum/regValid[m * NUM_REGIONS + r] = Float32Array(CAP)
      const regSlots = NUM_METRICS * NUM_REGIONS;
      this.regMean = new Array(regSlots);
      this.regP95 = new Array(regSlots);
      this.regMin = new Array(regSlots);
      this.regMax = new Array(regSlots);
      this.regSum = new Array(regSlots);
      this.regValid = new Array(regSlots); // fraction of valid servers (0..1)
      for (let i = 0; i < regSlots; i++) {
        this.regMean[i] = new Float32Array(CAP).fill(NaN);
        this.regP95[i] = new Float32Array(CAP).fill(NaN);
        this.regMin[i] = new Float32Array(CAP).fill(NaN);
        this.regMax[i] = new Float32Array(CAP).fill(NaN);
        this.regSum[i] = new Float32Array(CAP).fill(NaN);
        this.regValid[i] = new Float32Array(CAP);
      }

      // Global rollups: globMean/globP95/globMin/globMax/globSum/globValid[m] = Float32Array(CAP)
      this.globMean = new Array(NUM_METRICS);
      this.globP95 = new Array(NUM_METRICS);
      this.globMin = new Array(NUM_METRICS);
      this.globMax = new Array(NUM_METRICS);
      this.globSum = new Array(NUM_METRICS);
      this.globValid = new Array(NUM_METRICS);
      for (let m = 0; m < NUM_METRICS; m++) {
        this.globMean[m] = new Float32Array(CAP).fill(NaN);
        this.globP95[m] = new Float32Array(CAP).fill(NaN);
        this.globMin[m] = new Float32Array(CAP).fill(NaN);
        this.globMax[m] = new Float32Array(CAP).fill(NaN);
        this.globSum[m] = new Float32Array(CAP).fill(NaN);
        this.globValid[m] = new Float32Array(CAP);
      }

      // GPU Cohort telemetry:
      // cohortCrash[verIdx * NUM_GPUS + gpuIdx] = Float32Array(CAP)
      // cohortShare[verIdx] = Float32Array(CAP) (overall v1.42.0 vs v1.42.1 adoption share)
      // cohortSkew = Float32Array(CAP) (max cohort crash / median cohort crash)
      this.cohortCrash = new Array(2 * NUM_GPUS);
      for (let i = 0; i < 2 * NUM_GPUS; i++) {
        this.cohortCrash[i] = new Float32Array(CAP).fill(NaN);
      }
      this.cohortVersionShare = [new Float32Array(CAP), new Float32Array(CAP)];
      this.cohortSkew = new Float32Array(CAP);

      // Per-server deterministic static profile (bias & noise phase)
      this.srvScale = new Float32Array(NUM_SERVERS * NUM_METRICS);
      this.srvPhase = new Int32Array(NUM_SERVERS * NUM_METRICS);
      this._initServerProfiles();

      // Pre-generate gap lookup mask: gapMask[serverIdx * CAP + tick] is fast to check via compact list
      this.generatedUpTo = -1;
      this._scratchSort = new Float32Array(SRV_PER_REG);
      this._scratchGlob = new Float32Array(NUM_SERVERS);

      // Pre-generate ticks 0 .. INITIAL_PREGEN - 1 (1,921 ticks -> >9.2M floats total, 6.912M per 24h window)
      this.generateRange(0, CFG.TIMELINE.INITIAL_PREGEN - 1);

      this.initTimeMs = performance.now() - tStart;
      this.totalWindowPoints = NUM_SERVERS * NUM_METRICS * CFG.TIMELINE.WINDOW_MINUTES; // 6,912,000
    }

    _initServerProfiles() {
      const rng = mulberry32(0x17030001);
      for (let s = 0; s < NUM_SERVERS; s++) {
        const srv = CFG.SERVERS[s];
        const roleMult =
          srv.role === 'game' ? 1.0 : srv.role === 'match' ? 0.92 : srv.role === 'dbpx' ? 1.08 : 0.85;
        for (let m = 0; m < NUM_METRICS; m++) {
          const idx = s * NUM_METRICS + m;
          // Tight realistic server-to-server variance (+/- 6%)
          this.srvScale[idx] = (0.94 + rng() * 0.12) * (m === 2 ? (srv.role === 'game' ? 1.48 : 0.28) : roleMult);
          this.srvPhase[idx] = Math.floor(rng() * 65536);
        }
      }
    }

    _isServerInGap(srv, tick) {
      for (let g = 0; g < CFG.TELEMETRY_GAPS.length; g++) {
        const gap = CFG.TELEMETRY_GAPS[g];
        if (tick >= gap.startTick && tick <= gap.endTick && srv.regionIndex === gap.regionIndex) {
          if (!gap.roles || gap.roles.indexOf(srv.role) !== -1) {
            return true;
          }
        }
      }
      return false;
    }

    // Compute exact deterministic telemetry for tick range [fromTick, toTick]
    generateRange(fromTick, toTick) {
      const start = Math.max(0, fromTick);
      const end = Math.min(CAP - 1, toTick);
      if (end < start) return;

      // Step 1: Generate GPU x Patch Cohort telemetry for each tick
      for (let t = start; t <= end; t++) {
        // Patch v1.42.1 deploys at tick 1770 (00:30)
        let v1421Share = 0;
        if (t >= 1770) {
          const dt = t - 1770;
          // Logistic-ish rolling adoption: 0% at 00:30 -> ~45% at 00:50 -> ~80% at 01:30 -> ~93% at 03:00
          v1421Share = 0.94 * (1 - Math.exp(-dt / 32));
        }
        this.cohortVersionShare[0][t] = 1 - v1421Share;
        this.cohortVersionShare[1][t] = v1421Share;

        let maxRate = 0;
        const activeRates = [];
        for (let g = 0; g < NUM_GPUS; g++) {
          const base = 0.175 + (g % 3) * 0.012;
          const n0 = NOISE_LUT[(t * 17 + g * 913) & LUT_MASK] * 0.018;
          const n1 = NOISE_LUT[(t * 23 + g * 1429 + 500) & LUT_MASK] * 0.022;

          // v1.42.0 (always healthy for all GPUs including RX 7800 XT)
          const r0 = Math.max(0.05, base + n0);
          this.cohortCrash[g][t] = r0;
          if (1 - v1421Share > 0.02) activeRates.push(r0);

          // v1.42.1 (only active from t >= 1770; hotfixed at t = 1855 -> recovers cleanly over 12m)
          if (t >= 1770) {
            let r1 = Math.max(0.05, base + n1);
            if (g === 7) {
              // AMD RX 7800 XT (4.6% share) crashes at ~9.2% on v1.42.1 until hotfix v1.42.1-hf1 at 01:55 (tick 1855)
              const rampUp = Math.min(1, (t - 1770 + 1) / 6);
              const coolDown = t >= 1855 ? Math.max(0, 1 - (t - 1855) / 10) : 1;
              const factor = rampUp * coolDown;
              r1 = base + factor * (9.05 + NOISE_LUT[(t * 31 + 77) & LUT_MASK] * 0.45);
            }
            this.cohortCrash[NUM_GPUS + g][t] = r1;
            if (v1421Share > 0.02) {
              activeRates.push(r1);
              if (r1 > maxRate) maxRate = r1;
            }
          } else {
            this.cohortCrash[NUM_GPUS + g][t] = NaN;
          }
          if (r0 > maxRate) maxRate = r0;
        }
        activeRates.sort((a, b) => a - b);
        const median = activeRates.length ? activeRates[activeRates.length >> 1] : 0.18;
        this.cohortSkew[t] = median > 0.01 ? maxRate / median : 1.0;
      }

      // Step 2: Generate per-region base curves and fill all 400 servers x 12 metrics
      // Reusable region-tick base array (5 regions x 12 metrics)
      const regBase = new Float32Array(NUM_REGIONS * NUM_METRICS);

      for (let t = start; t <= end; t++) {
        // Compute global client crash weighted average from cohort table
        const s0 = this.cohortVersionShare[0][t];
        const s1 = this.cohortVersionShare[1][t];
        let weightedCrash = 0;
        for (let g = 0; g < NUM_GPUS; g++) {
          const share = CFG.GPU_COHORTS[g].share;
          const r0 = this.cohortCrash[g][t];
          const r1 = t >= 1770 ? this.cohortCrash[NUM_GPUS + g][t] : r0;
          weightedCrash += share * (s0 * r0 + s1 * r1);
        }

        // Incident 3: Winter Raid Event (t = 1500..1650 -> 20:00..22:30)
        let eventSurge = 0;
        if (t >= 1500 && t <= 1690) {
          if (t < 1524) {
            // Smooth fast ramp +0% -> +74% over 24 min
            const p = (t - 1500) / 24;
            eventSurge = 0.74 * (p * p * (3 - 2 * p));
          } else if (t <= 1640) {
            // High plateau with organic ripple
            eventSurge = 0.74 + 0.04 * Math.sin((t - 1524) * 0.09);
          } else {
            // Gentle taper off after event ends
            const p = (t - 1640) / 50;
            eventSurge = 0.74 * (1 - p * p * (3 - 2 * p));
          }
        }

        // Small daily reset bump around t = 840 (09:00)
        let dailyBump = 0;
        if (t >= 838 && t <= 890) {
          const x = (t - 852) / 14;
          dailyBump = 0.14 * Math.exp(-x * x);
        }

        // Compute each region's baseline at tick t
        const hourOfDay = ((19 + t / 60) % 24 + 24) % 24;
        for (let r = 0; r < NUM_REGIONS; r++) {
          const reg = CFG.REGIONS[r];
          const localHour = (hourOfDay + reg.tzOffsetHrs + 24) % 24;
          // Diurnal traffic wave: peak around 21:00 local, trough around 05:00 local
          const diurnal = 0.76 + 0.30 * Math.cos(((localHour - 21) / 24) * Math.PI * 2);
          const organic = 1.0 + 0.025 * Math.sin(t * 0.041 + r * 1.7) + 0.015 * Math.cos(t * 0.13 + r * 0.9);
          const loadFactor = reg.baseWeight * diurnal * organic * (1 + eventSurge + dailyBump);

          // Incident 1 (KR-SEOUL, r === 0) starting at t = 1904 (02:44)
          let inc1Db = 0;
          let inc1Queue = 0;
          let inc1Match = 0;
          let inc1SuccDrop = 0;
          let inc1Err = 0;
          let inc1CcuDrop = 0;

          if (r === 0 && t >= 1904) {
            const dt = t - 1904; // 0 at 02:44, 10 at 02:54, 16 at 03:00
            // 1) DB connection pool saturates FIRST (02:44 -> 100% by 02:46)
            inc1Db = Math.min(1, (dt + 0.6) / 2.4);
            // 2) DB query queue spikes 1 min later (02:45+)
            if (dt >= 1) {
              inc1Queue = Math.min(1, (dt - 0.5) / 3.2);
            }
            // 3) Matchmaking p99 explodes 2 min later (02:46+)
            if (dt >= 2) {
              inc1Match = Math.min(1, (dt - 1.5) / 4.2);
            }
            // 4) Match success drops & 5xx API timeouts rise 3 min later (02:47+)
            if (dt >= 3) {
              inc1SuccDrop = Math.min(1, (dt - 2.5) / 4.5);
              inc1Err = Math.min(1, (dt - 2.5) / 5.0);
            }
            // 5) CCU starts bleeding 6 min after DB pool onset / 4 min after match spike (02:50+)
            if (dt >= 6) {
              inc1CcuDrop = Math.min(0.32, (dt - 5.5) * 0.032);
            }
          }

          const baseOff = r * NUM_METRICS;
          // 0: match_p99 (ms)
          regBase[baseOff + 0] = 36 + 8 * loadFactor + inc1Match * 1820;
          // 1: db_conn_pct (%)
          regBase[baseOff + 1] = Math.min(100, 32 + 17 * loadFactor + inc1Db * 58);
          // 2: ccu (per server base)
          regBase[baseOff + 2] = 310 * loadFactor * (1 - inc1CcuDrop);
          // 3: db_queue (req)
          regBase[baseOff + 3] = 3 + 4 * loadFactor + inc1Queue * 410;
          // 4: match_success (%)
          regBase[baseOff + 4] = Math.max(55, 99.6 - 0.08 * loadFactor - inc1SuccDrop * 27.5);
          // 5: client_crash (%)
          regBase[baseOff + 5] = weightedCrash;
          // 6: err_5xx (%)
          regBase[baseOff + 6] = 0.035 + 0.01 * loadFactor + inc1Err * 1.95;
          // 7: tick_p99 (ms)
          regBase[baseOff + 7] = 12.2 + 2.4 * loadFactor + inc1Match * 2.1;
          // 8: cpu_pct (%)
          regBase[baseOff + 8] = 22 + 21 * loadFactor + inc1Match * 7.5;
          // 9: mem_pct (%)
          regBase[baseOff + 9] = 48 + 8.5 * loadFactor + inc1Db * 4.5;
          // 10: net_mbps (Mbps)
          regBase[baseOff + 10] = 205 * loadFactor * (1 - inc1CcuDrop * 0.7);
          // 11: pkt_loss (%)
          regBase[baseOff + 11] = 0.07 + 0.015 * loadFactor;
        }

        // Fill all 400 servers for this tick and compute region & global rollups in the same pass!
        for (let m = 0; m < NUM_METRICS; m++) {
          const mCfg = CFG.METRICS[m];
          const rawBuf = this.raw[m];
          const minV = mCfg.minVal;
          const maxV = mCfg.maxVal;
          const noiseAmp = mCfg.minSigma * 0.42;

          let gSum = 0;
          let gMin = Infinity;
          let gMax = -Infinity;
          let gCount = 0;

          for (let r = 0; r < NUM_REGIONS; r++) {
            const rBaseVal = regBase[r * NUM_METRICS + m];
            const rStartSrv = r * SRV_PER_REG;
            const slot = m * NUM_REGIONS + r;

            let rSum = 0;
            let rMin = Infinity;
            let rMax = -Infinity;
            let rCount = 0;

            for (let ls = 0; ls < SRV_PER_REG; ls++) {
              const sIdx = rStartSrv + ls;
              const srv = CFG.SERVERS[sIdx];
              const offset = sIdx * CAP + t;

              if (this._isServerInGap(srv, t)) {
                rawBuf[offset] = NaN;
                continue;
              }

              const pIdx = sIdx * NUM_METRICS + m;
              const scale = this.srvScale[pIdx];
              const n = NOISE_LUT[(t * 13 + this.srvPhase[pIdx]) & LUT_MASK];

              let v = rBaseVal;

              // Role-specific spatial signature for Incident 1 (KR-SEOUL) so Fleet Map shows tier cascade!
              if (r === 0 && t >= 1904) {
                const dt = t - 1904;
                if (m === 1) {
                  // DB connection pool: dbpx hits 100% wall first, then match, mild pressure on game
                  if (srv.role === 'dbpx') {
                    v = Math.min(100, 44 + Math.min(1, (dt + 0.9) / 1.8) * 58 + n * 0.8);
                  } else if (srv.role === 'match') {
                    v = Math.min(100, 42 + Math.min(1, Math.max(0, dt - 0.5) / 2.5) * 56 + n * 1.4);
                  } else if (srv.role === 'game') {
                    // Some game shards cross warn (82%) while others stay under -> clear spatial ripple
                    const shardBias = (sIdx % 4 === 0 ? 10 : -4);
                    v = Math.min(89, 40 + Math.min(1, Math.max(0, dt - 1.5) / 5.5) * 38 + shardBias + n * 2.0);
                  } else {
                    v = 40 + Math.min(1, dt / 6) * 24 + n * 2.0;
                  }
                } else if (m === 3) {
                  // DB queue: acute on dbpx and match, low on game/gw
                  if (srv.role === 'dbpx') {
                    v = rBaseVal * (1.28 + n * 0.08);
                  } else if (srv.role === 'match') {
                    v = rBaseVal * (0.95 + n * 0.1);
                  } else {
                    v = 6 + Math.min(48, Math.max(0, dt - 2) * 3.2) + n * 2;
                  }
                } else if (m === 0) {
                  // Match p99: critical on match servers (1800ms+), warn on gw (~240ms), low on game/dbpx
                  if (srv.role === 'match') {
                    v = rBaseVal * (1.22 + n * 0.08);
                  } else if (srv.role === 'gw') {
                    v = 42 + Math.min(1, Math.max(0, dt - 1.8) / 4.5) * 215 + n * 12;
                  } else if (srv.role === 'dbpx') {
                    v = 42 + Math.min(1, Math.max(0, dt - 1.5) / 4.5) * 140 + n * 8;
                  } else {
                    v = 40 + Math.min(1, Math.max(0, dt - 2.5) / 6.0) * 65 + n * 5;
                  }
                } else if (m === 4) {
                  // match_success: keep consistent formula (drops smoothly from dt >= 3 via rBaseVal!)
                  if (srv.role === 'match' || srv.role === 'gw') {
                    v = rBaseVal + n * 0.15;
                  } else {
                    v = 99.5 - Math.max(0, 99.5 - rBaseVal) * 0.12 + n * 0.12;
                  }
                } else if (m === 6) {
                  // err_5xx: concentrated on match & gw
                  if (srv.role === 'match' || srv.role === 'gw') {
                    v = rBaseVal * (1.15 + n * 0.08);
                  } else {
                    v = 0.04 + Math.max(0, rBaseVal - 0.05) * 0.15 + n * 0.01;
                  }
                } else if (m === 2 || m === 10) {
                  v = rBaseVal * scale + n * noiseAmp;
                } else if (m === 5 || m === 11) {
                  v = rBaseVal * (0.92 + (scale - 0.92) * 0.5) + n * noiseAmp * 0.35;
                } else {
                  v = rBaseVal * (0.94 + (scale - 0.94) * 0.45) + n * noiseAmp;
                }
              } else {
                // Normal operational variation
                if (m === 2 || m === 10) {
                  v = rBaseVal * scale + n * noiseAmp;
                } else if (m === 4) {
                  // match_success close to 99.5%
                  v = rBaseVal + n * 0.12;
                } else if (m === 5 || m === 6 || m === 11) {
                  // low-percentage rate metrics
                  v = rBaseVal * (0.92 + (scale - 0.92) * 0.5) + n * noiseAmp * 0.35;
                } else {
                  v = rBaseVal * (0.94 + (scale - 0.94) * 0.45) + n * noiseAmp;
                }
              }

              if (v < minV) v = minV;
              else if (v > maxV) v = maxV;

              rawBuf[offset] = v;
              this._scratchSort[rCount] = v;
              this._scratchGlob[gCount] = v;
              rSum += v;
              gSum += v;
              if (v < rMin) rMin = v;
              if (v > rMax) rMax = v;
              if (v < gMin) gMin = v;
              if (v > gMax) gMax = v;
              rCount++;
              gCount++;
            }

            this.regValid[slot][t] = rCount / SRV_PER_REG;
            if (rCount > 0) {
              this.regMean[slot][t] = rSum / rCount;
              this.regSum[slot][t] = rSum;
              this.regMin[slot][t] = rMin;
              this.regMax[slot][t] = rMax;
              if (mCfg.agg === 'p95') {
                const sub = this._scratchSort.subarray(0, rCount);
                sub.sort();
                this.regP95[slot][t] = sub[Math.min(rCount - 1, Math.floor(rCount * 0.95))];
              } else {
                this.regP95[slot][t] = rMax;
              }
            } else {
              this.regMean[slot][t] = NaN;
              this.regSum[slot][t] = NaN;
              this.regMin[slot][t] = NaN;
              this.regMax[slot][t] = NaN;
              this.regP95[slot][t] = NaN;
            }
          }

          this.globValid[m][t] = gCount / NUM_SERVERS;
          if (gCount > 0) {
            this.globMean[m][t] = gSum / gCount;
            this.globSum[m][t] = gSum;
            this.globMin[m][t] = gMin;
            this.globMax[m][t] = gMax;
            if (mCfg.agg === 'p95') {
              const gSub = this._scratchGlob.subarray(0, gCount);
              gSub.sort();
              this.globP95[m][t] = gSub[Math.min(gCount - 1, Math.floor(gCount * 0.95))];
            } else {
              this.globP95[m][t] = gMax;
            }
          } else {
            this.globMean[m][t] = NaN;
            this.globSum[m][t] = NaN;
            this.globMin[m][t] = NaN;
            this.globMax[m][t] = NaN;
            this.globP95[m][t] = NaN;
          }
        }
      }

      if (end > this.generatedUpTo) {
        this.generatedUpTo = end;
      }
    }

    ensureTick(tick) {
      if (tick > this.generatedUpTo && tick < CAP) {
        this.generateRange(this.generatedUpTo + 1, tick);
      }
    }

    // Retrieve primary series (Float32Array) + envelope (min/max) for scope:
    // region = 'ALL' or regionId; serverIndex = -1 or 0..399
    getSeries(metricId, regionId, serverIndex) {
      const mCfg = CFG.METRIC_BY_ID[metricId];
      if (!mCfg) return null;
      const m = mCfg.index;

      if (serverIndex >= 0 && serverIndex < NUM_SERVERS) {
        const off = serverIndex * CAP;
        const slice = this.raw[m].subarray(off, off + CAP);
        return {
          values: slice,
          min: null,
          max: null,
          valid: null,
          isServer: true,
        };
      }

      if (regionId && regionId !== 'ALL') {
        const rIdx = CFG.REGIONS.findIndex((r) => r.id === regionId);
        if (rIdx >= 0) {
          const slot = m * NUM_REGIONS + rIdx;
          const primary =
            mCfg.agg === 'sum' ? this.regSum[slot] : mCfg.agg === 'p95' ? this.regP95[slot] : this.regMean[slot];
          return {
            values: primary,
            mean: this.regMean[slot],
            min: mCfg.agg === 'sum' ? null : this.regMin[slot],
            max: mCfg.agg === 'sum' ? null : this.regMax[slot],
            valid: this.regValid[slot],
            isServer: false,
          };
        }
      }

      // Global across all 400 servers
      const primary =
        mCfg.agg === 'sum' ? this.globSum[m] : mCfg.agg === 'p95' ? this.globP95[m] : this.globMean[m];
      return {
        values: primary,
        mean: this.globMean[m],
        min: mCfg.agg === 'sum' ? null : this.globMin[m],
        max: mCfg.agg === 'sum' ? null : this.globMax[m],
        valid: this.globValid[m],
        isServer: false,
      };
    }

    // Read single value for server s, metric index m, tick t
    getServerValue(serverIndex, metricIndex, tick) {
      if (tick < 0 || tick >= CAP) return NaN;
      return this.raw[metricIndex][serverIndex * CAP + tick];
    }

    // Evaluate health level of a server at tick t:
    // 0 = OK, 1 = WARN, 2 = CRIT, -1 = STALE/MISSING
    getServerStatus(serverIndex, tick, feedMode) {
      if (feedMode === 'disconnected') return -1;
      const t = Math.max(0, Math.min(this.generatedUpTo, tick));
      const matchP99 = this.raw[0][serverIndex * CAP + t];
      if (Number.isNaN(matchP99)) return -1;

      const dbConn = this.raw[1][serverIndex * CAP + t];
      const dbQueue = this.raw[3][serverIndex * CAP + t];
      const matchSucc = this.raw[4][serverIndex * CAP + t];
      const err5xx = this.raw[6][serverIndex * CAP + t];
      const cpu = this.raw[8][serverIndex * CAP + t];

      // Critical check
      if (
        dbConn >= 94 ||
        matchP99 >= 450 ||
        dbQueue >= 200 ||
        matchSucc <= 90 ||
        err5xx >= 2.0 ||
        cpu >= 92
      ) {
        return 2;
      }
      // Warning check
      if (
        dbConn >= 82 ||
        matchP99 >= 160 ||
        dbQueue >= 75 ||
        matchSucc <= 96.5 ||
        err5xx >= 0.7 ||
        cpu >= 82
      ) {
        return 1;
      }
      return 0;
    }

    // Get GPU cohort matrix snapshot at tick t (or mean over [t0..t1])
    getCohortMatrix(t0, t1) {
      const start = Math.max(0, Math.floor(t0));
      const end = Math.min(this.generatedUpTo, Math.floor(t1));
      const rows = [];
      const share0 = this.cohortVersionShare[0][end];
      const share1 = this.cohortVersionShare[1][end];

      for (let g = 0; g < NUM_GPUS; g++) {
        let sum0 = 0, cnt0 = 0, sum1 = 0, cnt1 = 0;
        const arr0 = this.cohortCrash[g];
        const arr1 = this.cohortCrash[NUM_GPUS + g];
        for (let t = start; t <= end; t++) {
          const v0 = arr0[t];
          if (!Number.isNaN(v0)) { sum0 += v0; cnt0++; }
          const v1 = arr1[t];
          if (!Number.isNaN(v1)) { sum1 += v1; cnt1++; }
        }
        rows.push({
          gpuIndex: g,
          gpu: CFG.GPU_COHORTS[g],
          v1420: cnt0 > 0 ? sum0 / cnt0 : NaN,
          v1421: cnt1 > 0 ? sum1 / cnt1 : NaN,
          share0,
          share1,
        });
      }
      return {
        rows,
        share0,
        share1,
        skew: this.cohortSkew[end],
        hasV1421: share1 > 0.005,
      };
    }

    // Get specific cohort time series Float32Array
    getCohortSeries(versionIdx, gpuIdx) {
      return this.cohortCrash[versionIdx * NUM_GPUS + gpuIdx];
    }
  }

  LiveOps.DataEngine = DataEngine;
})(window);


/* === analytics.js === */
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


/* === state.js === */
// Central application state, file://-safe URL state sync, response notes, and undo manager
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function readUrlParams() {
    const params = new URLSearchParams();
    try {
      const sp = new URLSearchParams(window.location.search || '');
      sp.forEach((v, k) => params.set(k, v));
    } catch (_) {}
    try {
      const hash = (window.location.hash || '').replace(/^#/, '');
      if (hash && hash.indexOf('=') !== -1) {
        const hp = new URLSearchParams(hash);
        hp.forEach((v, k) => params.set(k, v));
      }
    } catch (_) {}
    return params;
  }

  class AppState {
    constructor(engine) {
      this.engine = engine;
      this.listeners = new Set();
      this.undoStack = [];
      this._urlTimer = null;

      // Core state
      this.scenario = 'default';
      this.demoActive = false;
      this.nowTick = CFG.SCENARIOS.default.nowTick;
      this.viewStart = this.nowTick - 90;
      this.viewEnd = this.nowTick;
      this.brushStart = null;
      this.brushEnd = null;
      this.region = 'ALL';
      this.serverIndex = -1; // -1 = none
      this.metrics = ['match_p99']; // lane 0 is primary; up to 4 synchronized lanes
      this.viewMode = 'timeline'; // 'timeline' | 'cohort'
      this.selectedCohort = null; // { verIdx: 1, gpuIdx: 7 } overlaid on client_crash lane
      this.activeTab = 'alerts'; // 'alerts' | 'correlate' | 'notes'
      this.activeAlertId = null;
      this.expandedAlerts = new Set();
      this.alertOverrides = {}; // id -> 'ack' | 'false_positive' | 'active'
      this.interactionMode = 'brush'; // 'brush' | 'pan'
      this.theme = 'dark'; // 'dark' | 'light'
      this.patternBoost = false; // extra hatch/pattern accessibility boost (shapes always on!)
      this.feedMode = 'live'; // 'live' | 'delayed' | 'disconnected'
      this.livePaused = false;
      this.lastTickWallMs = Date.now();
      this.searchQuery = '';

      // Keyboard navigation cursor state
      this.focusZone = 'alerts'; // 'regions' | 'alerts' | 'correlate' | 'notes' | 'chart'
      this.listCursor = 0;

      // Response notes (timestamped investigation timeline)
      this.notes = [];

      // Cached derived outputs
      this.alertGroups = [];
      this.verdict = null;
      this.rangeAnalysis = null;

      // Hover state (transient, never serialized to URL)
      this.hoverTick = -1;
      this.hoverLane = -1;
      this.hoverServerIndex = -1;
      this.hoverMarkerId = null;

      this._initFromUrl();
      this._loadNotesFromStorage();
      this.recomputeDerived();
    }

    get historyStart() {
      return Math.max(0, this.nowTick - CFG.TIMELINE.WINDOW_MINUTES + 1);
    }

    get primaryMetric() {
      return this.metrics[0] || 'match_p99';
    }

    _initFromUrl() {
      const p = readUrlParams();
      const scParam = p.get('scenario');
      const demoParam = p.get('demo');

      if (demoParam === '1' || demoParam === 'true') {
        this.demoActive = true;
        this.applyScenario('1', { silent: true, skipUrl: true });
      } else if (scParam && CFG.SCENARIOS[scParam]) {
        this.applyScenario(scParam, { silent: true, skipUrl: true });
      } else {
        this.applyScenario('default', { silent: true, skipUrl: true });
      }

      // Apply explicit URL overrides (so shared links restore exact state!)
      const nowP = parseInt(p.get('now'), 10);
      if (!Number.isNaN(nowP) && nowP >= CFG.TIMELINE.WINDOW_MINUTES && nowP < CFG.TIMELINE.CAPACITY) {
        this.engine.ensureTick(nowP);
        this.nowTick = nowP;
      }

      const t0 = parseFloat(p.get('t0'));
      const t1 = parseFloat(p.get('t1'));
      if (!Number.isNaN(t0) && !Number.isNaN(t1) && t1 > t0 + 2) {
        this.viewStart = Math.max(this.historyStart, Math.min(this.nowTick - 5, t0));
        this.viewEnd = Math.max(this.viewStart + 5, Math.min(this.nowTick, t1));
      }

      const b0 = parseInt(p.get('b0'), 10);
      const b1 = parseInt(p.get('b1'), 10);
      if (!Number.isNaN(b0) && !Number.isNaN(b1) && Math.abs(b1 - b0) >= 1) {
        this.brushStart = Math.max(this.historyStart, Math.min(b0, b1));
        this.brushEnd = Math.min(this.nowTick, Math.max(b0, b1));
      }

      const regP = p.get('region');
      if (regP === 'ALL' || CFG.REGIONS.some((r) => r.id === regP)) {
        this.region = regP;
      }

      const srvP = p.get('server');
      if (srvP) {
        const sObj = CFG.SERVERS.find((s) => s.id === srvP);
        if (sObj) {
          this.serverIndex = sObj.index;
          this.region = sObj.regionId;
        }
      }

      const metP = p.get('metrics');
      if (metP) {
        const valid = metP
          .split(',')
          .map((id) => id.trim())
          .filter((id) => Boolean(CFG.METRIC_BY_ID[id]))
          .slice(0, 4);
        if (valid.length > 0) this.metrics = valid;
      }

      const viewP = p.get('view');
      if (viewP === 'cohort' || viewP === 'timeline') {
        this.viewMode = viewP;
      }

      const cohortP = p.get('cohort');
      if (cohortP && /^\d+:\d+$/.test(cohortP)) {
        const [vI, gI] = cohortP.split(':').map(Number);
        if (vI >= 0 && vI <= 1 && gI >= 0 && gI < CFG.GPU_COHORTS.length) {
          this.selectedCohort = { verIdx: vI, gpuIdx: gI };
        }
      }

      const tabP = p.get('tab');
      if (tabP === 'alerts' || tabP === 'correlate' || tabP === 'notes') {
        this.activeTab = tabP;
      }

      const alertP = p.get('alert');
      if (alertP) {
        this.activeAlertId = alertP;
        this.expandedAlerts.add(alertP);
      }

      const themeP = p.get('theme');
      if (themeP === 'light' || themeP === 'dark') {
        this.theme = themeP;
      }

      if (p.get('cb') === '1') {
        this.patternBoost = true;
      }

      const feedP = p.get('feed');
      if (feedP === 'delayed' || feedP === 'disconnected' || feedP === 'live') {
        this.feedMode = feedP;
      }

      if (p.get('paused') === '1') {
        this.livePaused = true;
      }
    }

    applyScenario(scId, opts) {
      const options = opts || {};
      const sc = CFG.SCENARIOS[scId] || CFG.SCENARIOS.default;
      this.scenario = sc.id;
      this.engine.ensureTick(sc.nowTick);
      this.nowTick = sc.nowTick;
      this.viewEnd = sc.nowTick;
      this.viewStart = Math.max(this.historyStart, sc.nowTick - sc.viewSpan);
      this.brushStart = null;
      this.brushEnd = null;
      this.region = sc.region;
      this.serverIndex = -1;
      this.metrics = sc.metrics.slice();
      this.viewMode = sc.viewMode;
      this.selectedCohort = null;
      this.activeTab = 'alerts';
      this.activeAlertId = null;
      this.expandedAlerts.clear();
      this.alertOverrides = {};
      this.feedMode = 'live';
      this.livePaused = false;
      this.lastTickWallMs = Date.now();
      this.listCursor = 0;

      if (!options.silent) {
        this._loadNotesFromStorage();
        this.recomputeDerived();
        if (!options.skipUrl) this.syncUrl();
        this.emit('full');
      }
    }

    _storageKey() {
      return `liveops_3am_notes_${this.scenario}`;
    }

    _loadNotesFromStorage() {
      try {
        const raw = window.localStorage.getItem(this._storageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            this.notes = parsed;
            return;
          }
        }
      } catch (_) {}
      this.notes = [];
    }

    _saveNotesToStorage() {
      try {
        window.localStorage.setItem(this._storageKey(), JSON.stringify(this.notes));
      } catch (_) {}
    }

    recomputeDerived() {
      this.alertGroups = LiveOps.Analytics.computeAlertGroups(
        this.engine,
        this.nowTick,
        this.historyStart,
        this.alertOverrides
      );
      this.verdict = LiveOps.Analytics.computeVerdict(
        this.engine,
        this.nowTick,
        this.feedMode,
        this.alertGroups
      );
      if (this.brushStart !== null && this.brushEnd !== null) {
        this.rangeAnalysis = LiveOps.Analytics.analyzeRange(
          this.engine,
          this.primaryMetric,
          this.region,
          this.serverIndex,
          this.brushStart,
          this.brushEnd,
          this.historyStart
        );
      } else {
        this.rangeAnalysis = null;
      }
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit(kind) {
      this.listeners.forEach((fn) => {
        try {
          fn(kind || 'full', this);
        } catch (err) {
          console.error('[LiveOps listener error]', err);
        }
      });
    }

    buildShareParams() {
      const p = new URLSearchParams();
      if (this.scenario && this.scenario !== 'default') p.set('scenario', this.scenario);
      if (this.demoActive) p.set('demo', '1');
      p.set('now', String(this.nowTick));
      p.set('t0', String(Math.round(this.viewStart)));
      p.set('t1', String(Math.round(this.viewEnd)));
      if (this.brushStart !== null && this.brushEnd !== null) {
        p.set('b0', String(Math.round(this.brushStart)));
        p.set('b1', String(Math.round(this.brushEnd)));
      }
      if (this.region !== 'ALL') p.set('region', this.region);
      if (this.serverIndex >= 0) p.set('server', CFG.SERVERS[this.serverIndex].id);
      p.set('metrics', this.metrics.join(','));
      if (this.viewMode !== 'timeline') p.set('view', this.viewMode);
      if (this.selectedCohort) {
        p.set('cohort', `${this.selectedCohort.verIdx}:${this.selectedCohort.gpuIdx}`);
      }
      if (this.activeAlertId) p.set('alert', this.activeAlertId);
      if (this.activeTab !== 'alerts') p.set('tab', this.activeTab);
      p.set('theme', this.theme);
      if (this.patternBoost) p.set('cb', '1');
      if (this.feedMode !== 'live') p.set('feed', this.feedMode);
      if (this.livePaused) p.set('paused', '1');
      return p;
    }

    getShareUrl() {
      const base = window.location.href.split('?')[0].split('#')[0];
      const qs = this.buildShareParams().toString();
      return `${base}?${qs}`;
    }

    syncUrl() {
      if (this._urlTimer) clearTimeout(this._urlTimer);
      this._urlTimer = setTimeout(() => {
        const qs = this.buildShareParams().toString();
        try {
          const base = window.location.href.split('?')[0].split('#')[0];
          window.history.replaceState(null, '', `${base}?${qs}`);
        } catch (_) {
          // Graceful fallback if a strict file:// environment disallows query replaceState
          try {
            window.location.hash = qs;
          } catch (__) {}
        }
      }, 120);
    }

    // --- State mutations ---

    setViewport(start, end) {
      const minT = this.historyStart;
      const maxT = this.nowTick;
      let s = Math.max(minT, start);
      let e = Math.min(maxT, end);
      if (e - s < 8) {
        const mid = (s + e) / 2;
        s = Math.max(minT, mid - 4);
        e = Math.min(maxT, s + 8);
      }
      this.viewStart = s;
      this.viewEnd = e;
      this.syncUrl();
      this.emit('viewport');
    }

    zoomPreset(minutes) {
      const end = Math.min(this.nowTick, Math.max(this.viewEnd, this.historyStart + minutes));
      const start = Math.max(this.historyStart, end - minutes);
      this.setViewport(start, end);
    }

    zoomByFactor(factor, anchorRatio) {
      const span = this.viewEnd - this.viewStart;
      const newSpan = Math.max(10, Math.min(CFG.TIMELINE.WINDOW_MINUTES, span * factor));
      const ratio = typeof anchorRatio === 'number' ? anchorRatio : 0.5;
      const anchor = this.viewStart + span * ratio;
      let s = anchor - newSpan * ratio;
      let e = s + newSpan;
      if (e > this.nowTick) {
        e = this.nowTick;
        s = Math.max(this.historyStart, e - newSpan);
      }
      if (s < this.historyStart) {
        s = this.historyStart;
        e = Math.min(this.nowTick, s + newSpan);
      }
      this.setViewport(s, e);
    }

    panByFraction(frac) {
      const span = this.viewEnd - this.viewStart;
      const delta = span * frac;
      let s = this.viewStart + delta;
      let e = this.viewEnd + delta;
      if (s < this.historyStart) {
        s = this.historyStart;
        e = Math.min(this.nowTick, s + span);
      }
      if (e > this.nowTick) {
        e = this.nowTick;
        s = Math.max(this.historyStart, e - span);
      }
      this.setViewport(s, e);
    }

    setBrush(t0, t1, opts) {
      const options = opts || {};
      if (t0 === null || t1 === null) {
        this.brushStart = null;
        this.brushEnd = null;
        this.rangeAnalysis = null;
        this.syncUrl();
        this.emit('brush');
        return;
      }
      const a = Math.max(this.historyStart, Math.min(this.nowTick, Math.round(Math.min(t0, t1))));
      const b = Math.max(this.historyStart, Math.min(this.nowTick, Math.round(Math.max(t0, t1))));
      if (b - a < 2) {
        this.brushStart = null;
        this.brushEnd = null;
        this.rangeAnalysis = null;
        this.syncUrl();
        this.emit('brush');
        return;
      }
      this.brushStart = a;
      this.brushEnd = b;
      this.rangeAnalysis = LiveOps.Analytics.analyzeRange(
        this.engine,
        this.primaryMetric,
        this.region,
        this.serverIndex,
        a,
        b,
        this.historyStart
      );
      if (!options.keepTab) {
        this.activeTab = 'correlate';
      }
      this.syncUrl();
      this.emit('brush');
    }

    setRegion(regionId) {
      this.region = regionId;
      this.serverIndex = -1;
      this.recomputeDerived();
      this.syncUrl();
      this.emit('scope');
    }

    setServer(serverIndex) {
      if (serverIndex < 0 || serverIndex >= CFG.TOTAL_SERVERS) {
        this.serverIndex = -1;
      } else {
        this.serverIndex = serverIndex;
        this.region = CFG.SERVERS[serverIndex].regionId;
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('scope');
    }

    setPrimaryMetric(metricId) {
      if (!CFG.METRIC_BY_ID[metricId]) return;
      const rest = this.metrics.filter((id) => id !== metricId);
      this.metrics = [metricId, ...rest].slice(0, 4);
      this.recomputeDerived();
      this.syncUrl();
      this.emit('metrics');
    }

    toggleMetricLane(metricId) {
      if (!CFG.METRIC_BY_ID[metricId]) return;
      const idx = this.metrics.indexOf(metricId);
      if (idx === -1) {
        if (this.metrics.length >= 4) {
          this.metrics = [...this.metrics.slice(0, 3), metricId];
        } else {
          this.metrics = [...this.metrics, metricId];
        }
      } else if (this.metrics.length > 1) {
        this.metrics = this.metrics.filter((id) => id !== metricId);
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('metrics');
    }

    setViewMode(mode) {
      this.viewMode = mode === 'cohort' ? 'cohort' : 'timeline';
      this.syncUrl();
      this.emit('viewMode');
    }

    setSelectedCohort(verIdx, gpuIdx) {
      if (verIdx === null || gpuIdx === null) {
        this.selectedCohort = null;
      } else {
        this.selectedCohort = { verIdx, gpuIdx };
        if (!this.metrics.includes('client_crash')) {
          this.metrics = ['client_crash', ...this.metrics].slice(0, 4);
        }
        this.viewMode = 'timeline';
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('cohort');
    }

    setTheme(theme) {
      this.theme = theme === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', this.theme);
      this.syncUrl();
      this.emit('theme');
    }

    toggleTheme() {
      this.setTheme(this.theme === 'dark' ? 'light' : 'dark');
    }

    togglePatternBoost() {
      this.patternBoost = !this.patternBoost;
      document.documentElement.setAttribute('data-cb-boost', this.patternBoost ? '1' : '0');
      this.syncUrl();
      this.emit('theme');
    }

    setFeedMode(mode) {
      this.feedMode = mode;
      this.recomputeDerived();
      this.syncUrl();
      this.emit('feed');
    }

    toggleLivePaused() {
      this.livePaused = !this.livePaused;
      this.lastTickWallMs = Date.now();
      this.syncUrl();
      this.emit('live');
    }

    setActiveTab(tab) {
      this.activeTab = tab;
      this.listCursor = 0;
      this.syncUrl();
      this.emit('tab');
    }

    focusAlertGroup(groupId, opts) {
      const options = opts || {};
      const g = this.alertGroups.find((x) => x.id === groupId);
      if (!g) return;
      this.activeAlertId = g.id;
      this.expandedAlerts.add(g.id);
      this.region = g.region;
      this.serverIndex = -1;
      if (options.loadMetrics !== false) {
        this.metrics = [g.primaryMetric];
      }
      // Zoom smoothly to window around alert
      const span = Math.max(45, (g.brushEnd - g.brushStart) * 2.8);
      const end = Math.min(this.nowTick, Math.max(g.brushEnd + 6, g.brushStart + span));
      const start = Math.max(this.historyStart, Math.min(g.brushStart - 12, end - span));
      this.viewStart = start;
      this.viewEnd = end;
      if (options.autoBrush) {
        this.brushStart = g.brushStart;
        this.brushEnd = g.brushEnd;
      }
      if (g.viewMode === 'cohort' && options.openCohort) {
        this.viewMode = 'cohort';
      } else {
        this.viewMode = 'timeline';
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('full');
    }

    // Safe reversible triage action with undo support
    setAlertStatus(groupId, newStatus) {
      const prevStatus = this.alertOverrides[groupId];
      const grp = this.alertGroups.find((g) => g.id === groupId);
      this.alertOverrides[groupId] = newStatus;

      const labelMap = {
        ack: '경보 확인(Ack)',
        false_positive: '오탐 처리(False Positive)',
        active: '활성 복원',
      };
      const undoLabel = `${grp ? grp.title : groupId} · ${labelMap[newStatus] || newStatus}`;

      this.pushUndo({
        label: undoLabel,
        undo: () => {
          if (prevStatus === undefined) delete this.alertOverrides[groupId];
          else this.alertOverrides[groupId] = prevStatus;
          this.recomputeDerived();
          this.emit('alerts');
        },
      });

      this.recomputeDerived();
      this.emit('alerts');
      return undoLabel;
    }

    addNote(text, tag, opts) {
      const clean = (text || '').trim();
      if (!clean) return null;
      const options = opts || {};
      const now = new Date();
      const wallHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const scopeLabel =
        this.serverIndex >= 0
          ? CFG.SERVERS[this.serverIndex].id
          : this.region === 'ALL'
          ? 'Global'
          : this.region;
      const ctxParts = [scopeLabel, CFG.METRIC_BY_ID[this.primaryMetric].short];
      if (this.brushStart !== null && this.brushEnd !== null) {
        ctxParts.push(`${CFG.formatTickHM(this.brushStart)}~${CFG.formatTickHM(this.brushEnd)}`);
      }
      if (this.selectedCohort) {
        ctxParts.push(
          `${CFG.CLIENT_VERSIONS[this.selectedCohort.verIdx].id} ${CFG.GPU_COHORTS[this.selectedCohort.gpuIdx].name}`
        );
      }

      const note = {
        id: 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        simTick: this.nowTick,
        simTime: CFG.formatTickHM(this.nowTick),
        wallTime: wallHM,
        tag: tag || '관찰',
        text: clean,
        context: options.context || ctxParts.join(' · '),
        shareUrl: this.getShareUrl(),
      };
      this.notes.push(note);
      this._saveNotesToStorage();

      if (!options.noUndo) {
        this.pushUndo({
          label: '메모 추가됨',
          undo: () => {
            this.notes = this.notes.filter((n) => n.id !== note.id);
            this._saveNotesToStorage();
            this.emit('notes');
          },
        });
      }
      this.emit('notes');
      return note;
    }

    deleteNote(noteId) {
      const idx = this.notes.findIndex((n) => n.id === noteId);
      if (idx === -1) return;
      const removed = this.notes[idx];
      this.notes.splice(idx, 1);
      this._saveNotesToStorage();
      this.pushUndo({
        label: '메모 삭제됨',
        undo: () => {
          this.notes.splice(idx, 0, removed);
          this._saveNotesToStorage();
          this.emit('notes');
        },
      });
      this.emit('notes');
    }

    clearNotes() {
      if (!this.notes.length) return;
      const backup = this.notes.slice();
      this.notes = [];
      this._saveNotesToStorage();
      this.pushUndo({
        label: `메모 ${backup.length}건 초기화됨`,
        undo: () => {
          this.notes = backup;
          this._saveNotesToStorage();
          this.emit('notes');
        },
      });
      this.emit('notes');
    }

    pushUndo(entry) {
      this.undoStack.push(entry);
      if (this.undoStack.length > 25) this.undoStack.shift();
      this.emit('toast', entry);
    }

    undoLast() {
      const entry = this.undoStack.pop();
      if (!entry) return null;
      entry.undo();
      return entry.label;
    }

    // Advance live simulation by 1 minute bucket
    advanceLiveTick() {
      if (this.livePaused || this.feedMode === 'disconnected') return false;
      if (this.nowTick >= CFG.TIMELINE.CAPACITY - 1) return false;

      const wasAtLiveEdge = Math.abs(this.viewEnd - this.nowTick) <= 1.5;
      const span = this.viewEnd - this.viewStart;

      this.nowTick += 1;
      this.engine.ensureTick(this.nowTick);
      this.lastTickWallMs = Date.now();

      if (wasAtLiveEdge) {
        this.viewEnd = this.nowTick;
        this.viewStart = Math.max(this.historyStart, this.viewEnd - span);
      } else if (this.viewStart < this.historyStart) {
        this.viewStart = this.historyStart;
      }

      this.recomputeDerived();
      this.emit('liveTick');
      return true;
    }
  }

  LiveOps.AppState = AppState;
})(window);


/* === postmortem.js === */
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


/* === fleetCanvas.js === */
// High-DPI 60fps Canvas renderers for the 5-Region x 80-Server (400 servers) Fleet Map
// and the Client Cohort Skew mini sparkbar (3-second triage overview strip)
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function getThemePalette(theme, cbBoost) {
    if (theme === 'light') {
      return {
        bg: '#FFFFFF',
        cellOk: '#DCE8E6',
        cellOkStroke: '#B7D3CE',
        cellWarn: '#D97706',
        cellWarnMark: '#FEF3C7',
        cellCrit: '#BE123C',
        cellCritMark: '#FFFFFF',
        cellStaleBg: '#EDE9FE',
        cellStaleStroke: '#6D28D9',
        selectedStroke: '#0F172A',
        hoverStroke: '#1D4ED8',
        tierDivider: '#CBD5E1',
        barOk: '#0F766E',
        barWarn: '#D97706',
        barCrit: '#BE123C',
        barBg: '#E2E8F0',
        baseLine: '#64748B',
        cbBoost,
      };
    }
    return {
      bg: '#121923',
      cellOk: '#1B2D36',
      cellOkStroke: '#24414E',
      cellWarn: '#F59E0B',
      cellWarnMark: '#111827',
      cellCrit: '#F43F5E',
      cellCritMark: '#FFFFFF',
      cellStaleBg: '#271E3E',
      cellStaleStroke: '#A78BFA',
      selectedStroke: '#F8FAFC',
      hoverStroke: '#38BDF8',
      tierDivider: '#263547',
      barOk: '#14B8A6',
      barWarn: '#F59E0B',
      barCrit: '#F43F5E',
      barBg: '#1E293B',
      baseLine: '#64748B',
      cbBoost,
    };
  }

  // Draw one region's 80 servers (16 cols x 5 rows) with colorblind-safe redundant glyphs
  function drawRegionMatrix(canvas, regionIndex, state) {
    if (!canvas) return { crit: 0, warn: 0, stale: 0, ok: 0 };
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.floor(rect.width));
    const cssH = Math.max(46, Math.floor(rect.height));

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const pal = getThemePalette(state.theme, state.patternBoost);
    ctx.clearRect(0, 0, cssW, cssH);

    const cols = 16;
    const rows = 5;
    const padX = 2;
    const padY = 2;
    const gap = 2;
    // Slight extra gap between GAME(0..2), MATCH(3), DB/GW(4) tiers so spatial cluster pops
    const tierExtra = 2;
    const cellW = Math.floor((cssW - padX * 2 - gap * (cols - 1)) / cols);
    const cellH = Math.floor((cssH - padY * 2 - gap * (rows - 1) - tierExtra * 2) / rows);
    const actualW = cellW * cols + gap * (cols - 1);
    const offsetX = Math.floor((cssW - actualW) / 2);

    const engine = state.engine;
    const tick = state.nowTick;
    const baseSrv = regionIndex * CFG.SERVERS_PER_REGION;

    let crit = 0, warn = 0, stale = 0, ok = 0;

    for (let ls = 0; ls < CFG.SERVERS_PER_REGION; ls++) {
      const sIdx = baseSrv + ls;
      const row = Math.floor(ls / cols);
      const col = ls % cols;
      const extraY = row >= 4 ? tierExtra * 2 : row >= 3 ? tierExtra : 0;
      const x = offsetX + col * (cellW + gap);
      const y = padY + row * (cellH + gap) + extraY;

      const st = engine.getServerStatus(sIdx, tick, state.feedMode);
      if (st === 2) crit++;
      else if (st === 1) warn++;
      else if (st === -1) stale++;
      else ok++;

      if (st === 0) {
        ctx.fillStyle = pal.cellOk;
        ctx.fillRect(x, y, cellW, cellH);
        if (pal.cbBoost) {
          ctx.strokeStyle = pal.cellOkStroke;
          ctx.lineWidth = 0.75;
          ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
        }
      } else if (st === 1) {
        // WARN: Amber + internal triangle glyph for colorblind recognition
        ctx.fillStyle = pal.cellWarn;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.fillStyle = pal.cellWarnMark;
        ctx.beginPath();
        ctx.moveTo(x + cellW * 0.5, y + 1.5);
        ctx.lineTo(x + cellW - 1.5, y + cellH - 1.5);
        ctx.lineTo(x + 1.5, y + cellH - 1.5);
        ctx.closePath();
        ctx.fill();
      } else if (st === 2) {
        // CRIT: Vermilion + crisp centered diamond/cross glyph for unmistakable contrast
        ctx.fillStyle = pal.cellCrit;
        ctx.fillRect(x, y, cellW, cellH);
        const cx = x + cellW * 0.5;
        const cy = y + cellH * 0.5;
        const r = Math.max(1.8, Math.min(cellW, cellH) * 0.28);
        ctx.fillStyle = pal.cellCritMark;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        // STALE / MISSING: Hollow violet-bordered box + diagonal slash (never looks green!)
        ctx.fillStyle = pal.cellStaleBg;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeStyle = pal.cellStaleStroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
        ctx.beginPath();
        ctx.moveTo(x + 1, y + cellH - 1);
        ctx.lineTo(x + cellW - 1, y + 1);
        ctx.stroke();
      }

      // Highlight selected or hovered server
      if (sIdx === state.serverIndex) {
        ctx.strokeStyle = pal.selectedStroke;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(x - 0.5, y - 0.5, cellW + 1, cellH + 1);
      } else if (sIdx === state.hoverServerIndex) {
        ctx.strokeStyle = pal.hoverStroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 0.5, y - 0.5, cellW + 1, cellH + 1);
      }
    }

    // Subtle divider in Row 4 between DB-PX (cols 0..7) and GW (cols 8..15)
    const row4Y = padY + 4 * (cellH + gap) + tierExtra * 2;
    const midX = offsetX + 8 * (cellW + gap) - gap * 0.5;
    ctx.strokeStyle = pal.tierDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, row4Y - 1);
    ctx.lineTo(midX, row4Y + cellH + 1);
    ctx.stroke();

    ctx.restore();

    // Save geometry metadata for fast hit-testing
    canvas._gridMeta = { offsetX, padY, cellW, cellH, gap, tierExtra, cols, rows, baseSrv };
    return { crit, warn, stale, ok };
  }

  function hitTestRegionMatrix(canvas, clientX, clientY) {
    const meta = canvas && canvas._gridMeta;
    if (!meta) return -1;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;

    for (let row = 0; row < meta.rows; row++) {
      const extraY = row >= 4 ? meta.tierExtra * 2 : row >= 3 ? meta.tierExtra : 0;
      const y0 = meta.padY + row * (meta.cellH + meta.gap) + extraY;
      if (my >= y0 - 1 && my <= y0 + meta.cellH + 1) {
        const col = Math.floor((mx - meta.offsetX) / (meta.cellW + meta.gap));
        if (col >= 0 && col < meta.cols) {
          return meta.baseSrv + row * meta.cols + col;
        }
      }
    }
    return -1;
  }

  // Draw the 8-GPU Cohort Divergence sparkbar in the 3-second Overview Strip
  function drawCohortSparkbar(canvas, state) {
    if (!canvas) return null;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(90, Math.floor(rect.width));
    const cssH = Math.max(44, Math.floor(rect.height));

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const pal = getThemePalette(state.theme, state.patternBoost);
    ctx.clearRect(0, 0, cssW, cssH);

    const cm = state.engine.getCohortMatrix(Math.max(0, state.nowTick - 4), state.nowTick);
    const n = cm.rows.length;
    const gap = 4;
    const padX = 4;
    const padTop = 6;
    const padBot = 4;
    const barW = Math.max(4, Math.floor((cssW - padX * 2 - gap * (n - 1)) / n));
    const totalW = barW * n + gap * (n - 1);
    const startX = Math.floor((cssW - totalW) / 2);
    const plotH = cssH - padTop - padBot;

    // Max rate across active versions for each GPU
    const rates = cm.rows.map((r) => {
      if (cm.hasV1421 && !Number.isNaN(r.v1421)) return Math.max(r.v1420 || 0, r.v1421);
      return r.v1420 || 0;
    });
    const maxScale = Math.max(2.0, Math.max(...rates) * 1.12);

    // Baseline 0.2% reference line
    const baseY = padTop + plotH - (0.2 / maxScale) * plotH;
    ctx.strokeStyle = pal.baseLine;
    ctx.setLineDash([2, 2]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, baseY);
    ctx.lineTo(cssW - padX, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < n; i++) {
      const val = rates[i];
      const x = startX + i * (barW + gap);
      const h = Math.max(3, (val / maxScale) * plotH);
      const y = padTop + plotH - h;

      // Subtle background track
      ctx.fillStyle = pal.barBg;
      ctx.fillRect(x, padTop, barW, plotH);

      const isCrit = val >= 3.0;
      const isWarn = val >= 1.0;
      ctx.fillStyle = isCrit ? pal.barCrit : isWarn ? pal.barWarn : pal.barOk;
      ctx.fillRect(x, y, barW, h);

      // Diagonal hatch on outlier bar for colorblind visibility
      if (isCrit || isWarn) {
        ctx.strokeStyle = pal.cellCritMark;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let sy = y + 3; sy < padTop + plotH; sy += 5) {
          ctx.moveTo(x + 1, sy);
          ctx.lineTo(x + barW - 1, Math.min(padTop + plotH, sy - 3));
        }
        ctx.stroke();
      }
    }

    ctx.restore();
    return cm;
  }

  LiveOps.FleetCanvas = {
    drawRegionMatrix,
    hitTestRegionMatrix,
    drawCohortSparkbar,
  };
})(window);


/* === chartCanvas.js === */
// High-DPI 60fps Multi-Lane Time-Series Canvas Engine + 24h Overview Minimap Scrubber
// Supports wheel zoom, drag brush selection, drag pan, deploy/event markers,
// NaN diagonal hatch gaps, stale/disconnected feed warning zones, colorblind-safe styles,
// and zero-DOM-reflow hover crosshairs.
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  const MONO = '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
  const SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Segoe UI", sans-serif';

  function getChartColors(theme) {
    if (theme === 'light') {
      return {
        bg: '#FFFFFF',
        laneBg: '#FAFCFE',
        grid: '#E2E8F0',
        axisText: '#475569',
        titleText: '#0F172A',
        subText: '#64748B',
        divider: '#CBD5E1',
        // Colorblind-safe Okabe-Ito-inspired distinct hues for light mode
        lanes: ['#0284C7', '#D97706', '#BE123C', '#7C3AED'],
        laneFills: ['rgba(2,132,199,0.10)', 'rgba(217,119,6,0.10)', 'rgba(190,18,60,0.09)', 'rgba(124,58,237,0.09)'],
        envelope: 'rgba(100,116,139,0.13)',
        warnLine: 'rgba(217,119,6,0.55)',
        critLine: 'rgba(190,18,60,0.65)',
        deployColor: '#4F46E5',
        eventColor: '#0F766E',
        eventBand: 'rgba(15,118,110,0.08)',
        brushFill: 'rgba(2,132,199,0.14)',
        brushStroke: '#0284C7',
        gapBg: 'rgba(109,40,217,0.09)',
        gapStripe: 'rgba(109,40,217,0.34)',
        gapText: '#5B21B6',
        staleBg: 'rgba(217,119,6,0.13)',
        staleStripe: 'rgba(217,119,6,0.38)',
        discBg: 'rgba(190,18,60,0.12)',
        discStripe: 'rgba(190,18,60,0.38)',
        crosshair: '#334155',
        tooltipBg: 'rgba(15,23,42,0.95)',
        tooltipBorder: '#334155',
        tooltipText: '#F8FAFC',
        tooltipMuted: '#94A3B8',
        cohortColor: '#BE123C',
        miniBg: '#F1F5F9',
        miniShade: 'rgba(15,23,42,0.14)',
        miniWinBorder: '#0284C7',
      };
    }
    return {
      bg: '#0D131B',
      laneBg: '#101721',
      grid: '#1D2938',
      axisText: '#8B9BB0',
      titleText: '#E6EDF5',
      subText: '#7E90A6',
      divider: '#233143',
      // Colorblind-safe Okabe-Ito-inspired high-separation hues for 3AM dark mode
      lanes: ['#38BDF8', '#F59E0B', '#F43F5E', '#A78BFA'],
      laneFills: ['rgba(56,189,248,0.12)', 'rgba(245,158,11,0.11)', 'rgba(244,63,94,0.11)', 'rgba(167,139,250,0.11)'],
      envelope: 'rgba(148,163,184,0.12)',
      warnLine: 'rgba(245,158,11,0.50)',
      critLine: 'rgba(244,63,94,0.62)',
      deployColor: '#818CF8',
      eventColor: '#2DD4BF',
      eventBand: 'rgba(45,212,191,0.075)',
      brushFill: 'rgba(56,189,248,0.15)',
      brushStroke: '#38BDF8',
      gapBg: 'rgba(139,92,246,0.13)',
      gapStripe: 'rgba(167,139,250,0.40)',
      gapText: '#C4B5FD',
      staleBg: 'rgba(245,158,11,0.14)',
      staleStripe: 'rgba(245,158,11,0.40)',
      discBg: 'rgba(244,63,94,0.14)',
      discStripe: 'rgba(244,63,94,0.42)',
      crosshair: '#CBD5E1',
      tooltipBg: 'rgba(11,16,24,0.95)',
      tooltipBorder: '#33465E',
      tooltipText: '#F1F5F9',
      tooltipMuted: '#94A3B8',
      cohortColor: '#FB7185',
      miniBg: '#0A0F16',
      miniShade: 'rgba(0,0,0,0.48)',
      miniWinBorder: '#38BDF8',
    };
  }

  function makeHatchPattern(ctx, bgColor, stripeColor) {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 10;
    pCanvas.height = 10;
    const pCtx = pCanvas.getContext('2d');
    pCtx.fillStyle = bgColor;
    pCtx.fillRect(0, 0, 10, 10);
    pCtx.strokeStyle = stripeColor;
    pCtx.lineWidth = 1.5;
    pCtx.beginPath();
    pCtx.moveTo(-2, 10);
    pCtx.lineTo(10, -2);
    pCtx.moveTo(4, 12);
    pCtx.lineTo(12, 4);
    pCtx.stroke();
    return ctx.createPattern(pCanvas, 'repeat');
  }

  class ChartCanvas {
    constructor(canvas, state, onMarkerClick) {
      this.canvas = canvas;
      this.state = state;
      this.onMarkerClick = onMarkerClick;
      this.dirty = true;

      // Layout constants
      this.padLeft = 58;
      this.padRight = 18;
      this.markerTrackH = 26;
      this.axisH = 22;
      this.minimapH = 38;
      this.minimapGap = 8;

      // Interaction state
      this.dragAction = null; // null | 'brush' | 'pan' | 'mini-move' | 'mini-left' | 'mini-right'
      this.dragStartX = 0;
      this.dragStartT = 0;
      this.dragOrigViewStart = 0;
      this.dragOrigViewEnd = 0;
      this.hoverX = -1;
      this.hoverY = -1;

      // Hit boxes updated every draw
      this.markerHits = [];
      this.removeLaneHits = [];
      this.layout = null;

      // Hatch pattern cache keyed by theme
      this._patternTheme = null;
      this._gapPattern = null;
      this._stalePattern = null;
      this._discPattern = null;

      // Real frame timing instrumentation
      this.lastDrawMs = 0;
      this.drawCount = 0;

      this._bindEvents();
    }

    invalidate() {
      this.dirty = true;
    }

    _ensurePatterns(ctx, theme, colors) {
      if (this._patternTheme === theme && this._gapPattern) return;
      this._patternTheme = theme;
      this._gapPattern = makeHatchPattern(ctx, colors.gapBg, colors.gapStripe);
      this._stalePattern = makeHatchPattern(ctx, colors.staleBg, colors.staleStripe);
      this._discPattern = makeHatchPattern(ctx, colors.discBg, colors.discStripe);
    }

    _xToTick(x, plotX, plotW, viewStart, viewEnd) {
      const ratio = (x - plotX) / Math.max(1, plotW);
      return viewStart + ratio * (viewEnd - viewStart);
    }

    _tickToX(t, plotX, plotW, viewStart, viewEnd) {
      return plotX + ((t - viewStart) / Math.max(0.001, viewEnd - viewStart)) * plotW;
    }

    _bindEvents() {
      const el = this.canvas;

      el.addEventListener('pointerdown', (e) => {
        if (!this.layout) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const L = this.layout;

        // Check lane remove [x] buttons
        for (let i = 0; i < this.removeLaneHits.length; i++) {
          const hb = this.removeLaneHits[i];
          if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
            this.state.toggleMetricLane(hb.metricId);
            return;
          }
        }

        // Check deploy/event marker clicks
        for (let i = 0; i < this.markerHits.length; i++) {
          const mh = this.markerHits[i];
          if (x >= mh.x && x <= mh.x + mh.w && y >= mh.y && y <= mh.y + mh.h) {
            if (this.onMarkerClick) this.onMarkerClick(mh.marker, e.clientX, e.clientY);
            return;
          }
        }

        // Check Minimap interaction
        if (y >= L.miniY && y <= L.miniY + L.miniH && x >= L.plotX && x <= L.plotX + L.plotW) {
          const hStart = this.state.historyStart;
          const hEnd = this.state.nowTick;
          const winX0 = this._tickToX(this.state.viewStart, L.plotX, L.plotW, hStart, hEnd);
          const winX1 = this._tickToX(this.state.viewEnd, L.plotX, L.plotW, hStart, hEnd);

          this.dragStartX = x;
          this.dragOrigViewStart = this.state.viewStart;
          this.dragOrigViewEnd = this.state.viewEnd;

          if (Math.abs(x - winX0) <= 8) {
            this.dragAction = 'mini-left';
          } else if (Math.abs(x - winX1) <= 8) {
            this.dragAction = 'mini-right';
          } else if (x >= winX0 && x <= winX1) {
            this.dragAction = 'mini-move';
          } else {
            // Jump viewport centered on clicked tick
            const clickT = this._xToTick(x, L.plotX, L.plotW, hStart, hEnd);
            const half = (this.state.viewEnd - this.state.viewStart) * 0.5;
            this.state.setViewport(clickT - half, clickT + half);
            this.dragAction = 'mini-move';
            this.dragOrigViewStart = this.state.viewStart;
            this.dragOrigViewEnd = this.state.viewEnd;
          }
          el.setPointerCapture(e.pointerId);
          return;
        }

        // Main plot interaction (Brush vs Pan)
        if (y >= L.lanesTop && y <= L.lanesBottom && x >= L.plotX && x <= L.plotX + L.plotW) {
          const t = this._xToTick(x, L.plotX, L.plotW, this.state.viewStart, this.state.viewEnd);
          const wantsPan = e.button === 1 || e.shiftKey || this.state.interactionMode === 'pan';
          this.dragStartX = x;
          this.dragStartT = t;
          this.dragOrigViewStart = this.state.viewStart;
          this.dragOrigViewEnd = this.state.viewEnd;
          this.dragAction = wantsPan ? 'pan' : 'brush';
          el.setPointerCapture(e.pointerId);
        }
      });

      el.addEventListener('pointermove', (e) => {
        if (!this.layout) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const L = this.layout;

        this.hoverX = x;
        this.hoverY = y;

        if (this.dragAction === 'pan') {
          const dx = x - this.dragStartX;
          const span = this.dragOrigViewEnd - this.dragOrigViewStart;
          const dt = -(dx / Math.max(1, L.plotW)) * span;
          let ns = this.dragOrigViewStart + dt;
          let ne = this.dragOrigViewEnd + dt;
          const hStart = this.state.historyStart;
          const hEnd = this.state.nowTick;
          if (ns < hStart) { ns = hStart; ne = Math.min(hEnd, ns + span); }
          if (ne > hEnd) { ne = hEnd; ns = Math.max(hStart, ne - span); }
          this.state.viewStart = ns;
          this.state.viewEnd = ne;
          this.dirty = true;
          return;
        }

        if (this.dragAction === 'brush') {
          const curT = this._xToTick(
            Math.max(L.plotX, Math.min(L.plotX + L.plotW, x)),
            L.plotX,
            L.plotW,
            this.state.viewStart,
            this.state.viewEnd
          );
          const a = Math.max(this.state.historyStart, Math.min(this.state.nowTick, Math.round(Math.min(this.dragStartT, curT))));
          const b = Math.max(this.state.historyStart, Math.min(this.state.nowTick, Math.round(Math.max(this.dragStartT, curT))));
          this.state.brushStart = a;
          this.state.brushEnd = b;
          this.dirty = true;
          return;
        }

        if (this.dragAction && this.dragAction.startsWith('mini-')) {
          const hStart = this.state.historyStart;
          const hEnd = this.state.nowTick;
          const fullSpan = Math.max(1, hEnd - hStart);
          const dt = ((x - this.dragStartX) / Math.max(1, L.plotW)) * fullSpan;

          if (this.dragAction === 'mini-move') {
            const span = this.dragOrigViewEnd - this.dragOrigViewStart;
            let ns = this.dragOrigViewStart + dt;
            let ne = this.dragOrigViewEnd + dt;
            if (ns < hStart) { ns = hStart; ne = Math.min(hEnd, ns + span); }
            if (ne > hEnd) { ne = hEnd; ns = Math.max(hStart, ne - span); }
            this.state.viewStart = ns;
            this.state.viewEnd = ne;
          } else if (this.dragAction === 'mini-left') {
            const ns = Math.max(hStart, Math.min(this.dragOrigViewEnd - 10, this.dragOrigViewStart + dt));
            this.state.viewStart = ns;
          } else if (this.dragAction === 'mini-right') {
            const ne = Math.min(hEnd, Math.max(this.dragOrigViewStart + 10, this.dragOrigViewEnd + dt));
            this.state.viewEnd = ne;
          }
          this.dirty = true;
          return;
        }

        // Update hover cursor & hovered tick/marker
        let hoveringHit = false;
        let hitMarkerId = null;
        for (let i = 0; i < this.markerHits.length; i++) {
          const mh = this.markerHits[i];
          if (x >= mh.x && x <= mh.x + mh.w && y >= mh.y && y <= mh.y + mh.h) {
            hoveringHit = true;
            hitMarkerId = mh.marker.id;
            break;
          }
        }
        for (let i = 0; i < this.removeLaneHits.length; i++) {
          const hb = this.removeLaneHits[i];
          if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
            hoveringHit = true;
            break;
          }
        }

        this.state.hoverMarkerId = hitMarkerId;
        if (y >= L.lanesTop && y <= L.lanesBottom && x >= L.plotX && x <= L.plotX + L.plotW) {
          this.state.hoverTick = Math.round(
            this._xToTick(x, L.plotX, L.plotW, this.state.viewStart, this.state.viewEnd)
          );
          el.style.cursor = hoveringHit ? 'pointer' : this.state.interactionMode === 'pan' ? 'grab' : 'crosshair';
        } else if (y >= L.miniY && y <= L.miniY + L.miniH) {
          this.state.hoverTick = -1;
          el.style.cursor = 'ew-resize';
        } else {
          this.state.hoverTick = -1;
          el.style.cursor = hoveringHit ? 'pointer' : 'default';
        }
        this.dirty = true;
      });

      const endDrag = (e) => {
        if (!this.dragAction) return;
        const action = this.dragAction;
        this.dragAction = null;
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}

        if (action === 'brush') {
          if (
            this.state.brushStart !== null &&
            this.state.brushEnd !== null &&
            this.state.brushEnd - this.state.brushStart >= 2
          ) {
            this.state.setBrush(this.state.brushStart, this.state.brushEnd);
          } else {
            this.state.setBrush(null, null);
          }
        } else {
          this.state.setViewport(this.state.viewStart, this.state.viewEnd);
        }
      };

      el.addEventListener('pointerup', endDrag);
      el.addEventListener('pointercancel', endDrag);

      el.addEventListener('pointerleave', () => {
        if (this.dragAction) return;
        this.hoverX = -1;
        this.hoverY = -1;
        this.state.hoverTick = -1;
        this.state.hoverMarkerId = null;
        this.dirty = true;
      });

      // Smooth wheel zoom (centered on cursor) and horizontal trackpad pan
      el.addEventListener(
        'wheel',
        (e) => {
          if (!this.layout) return;
          e.preventDefault();
          const rect = el.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const L = this.layout;
          const ratio = Math.max(0, Math.min(1, (x - L.plotX) / Math.max(1, L.plotW)));

          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
            const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            this.state.panByFraction((delta / 500) * 0.45);
          } else {
            const factor = e.deltaY > 0 ? 1.18 : 1 / 1.18;
            this.state.zoomByFactor(factor, ratio);
          }
        },
        { passive: false }
      );

      // Double-click clears brush or resets zoom to 90m
      el.addEventListener('dblclick', () => {
        if (this.state.brushStart !== null) {
          this.state.setBrush(null, null);
        } else {
          this.state.zoomPreset(90);
        }
      });
    }

    draw() {
      if (!this.dirty) return false;
      const t0 = performance.now();
      this.dirty = false;

      const canvas = this.canvas;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 50 || rect.height < 50) return false;

      const dpr = window.devicePixelRatio || 1;
      const W = Math.floor(rect.width);
      const H = Math.floor(rect.height);

      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);

      const st = this.state;
      const colors = getChartColors(st.theme);
      this._ensurePatterns(ctx, st.theme, colors);

      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, W, H);

      const plotX = this.padLeft;
      const plotW = Math.max(100, W - this.padLeft - this.padRight);
      const markerY = 4;
      const lanesTop = markerY + this.markerTrackH;
      const miniH = this.minimapH;
      const miniY = H - miniH - 6;
      const axisY = miniY - this.minimapGap - this.axisH;
      const lanesBottom = axisY;
      const totalLanesH = Math.max(80, lanesBottom - lanesTop);

      this.layout = { plotX, plotW, markerY, lanesTop, lanesBottom, axisY, miniY, miniH, W, H };
      this.markerHits = [];
      this.removeLaneHits = [];

      const viewStart = st.viewStart;
      const viewEnd = st.viewEnd;
      const metrics = st.metrics;
      const laneCount = metrics.length;
      const laneGap = 8;
      const laneH = (totalLanesH - laneGap * (laneCount - 1)) / laneCount;

      // 1. Draw vertical time gridlines + Scheduled Event duration bands across all lanes
      this._drawTimeGridAndBands(ctx, colors, plotX, plotW, lanesTop, lanesBottom, axisY, viewStart, viewEnd);

      // 2. Draw each synchronized metric lane
      const laneBounds = [];
      for (let li = 0; li < laneCount; li++) {
        const ly = lanesTop + li * (laneH + laneGap);
        const bounds = this._drawLane(ctx, colors, li, metrics[li], plotX, ly, plotW, laneH, viewStart, viewEnd);
        laneBounds.push(bounds);
      }

      // 3. Draw Brush Selection overlay across all lanes
      if (st.brushStart !== null && st.brushEnd !== null && st.brushEnd > st.brushStart) {
        const bx0 = Math.max(plotX, this._tickToX(st.brushStart, plotX, plotW, viewStart, viewEnd));
        const bx1 = Math.min(plotX + plotW, this._tickToX(st.brushEnd, plotX, plotW, viewStart, viewEnd));
        if (bx1 > bx0 + 1) {
          ctx.fillStyle = colors.brushFill;
          ctx.fillRect(bx0, lanesTop, bx1 - bx0, lanesBottom - lanesTop);
          ctx.strokeStyle = colors.brushStroke;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx0, lanesTop);
          ctx.lineTo(bx0, lanesBottom);
          ctx.moveTo(bx1, lanesTop);
          ctx.lineTo(bx1, lanesBottom);
          ctx.stroke();

          // Brush duration pill at top (keep clear of right-aligned live value readout)
          const pillText = `${CFG.formatTickHM(st.brushStart)}–${CFG.formatTickHM(st.brushEnd)} (${st.brushEnd - st.brushStart}m)`;
          ctx.font = `600 10.5px ${MONO}`;
          const tw = ctx.measureText(pillText).width + 12;
          const px = Math.max(plotX + 4, Math.min(plotX + plotW - tw - 78, (bx0 + bx1) * 0.5 - tw * 0.5));
          ctx.fillStyle = colors.brushStroke;
          ctx.beginPath();
          ctx.roundRect(px, lanesTop + 3, tw, 17, 4);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(pillText, px + 6, lanesTop + 11.5);
        }
      }

      // 4. Draw Live Feed Delay / Disconnection overlay on right trailing edge
      if (st.feedMode === 'delayed' || st.feedMode === 'disconnected') {
        const edgeX = Math.min(plotX + plotW, this._tickToX(st.nowTick, plotX, plotW, viewStart, viewEnd));
        const zoneW = Math.max(58, Math.min(130, plotW * 0.14));
        const zx = Math.max(plotX, edgeX - zoneW * 0.35);
        const zw = Math.min(plotX + plotW - zx, zoneW);
        if (zw > 12) {
          ctx.fillStyle = st.feedMode === 'disconnected' ? this._discPattern : this._stalePattern;
          ctx.fillRect(zx, lanesTop, zw, lanesBottom - lanesTop);
          ctx.strokeStyle = st.feedMode === 'disconnected' ? colors.critLine : colors.warnLine;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(zx, lanesTop);
          ctx.lineTo(zx, lanesBottom);
          ctx.stroke();
          ctx.setLineDash([]);

          const badge = st.feedMode === 'disconnected' ? '⊘ 연결 끊김 (최신 미수신)' : '▲ 수신 지연 (+45s)';
          ctx.font = `600 10.5px ${SANS}`;
          const bw = ctx.measureText(badge).width + 12;
          const bx = Math.max(plotX + 4, plotX + plotW - bw - 4);
          ctx.fillStyle = st.feedMode === 'disconnected' ? colors.lanes[2] : colors.lanes[1];
          ctx.beginPath();
          ctx.roundRect(bx, lanesTop + 4, bw, 18, 4);
          ctx.fill();
          ctx.fillStyle = st.feedMode === 'disconnected' ? '#FFFFFF' : '#111827';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(badge, bx + 6, lanesTop + 13);
        }
      }

      // 5. Draw Top Marker Track (Deploys & Scheduled Events)
      this._drawMarkerTrack(ctx, colors, plotX, markerY, plotW, this.markerTrackH, lanesTop, lanesBottom, viewStart, viewEnd);

      // 6. Draw 24h Overview Minimap Scrubber
      this._drawMinimap(ctx, colors, plotX, miniY, plotW, miniH);

      // 7. Draw Hover Crosshair & Canvas-native Multi-Lane Tooltip (zero DOM reflow!)
      if (st.hoverTick >= 0 && st.hoverTick >= viewStart - 1 && st.hoverTick <= viewEnd + 1 && !this.dragAction) {
        this._drawCrosshair(ctx, colors, plotX, plotW, lanesTop, lanesBottom, viewStart, viewEnd, laneBounds);
      }

      ctx.restore();

      this.lastDrawMs = performance.now() - t0;
      this.drawCount++;
      return true;
    }

    _drawTimeGridAndBands(ctx, colors, plotX, plotW, lanesTop, lanesBottom, axisY, viewStart, viewEnd) {
      const span = viewEnd - viewStart;
      // Pick clean human-readable minute intervals
      const steps = [2, 5, 10, 15, 30, 60, 120, 180, 240];
      let step = 60;
      for (let i = 0; i < steps.length; i++) {
        if (span / steps[i] <= Math.max(5, Math.floor(plotW / 86))) {
          step = steps[i];
          break;
        }
      }

      // Draw scheduled event duration bands behind data
      for (let i = 0; i < CFG.MARKERS.length; i++) {
        const mk = CFG.MARKERS[i];
        if (mk.type === 'event' && mk.endTick && mk.endTick >= viewStart && mk.tick <= viewEnd) {
          const x0 = Math.max(plotX, this._tickToX(mk.tick, plotX, plotW, viewStart, viewEnd));
          const x1 = Math.min(plotX + plotW, this._tickToX(mk.endTick, plotX, plotW, viewStart, viewEnd));
          if (x1 > x0) {
            ctx.fillStyle = colors.eventBand;
            ctx.fillRect(x0, lanesTop, x1 - x0, lanesBottom - lanesTop);
          }
        }
      }

      // Grid lines & X-axis labels
      const firstTick = Math.ceil(viewStart / step) * step;
      ctx.font = `500 10.5px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (let t = firstTick; t <= viewEnd; t += step) {
        const x = Math.round(this._tickToX(t, plotX, plotW, viewStart, viewEnd)) + 0.5;
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, lanesTop);
        ctx.lineTo(x, lanesBottom);
        ctx.stroke();

        ctx.fillStyle = colors.axisText;
        ctx.fillText(CFG.formatTickHM(t), x, axisY + 5);
      }

      // NOW marker if visible
      if (this.state.nowTick >= viewStart && this.state.nowTick <= viewEnd) {
        const nx = Math.round(this._tickToX(this.state.nowTick, plotX, plotW, viewStart, viewEnd)) + 0.5;
        ctx.strokeStyle = colors.lanes[0];
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(nx, lanesTop);
        ctx.lineTo(nx, lanesBottom);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    _drawLane(ctx, colors, laneIdx, metricId, plotX, ly, plotW, laneH, viewStart, viewEnd) {
      const st = this.state;
      const mCfg = CFG.METRIC_BY_ID[metricId];
      const ser = st.engine.getSeries(metricId, st.region, st.serverIndex);
      const vals = ser.values;
      const headerH = 22;
      const yTop = ly + headerH;
      const yBot = ly + laneH - 6;
      const innerH = Math.max(24, yBot - yTop);

      // Lane card background & subtle border
      ctx.fillStyle = colors.laneBg;
      ctx.fillRect(plotX, ly, plotW, laneH);
      ctx.strokeStyle = colors.divider;
      ctx.lineWidth = 1;
      ctx.strokeRect(plotX + 0.5, ly + 0.5, plotW - 1, laneH - 1);

      const tStart = Math.max(0, Math.floor(viewStart));
      const tEnd = Math.min(st.nowTick, Math.ceil(viewEnd));

      // Compute dynamic Y scale for visible window (including cohort overlay if applicable)
      let yMin = Infinity;
      let yMax = -Infinity;
      for (let t = tStart; t <= tEnd; t++) {
        const v = vals[t];
        if (!Number.isNaN(v)) {
          if (v < yMin) yMin = v;
          if (v > yMax) yMax = v;
        }
        if (ser.max && !Number.isNaN(ser.max[t])) {
          if (ser.max[t] > yMax) yMax = ser.max[t];
        }
        if (ser.min && !Number.isNaN(ser.min[t])) {
          if (ser.min[t] < yMin) yMin = ser.min[t];
        }
      }

      // Include selected GPU cohort series in Y-scale when showing client_crash
      let cohortArr = null;
      if (metricId === 'client_crash' && st.selectedCohort) {
        cohortArr = st.engine.getCohortSeries(st.selectedCohort.verIdx, st.selectedCohort.gpuIdx);
        for (let t = tStart; t <= tEnd; t++) {
          const cv = cohortArr[t];
          if (!Number.isNaN(cv)) {
            if (cv < yMin) yMin = cv;
            if (cv > yMax) yMax = cv;
          }
        }
      }

      if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
        yMin = 0;
        yMax = mCfg.base * 2 || 100;
      }

      // Sensible padding & floor so flat metrics (like global crash 0.18% -> 0.42%) don't look artificially giant!
      if (metricId === 'client_crash' && !cohortArr) {
        yMin = 0;
        yMax = Math.max(yMax * 1.25, 2.5); // Keep 0..2.5% scale so 0.18%->0.42% truly looks subtle!
      } else if (metricId === 'db_conn_pct' || metricId === 'cpu_pct' || metricId === 'mem_pct') {
        yMin = Math.max(0, Math.min(yMin - 5, 20));
        yMax = Math.min(100, Math.max(yMax + 5, 85));
      } else if (metricId === 'match_success') {
        yMin = Math.max(50, Math.min(yMin - 2, 95));
        yMax = 100.5;
      } else {
        const range = Math.max(yMax - yMin, mCfg.minSigma * 3);
        yMin = Math.max(0, yMin - range * 0.12);
        yMax = yMax + range * 0.14;
      }

      const valToY = (v) => yBot - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * innerH;

      // Horizontal Y ticks (3 lines)
      ctx.font = `500 10px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const yTicks = [yMin, (yMin + yMax) * 0.5, yMax];
      for (let i = 0; i < yTicks.length; i++) {
        const tv = yTicks[i];
        const yy = Math.round(valToY(tv)) + 0.5;
        if (i === 1) {
          ctx.strokeStyle = colors.grid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(plotX, yy);
          ctx.lineTo(plotX + plotW, yy);
          ctx.stroke();
        }
        ctx.fillStyle = colors.axisText;
        ctx.fillText(mCfg.fmt(tv), plotX - 6, yy);
      }

      // Optional warning/critical threshold dashed guide when inside Y range
      if (mCfg.dir === 'high' && mCfg.warn < yMax && mCfg.warn > yMin) {
        const wy = Math.round(valToY(mCfg.warn)) + 0.5;
        ctx.strokeStyle = colors.warnLine;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(plotX, wy);
        ctx.lineTo(plotX + plotW, wy);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (mCfg.dir === 'low' && mCfg.warn > yMin && mCfg.warn < yMax) {
        const wy = Math.round(valToY(mCfg.warn)) + 0.5;
        ctx.strokeStyle = colors.warnLine;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(plotX, wy);
        ctx.lineTo(plotX + plotW, wy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Clip plotting area
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotX + 1, yTop - 2, plotW - 2, innerH + 4);
      ctx.clip();

      // Detect and shade NaN / partial-missing telemetry gaps FIRST (never draw as 0!)
      let gapStart = -1;
      const gapSpans = [];
      for (let t = tStart; t <= tEnd + 1; t++) {
        const isMissing =
          t <= tEnd &&
          (Number.isNaN(vals[t]) || (ser.valid && ser.valid[t] < 0.96));
        if (isMissing && gapStart === -1) {
          gapStart = t;
        } else if (!isMissing && gapStart !== -1) {
          gapSpans.push([gapStart, t - 1]);
          gapStart = -1;
        }
      }

      for (let g = 0; g < gapSpans.length; g++) {
        const [gs, ge] = gapSpans[g];
        const gx0 = this._tickToX(gs - 0.5, plotX, plotW, viewStart, viewEnd);
        const gx1 = this._tickToX(ge + 0.5, plotX, plotW, viewStart, viewEnd);
        const gw = Math.max(4, gx1 - gx0);
        ctx.fillStyle = this._gapPattern;
        ctx.fillRect(gx0, yTop, gw, innerH);
        ctx.strokeStyle = colors.gapStripe;
        ctx.lineWidth = 1;
        ctx.strokeRect(gx0, yTop, gw, innerH);

        if (gw >= 42 && laneIdx === 0) {
          const isFullNaN = Number.isNaN(vals[gs]);
          const lbl = isFullNaN ? `⊘ 누락 ${ge - gs + 1}m` : `⊘ 일부누락 ${ge - gs + 1}m`;
          ctx.font = `600 9.5px ${SANS}`;
          ctx.fillStyle = colors.gapText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, gx0 + gw * 0.5, yTop + 12);
        }
      }

      // Draw min..max server spread envelope (if region or global)
      if (ser.min && ser.max) {
        ctx.fillStyle = colors.envelope;
        let segStart = -1;
        for (let t = tStart; t <= tEnd + 1; t++) {
          const ok = t <= tEnd && !Number.isNaN(ser.min[t]) && !Number.isNaN(ser.max[t]);
          if (ok && segStart === -1) segStart = t;
          else if (!ok && segStart !== -1) {
            const segEnd = t - 1;
            ctx.beginPath();
            for (let k = segStart; k <= segEnd; k++) {
              const x = this._tickToX(k, plotX, plotW, viewStart, viewEnd);
              const y = valToY(ser.max[k]);
              if (k === segStart) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            for (let k = segEnd; k >= segStart; k--) {
              const x = this._tickToX(k, plotX, plotW, viewStart, viewEnd);
              const y = valToY(ser.min[k]);
              ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
            segStart = -1;
          }
        }
      }

      // Draw main metric series line (breaking cleanly across NaN!)
      const lineColor = colors.lanes[laneIdx % colors.lanes.length];
      const fillColor = colors.laneFills[laneIdx % colors.laneFills.length];

      // Area fill under primary line
      ctx.fillStyle = fillColor;
      let segStart = -1;
      for (let t = tStart; t <= tEnd + 1; t++) {
        const ok = t <= tEnd && !Number.isNaN(vals[t]);
        if (ok && segStart === -1) segStart = t;
        else if (!ok && segStart !== -1) {
          const segEnd = t - 1;
          ctx.beginPath();
          const xFirst = this._tickToX(segStart, plotX, plotW, viewStart, viewEnd);
          const xLast = this._tickToX(segEnd, plotX, plotW, viewStart, viewEnd);
          ctx.moveTo(xFirst, yBot);
          for (let k = segStart; k <= segEnd; k++) {
            ctx.lineTo(this._tickToX(k, plotX, plotW, viewStart, viewEnd), valToY(vals[k]));
          }
          ctx.lineTo(xLast, yBot);
          ctx.closePath();
          ctx.fill();
          segStart = -1;
        }
      }

      // Stroke primary line (with distinct dash style for secondary lanes / colorblind clarity)
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = laneIdx === 0 ? 2 : 1.75;
      if (st.patternBoost && laneIdx === 1) ctx.setLineDash([7, 3]);
      else if (st.patternBoost && laneIdx === 2) ctx.setLineDash([3, 3]);
      else if (st.patternBoost && laneIdx === 3) ctx.setLineDash([8, 3, 2, 3]);
      else ctx.setLineDash([]);

      ctx.beginPath();
      let penDown = false;
      for (let t = tStart; t <= tEnd; t++) {
        const v = vals[t];
        if (Number.isNaN(v)) {
          penDown = false;
          continue;
        }
        const x = this._tickToX(t, plotX, plotW, viewStart, viewEnd);
        const y = valToY(v);
        if (!penDown) {
          ctx.moveTo(x, y);
          penDown = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw selected GPU cohort comparison overlay on client_crash lane
      if (cohortArr) {
        ctx.strokeStyle = colors.cohortColor;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 3]);
        ctx.beginPath();
        let cPen = false;
        for (let t = tStart; t <= tEnd; t++) {
          const cv = cohortArr[t];
          if (Number.isNaN(cv)) { cPen = false; continue; }
          const x = this._tickToX(t, plotX, plotW, viewStart, viewEnd);
          const y = valToY(cv);
          if (!cPen) { ctx.moveTo(x, y); cPen = true; }
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();

      // Lane header strip (metric title, scope, latest value, remove button)
      const latestVal = vals[st.nowTick];
      const latestStr =
        st.feedMode === 'disconnected'
          ? `마지막 ${Number.isNaN(latestVal) ? '누락' : mCfg.fmt(latestVal)}`
          : Number.isNaN(latestVal)
          ? '⊘ 데이터 누락'
          : mCfg.fmt(latestVal);

      // Shape + color legend dot for lane
      ctx.fillStyle = lineColor;
      if (laneIdx === 0) {
        ctx.beginPath();
        ctx.arc(plotX + 11, ly + 11, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (laneIdx === 1) {
        ctx.fillRect(plotX + 8, ly + 8, 6.5, 6.5);
      } else if (laneIdx === 2) {
        ctx.beginPath();
        ctx.moveTo(plotX + 11, ly + 7);
        ctx.lineTo(plotX + 15, ly + 14.5);
        ctx.lineTo(plotX + 7, ly + 14.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(plotX + 11, ly + 7);
        ctx.lineTo(plotX + 15, ly + 11);
        ctx.lineTo(plotX + 11, ly + 15);
        ctx.lineTo(plotX + 7, ly + 11);
        ctx.closePath();
        ctx.fill();
      }

      const scopeTag =
        st.serverIndex >= 0
          ? CFG.SERVERS[st.serverIndex].id
          : st.region === 'ALL'
          ? `전체 400대 (${mCfg.agg === 'sum' ? '합계' : mCfg.agg === 'p95' ? 'p95 + min/max' : '평균'})`
          : `${st.region} 80대 (${mCfg.agg === 'sum' ? '합계' : mCfg.agg === 'p95' ? 'p95' : '평균'})`;

      ctx.font = `600 11.5px ${SANS}`;
      ctx.fillStyle = colors.titleText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(mCfg.name, plotX + 20, ly + 11.5);
      const nameW = ctx.measureText(mCfg.name).width;

      ctx.font = `500 10.5px ${SANS}`;
      ctx.fillStyle = colors.subText;
      ctx.fillText(`· ${scopeTag}`, plotX + 26 + nameW, ly + 11.5);

      if (cohortArr) {
        const cLabel = `vs ${CFG.CLIENT_VERSIONS[st.selectedCohort.verIdx].id} ${CFG.GPU_COHORTS[st.selectedCohort.gpuIdx].name}`;
        const scopeW = ctx.measureText(`· ${scopeTag}`).width;
        ctx.fillStyle = colors.cohortColor;
        ctx.font = `600 10.5px ${MONO}`;
        ctx.fillText(cLabel, plotX + 36 + nameW + scopeW, ly + 11.5);
      }

      // Right-aligned live numeric readout + optional remove button
      const rightPad = laneIdx > 0 ? 28 : 10;
      ctx.font = `700 12px ${MONO}`;
      ctx.fillStyle = Number.isNaN(latestVal) ? colors.gapText : lineColor;
      ctx.textAlign = 'right';
      ctx.fillText(latestStr, plotX + plotW - rightPad, ly + 11.5);

      if (laneIdx > 0) {
        const rx = plotX + plotW - 22;
        const ry = ly + 3;
        ctx.fillStyle = colors.subText;
        ctx.font = `600 11px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.fillText('✕', rx + 8, ry + 8.5);
        this.removeLaneHits.push({ x: rx, y: ry, w: 18, h: 17, metricId });
      }

      return { metricId, mCfg, ser, cohortArr, ly, yTop, yBot, yMin, yMax, valToY, lineColor };
    }

    _drawMarkerTrack(ctx, colors, plotX, markerY, plotW, trackH, lanesTop, lanesBottom, viewStart, viewEnd) {
      const visible = CFG.MARKERS.filter((mk) => mk.tick >= viewStart - 1 && mk.tick <= viewEnd + 1);
      ctx.font = `600 10px ${SANS}`;

      let lastLabelRight = -Infinity;
      for (let i = 0; i < visible.length; i++) {
        const mk = visible[i];
        const x = Math.round(this._tickToX(mk.tick, plotX, plotW, viewStart, viewEnd)) + 0.5;
        const isDeploy = mk.type === 'deploy';
        const col = isDeploy ? colors.deployColor : colors.eventColor;
        const isHover = this.state.hoverMarkerId === mk.id;

        // Vertical dashed line down across all lanes
        ctx.strokeStyle = col;
        ctx.globalAlpha = isHover ? 0.95 : 0.52;
        ctx.lineWidth = isHover ? 1.8 : 1.1;
        ctx.setLineDash(isDeploy ? [4, 3] : [2, 2]);
        ctx.beginPath();
        ctx.moveTo(x, markerY + trackH - 2);
        ctx.lineTo(x, lanesBottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Top marker pill
        const icon = isDeploy ? '◆' : '★';
        const shortTitle = `${icon} ${mk.title}`;
        const tw = ctx.measureText(shortTitle).width + 12;
        let px = x - 8;
        if (px < lastLabelRight + 4) px = lastLabelRight + 4;
        if (px + tw > plotX + plotW) px = Math.max(plotX, plotX + plotW - tw);

        ctx.fillStyle = isHover ? col : colors.laneBg;
        ctx.strokeStyle = col;
        ctx.lineWidth = isHover ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(px, markerY + 2, tw, 19, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHover ? '#FFFFFF' : col;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(shortTitle, px + 6, markerY + 11.5);

        this.markerHits.push({ x: px, y: markerY + 2, w: tw, h: 19, marker: mk });
        lastLabelRight = px + tw;
      }
    }

    _drawMinimap(ctx, colors, plotX, miniY, plotW, miniH) {
      const st = this.state;
      const hStart = st.historyStart;
      const hEnd = st.nowTick;
      const ser = st.engine.getSeries(st.primaryMetric, st.region, st.serverIndex);
      const vals = ser.values;

      ctx.fillStyle = colors.miniBg;
      ctx.fillRect(plotX, miniY, plotW, miniH);
      ctx.strokeStyle = colors.divider;
      ctx.lineWidth = 1;
      ctx.strokeRect(plotX + 0.5, miniY + 0.5, plotW - 1, miniH - 1);

      // Compute full 24h min/max
      let mn = Infinity, mx = -Infinity;
      for (let t = hStart; t <= hEnd; t++) {
        const v = vals[t];
        if (!Number.isNaN(v)) {
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
      if (!Number.isFinite(mn)) { mn = 0; mx = 1; }
      const rng = Math.max(1e-6, mx - mn);

      // Draw 24h sparkline (pixel-decimated for blazing speed)
      ctx.strokeStyle = colors.lanes[0];
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let pen = false;
      const step = Math.max(1, Math.floor((hEnd - hStart) / plotW));
      for (let t = hStart; t <= hEnd; t += step) {
        const v = vals[t];
        if (Number.isNaN(v)) { pen = false; continue; }
        const x = this._tickToX(t, plotX, plotW, hStart, hEnd);
        const y = miniY + miniH - 4 - ((v - mn) / rng) * (miniH - 10);
        if (!pen) { ctx.moveTo(x, y); pen = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Tiny marker ticks on minimap
      for (let i = 0; i < CFG.MARKERS.length; i++) {
        const mk = CFG.MARKERS[i];
        if (mk.tick >= hStart && mk.tick <= hEnd) {
          const mxPos = this._tickToX(mk.tick, plotX, plotW, hStart, hEnd);
          ctx.fillStyle = mk.type === 'deploy' ? colors.deployColor : colors.eventColor;
          ctx.fillRect(mxPos - 1, miniY + 1, 2.5, 6);
        }
      }

      // Shade regions outside current viewport
      const wx0 = Math.max(plotX, this._tickToX(st.viewStart, plotX, plotW, hStart, hEnd));
      const wx1 = Math.min(plotX + plotW, this._tickToX(st.viewEnd, plotX, plotW, hStart, hEnd));
      ctx.fillStyle = colors.miniShade;
      if (wx0 > plotX) ctx.fillRect(plotX, miniY, wx0 - plotX, miniH);
      if (wx1 < plotX + plotW) ctx.fillRect(wx1, miniY, plotX + plotW - wx1, miniH);

      // Active viewport frame & handles
      ctx.strokeStyle = colors.miniWinBorder;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx0, miniY + 0.5, Math.max(6, wx1 - wx0), miniH - 1);

      // Left/right grab handles
      ctx.fillStyle = colors.miniWinBorder;
      ctx.fillRect(wx0 - 2, miniY + miniH * 0.25, 4, miniH * 0.5);
      ctx.fillRect(wx1 - 2, miniY + miniH * 0.25, 4, miniH * 0.5);

      // 24h label on left of minimap
      ctx.font = `600 9.5px ${MONO}`;
      ctx.fillStyle = colors.axisText;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('24h', plotX - 8, miniY + miniH * 0.5);
    }

    _drawCrosshair(ctx, colors, plotX, plotW, lanesTop, lanesBottom, viewStart, viewEnd, laneBounds) {
      const t = this.state.hoverTick;
      if (t < 0 || t > this.state.nowTick) return;
      const x = Math.round(this._tickToX(t, plotX, plotW, viewStart, viewEnd)) + 0.5;
      if (x < plotX || x > plotX + plotW) return;

      ctx.strokeStyle = colors.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, lanesTop);
      ctx.lineTo(x, lanesBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Highlight dots on each lane & prepare tooltip rows
      const rows = [];
      for (let i = 0; i < laneBounds.length; i++) {
        const lb = laneBounds[i];
        const v = lb.ser.values[t];
        if (!Number.isNaN(v)) {
          const y = lb.valToY(v);
          ctx.fillStyle = lb.lineColor;
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = colors.bg;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        rows.push({
          color: lb.lineColor,
          label: lb.mCfg.short,
          val: Number.isNaN(v) ? '⊘ 누락' : lb.mCfg.fmt(v),
        });
        if (lb.cohortArr && !Number.isNaN(lb.cohortArr[t])) {
          const cv = lb.cohortArr[t];
          ctx.fillStyle = colors.cohortColor;
          ctx.beginPath();
          ctx.arc(x, lb.valToY(cv), 4, 0, Math.PI * 2);
          ctx.fill();
          rows.push({
            color: colors.cohortColor,
            label: CFG.GPU_COHORTS[this.state.selectedCohort.gpuIdx].name.replace(/^(NVIDIA|AMD|Intel)\s+/, ''),
            val: cv.toFixed(2) + '%',
          });
        }
      }

      // Floating canvas tooltip box
      const boxW = 196;
      const boxH = 26 + rows.length * 17 + 6;
      let bx = x + 12;
      if (bx + boxW > plotX + plotW) bx = x - boxW - 12;
      const by = Math.max(lanesTop + 6, Math.min(lanesBottom - boxH - 6, this.hoverY - 14));

      ctx.fillStyle = colors.tooltipBg;
      ctx.strokeStyle = colors.tooltipBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = `700 11px ${MONO}`;
      ctx.fillStyle = colors.tooltipText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(CFG.formatTickFull(t), bx + 10, by + 7);

      for (let i = 0; i < rows.length; i++) {
        const ry = by + 26 + i * 17;
        ctx.fillStyle = rows[i].color;
        ctx.fillRect(bx + 10, ry + 3, 7, 7);
        ctx.font = `500 10.5px ${SANS}`;
        ctx.fillStyle = colors.tooltipMuted;
        ctx.textAlign = 'left';
        ctx.fillText(rows[i].label, bx + 22, ry);
        ctx.font = `700 10.5px ${MONO}`;
        ctx.fillStyle = colors.tooltipText;
        ctx.textAlign = 'right';
        ctx.fillText(rows[i].val, bx + boxW - 10, ry);
      }
    }
  }

  LiveOps.ChartCanvas = ChartCanvas;
})(window);


/* === cohortView.js === */
// Interactive GPU x Client Version Cohort Crash Breakdown Matrix
// Exposes hidden cohort anomalies (like Scenario 2) purely through visual segmentation
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function renderCohortView(container, state) {
    if (!container) return;
    const tEnd = state.brushEnd !== null ? state.brushEnd : state.nowTick;
    const tStart = state.brushStart !== null ? state.brushStart : Math.max(state.historyStart, tEnd - 15);
    const cm = state.engine.getCohortMatrix(tStart, tEnd);
    const avgCrash = state.engine.globMean[5][tEnd];

    const share0Pct = (cm.share0 * 100).toFixed(1);
    const share1Pct = (cm.share1 * 100).toFixed(1);

    function cellClass(val) {
      if (Number.isNaN(val)) return 'cohort-cell cell-na';
      if (val >= 3.0) return 'cohort-cell cell-crit';
      if (val >= 1.0) return 'cohort-cell cell-warn';
      return 'cohort-cell cell-ok';
    }

    function cellShape(val) {
      if (Number.isNaN(val)) return '—';
      if (val >= 3.0) return '◆';
      if (val >= 1.0) return '▲';
      return '●';
    }

    const rowsHtml = cm.rows
      .map((r) => {
        const sharePct = (r.gpu.share * 100).toFixed(1);
        const v0 = r.v1420;
        const v1 = r.v1421;
        const ratio = !Number.isNaN(v1) && v0 > 0.01 ? v1 / v0 : null;
        const sel0 = state.selectedCohort && state.selectedCohort.verIdx === 0 && state.selectedCohort.gpuIdx === r.gpuIndex;
        const sel1 = state.selectedCohort && state.selectedCohort.verIdx === 1 && state.selectedCohort.gpuIdx === r.gpuIndex;

        return `
          <tr>
            <td class="cohort-gpu-name">
              <span class="gpu-vendor vendor-${r.gpu.vendor.toLowerCase()}">${r.gpu.vendor}</span>
              <span>${r.gpu.name}</span>
            </td>
            <td class="cohort-share mono">${sharePct}%</td>
            <td>
              <button type="button" class="${cellClass(v0)} ${sel0 ? 'is-selected' : ''}"
                      data-cohort-ver="0" data-cohort-gpu="${r.gpuIndex}"
                      title="클릭하여 v1.42.0 · ${r.gpu.name} 시계열을 차트에 겹쳐 보기">
                <span class="cell-shape">${cellShape(v0)}</span>
                <span class="cell-val mono">${Number.isNaN(v0) ? '미수신' : v0.toFixed(2) + '%'}</span>
              </button>
            </td>
            <td>
              ${
                Number.isNaN(v1)
                  ? `<div class="cohort-cell cell-na"><span class="cell-val mono">배포 전</span></div>`
                  : `<button type="button" class="${cellClass(v1)} ${sel1 ? 'is-selected' : ''}"
                            data-cohort-ver="1" data-cohort-gpu="${r.gpuIndex}"
                            title="클릭하여 v1.42.1 · ${r.gpu.name} 시계열을 차트에 겹쳐 보기">
                      <span class="cell-shape">${cellShape(v1)}</span>
                      <span class="cell-val mono">${v1.toFixed(2)}%</span>
                      ${ratio !== null && ratio >= 2 ? `<span class="cell-mult mono">${ratio.toFixed(0)}×</span>` : ''}
                    </button>`
              }
            </td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="cohort-panel">
        <div class="cohort-head">
          <div>
            <h2 class="cohort-title">클라이언트 크래시 세그먼트 매트릭스 (GPU × 빌드 버전)</h2>
            <p class="cohort-sub">
              집계 구간: <span class="mono">${CFG.formatTickHM(tStart)} ~ ${CFG.formatTickHM(tEnd)}</span>
              · 전체 가중 평균 크래시: <strong class="mono">${Number.isNaN(avgCrash) ? '-' : avgCrash.toFixed(2) + '%'}</strong>
              · 세그먼트 최대/중앙 배율: <strong class="mono ${cm.skew > 5 ? 'text-crit' : ''}">${cm.skew.toFixed(1)}×</strong>
            </p>
          </div>
          <div class="cohort-head-actions">
            <button type="button" class="btn btn-sm" id="btn-back-timeline">← 시계열 차트로 돌아가기 (g)</button>
          </div>
        </div>

        <div class="cohort-rollout-bar">
          <div class="rollout-label">
            <span>빌드 점유율 분포</span>
            <span class="mono">v1.42.0: ${share0Pct}%  |  v1.42.1: ${share1Pct}%</span>
          </div>
          <div class="rollout-track">
            <div class="rollout-seg seg-v0" style="width:${share0Pct}%"></div>
            <div class="rollout-seg seg-v1" style="width:${share1Pct}%"></div>
          </div>
        </div>

        <div class="cohort-table-wrap">
          <table class="cohort-table">
            <thead>
              <tr>
                <th>GPU 모델</th>
                <th class="num">유저 비중</th>
                <th>v1.42.0 (이전)</th>
                <th>v1.42.1 (00:30 배포)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <div class="cohort-foot">
          <span>셀을 클릭하면 해당 GPU × 빌드 시계열이 전체 평균 크래시 차트 위에 점선으로 겹쳐 표시됩니다.</span>
          <div class="cohort-legend">
            <span><i class="leg-ok">●</i> 정상 (&lt;1%)</span>
            <span><i class="leg-warn">▲</i> 주의 (1~3%)</span>
            <span><i class="leg-crit">◆</i> 급증 (3%+, 빗금)</span>
          </div>
        </div>
      </div>
    `;
  }

  LiveOps.CohortView = {
    renderCohortView,
  };
})(window);


/* === demo.js === */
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


/* === ui.js === */
// Full UI controller: DOM rendering, keyboard navigation (j/k, /, Cmd+K, shortcuts),
// command palette, quick search, modals, marker popover, undo toast, and accessibility.
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSparkSvg(values, baseMean) {
    if (!values || values.length < 2) return '';
    const valid = values.filter((v) => !Number.isNaN(v));
    if (valid.length < 2) return '';
    let mn = Math.min(...valid, Number.isNaN(baseMean) ? Infinity : baseMean);
    let mx = Math.max(...valid, Number.isNaN(baseMean) ? -Infinity : baseMean);
    const rng = Math.max(1e-6, mx - mn);
    const W = 82, H = 22, pad = 2;
    const pts = [];
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (Number.isNaN(v)) continue;
      const x = pad + (i / (values.length - 1)) * (W - pad * 2);
      const y = H - pad - ((v - mn) / rng) * (H - pad * 2);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const baseY = Number.isNaN(baseMean)
      ? -10
      : H - pad - ((baseMean - mn) / rng) * (H - pad * 2);
    return `
      <svg class="corr-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true">
        ${
          baseY >= 0 && baseY <= H
            ? `<line x1="0" y1="${baseY.toFixed(1)}" x2="${W}" y2="${baseY.toFixed(1)}" stroke="var(--border-strong)" stroke-dasharray="2 2" stroke-width="1"/>`
            : ''
        }
        <polyline fill="none" stroke="var(--accent)" stroke-width="1.6" points="${pts.join(' ')}" />
      </svg>
    `;
  }

  class UIController {
    constructor(state, chartCanvas) {
      this.state = state;
      this.chartCanvas = chartCanvas;
      this.demo = null;
      this.activeNoteTag = '관찰';
      this.paletteOpen = false;
      this.paletteItems = [];
      this.paletteIdx = 0;
      this.searchItems = [];
      this.searchIdx = 0;
      this.toastTimer = null;

      this.regionCanvases = [];
      this.cohortSparkCanvas = null;

      this._buildStaticSkeleton();
      this._bindGlobalEvents();
      this._bindKeyboard();

      document.documentElement.setAttribute('data-theme', state.theme);
      document.documentElement.setAttribute('data-cb-boost', state.patternBoost ? '1' : '0');

      this.renderAll();
    }

    setDemoController(demo) {
      this.demo = demo;
    }

    _buildStaticSkeleton() {
      // Build 5 Region cards + 1 Client Cohort mini card in fleet-strip
      const strip = document.getElementById('fleet-strip');
      strip.innerHTML =
        CFG.REGIONS.map(
          (reg, idx) => `
          <div class="region-card" data-region-card="${reg.id}" tabindex="0" role="button" aria-label="${reg.id} 리전 80대 서버 상태">
            <div class="region-head">
              <span class="region-name">
                <span class="reg-shape" id="reg-shape-${idx}">●</span>
                <span class="mono">${reg.id}</span>
              </span>
              <span class="region-badge mono" id="reg-badge-${idx}">80/80</span>
            </div>
            <canvas class="region-canvas" id="reg-canvas-${idx}" data-region-idx="${idx}"></canvas>
            <div class="region-foot">
              <span>${reg.label} · 80대</span>
              <span class="mono" id="reg-foot-${idx}">CCU -</span>
            </div>
          </div>
        `
        ).join('') +
        `
          <button type="button" class="cohort-mini-card" id="cohort-mini-card" aria-label="클라이언트 GPU 코호트 크래시 편차 보기">
            <div class="region-head">
              <span class="region-name">
                <span id="cohort-mini-shape">●</span>
                <span>클라이언트</span>
              </span>
              <span class="region-badge mono" id="cohort-mini-badge">1.0×</span>
            </div>
            <canvas class="cohort-spark-canvas" id="cohort-spark-canvas"></canvas>
            <div class="region-foot">
              <span>GPU × 빌드</span>
              <span class="mono" id="cohort-mini-foot">평균 -</span>
            </div>
          </button>
        `;

      this.regionCanvases = CFG.REGIONS.map((_, idx) => document.getElementById(`reg-canvas-${idx}`));
      this.cohortSparkCanvas = document.getElementById('cohort-spark-canvas');

      // Populate metric dropdown
      const mSel = document.getElementById('metric-select');
      mSel.innerHTML = CFG.METRICS.map(
        (m) => `<option value="${m.id}">${m.name} (${m.unit})</option>`
      ).join('');
    }

    _bindGlobalEvents() {
      const st = this.state;

      // Region cards & 400-server cell hover/click
      const hud = document.getElementById('server-hud');
      this.regionCanvases.forEach((cv, rIdx) => {
        const reg = CFG.REGIONS[rIdx];
        cv.addEventListener('pointermove', (e) => {
          const sIdx = LiveOps.FleetCanvas.hitTestRegionMatrix(cv, e.clientX, e.clientY);
          if (sIdx !== st.hoverServerIndex) {
            st.hoverServerIndex = sIdx;
            this.renderFleetCanvases();
          }
          if (sIdx >= 0) {
            const srv = CFG.SERVERS[sIdx];
            const t = st.nowTick;
            const status = st.engine.getServerStatus(sIdx, t, st.feedMode);
            const stText =
              status === 2 ? '◆ 긴급' : status === 1 ? '▲ 주의' : status === -1 ? '⊘ 미수신' : '● 정상';
            const dbv = st.engine.getServerValue(sIdx, 1, t);
            const mp = st.engine.getServerValue(sIdx, 0, t);
            const dq = st.engine.getServerValue(sIdx, 3, t);
            const ccu = st.engine.getServerValue(sIdx, 2, t);
            hud.innerHTML = `
              <div class="server-hud-title">
                <span class="mono">${srv.id}</span>
                <span>${stText}</span>
              </div>
              <div class="server-hud-grid mono">
                <span>역할</span><strong>${srv.roleLabel} (${srv.roleName})</strong>
                <span>DB 커넥션</span><strong>${Number.isNaN(dbv) ? '누락' : dbv.toFixed(1) + '%'}</strong>
                <span>매치 p99</span><strong>${Number.isNaN(mp) ? '누락' : Math.round(mp) + 'ms'}</strong>
                <span>DB 대기열</span><strong>${Number.isNaN(dq) ? '누락' : Math.round(dq) + ' req'}</strong>
                <span>CCU</span><strong>${Number.isNaN(ccu) ? '누락' : Math.round(ccu) + '명'}</strong>
              </div>
            `;
            hud.classList.add('is-visible');
            const hx = Math.min(window.innerWidth - 220, e.clientX + 14);
            const hy = Math.min(window.innerHeight - 140, e.clientY + 14);
            hud.style.left = hx + 'px';
            hud.style.top = hy + 'px';
          } else {
            hud.classList.remove('is-visible');
          }
        });

        cv.addEventListener('pointerleave', () => {
          if (st.hoverServerIndex !== -1) {
            st.hoverServerIndex = -1;
            this.renderFleetCanvases();
          }
          hud.classList.remove('is-visible');
        });

        cv.addEventListener('click', (e) => {
          e.stopPropagation();
          const sIdx = LiveOps.FleetCanvas.hitTestRegionMatrix(cv, e.clientX, e.clientY);
          if (sIdx >= 0) {
            if (st.serverIndex === sIdx) st.setServer(-1);
            else st.setServer(sIdx);
          } else {
            st.setRegion(st.region === reg.id && st.serverIndex < 0 ? 'ALL' : reg.id);
          }
        });
      });

      document.querySelectorAll('[data-region-card]').forEach((card) => {
        const regId = card.getAttribute('data-region-card');
        card.addEventListener('click', () => {
          if (st.region === regId && st.serverIndex < 0) st.setRegion('ALL');
          else st.setRegion(regId);
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (st.region === regId && st.serverIndex < 0) st.setRegion('ALL');
            else st.setRegion(regId);
          }
        });
      });

      document.getElementById('cohort-mini-card').addEventListener('click', () => {
        st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort');
      });

      // Top bar controls
      document.getElementById('scenario-select').addEventListener('change', (e) => {
        const v = e.target.value;
        if (v === 'demo') {
          if (this.demo) this.demo.start();
        } else {
          if (this.demo && st.demoActive) this.demo.stop();
          st.applyScenario(v);
        }
      });

      document.getElementById('btn-theme').addEventListener('click', () => st.toggleTheme());
      document.getElementById('btn-cb-boost').addEventListener('click', () => st.togglePatternBoost());
      document.getElementById('btn-palette').addEventListener('click', () => this.openPalette());
      document.getElementById('btn-help').addEventListener('click', () => this.openHelpModal());
      document.getElementById('btn-share').addEventListener('click', () => this.copyShareLink());

      // Feed dropdown
      const feedBtn = document.getElementById('btn-feed');
      const feedMenu = document.getElementById('feed-menu');
      feedBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        feedMenu.classList.toggle('is-open');
      });
      feedMenu.addEventListener('click', (e) => {
        const item = e.target.closest('[data-feed-mode]');
        if (!item) return;
        st.setFeedMode(item.getAttribute('data-feed-mode'));
        feedMenu.classList.remove('is-open');
      });
      document.getElementById('btn-feed-recover').addEventListener('click', () => {
        st.setFeedMode('live');
      });

      // Chart toolbar controls
      document.getElementById('metric-select').addEventListener('change', (e) => {
        st.setPrimaryMetric(e.target.value);
      });
      document.querySelectorAll('[data-zoom-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.zoomPreset(parseInt(btn.getAttribute('data-zoom-min'), 10));
        });
      });
      document.getElementById('btn-mode-brush').addEventListener('click', () => {
        st.interactionMode = 'brush';
        this.renderToolbar();
      });
      document.getElementById('btn-mode-pan').addEventListener('click', () => {
        st.interactionMode = 'pan';
        this.renderToolbar();
      });
      document.getElementById('btn-toggle-cohort').addEventListener('click', () => {
        st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort');
      });
      document.getElementById('btn-live-toggle').addEventListener('click', () => {
        st.toggleLivePaused();
      });

      // Drawer tabs
      document.querySelectorAll('[data-drawer-tab]').forEach((tab) => {
        tab.addEventListener('click', () => {
          st.setActiveTab(tab.getAttribute('data-drawer-tab'));
        });
      });

      // Cohort Matrix cell clicks (delegated)
      document.getElementById('cohort-stage').addEventListener('click', (e) => {
        if (e.target.closest('#btn-back-timeline')) {
          st.setViewMode('timeline');
          return;
        }
        const cell = e.target.closest('[data-cohort-ver]');
        if (cell) {
          const v = parseInt(cell.getAttribute('data-cohort-ver'), 10);
          const g = parseInt(cell.getAttribute('data-cohort-gpu'), 10);
          st.setSelectedCohort(v, g);
        }
      });

      // Quick Search '/' dropdown
      const sInput = document.getElementById('quick-search');
      const sDrop = document.getElementById('search-dropdown');
      sInput.addEventListener('input', () => this.updateQuickSearch(sInput.value));
      sInput.addEventListener('focus', () => this.updateQuickSearch(sInput.value));
      sInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (e.key === 'j' && e.ctrlKey)) {
          e.preventDefault();
          this.searchIdx = Math.min(this.searchItems.length - 1, this.searchIdx + 1);
          this._renderSearchDrop();
        } else if (e.key === 'ArrowUp' || (e.key === 'k' && e.ctrlKey)) {
          e.preventDefault();
          this.searchIdx = Math.max(0, this.searchIdx - 1);
          this._renderSearchDrop();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = this.searchItems[this.searchIdx];
          if (chosen) {
            chosen.action();
            sDrop.classList.remove('is-open');
            sInput.value = '';
            sInput.blur();
          }
        } else if (e.key === 'Escape') {
          sDrop.classList.remove('is-open');
          sInput.blur();
        }
      });

      // Command Palette input
      const palInput = document.getElementById('palette-input');
      palInput.addEventListener('input', () => this.updatePalette(palInput.value));
      palInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (e.key === 'j' && e.ctrlKey)) {
          e.preventDefault();
          this.paletteIdx = Math.min(this.paletteItems.length - 1, this.paletteIdx + 1);
          this._renderPaletteList();
        } else if (e.key === 'ArrowUp' || (e.key === 'k' && e.ctrlKey)) {
          e.preventDefault();
          this.paletteIdx = Math.max(0, this.paletteIdx - 1);
          this._renderPaletteList();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const item = this.paletteItems[this.paletteIdx];
          if (item) {
            this.closePalette();
            item.action();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.closePalette();
        }
      });

      // Modal backdrop close clicks
      document.querySelectorAll('.modal-backdrop').forEach((bd) => {
        bd.addEventListener('click', (e) => {
          if (e.target === bd) this.closeAllModals();
        });
      });
      document.getElementById('btn-close-pm').addEventListener('click', () => this.closeAllModals());
      document.getElementById('btn-close-help').addEventListener('click', () => this.closeAllModals());
      document.getElementById('btn-copy-pm').addEventListener('click', () => this.copyPostmortem());
      document.getElementById('btn-dl-pm').addEventListener('click', () => this.downloadPostmortem());

      // Toast Undo
      document.getElementById('toast-undo').addEventListener('click', () => {
        const undone = st.undoLast();
        if (undone) this.showToast(`되돌림: ${undone}`, false);
      });

      // Close popovers on outside click
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.feed-wrap')) feedMenu.classList.remove('is-open');
        if (!e.target.closest('.search-wrap')) sDrop.classList.remove('is-open');
        if (!e.target.closest('#marker-popover') && e.target.id !== 'telemetry-canvas') {
          document.getElementById('marker-popover').classList.remove('is-open');
        }
      });
    }

    _bindKeyboard() {
      const st = this.state;
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

        // Cmd+K / Ctrl+K always opens Command Palette
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (this.paletteOpen) this.closePalette();
          else this.openPalette();
          return;
        }

        // Ctrl+Z / Cmd+Z undo (when not typing)
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isTyping) {
          e.preventDefault();
          const undone = st.undoLast();
          if (undone) this.showToast(`되돌림: ${undone}`, false);
          return;
        }

        if (e.key === 'Escape') {
          const anyModal = document.querySelector('.modal-backdrop.is-open');
          if (anyModal) {
            this.closeAllModals();
            return;
          }
          document.getElementById('marker-popover').classList.remove('is-open');
          if (isTyping) {
            e.target.blur();
            return;
          }
          if (st.brushStart !== null) {
            st.setBrush(null, null);
          } else if (st.serverIndex >= 0) {
            st.setServer(-1);
          } else if (st.region !== 'ALL') {
            st.setRegion('ALL');
          }
          return;
        }

        if (isTyping) return;
        if (document.querySelector('.modal-backdrop.is-open')) return;

        switch (e.key) {
          case '/':
            e.preventDefault();
            document.getElementById('quick-search').focus();
            break;
          case ':':
            e.preventDefault();
            this.openPalette();
            break;
          case '?':
            e.preventDefault();
            this.openHelpModal();
            break;
          case 'j':
            e.preventDefault();
            this._moveCursor(1);
            break;
          case 'k':
            e.preventDefault();
            this._moveCursor(-1);
            break;
          case 'Enter':
            if (document.activeElement === document.body || document.activeElement.closest('.right-drawer')) {
              e.preventDefault();
              this._activateCursor();
            }
            break;
          case 'ArrowLeft':
          case 'h':
            e.preventDefault();
            st.panByFraction(-0.2);
            break;
          case 'ArrowRight':
          case 'l':
            e.preventDefault();
            st.panByFraction(0.2);
            break;
          case '+':
          case '=':
            e.preventDefault();
            st.zoomByFactor(0.7, 0.5);
            break;
          case '-':
            e.preventDefault();
            st.zoomByFactor(1.4, 0.5);
            break;
          case '[':
            e.preventDefault();
            this._nudgeBrush(-1);
            break;
          case ']':
            e.preventDefault();
            this._nudgeBrush(1);
            break;
          case ' ':
            e.preventDefault();
            st.toggleLivePaused();
            break;
          case 'g':
            e.preventDefault();
            st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort');
            break;
          case 't':
            e.preventDefault();
            st.toggleTheme();
            break;
          case 'b':
            e.preventDefault();
            st.interactionMode = 'brush';
            this.renderToolbar();
            break;
          case 'm':
            e.preventDefault();
            st.interactionMode = 'pan';
            this.renderToolbar();
            break;
          case 'n':
            e.preventDefault();
            st.setActiveTab('notes');
            setTimeout(() => {
              const inp = document.getElementById('note-input');
              if (inp) inp.focus();
            }, 10);
            break;
          case 'e':
            e.preventDefault();
            this.openPostmortemModal();
            break;
          case 'a':
            e.preventDefault();
            st.setActiveTab('alerts');
            break;
          case 'c':
            e.preventDefault();
            st.setActiveTab('correlate');
            break;
          case 'u': {
            e.preventDefault();
            const undone = st.undoLast();
            if (undone) this.showToast(`되돌림: ${undone}`, false);
            break;
          }
          case '0':
            st.setRegion('ALL');
            break;
          case '1':
          case '2':
          case '3':
          case '4':
          case '5': {
            const rIdx = parseInt(e.key, 10) - 1;
            if (CFG.REGIONS[rIdx]) st.setRegion(CFG.REGIONS[rIdx].id);
            break;
          }
        }
      });
    }

    _moveCursor(delta) {
      const st = this.state;
      let maxLen = 0;
      if (st.activeTab === 'alerts') maxLen = st.alertGroups.length;
      else if (st.activeTab === 'correlate') maxLen = st.rangeAnalysis ? st.rangeAnalysis.items.length : 0;
      else if (st.activeTab === 'notes') maxLen = st.notes.length;
      if (maxLen === 0) return;

      st.listCursor = Math.max(0, Math.min(maxLen - 1, st.listCursor + delta));
      this.renderDrawer();
      const curEl = document.querySelector('.drawer-body .is-cursor');
      if (curEl) curEl.scrollIntoView({ block: 'nearest' });
    }

    _activateCursor() {
      const st = this.state;
      if (st.activeTab === 'alerts') {
        const g = st.alertGroups[st.listCursor];
        if (g) st.focusAlertGroup(g.id, { autoBrush: true, openCohort: g.viewMode === 'cohort' });
      } else if (st.activeTab === 'correlate' && st.rangeAnalysis) {
        const it = st.rangeAnalysis.items[st.listCursor];
        if (it) st.toggleMetricLane(it.metric.id);
      }
    }

    _nudgeBrush(dir) {
      const st = this.state;
      if (st.brushStart === null || st.brushEnd === null) {
        // Create initial brush centered in current viewport (25% width)
        const mid = (st.viewStart + st.viewEnd) * 0.5;
        const half = Math.max(4, Math.round((st.viewEnd - st.viewStart) * 0.14));
        st.setBrush(mid - half, mid + half);
      } else {
        const step = Math.max(2, Math.round((st.viewEnd - st.viewStart) * 0.05));
        st.setBrush(st.brushStart + dir * step, st.brushEnd + dir * step);
      }
    }

    // --- Render methods ---

    renderAll() {
      this.renderHeader();
      this.renderFleetCanvases();
      this.renderToolbar();
      this.renderMainStage();
      this.renderDrawer();
      this.renderStatusBar();
      if (this.demo) this.demo.renderDock();
    }

    renderHeader() {
      const st = this.state;
      const v = st.verdict;

      document.getElementById('sim-clock').textContent = CFG.formatTickFull(st.nowTick);

      const dot = document.getElementById('brand-dot');
      dot.className = 'brand-dot' + (st.feedMode !== 'live' ? ' is-stale' : st.livePaused ? ' is-paused' : '');

      const vPill = document.getElementById('verdict-pill');
      vPill.className = `verdict-pill level-${v.level}`;
      document.getElementById('verdict-shape').textContent = v.shape;
      document.getElementById('verdict-main').textContent = v.headline;
      document.getElementById('verdict-sub').textContent = v.detail;

      // Feed status pill & hazard banner
      const fBtn = document.getElementById('btn-feed');
      const fBanner = document.getElementById('feed-hazard-banner');
      const fBannerText = document.getElementById('feed-hazard-text');

      if (st.feedMode === 'disconnected') {
        fBtn.className = 'feed-btn is-disconnected';
        fBtn.textContent = '⊘ 연결 끊김 ▾';
        fBanner.className = 'feed-hazard-banner is-visible is-disconnected';
        fBannerText.textContent = `⊘ 텔레메트리 수집 스트림이 끊겼습니다 (마지막 유효 시각 ${CFG.formatTickHM(st.nowTick)}). 표시된 수치는 최신 상태가 아니며 정상으로 판독하면 안 됩니다.`;
      } else if (st.feedMode === 'delayed') {
        fBtn.className = 'feed-btn is-delayed';
        fBtn.textContent = '▲ 지연 +45s ▾';
        fBanner.className = 'feed-hazard-banner is-visible';
        fBannerText.textContent = `▲ 수집 파이프라인 지연(+45초)이 감지되었습니다. 우측 빗금 구간은 미확정 데이터입니다.`;
      } else {
        const ageSec = Math.max(0.1, (Date.now() - st.lastTickWallMs) / 1000).toFixed(1);
        fBtn.className = 'feed-btn';
        fBtn.textContent = st.livePaused ? '❚❚ 일시정지 ▾' : `● 수신 정상 (${ageSec}s) ▾`;
        fBanner.className = 'feed-hazard-banner';
      }

      document.querySelectorAll('#feed-menu [data-feed-mode]').forEach((el) => {
        el.classList.toggle('is-active', el.getAttribute('data-feed-mode') === st.feedMode);
      });

      const scSel = document.getElementById('scenario-select');
      scSel.value = st.demoActive ? 'demo' : st.scenario;

      document.getElementById('btn-theme').textContent = st.theme === 'dark' ? '☀ 밝게' : '☾ 어둡게';
      const cbBtn = document.getElementById('btn-cb-boost');
      cbBtn.classList.toggle('is-active', st.patternBoost);
    }

    renderFleetCanvases() {
      const st = this.state;

      CFG.REGIONS.forEach((reg, rIdx) => {
        const cv = this.regionCanvases[rIdx];
        const counts = LiveOps.FleetCanvas.drawRegionMatrix(cv, rIdx, st);
        const card = document.querySelector(`[data-region-card="${reg.id}"]`);
        const shapeEl = document.getElementById(`reg-shape-${rIdx}`);
        const badgeEl = document.getElementById(`reg-badge-${rIdx}`);
        const footEl = document.getElementById(`reg-foot-${rIdx}`);

        let level = 'ok';
        let shape = '●';
        let badgeText = `${counts.ok}/80`;
        if (counts.stale >= 80) {
          level = 'stale';
          shape = '⊘';
          badgeText = `미수신 ${counts.stale}`;
        } else if (counts.crit > 0) {
          level = 'crit';
          shape = '◆';
          badgeText = `긴급 ${counts.crit}`;
        } else if (counts.warn > 0) {
          level = 'warn';
          shape = '▲';
          badgeText = `주의 ${counts.warn}`;
        } else if (counts.stale > 0) {
          level = 'stale';
          shape = '⊘';
          badgeText = `누락 ${counts.stale}`;
        }

        card.className =
          'region-card' +
          (level !== 'ok' ? ` is-${level}` : '') +
          (st.region === reg.id ? ' is-selected' : '');
        shapeEl.textContent = shape;
        badgeEl.className = `region-badge mono st-${level}`;
        badgeEl.textContent = badgeText;

        const ccu = st.engine.regSum[2 * 5 + rIdx][st.nowTick];
        footEl.textContent = Number.isNaN(ccu) ? '⊘ 누락' : `CCU ${(ccu / 1000).toFixed(1)}k`;
      });

      // Client Cohort mini sparkbar
      const cm = LiveOps.FleetCanvas.drawCohortSparkbar(this.cohortSparkCanvas, st);
      if (cm) {
        const card = document.getElementById('cohort-mini-card');
        const shapeEl = document.getElementById('cohort-mini-shape');
        const badgeEl = document.getElementById('cohort-mini-badge');
        const footEl = document.getElementById('cohort-mini-foot');
        const skew = cm.skew;
        const avg = st.engine.globMean[5][st.nowTick];

        let cls = 'cohort-mini-card';
        let stCls = 'st-ok';
        let shp = '●';
        if (skew >= 12) {
          cls += ' is-crit';
          stCls = 'st-crit';
          shp = '◆';
        } else if (skew >= 4) {
          cls += ' is-anomaly';
          stCls = 'st-warn';
          shp = '▲';
        }
        if (st.viewMode === 'cohort') cls += ' is-selected';

        card.className = cls;
        shapeEl.textContent = shp;
        badgeEl.className = `region-badge mono ${stCls}`;
        badgeEl.textContent = skew >= 4 ? `편차 ${skew.toFixed(0)}×` : `정상 ${skew.toFixed(1)}×`;
        footEl.textContent = `평균 ${Number.isNaN(avg) ? '-' : avg.toFixed(2) + '%'}`;
      }
    }

    renderToolbar() {
      const st = this.state;

      // Scope breadcrumb
      const crumb = document.getElementById('scope-crumb');
      if (st.serverIndex >= 0) {
        const srv = CFG.SERVERS[st.serverIndex];
        crumb.innerHTML = `
          <button type="button" class="crumb-link" data-scope-all>전체 400대</button>
          <span>›</span>
          <button type="button" class="crumb-link" data-scope-reg="${srv.regionId}">${srv.regionId}</button>
          <span>›</span>
          <span class="mono">${srv.id}</span>
        `;
      } else if (st.region !== 'ALL') {
        crumb.innerHTML = `
          <button type="button" class="crumb-link" data-scope-all>전체 400대</button>
          <span>›</span>
          <span class="mono">${st.region} (80대)</span>
        `;
      } else {
        crumb.innerHTML = `<span>전체 5개 리전 · 400대</span>`;
      }

      const allBtn = crumb.querySelector('[data-scope-all]');
      if (allBtn) allBtn.onclick = () => st.setRegion('ALL');
      const regBtn = crumb.querySelector('[data-scope-reg]');
      if (regBtn) regBtn.onclick = () => st.setRegion(regBtn.getAttribute('data-scope-reg'));

      document.getElementById('metric-select').value = st.primaryMetric;

      // Active zoom preset highlight
      const span = Math.round(st.viewEnd - st.viewStart);
      document.querySelectorAll('[data-zoom-min]').forEach((b) => {
        const m = parseInt(b.getAttribute('data-zoom-min'), 10);
        b.classList.toggle('is-active', Math.abs(span - m) <= Math.max(2, m * 0.08));
      });

      document.getElementById('btn-mode-brush').classList.toggle('is-active', st.interactionMode === 'brush');
      document.getElementById('btn-mode-pan').classList.toggle('is-active', st.interactionMode === 'pan');
      document.getElementById('btn-toggle-cohort').classList.toggle('is-active', st.viewMode === 'cohort');

      // Brush pill
      const bSlot = document.getElementById('brush-slot');
      if (st.brushStart !== null && st.brushEnd !== null) {
        bSlot.innerHTML = `
          <span class="brush-pill mono">
            구간 ${CFG.formatTickHM(st.brushStart)}–${CFG.formatTickHM(st.brushEnd)}
            <button type="button" id="btn-clear-brush" title="선택 해제 (Esc)">✕</button>
          </span>
        `;
        document.getElementById('btn-clear-brush').onclick = () => st.setBrush(null, null);
      } else if (st.selectedCohort) {
        const ver = CFG.CLIENT_VERSIONS[st.selectedCohort.verIdx].id;
        const gpu = CFG.GPU_COHORTS[st.selectedCohort.gpuIdx].name;
        bSlot.innerHTML = `
          <span class="brush-pill mono">
            코호트 ${ver} · ${gpu}
            <button type="button" id="btn-clear-cohort" title="코호트 오버레이 해제">✕</button>
          </span>
        `;
        document.getElementById('btn-clear-cohort').onclick = () => st.setSelectedCohort(null, null);
      } else {
        bSlot.innerHTML = '';
      }
    }

    renderMainStage() {
      const stage = document.getElementById('chart-stage');
      if (this.state.viewMode === 'cohort') {
        stage.classList.add('mode-cohort');
        LiveOps.CohortView.renderCohortView(document.getElementById('cohort-stage'), this.state);
      } else {
        stage.classList.remove('mode-cohort');
        this.chartCanvas.invalidate();
      }
    }

    renderDrawer() {
      const st = this.state;
      const activeCount = st.alertGroups.filter((g) => g.status === 'active').length;
      const hasCrit = st.alertGroups.some((g) => g.status === 'active' && g.severity === 'crit');

      document.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.getAttribute('data-drawer-tab') === st.activeTab);
      });

      const aBadge = document.getElementById('badge-alerts');
      aBadge.textContent = String(activeCount);
      aBadge.className = 'tab-badge mono' + (hasCrit ? ' has-crit' : '');

      document.getElementById('badge-corr').textContent = st.rangeAnalysis ? '12' : '—';
      document.getElementById('badge-notes').textContent = String(st.notes.length);

      const body = document.getElementById('drawer-body');
      if (st.activeTab === 'alerts') this._renderAlertsTab(body);
      else if (st.activeTab === 'correlate') this._renderCorrelateTab(body);
      else this._renderNotesTab(body);
    }

    _renderAlertsTab(body) {
      const st = this.state;
      if (st.alertGroups.length === 0) {
        body.innerHTML = `<div class="corr-empty"><p>현재 병합 경보가 없습니다.</p></div>`;
        return;
      }

      const sevShape = { crit: '◆', warn: '▲', stale: '⊘', info: '●' };
      const stName = { active: '활성', ack: '확인됨', false_positive: '오탐', resolved: '종료' };

      body.innerHTML = st.alertGroups
        .map((g, idx) => {
          const isExp = st.expandedAlerts.has(g.id);
          const isCur = st.listCursor === idx;
          const isMuted = g.status === 'false_positive' || g.status === 'resolved';
          return `
            <div class="alert-card sev-${g.severity} ${isCur ? 'is-cursor' : ''} ${
            st.activeAlertId === g.id ? 'is-focused' : ''
          } ${isMuted ? 'is-muted' : ''}" data-alert-idx="${idx}">
              <div class="alert-top">
                <div class="alert-title">
                  <span>${sevShape[g.severity] || '●'}</span>
                  <span>${escapeHtml(g.title)}</span>
                </div>
                <span class="alert-count mono">${g.count}건 병합</span>
              </div>
              <div class="alert-meta">
                <span>${escapeHtml(g.scope)} · ${CFG.formatTickHM(g.startTick)} 시작</span>
                <span class="alert-status-tag st-${g.status}">${stName[g.status] || g.status}</span>
              </div>
              <div style="font-size:11px;color:var(--text-secondary);margin-bottom:7px;">${escapeHtml(g.subtitle)}</div>
              <div class="alert-actions">
                <button type="button" class="btn btn-xs btn-primary" data-al-focus="${g.id}">포커스 & 구간 선택</button>
                <button type="button" class="btn btn-xs" data-al-expand="${g.id}">${isExp ? '접기 ▴' : '세부 ' + g.count + '건 ▾'}</button>
                ${
                  g.status === 'active'
                    ? `<button type="button" class="btn btn-xs" data-al-status="${g.id}:ack">확인(Ack)</button>
                       <button type="button" class="btn btn-xs" data-al-status="${g.id}:false_positive">오탐</button>`
                    : `<button type="button" class="btn btn-xs" data-al-status="${g.id}:active">복원</button>`
                }
              </div>
              ${
                isExp
                  ? `<div class="alert-children">
                      ${g.children
                        .map(
                          (ch) => `
                        <div class="alert-child">
                          <div>
                            <div style="font-weight:600;">${sevShape[ch.severity] || '●'} ${escapeHtml(ch.title)}</div>
                            <div class="alert-child-detail">${escapeHtml(ch.detail)}</div>
                          </div>
                          <span class="mono" style="color:var(--text-muted);flex-shrink:0;">${CFG.formatTickHM(ch.startTick)}</span>
                        </div>
                      `
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');

      body.querySelectorAll('[data-al-focus]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-al-focus');
          const g = st.alertGroups.find((x) => x.id === id);
          st.focusAlertGroup(id, { autoBrush: true, openCohort: g && g.viewMode === 'cohort' });
        };
      });
      body.querySelectorAll('[data-al-expand]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-al-expand');
          if (st.expandedAlerts.has(id)) st.expandedAlerts.delete(id);
          else st.expandedAlerts.add(id);
          this.renderDrawer();
        };
      });
      body.querySelectorAll('[data-al-status]').forEach((btn) => {
        btn.onclick = () => {
          const [id, newSt] = btn.getAttribute('data-al-status').split(':');
          st.setAlertStatus(id, newSt);
        };
      });
    }

    _renderCorrelateTab(body) {
      const st = this.state;
      const ra = st.rangeAnalysis;
      if (!ra) {
        body.innerHTML = `
          <div class="corr-empty">
            <p>차트에서 마우스를 드래그하거나 <span class="kbd">[</span> <span class="kbd">]</span> 키로 구간을 선택하면<br/>같은 시간에 함께 튄 지표를 선행·후행 시각과 함께 순위별로 분석합니다.</p>
            <button type="button" class="btn btn-primary" id="btn-auto-brush">최근 15분 구간 바로 분석</button>
          </div>
        `;
        document.getElementById('btn-auto-brush').onclick = () => {
          st.setBrush(Math.max(st.historyStart, st.nowTick - 15), st.nowTick);
        };
        return;
      }

      let html = `
        <div class="corr-banner">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>선택 구간 <span class="mono">${CFG.formatTickHM(ra.start)}–${CFG.formatTickHM(ra.end)}</span> (${ra.durationMin}분)</strong>
            <button type="button" class="btn btn-xs" id="btn-corr-clear">해제</button>
          </div>
          ${
            ra.relatedMarkers.length
              ? `<div style="margin-top:5px;color:var(--text-secondary);font-size:11px;">
                  인접 기록: ${ra.relatedMarkers
                    .map((mk) => `<span class="mono">${mk.type === 'deploy' ? '◆' : '★'} ${CFG.formatTickHM(mk.tick)} ${escapeHtml(mk.title)}</span>`)
                    .join(' · ')}
                </div>`
              : ''
          }
          ${
            ra.regionContrib.length
              ? `<div class="reg-contrib-bars">
                  <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">리전별 이탈 집중도 (클릭해 드릴다운)</div>
                  ${ra.regionContrib
                    .slice(0, 3)
                    .map(
                      (rc) => `
                    <button type="button" class="reg-contrib-row" data-drill-reg="${rc.region.id}">
                      <span class="mono" style="width:94px;">${rc.region.id}</span>
                      <span class="reg-bar-track"><span class="reg-bar-fill ${rc.share > 0.55 ? 'is-hot' : ''}" style="width:${Math.round(rc.share * 100)}%"></span></span>
                      <span class="mono" style="width:36px;text-align:right;">${Math.round(rc.share * 100)}%</span>
                    </button>
                  `
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `;

      if (ra.cohortSkew > 5) {
        html += `
          <div class="corr-banner is-cohort-alert">
            <div>
              <strong>▲ 클라이언트 코호트 편차 ${ra.cohortSkew.toFixed(1)}×</strong>
              <div style="font-size:11px;opacity:0.9;">전체 평균과 달리 특정 세그먼트에 편중됨</div>
            </div>
            <button type="button" class="btn btn-xs btn-primary" id="btn-corr-cohort">매트릭스 보기</button>
          </div>
        `;
      }

      html += ra.items
        .map((it, idx) => {
          const onChart = st.metrics.includes(it.metric.id);
          const isCur = st.listCursor === idx;
          const lagCls = it.isPrimary
            ? 'lag-sync'
            : it.lag < 0
            ? 'lag-lead'
            : it.lag > 0
            ? 'lag-follow'
            : 'lag-sync';
          const lagTxt = it.isPrimary
            ? '기준 지표'
            : Math.abs(it.peakZ) < 1.5
            ? '변동 미미'
            : it.lag < 0
            ? `${it.lag}m 선행`
            : it.lag > 0
            ? `+${it.lag}m 후행`
            : '동시 발생';
          const pctStr = `${it.pctChange >= 0 ? '+' : ''}${it.pctChange.toFixed(1)}%`;

          return `
            <div class="corr-item ${isCur ? 'is-cursor' : ''} ${onChart ? 'is-on-chart' : ''}">
              <div class="corr-row-top">
                <span class="corr-name">
                  <span class="mono" style="color:var(--text-muted);font-size:11px;">#${idx + 1}</span>
                  <span>${escapeHtml(it.metric.name)}</span>
                </span>
                <span class="lag-chip mono ${lagCls}">${lagTxt}</span>
              </div>
              <div class="corr-row-mid">
                <div class="corr-vals mono">
                  <div>기준 ${Number.isNaN(it.baseMean) ? '-' : it.metric.fmt(it.baseMean)} → <strong>${
            Number.isNaN(it.winPeak) ? '-' : it.metric.fmt(it.winPeak)
          }</strong></div>
                  <div style="font-size:10.5px;">변화 ${pctStr} · z=${it.peakZ.toFixed(1)} · r=${it.r.toFixed(2)}</div>
                </div>
                ${renderSparkSvg(it.spark, it.baseMean)}
              </div>
              <div class="corr-row-bot">
                <span class="mono">관련도 ${it.score}/100</span>
                <button type="button" class="btn btn-xs ${onChart ? 'is-active' : ''}" data-toggle-lane="${it.metric.id}">
                  ${onChart ? (it.isPrimary ? '주 지표' : '레인 제거 ✕') : '+ 비교 레인'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');

      body.innerHTML = html;

      document.getElementById('btn-corr-clear').onclick = () => st.setBrush(null, null);
      const cohBtn = document.getElementById('btn-corr-cohort');
      if (cohBtn) cohBtn.onclick = () => st.setViewMode('cohort');
      body.querySelectorAll('[data-drill-reg]').forEach((b) => {
        b.onclick = () => st.setRegion(b.getAttribute('data-drill-reg'));
      });
      body.querySelectorAll('[data-toggle-lane]').forEach((b) => {
        b.onclick = () => st.toggleMetricLane(b.getAttribute('data-toggle-lane'));
      });
    }

    _renderNotesTab(body) {
      const st = this.state;
      const tags = ['관찰', '가설', '조치', '오탐 확인'];

      body.innerHTML = `
        <div class="note-composer">
          <div class="note-tags">
            ${tags
              .map(
                (tg) =>
                  `<button type="button" class="note-tag-btn ${this.activeNoteTag === tg ? 'is-active' : ''}" data-note-tag="${tg}">${tg}</button>`
              )
              .join('')}
          </div>
          <div class="note-input-row">
            <input type="text" id="note-input" class="note-input" placeholder="대응 메모 입력 후 Enter (시각·화면 자동 첨부)..." autocomplete="off" />
            <button type="button" class="btn btn-primary btn-sm" id="btn-add-note">추가</button>
          </div>
        </div>

        <div class="note-list">
          ${
            st.notes.length === 0
              ? `<div class="corr-empty"><p>아직 기록된 대응 메모가 없습니다.<br/><span class="kbd">n</span> 키를 눌러 바로 기록하세요.</p></div>`
              : st.notes
                  .slice()
                  .reverse()
                  .map(
                    (n) => `
                  <div class="note-item">
                    <div class="note-item-head">
                      <span><span class="note-tag-pill">${escapeHtml(n.tag)}</span> <span class="mono">${n.simTime}</span> (실시각 ${n.wallTime})</span>
                      <button type="button" class="btn btn-xs" data-del-note="${n.id}" title="삭제 (되돌리기 가능)">✕</button>
                    </div>
                    <div class="note-text">${escapeHtml(n.text)}</div>
                    <div class="note-ctx mono">${escapeHtml(n.context)}</div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>

        <div class="postmortem-cta">
          <button type="button" class="btn btn-primary" style="flex:1;justify-content:center;" id="btn-open-pm">
            사후 보고서 초안 내보내기 (Markdown · e)
          </button>
          ${
            st.notes.length > 0
              ? `<button type="button" class="btn btn-danger btn-sm" id="btn-clear-notes" title="모두 지우기 (되돌리기 가능)">비우기</button>`
              : ''
          }
        </div>
      `;

      body.querySelectorAll('[data-note-tag]').forEach((b) => {
        b.onclick = () => {
          this.activeNoteTag = b.getAttribute('data-note-tag');
          this._renderNotesTab(body);
        };
      });

      const inp = document.getElementById('note-input');
      const submitNote = () => {
        if (!inp.value.trim()) return;
        st.addNote(inp.value, this.activeNoteTag);
        setTimeout(() => {
          const nextInp = document.getElementById('note-input');
          if (nextInp) nextInp.focus();
        }, 10);
      };
      document.getElementById('btn-add-note').onclick = submitNote;
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNote();
        } else if (e.key === 'Escape') {
          inp.blur();
        }
      });

      body.querySelectorAll('[data-del-note]').forEach((b) => {
        b.onclick = () => st.deleteNote(b.getAttribute('data-del-note'));
      });
      document.getElementById('btn-open-pm').onclick = () => this.openPostmortemModal();
      const clrBtn = document.getElementById('btn-clear-notes');
      if (clrBtn) clrBtn.onclick = () => st.clearNotes();
    }

    renderStatusBar(fps, frameMs) {
      const st = this.state;
      const pts = st.engine.totalWindowPoints.toLocaleString('ko-KR');
      document.getElementById('status-data').textContent = `${pts} pts (5리전 · 400대 · 12지표 · 24h)`;
      if (typeof fps === 'number') {
        document.getElementById('status-fps').textContent = `${Math.round(fps)} fps · draw ${frameMs.toFixed(1)}ms`;
      }
      const liveBtn = document.getElementById('btn-live-toggle');
      liveBtn.textContent = st.livePaused ? '▶ 실시간 재개 (Space)' : '❚❚ 실시간 일시정지 (Space)';
    }

    // --- Marker Popover ---
    showMarkerPopover(marker, clientX, clientY) {
      const pop = document.getElementById('marker-popover');
      const isDep = marker.type === 'deploy';
      pop.innerHTML = `
        <div class="marker-pop-head">
          <span>${isDep ? '◆ 배포' : '★ 예정 이벤트'} · ${CFG.formatTickHM(marker.tick)}</span>
          <button type="button" class="btn btn-xs" id="mp-close">✕</button>
        </div>
        <div style="font-weight:700;margin-bottom:4px;">${escapeHtml(marker.title)}</div>
        <div class="marker-pop-detail">${escapeHtml(marker.detail)}</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-xs btn-primary" id="mp-brush">이후 20분 구간 선택</button>
          ${
            marker.id === 'dep-client-1421'
              ? `<button type="button" class="btn btn-xs" id="mp-cohort">코호트 매트릭스</button>`
              : ''
          }
        </div>
      `;
      pop.style.left = Math.min(window.innerWidth - 290, Math.max(12, clientX - 40)) + 'px';
      pop.style.top = Math.min(window.innerHeight - 160, clientY + 12) + 'px';
      pop.classList.add('is-open');

      document.getElementById('mp-close').onclick = () => pop.classList.remove('is-open');
      document.getElementById('mp-brush').onclick = () => {
        const end = Math.min(this.state.nowTick, marker.tick + 20);
        this.state.setBrush(Math.max(this.state.historyStart, marker.tick - 2), end);
        pop.classList.remove('is-open');
      };
      const coh = document.getElementById('mp-cohort');
      if (coh) {
        coh.onclick = () => {
          this.state.setViewMode('cohort');
          pop.classList.remove('is-open');
        };
      }
    }

    // --- Quick Search (/) ---
    updateQuickSearch(query) {
      const q = (query || '').trim().toLowerCase();
      const items = [];
      const st = this.state;

      // Regions
      CFG.REGIONS.forEach((r) => {
        if (!q || r.id.toLowerCase().includes(q) || r.label.includes(q)) {
          items.push({
            cat: '리전',
            label: `${r.id} (${r.label})`,
            action: () => st.setRegion(r.id),
          });
        }
      });

      // Metrics
      CFG.METRICS.forEach((m) => {
        if (!q || m.name.toLowerCase().includes(q) || m.id.includes(q) || m.short.toLowerCase().includes(q)) {
          items.push({
            cat: '지표',
            label: `${m.name} (${m.unit})`,
            action: () => st.setPrimaryMetric(m.id),
          });
        }
      });

      // Alerts
      st.alertGroups.forEach((g) => {
        if (!q || g.title.toLowerCase().includes(q) || g.scope.toLowerCase().includes(q)) {
          items.push({
            cat: '경보',
            label: `${g.title} · ${g.scope}`,
            action: () => st.focusAlertGroup(g.id, { autoBrush: true }),
          });
        }
      });

      // Markers
      CFG.MARKERS.forEach((mk) => {
        if (mk.tick <= st.nowTick && (!q || mk.title.toLowerCase().includes(q) || mk.detail.toLowerCase().includes(q))) {
          items.push({
            cat: mk.type === 'deploy' ? '배포' : '이벤트',
            label: `${CFG.formatTickHM(mk.tick)} · ${mk.title}`,
            action: () => {
              st.setViewport(Math.max(st.historyStart, mk.tick - 15), Math.min(st.nowTick, mk.tick + 45));
              st.setBrush(mk.tick, Math.min(st.nowTick, mk.tick + 20));
            },
          });
        }
      });

      // GPU Cohorts
      CFG.GPU_COHORTS.forEach((g, idx) => {
        if (q && (g.name.toLowerCase().includes(q) || g.vendor.toLowerCase().includes(q) || 'gpu'.includes(q))) {
          items.push({
            cat: 'GPU',
            label: `${g.name} (v1.42.1 오버레이)`,
            action: () => st.setSelectedCohort(1, idx),
          });
        }
      });

      // 400 Servers (match up to 12)
      let srvMatched = 0;
      for (let i = 0; i < CFG.SERVERS.length && srvMatched < 12; i++) {
        const s = CFG.SERVERS[i];
        if (q && (s.id.includes(q) || s.roleName.includes(q))) {
          items.push({
            cat: '서버',
            label: `${s.id} (${s.regionId} · ${s.roleLabel})`,
            action: () => st.setServer(s.index),
          });
          srvMatched++;
        }
      }

      this.searchItems = items.slice(0, 14);
      this.searchIdx = 0;
      this._renderSearchDrop();
    }

    _renderSearchDrop() {
      const drop = document.getElementById('search-dropdown');
      if (this.searchItems.length === 0) {
        drop.innerHTML = `<div style="padding:10px;color:var(--text-muted);font-size:12px;">일치하는 서버·지표·리전이 없습니다.</div>`;
        drop.classList.add('is-open');
        return;
      }
      drop.innerHTML = this.searchItems
        .map(
          (it, i) => `
        <button type="button" class="palette-item ${i === this.searchIdx ? 'is-selected' : ''}" data-sr-idx="${i}">
          <span><span class="palette-cat">${it.cat}</span>${escapeHtml(it.label)}</span>
        </button>
      `
        )
        .join('');
      drop.classList.add('is-open');
      drop.querySelectorAll('[data-sr-idx]').forEach((b) => {
        b.onclick = () => {
          const item = this.searchItems[parseInt(b.getAttribute('data-sr-idx'), 10)];
          if (item) item.action();
          drop.classList.remove('is-open');
          document.getElementById('quick-search').value = '';
        };
      });
    }

    // --- Command Palette (Cmd+K / :) ---
    openPalette() {
      this.closeAllModals();
      this.paletteOpen = true;
      const bd = document.getElementById('modal-palette');
      const inp = document.getElementById('palette-input');
      bd.classList.add('is-open');
      inp.value = '';
      this.updatePalette('');
      setTimeout(() => inp.focus(), 10);
    }

    closePalette() {
      this.paletteOpen = false;
      document.getElementById('modal-palette').classList.remove('is-open');
    }

    updatePalette(query) {
      const q = (query || '').trim().toLowerCase();
      const st = this.state;
      const all = [
        { cat: '보기', label: '클라이언트 GPU × 빌드 코호트 매트릭스 열기/닫기', kbd: 'g', action: () => st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort') },
        { cat: '보고서', label: '사후 보고서 초안 내보내기 (Markdown)', kbd: 'e', action: () => this.openPostmortemModal() },
        { cat: '메모', label: '대응 메모 바로 입력하기', kbd: 'n', action: () => { st.setActiveTab('notes'); setTimeout(() => { const i = document.getElementById('note-input'); if (i) i.focus(); }, 20); } },
        { cat: '공유', label: '현재 화면 상태 URL 복사', kbd: '', action: () => this.copyShareLink() },
        { cat: '테마', label: `테마 전환 (${st.theme === 'dark' ? '밝은 테마로' : '어두운 테마로'})`, kbd: 't', action: () => st.toggleTheme() },
        { cat: '접근성', label: `색각 보정 패턴 강화 ${st.patternBoost ? '끄기' : '켜기'}`, kbd: '', action: () => st.togglePatternBoost() },
        { cat: '피드', label: '데이터 수신 정상 복구', kbd: '', action: () => st.setFeedMode('live') },
        { cat: '피드', label: '데이터 수신 지연 (+45s) 시뮬레이션', kbd: '', action: () => st.setFeedMode('delayed') },
        { cat: '피드', label: '데이터 연결 끊김 시뮬레이션', kbd: '', action: () => st.setFeedMode('disconnected') },
        { cat: '누락', label: 'EU-FRANKFURT 메트릭 수집 끊김 구간(01:22)으로 이동', kbd: '', action: () => { st.setRegion('EU-FRANKFURT'); st.setViewport(1800, 1850); } },
        { cat: '줌', label: '전체 24시간 보기 (691만 포인트)', kbd: '', action: () => st.zoomPreset(1440) },
        { cat: '줌', label: '최근 1시간 확대', kbd: '', action: () => st.zoomPreset(60) },
        { cat: '범위', label: '전체 5개 리전 (400대) 보기', kbd: '0', action: () => st.setRegion('ALL') },
        { cat: '시나리오', label: '시나리오 1 열기', kbd: '', action: () => { if (this.demo && st.demoActive) this.demo.stop(); st.applyScenario('1'); } },
        { cat: '시나리오', label: '시나리오 2 열기', kbd: '', action: () => { if (this.demo && st.demoActive) this.demo.stop(); st.applyScenario('2'); } },
        { cat: '시나리오', label: '시나리오 3 열기', kbd: '', action: () => { if (this.demo && st.demoActive) this.demo.stop(); st.applyScenario('3'); } },
        { cat: '데모', label: '데모 투어 시작 (?demo=1)', kbd: '', action: () => { if (this.demo) this.demo.start(); } },
        { cat: '도움말', label: '키보드 단축키 전체 보기', kbd: '?', action: () => this.openHelpModal() },
      ];

      CFG.REGIONS.forEach((r, idx) => {
        all.push({ cat: '리전', label: `${r.id} (${r.label}) 리전 선택`, kbd: String(idx + 1), action: () => st.setRegion(r.id) });
      });
      CFG.METRICS.forEach((m) => {
        all.push({ cat: '지표', label: `주 지표 변경: ${m.name}`, kbd: '', action: () => st.setPrimaryMetric(m.id) });
        all.push({ cat: '레인', label: `비교 레인 추가/제거: ${m.name}`, kbd: '', action: () => st.toggleMetricLane(m.id) });
      });

      // Include servers when typing
      if (q.length >= 2) {
        let cnt = 0;
        for (let i = 0; i < CFG.SERVERS.length && cnt < 10; i++) {
          const s = CFG.SERVERS[i];
          if (s.id.includes(q) || s.regionId.toLowerCase().includes(q)) {
            all.push({ cat: '서버', label: `서버 드릴다운: ${s.id} (${s.roleName})`, kbd: '', action: () => st.setServer(s.index) });
            cnt++;
          }
        }
      }

      this.paletteItems = all.filter((it) => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)).slice(0, 18);
      this.paletteIdx = 0;
      this._renderPaletteList();
    }

    _renderPaletteList() {
      const list = document.getElementById('palette-list');
      list.innerHTML = this.paletteItems
        .map(
          (it, idx) => `
        <button type="button" class="palette-item ${idx === this.paletteIdx ? 'is-selected' : ''}" data-pal-idx="${idx}">
          <span><span class="palette-cat">${it.cat}</span>${escapeHtml(it.label)}</span>
          ${it.kbd ? `<span class="kbd">${it.kbd}</span>` : ''}
        </button>
      `
        )
        .join('');
      list.querySelectorAll('[data-pal-idx]').forEach((b) => {
        b.onclick = () => {
          const item = this.paletteItems[parseInt(b.getAttribute('data-pal-idx'), 10)];
          this.closePalette();
          if (item) item.action();
        };
      });
    }

    // --- Postmortem & Help Modals ---
    openPostmortemModal() {
      this.closeAllModals();
      const md = LiveOps.Postmortem.buildPostmortemMarkdown(this.state);
      document.getElementById('pm-textarea').value = md;
      document.getElementById('modal-postmortem').classList.add('is-open');
    }

    copyPostmortem() {
      const text = document.getElementById('pm-textarea').value;
      this._copyText(text, '사후 보고서 마크다운이 클립보드에 복사되었습니다.');
    }

    downloadPostmortem() {
      const text = document.getElementById('pm-textarea').value;
      const stamp = CFG.formatTickFull(this.state.nowTick).replace(/[:\s]/g, '-');
      LiveOps.Postmortem.downloadMarkdown(`postmortem-${stamp}.md`, text);
      this.showToast(`postmortem-${stamp}.md 다운로드 시작`, false);
    }

    copyShareLink() {
      const url = this.state.getShareUrl();
      this._copyText(url, '현재 화면 상태 URL이 복사되었습니다.');
    }

    _copyText(text, msg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => this.showToast(msg, false),
          () => this._fallbackCopy(text, msg)
        );
      } else {
        this._fallbackCopy(text, msg);
      }
    }

    _fallbackCopy(text, msg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
      this.showToast(msg, false);
    }

    openHelpModal() {
      this.closeAllModals();
      document.getElementById('modal-help').classList.add('is-open');
    }

    closeAllModals() {
      this.paletteOpen = false;
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('is-open'));
    }

    showToast(text, showUndo) {
      const toast = document.getElementById('toast');
      document.getElementById('toast-text').textContent = text;
      document.getElementById('toast-undo').style.display = showUndo ? 'inline-flex' : 'none';
      toast.classList.add('is-visible');
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 4200);
    }
  }

  LiveOps.UIController = UIController;
})(window);


/* === main.js === */
// Application bootstrapper, coalesced 60fps rAF loop, FPS telemetry, and live data stream
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function boot() {
    const engine = new LiveOps.DataEngine();
    const state = new LiveOps.AppState(engine);

    const chartEl = document.getElementById('telemetry-canvas');
    let ui = null;

    const chart = new LiveOps.ChartCanvas(chartEl, state, (marker, cx, cy) => {
      if (ui) ui.showMarkerPopover(marker, cx, cy);
    });

    ui = new LiveOps.UIController(state, chart);
    const demo = new LiveOps.DemoController(state, ui);
    ui.setDemoController(demo);

    // Subscribe UI & Canvas to reactive state updates
    state.subscribe((kind, st) => {
      if (kind === 'toast') {
        const last = st.undoStack[st.undoStack.length - 1];
        if (last) ui.showToast(last.label, true);
        return;
      }
      if (kind === 'viewport') {
        chart.invalidate();
        ui.renderToolbar();
        return;
      }
      if (kind === 'brush') {
        chart.invalidate();
        ui.renderToolbar();
        ui.renderDrawer();
        return;
      }
      if (kind === 'alerts' || kind === 'notes' || kind === 'tab') {
        ui.renderHeader();
        ui.renderDrawer();
        return;
      }
      if (kind === 'liveTick') {
        ui.renderHeader();
        ui.renderFleetCanvases();
        ui.renderMainStage();
        ui.renderDrawer();
        ui.renderStatusBar();
        return;
      }
      ui.renderAll();
    });

    // ResizeObserver keeps all canvases razor sharp on any viewport change
    const ro = new ResizeObserver(() => {
      ui.renderFleetCanvases();
      chart.invalidate();
    });
    ro.observe(document.getElementById('chart-stage'));
    ro.observe(document.getElementById('fleet-strip'));

    // Live streaming telemetry clock (adds 1 new minute across 400 servers x 12 metrics every 2.5s)
    setInterval(() => {
      state.advanceLiveTick();
    }, CFG.TIMELINE.LIVE_INTERVAL_MS);

    // Update feed freshness age indicator smoothly
    setInterval(() => {
      if (state.feedMode === 'live' && !state.livePaused) {
        const ageSec = Math.max(0.1, (Date.now() - state.lastTickWallMs) / 1000).toFixed(1);
        const fBtn = document.getElementById('btn-feed');
        if (fBtn) fBtn.textContent = `● 수신 정상 (${ageSec}s) ▾`;
      }
    }, 500);

    // Coalesced 60fps requestAnimationFrame loop with real FPS measurement
    const perfStats = {
      initTimeMs: engine.initTimeMs,
      totalWindowPoints: engine.totalWindowPoints,
      fps: 60,
      lastDrawMs: 0,
      maxDrawMs: 0,
      drawCount: 0,
    };
    global.__LIVEOPS_PERF__ = perfStats;
    global.__LIVEOPS__ = { engine, state, chart, ui, demo };

    let frameCounter = 0;
    let lastFpsCheck = performance.now();

    function frame(now) {
      frameCounter++;
      const didDraw = chart.draw();
      if (didDraw) {
        perfStats.lastDrawMs = chart.lastDrawMs;
        if (chart.lastDrawMs > perfStats.maxDrawMs) perfStats.maxDrawMs = chart.lastDrawMs;
        perfStats.drawCount = chart.drawCount;
      }

      const elapsed = now - lastFpsCheck;
      if (elapsed >= 500) {
        perfStats.fps = (frameCounter * 1000) / elapsed;
        frameCounter = 0;
        lastFpsCheck = now;
        ui.renderStatusBar(perfStats.fps, perfStats.lastDrawMs);
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // Launch guided demo automatically if ?demo=1
    if (state.demoActive) {
      demo.start();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);

