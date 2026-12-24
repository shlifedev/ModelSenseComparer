(function (HFL) {
  'use strict';

  /**
   * 22 dissected hit-feel parameters (18 required + 4 combat-audio/readability extras).
   * Presets are strictly numeric maps — zero preset-name branches anywhere in sim/render/audio.
   */
  const PARAM_DEFS = [
    // --- 시간 / 카메라 ---
    {
      id: 'hitstop',
      label: '히트스톱',
      category: 'time',
      unit: 'f',
      jsonUnit: 'frames',
      min: 0,
      max: 18,
      step: 0.5,
      color: '#ff6b4a',
      why: '칼이 살에 박혔다는 0.05~0.13초의 뜸이 손맛의 절반을 만든다.',
      tooMuch: '10프레임 넘기면 타격이 아니라 렉 걸린 것처럼 조작이 끊긴다.',
      format: (v) => `${v % 1 === 0 ? v : v.toFixed(1)}f (${Math.round((v / 60) * 1000)}ms)`,
      notes: '일반 1타 기준. 강공격 ×1.35, 마무리 ×1.85, 가드 ×0.65'
    },
    {
      id: 'cameraShake',
      label: '카메라 셰이크',
      category: 'time',
      unit: 'px',
      jsonUnit: 'px',
      min: 0,
      max: 40,
      step: 1,
      color: '#ff9248',
      why: '타격 방향으로 한 번 탁 꺾고 빼야 내가 밀어냈다는 무게가 붙는다.',
      tooMuch: '매 타마다 화면이 출렁이면 적 패턴도 못 읽고 3분 만에 멀미 난다.',
      format: (v) => `${v}px`,
      notes: '트라우마 2차 감쇠 곡선, 한 스윙 내 다중 타격 중복 상한 적용'
    },
    {
      id: 'zoomPunch',
      label: '줌 펀치',
      category: 'time',
      unit: '%',
      jsonUnit: '%',
      min: 0,
      max: 24,
      step: 0.5,
      color: '#f5b041',
      why: '큰 기술에서 3~9%만 당겨줘도 결정타 리듬이 확 살아난다.',
      tooMuch: '배율이 크면 화면 밖에서 날아오는 적을 놓치고 구도가 울렁거린다.',
      format: (v) => `${v.toFixed(1)}% (×${(1 + v / 100).toFixed(2)})`,
      notes: '3타 ×0.65, 강공격 ×0.9, 마무리 ×1.25 배율로 스프링 복귀'
    },
    {
      id: 'slowMotion',
      label: '슬로모션',
      category: 'time',
      unit: '%',
      jsonUnit: '%',
      min: 0,
      max: 88,
      step: 2,
      color: '#c084fc',
      why: '마무리 일격이나 가드 브레이크 순간만 시간 배속을 꺾으면 쾌감이 터진다.',
      tooMuch: '수시로 느려지면 템포가 죽고 내 입력이 씹힌 것처럼 답답해진다.',
      format: (v) => `${v}% (최저 ${(1 - v / 100).toFixed(2)}×)`,
      notes: '0%는 1.00× 정상 속도. 62%는 0.38×까지 12~18프레임 하강'
    },
    {
      id: 'microVibration',
      label: '피격 진동 (히트 지터)',
      category: 'time',
      unit: 'px',
      jsonUnit: 'px',
      min: 0,
      max: 16,
      step: 0.5,
      color: '#fb7185',
      why: '히트스톱 중에도 몸이 떨려야 멈춘 화면이 아니라 버티는 힘으로 읽힌다.',
      tooMuch: '진폭이 크면 실루엣이 뭉개져서 스프라이트가 깨진 것처럼 보인다.',
      format: (v) => `${v.toFixed(1)}px`,
      notes: '히트스톱 구간 중 결정론적 고주파 좌우 진동'
    },

    // --- 신체 / 모션 ---
    {
      id: 'knockback',
      label: '방향성 넉백',
      category: 'motion',
      unit: 'px/s',
      jsonUnit: 'px/s',
      min: 0,
      max: 1100,
      step: 20,
      color: '#38bdf8',
      why: '휘두른 각도대로 적이 밀려야 무기가 진짜 물리력을 가진 것처럼 보인다.',
      tooMuch: '너무 멀리 날아가면 2타·3타가 헛스윙 나서 콤보가 알아서 깨진다.',
      format: (v) => `${v}px/s`,
      notes: '적 질량(경량 0.75 / 방패 1.25 / 중량 2.1)으로 나눠 감속 이동'
    },
    {
      id: 'squashStretch',
      label: '스쿼시와 스트레치',
      category: 'motion',
      unit: '×',
      jsonUnit: 'ratio',
      min: 0,
      max: 0.9,
      step: 0.02,
      color: '#2dd4bf',
      why: '발바닥 기준으로 몸을 눌렀다 펴줘야 칼의 탄성과 반동이 살아난다.',
      tooMuch: '고무공처럼 과하게 찌그러지면 진지한 전투가 슬랩스틱 개그가 된다.',
      format: (v) => `±${v.toFixed(2)}×`,
      notes: '면적 보존 (scaleX × scaleY ≈ 1), 발 접지선 고정'
    },
    {
      id: 'smearFrame',
      label: '스미어 프레임',
      category: 'motion',
      unit: 'f',
      jsonUnit: 'frames',
      min: 0,
      max: 10,
      step: 1,
      color: '#67e8f9',
      why: '60Hz에서는 칼이 순간이동해 보이는데, 잔궤적 호가 그 빈칸을 메워준다.',
      tooMuch: '계속 남아 있으면 칼 모양은 안 보이고 화면이 페인트 붓자국으로 덮인다.',
      format: (v) => `${v}f`,
      notes: '타격 구간 중 무기 각도 궤적을 초승달 리본으로 보간'
    },
    {
      id: 'afterimage',
      label: '잔상',
      category: 'motion',
      unit: '장',
      jsonUnit: 'count',
      min: 0,
      max: 14,
      step: 1,
      color: '#60a5fa',
      why: '대시와 돌진 베기에 꼬리가 달려야 속도와 이동 경로가 한눈에 읽힌다.',
      tooMuch: '잔상이 진하고 많으면 본체 위치가 묻혀서 피격 판정이 헷갈린다.',
      format: (v) => `${v}장`,
      notes: '버짓 P4 (최대 16장 캡, 오래된 잔상부터 폐기)'
    },
    {
      id: 'staggerPose',
      label: '적 경직 포즈',
      category: 'motion',
      unit: '°',
      jsonUnit: 'deg',
      min: 0,
      max: 58,
      step: 2,
      color: '#fb923c',
      why: '맞은 쪽으로 상체와 머리가 꺾여야 피격당한 방향과 아픔이 바로 보인다.',
      tooMuch: '관절 각도가 꺾여 허리가 접히면 인형 탈이 망가진 것처럼 어색하다.',
      format: (v) => `${v}°`,
      notes: '경량 ×1.2, 중량 ×0.65, 방패 가드 ×0.4, 가드 브레이크 ×1.35'
    },
    {
      id: 'attackLunge',
      label: '공격 전진',
      category: 'motion',
      unit: 'px',
      jsonUnit: 'px',
      min: 0,
      max: 160,
      step: 4,
      color: '#34d399',
      why: '제자리에서 칼질하지 말고 반 발짝 들어가야 체중이 실린 타격이 된다.',
      tooMuch: '전진이 너무 길면 적 뒤로 통과해 버려 카메라와 방향 감각이 꼬인다.',
      format: (v) => `${v}px`,
      notes: '예비 말기~타격 초기에 전방 가속, 3타·강공격·마무리에서 확장'
    },

    // --- VFX / 피드백 ---
    {
      id: 'hitFlash',
      label: '히트 플래시',
      category: 'vfx',
      unit: 'f',
      jsonUnit: 'frames',
      min: 0,
      max: 12,
      step: 1,
      color: '#f8fafc',
      why: '배경이 복잡해도 1~3프레임 하얗게 번쩍이면 맞았다는 사실이 먼저 꽂힌다.',
      tooMuch: '길게 켜두면 적의 다음 모션이 가려지고 난전에서 눈이 시리다.',
      format: (v) => `${v}f`,
      notes: '동시 피격 > 8마리 시 플래시 강도 자동 완화로 백화 방지'
    },
    {
      id: 'impactRing',
      label: '충격파 / 방사 라인',
      category: 'vfx',
      unit: 'px',
      jsonUnit: 'px',
      min: 0,
      max: 180,
      step: 4,
      color: '#fde047',
      why: '정확히 어디가 맞았는지 타점 중심을 찍어줘야 판정 의심이 사라진다.',
      tooMuch: '매번 화면만한 원이 터지면 캐릭터보다 도형만 보게 된다.',
      format: (v) => `${v}px`,
      notes: '버짓 P1 (최대 6개 동시, 난전에서는 타격 무게중심으로 병합)'
    },
    {
      id: 'debris',
      label: '파편 / 스파크',
      category: 'vfx',
      unit: '개',
      jsonUnit: 'count',
      min: 0,
      max: 48,
      step: 1,
      color: '#fbbf24',
      why: '타격 반대 방향으로 튀는 몇 개만으로도 금속과 충격의 질감이 살아난다.',
      tooMuch: '난전에서 수백 개가 쏟아지면 프레임도 죽고 적 실루엣도 묻힌다.',
      format: (v) => `${v}개/타`,
      notes: '버짓 P3 (활성 풀 180개 캡, 60% 초과 시 감량·85% 초과 시 스파크만 유지)'
    },
    {
      id: 'floorDecal',
      label: '바닥 자국',
      category: 'vfx',
      unit: '%',
      jsonUnit: '%',
      min: 0,
      max: 100,
      step: 5,
      color: '#a8a29e',
      why: '밀려난 발자국과 그을음이 바닥에 남아야 방금 싸운 흔적이 실감 난다.',
      tooMuch: '지워지지 않고 쌓이면 바닥이 시커먼 낙서판이 되어 가독성이 무너진다.',
      format: (v) => `${v}%`,
      notes: '버짓 P4 (링 버퍼 최대 96개, 오래된 흔적부터 즉시 덮어씀)'
    },
    {
      id: 'damageNumber',
      label: '데미지 숫자',
      category: 'vfx',
      unit: '×',
      jsonUnit: 'multiplier',
      min: 0,
      max: 2.4,
      step: 0.05,
      color: '#fde68a',
      why: '크고 굵은 숫자가 톡 튀어 오르면 약/강 공격과 가드 차이가 즉시 보인다.',
      tooMuch: '80마리한테 개별로 뜨면 전투 화면이 숫자 구름으로 완전히 가려진다.',
      format: (v) => (v === 0 ? 'OFF' : `${v.toFixed(2)}×`),
      notes: '버짓 P2 (최대 24개, 난전에서는 동일 프레임 다중 타격 자동 합산 ×N)'
    },

    // --- 사운드 ---
    {
      id: 'sfxLayers',
      label: '타격음 레이어',
      category: 'audio',
      unit: '%',
      jsonUnit: '%',
      min: 0,
      max: 100,
      step: 2,
      color: '#f472b6',
      why: '어택 틱 + 바디 임팩트 + 잔향을 겹쳐야 장난감이 아니라 진짜 무기가 된다.',
      tooMuch: '볼륨과 레이어가 넘치면 3타만 쳐도 컴프레서가 뭉개져 소음이 된다.',
      format: (v) => `${v}%`,
      notes: '0%=무음, 18%=건조한 틱만, 70%+=바디+크랙+잔향 풀 레이어'
    },
    {
      id: 'subPunch',
      label: '저역 서브 펀치',
      category: 'audio',
      unit: '%',
      jsonUnit: '%',
      min: 0,
      max: 100,
      step: 2,
      color: '#e879f9',
      why: '귀보다 가슴으로 먼저 맞는 45~95Hz 킥이 묵직함의 정체다.',
      tooMuch: '저역이 계속 깔리면 스피커가 웅웅대면서 다음 타격 어택이 다 묻힌다.',
      format: (v) => `${v}%`,
      notes: '묵직함/경쾌함을 눈 감고 가르는 핵심 저역 사인 스윕(44~105Hz)'
    },
    {
      id: 'toneBrightness',
      label: '타격음 밝기',
      category: 'audio',
      unit: '%',
      jsonUnit: '%',
      min: 0,
      max: 100,
      step: 2,
      color: '#a78bfa',
      why: '고역 크랙을 열면 칼날이 빨라지고, 닫으면 망치처럼 두꺼워진다.',
      tooMuch: '4kHz 이상을 쏘아대면 3타 콤보 다섯 번 만에 귀가 따갑다.',
      format: (v) => {
        const hz = Math.round(420 * Math.pow(13.5, v / 100));
        return `${v}% (~${hz}Hz)`;
      },
      notes: '필터 컷오프·트랜지언트 날카로움·감쇠 길이(낮으면 길고 어둡게, 높으면 짧고 맑게)'
    },
    {
      id: 'pitchVariation',
      label: '피치 변화',
      category: 'audio',
      unit: '반음',
      jsonUnit: 'semitones',
      min: 0,
      max: 12,
      step: 0.5,
      color: '#818cf8',
      why: '콤보가 올라갈수록 반음씩 올라가고 미세하게 흔들려야 기계음이 안 된다.',
      tooMuch: '±1옥타브로 뛰면 같은 칼인데 매 타마다 다른 장난감 소리가 난다.',
      format: (v) => `±${v.toFixed(1)}st`,
      notes: '콤보 단수 상승 오프셋 + 타격별 랜덤 디튠 합산'
    },

    // --- 조작 / 보정 ---
    {
      id: 'inputBuffer',
      label: '입력 버퍼',
      category: 'control',
      unit: 'f',
      jsonUnit: 'frames',
      min: 0,
      max: 24,
      step: 1,
      color: '#4ade80',
      why: '히트스톱 중에 눌린 다음 버튼을 기억해 줘야 콤보가 내 손에 착 붙는다.',
      tooMuch: '버퍼가 길면 아까 실수로 누른 강공격이 반 박자 뒤에 혼자 나간다.',
      format: (v) => `${v}f (${Math.round((v / 60) * 1000)}ms)`,
      notes: '선입력된 콤보·강공격·대시·마무리를 첫 캔슬 가능 프레임에 즉시 발동'
    },
    {
      id: 'aimAssist',
      label: '공격 방향 보정',
      category: 'control',
      unit: 'px',
      jsonUnit: 'px',
      min: 0,
      max: 240,
      step: 10,
      color: '#22d3ee',
      why: '10픽셀 빗나간 등 뒤 적에게 고개를 살짝 돌려줘야 억울한 헛스윙이 없다.',
      tooMuch: '보정이 세면 도망치려는 쪽 대신 엉뚱한 적에게 끌려가 처맞는다.',
      format: (v) => `${v}px`,
      notes: '공격 예비 시작 프레임에 반경 내 최근접 적 방향으로 시선·Z라인 보정'
    }
  ];

  const PARAM_MAP = {};
  for (const d of PARAM_DEFS) PARAM_MAP[d.id] = d;

  const CATEGORIES = [
    { id: 'all', label: '전체 (22)' },
    { id: 'time', label: '시간·카메라' },
    { id: 'motion', label: '신체·모션' },
    { id: 'vfx', label: 'VFX·피드백' },
    { id: 'audio', label: '사운드' },
    { id: 'control', label: '조작·보정' }
  ];

  function entry(enabled, value) {
    return { enabled, value };
  }

  /**
   * 4 Presets — STRICTLY numeric values only.
   * No preset IDs are branched inside combat, renderer, or audio code.
   */
  const PRESETS = {
    flat: {
      id: 'flat',
      label: '밋밋함',
      summary: '타격감 0% 기준선. 정지·반동·저역 없이 수치만 깎이는 상태.',
      accent: '#94a3b8',
      params: {
        hitstop: entry(false, 0),
        cameraShake: entry(false, 0),
        zoomPunch: entry(false, 0),
        slowMotion: entry(false, 0),
        microVibration: entry(false, 0),
        knockback: entry(true, 60),
        squashStretch: entry(false, 0),
        smearFrame: entry(false, 0),
        afterimage: entry(false, 0),
        staggerPose: entry(false, 0),
        attackLunge: entry(false, 0),
        hitFlash: entry(false, 0),
        impactRing: entry(false, 0),
        debris: entry(false, 0),
        floorDecal: entry(false, 0),
        damageNumber: entry(true, 0.7),
        sfxLayers: entry(true, 18),
        subPunch: entry(false, 0),
        toneBrightness: entry(true, 30),
        pitchVariation: entry(false, 0),
        inputBuffer: entry(false, 0),
        aimAssist: entry(false, 0)
      }
    },
    heavy: {
      id: 'heavy',
      label: '묵직함',
      summary: '긴 뜸(8f) + 깊은 저역 펀치(92%) + 어두운 잔향 + 묵직한 카메라 킥.',
      accent: '#ff6b4a',
      params: {
        hitstop: entry(true, 8),
        cameraShake: entry(true, 16),
        zoomPunch: entry(true, 9),
        slowMotion: entry(true, 62),
        microVibration: entry(true, 5.5),
        knockback: entry(true, 560),
        squashStretch: entry(true, 0.48),
        smearFrame: entry(true, 4),
        afterimage: entry(true, 3),
        staggerPose: entry(true, 40),
        attackLunge: entry(true, 80),
        hitFlash: entry(true, 3),
        impactRing: entry(true, 102),
        debris: entry(true, 18),
        floorDecal: entry(true, 85),
        damageNumber: entry(true, 1.35),
        sfxLayers: entry(true, 92),
        subPunch: entry(true, 92),
        toneBrightness: entry(true, 16),
        pitchVariation: entry(true, 2.0),
        inputBuffer: entry(true, 10),
        aimAssist: entry(true, 120)
      }
    },
    crisp: {
      id: 'crisp',
      label: '경쾌함',
      summary: '짧은 뜸(2.5f) + 맑고 날카로운 고역(90%) + 상승 피치 + 잔상 리듬.',
      accent: '#38bdf8',
      params: {
        hitstop: entry(true, 2.5),
        cameraShake: entry(true, 5),
        zoomPunch: entry(true, 3),
        slowMotion: entry(true, 14),
        microVibration: entry(true, 2.5),
        knockback: entry(true, 360),
        squashStretch: entry(true, 0.34),
        smearFrame: entry(true, 5),
        afterimage: entry(true, 8),
        staggerPose: entry(true, 24),
        attackLunge: entry(true, 64),
        hitFlash: entry(true, 2),
        impactRing: entry(true, 64),
        debris: entry(true, 12),
        floorDecal: entry(true, 35),
        damageNumber: entry(true, 1.1),
        sfxLayers: entry(true, 82),
        subPunch: entry(true, 16),
        toneBrightness: entry(true, 90),
        pitchVariation: entry(true, 8.0),
        inputBuffer: entry(true, 14),
        aimAssist: entry(true, 140)
      }
    },
    overkill: {
      id: 'overkill',
      label: '과함',
      summary: '전부 끝까지 민 반례. 멈춤·출렁임·백화·과포화 사운드가 가독성을 망침.',
      accent: '#f43f5e',
      params: {
        hitstop: entry(true, 14),
        cameraShake: entry(true, 34),
        zoomPunch: entry(true, 21),
        slowMotion: entry(true, 82),
        microVibration: entry(true, 14),
        knockback: entry(true, 980),
        squashStretch: entry(true, 0.84),
        smearFrame: entry(true, 9),
        afterimage: entry(true, 13),
        staggerPose: entry(true, 56),
        attackLunge: entry(true, 144),
        hitFlash: entry(true, 9),
        impactRing: entry(true, 164),
        debris: entry(true, 46),
        floorDecal: entry(true, 100),
        damageNumber: entry(true, 2.25),
        sfxLayers: entry(true, 100),
        subPunch: entry(true, 100),
        toneBrightness: entry(true, 98),
        pitchVariation: entry(true, 12),
        inputBuffer: entry(true, 20),
        aimAssist: entry(true, 220)
      }
    }
  };

  const PRESET_ORDER = ['flat', 'heavy', 'crisp', 'overkill'];

  function cloneParams(params) {
    const out = {};
    for (const def of PARAM_DEFS) {
      const p = params[def.id];
      out[def.id] = p ? { enabled: !!p.enabled, value: Number(p.value) } : { enabled: false, value: 0 };
    }
    return out;
  }

  /** Effective numeric value of a parameter (0 if toggled off) */
  function eff(params, id) {
    const p = params && params[id];
    if (!p || !p.enabled) return 0;
    return Number(p.value) || 0;
  }

  function detectMatchingPreset(params) {
    for (const id of PRESET_ORDER) {
      const preset = PRESETS[id].params;
      let match = true;
      for (const def of PARAM_DEFS) {
        const a = params[def.id];
        const b = preset[def.id];
        if (!a || a.enabled !== b.enabled || Math.abs(a.value - b.value) > 1e-4) {
          match = false;
          break;
        }
      }
      if (match) return id;
    }
    return 'custom';
  }

  /** Export game-ready JSON with explicit units (frames, ms, px, px/s, multiplier, %, deg, semitones, Hz) */
  function exportParamsJSON(params, label) {
    const presetMatch = detectMatchingPreset(params);
    const out = {
      schema: 'hit-feel-lab/v1',
      name: label || (presetMatch !== 'custom' ? PRESETS[presetMatch].label : '커스텀'),
      presetBase: presetMatch,
      fixedTimestepHz: 60,
      exportedAt: new Date().toISOString(),
      parameters: {},
      effectBudgetPriority: [
        { priority: 'P0', layer: 'player/enemy silhouettes, blade smear, core hit flash', cap: 'unlimited (flash dimmed when >8 enemies hit simultaneously)' },
        { priority: 'P1', layer: 'impact rings & guard clang', cap: 6, rule: 'merge simultaneous hits into weighted centroid ring' },
        { priority: 'P2', layer: 'damage numbers', cap: 24, rule: 'aggregate same-tick crowd hits into summed xN badge' },
        { priority: 'P3', layer: 'debris & sparks', cap: 180, rule: 'throttle spawn count >60%, sparks-only >85%' },
        { priority: 'P4', layer: 'afterimages & floor decals', cap: { afterimages: 16, floorDecals: 96 }, rule: 'oldest-first ring buffer eviction' }
      ]
    };

    for (const def of PARAM_DEFS) {
      const entryObj = params[def.id] || { enabled: false, value: 0 };
      const activeValue = entryObj.enabled ? Number(entryObj.value) : 0;
      const item = {
        label: def.label,
        enabled: !!entryObj.enabled,
        value: activeValue,
        rawValue: Number(entryObj.value),
        unit: def.jsonUnit
      };
      if (def.id === 'hitstop' || def.id === 'hitFlash' || def.id === 'smearFrame' || def.id === 'inputBuffer') {
        item.ms = Math.round((activeValue / 60) * 10000) / 10;
      }
      if (def.id === 'slowMotion') {
        item.minTimeScale = Math.round((1 - activeValue / 100) * 100) / 100;
        item.durationFrames = activeValue > 0 ? Math.round(8 + (activeValue / 100) * 14) : 0;
      }
      if (def.id === 'subPunch') {
        item.freqRangeHz = [44, 102];
      }
      if (def.id === 'toneBrightness') {
        item.lowpassHz = Math.round(420 * Math.pow(13.5, activeValue / 100));
        item.bodyDecayMs = Math.round(240 - (activeValue / 100) * 165);
      }
      if (def.id === 'zoomPunch') {
        item.maxScaleMultiplier = Math.round((1 + activeValue / 100) * 1000) / 1000;
      }
      if (def.notes) item.notes = def.notes;
      out.parameters[def.id] = item;
    }

    return JSON.stringify(out, null, 2);
  }

  HFL.PARAM_DEFS = PARAM_DEFS;
  HFL.PARAM_MAP = PARAM_MAP;
  HFL.CATEGORIES = CATEGORIES;
  HFL.PRESETS = PRESETS;
  HFL.PRESET_ORDER = PRESET_ORDER;
  HFL.cloneParams = cloneParams;
  HFL.eff = eff;
  HFL.detectMatchingPreset = detectMatchingPreset;
  HFL.exportParamsJSON = exportParamsJSON;
})((window.HFL = window.HFL || {}));
