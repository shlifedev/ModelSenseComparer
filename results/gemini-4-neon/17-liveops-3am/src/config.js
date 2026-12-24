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
