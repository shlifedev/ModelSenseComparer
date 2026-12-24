(function (App) {
  'use strict';

  const CATEGORIES = [
    { id: 'all', label: '전체' },
    { id: 'time', label: '시간·카메라' },
    { id: 'visual', label: '연출·애니' },
    { id: 'vfx', label: '이펙트' },
    { id: 'audio', label: '사운드' },
    { id: 'feel', label: '조작·물리' },
  ];

  /**
   * 21 Hit-Feel Elements (18 core + 3 studio extensions).
   * Every preset difference comes strictly from these numeric parameters.
   */
  const ELEMENT_DEFS = [
    {
      key: 'hitstop',
      name: '히트스톱',
      category: 'time',
      unit: 'frames',
      unitLabel: '프레임 (60fps)',
      suffix: 'f',
      min: 0,
      max: 14,
      step: 1,
      core: true,
      whyWorks: '칼이 살에 박혀 잠깐 걸리는 그 몇 프레임이 "베였다"는 저항감을 만들어 준다.',
      whyBreaks: '10프레임 넘기면 묵직한 게 아니라 프레임 드랍 걸린 렉 게임처럼 뚝뚝 끊긴다.',
      format: (v) => `${Math.round(v)} f`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'cameraShake',
      name: '카메라 셰이크',
      category: 'time',
      unit: 'px',
      unitLabel: '픽셀',
      suffix: 'px',
      min: 0,
      max: 28,
      step: 0.5,
      core: true,
      whyWorks: '화면 전체를 타격 방향으로 살짝 밀어주면 몸이 충격을 같이 맞은 착각이 온다.',
      whyBreaks: '진폭이 크고 오래 남으면 3분 만에 멀미 나고 적 공격 패턴이 아예 안 읽힌다.',
      format: (v) => `${v.toFixed(1)} px`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(1)) : 0),
    },
    {
      key: 'zoomPunch',
      name: '줌 펀치',
      category: 'time',
      unit: 'multiplier',
      unitLabel: '배율 (추가 확대)',
      suffix: 'x',
      min: 0,
      max: 0.2,
      step: 0.01,
      core: true,
      whyWorks: '강타 순간 카메라를 살짝 들이밀었다 빼면 결정타의 집중감이 확 살아난다.',
      whyBreaks: '약공격마다 시야가 출렁이면 화면 끝의 적이 들락날락해 거리감이 무너진다.',
      format: (v) => `+${Math.round(v * 100)}% (${(1 + v).toFixed(2)}x)`,
      toExportValue: (v, enabled) => (enabled ? Number((1 + v).toFixed(2)) : 1.0),
    },
    {
      key: 'slowMo',
      name: '슬로모션',
      category: 'time',
      unit: 'multiplier',
      unitLabel: '배율 (최저 배속, 1.0=정상)',
      suffix: 'x',
      min: 0,
      max: 0.85,
      step: 0.05,
      core: true,
      whyWorks: '마무리 순간만 시간을 잠깐 늦춰주면 플레이어가 쾌감을 곱씹을 여백이 생긴다.',
      whyBreaks: '자주 걸리거나 너무 느리면 다음 입력 템포가 끊겨 조작이 굼뜨게 느껴진다.',
      format: (v) => `${(1 - v).toFixed(2)}x 배속`,
      toExportValue: (v, enabled) => (enabled ? Number((1 - v).toFixed(2)) : 1.0),
    },
    {
      key: 'knockback',
      name: '방향성 넉백',
      category: 'feel',
      unit: 'px/s',
      unitLabel: '픽셀/초 (초기 속도)',
      suffix: 'px/s',
      min: 0,
      max: 700,
      step: 10,
      core: true,
      whyWorks: '칼이 지나간 각도대로 밀려나야 내 공격에 힘이 실렸다는 물리 납득이 선다.',
      whyBreaks: '1타에 너무 멀리 날아가면 2타가 허공을 갈라 콤보가 스스로 끊긴다.',
      format: (v) => `${Math.round(v)} px/s`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'attackLunge',
      name: '공격 전진',
      category: 'feel',
      unit: 'px',
      unitLabel: '픽셀 (전진 거리)',
      suffix: 'px',
      min: 0,
      max: 90,
      step: 2,
      core: true,
      whyWorks: '휘두를 때 반 발짝 앞으로 파고들어야 사거리 끝의 적에게도 타격이 착착 붙는다.',
      whyBreaks: '너무 멀리 튀어나가면 적 뒤로 뚫고 지나가거나 원치 않는 장판으로 빨려 들어간다.',
      format: (v) => `${Math.round(v)} px`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'inputBuffer',
      name: '입력 버퍼',
      category: 'feel',
      unit: 'frames',
      unitLabel: '프레임 (60fps)',
      suffix: 'f',
      min: 0,
      max: 16,
      step: 1,
      core: true,
      whyWorks: '회복 끝자락 몇 프레임의 선입력을 받아줘야 손가락 의도대로 콤보가 물 흐르듯 이어진다.',
      whyBreaks: '버퍼가 너무 길면 0.3초 전에 누른 버튼이 뒤늦게 터져 "내 말 안 듣는다"고 느낀다.',
      format: (v) => `${Math.round(v)} f`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'directionAssist',
      name: '공격 방향 보정',
      category: 'feel',
      unit: 'deg',
      unitLabel: '도 (보정 시야각)',
      suffix: '°',
      min: 0,
      max: 75,
      step: 5,
      core: true,
      whyWorks: '살짝 어긋난 각도를 가까운 적 쪽으로 당겨줘야 난전에서도 헛스윙 스트레스가 줄어든다.',
      whyBreaks: '보정 각도가 과하면 옆에 있는 엉뚱한 적 쪽으로 고개가 강제로 돌아가 의도가 꼬인다.',
      format: (v) => `${Math.round(v)}°`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'hitFlash',
      name: '히트 플래시',
      category: 'visual',
      unit: 'frames',
      unitLabel: '프레임 (60fps)',
      suffix: 'f',
      min: 0,
      max: 10,
      step: 1,
      core: true,
      whyWorks: '난전 한복판에서도 1~3프레임 하얗게 번쩍이면 "방금 쟤 맞았다"가 즉각 읽힌다.',
      whyBreaks: '5프레임 이상 붙잡으면 실루엣이 하얀 덩어리로 뭉개져 적 동작을 못 읽는다.',
      format: (v) => `${Math.round(v)} f`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'squashStretch',
      name: '스쿼시와 스트레치',
      category: 'visual',
      unit: 'multiplier',
      unitLabel: '배율 (변형 강도)',
      suffix: 'x',
      min: 0,
      max: 0.65,
      step: 0.02,
      core: true,
      whyWorks: '맞는 순간 찌그러졌다 펴져야 딱딱한 종이 인형이 아니라 탄성 있는 몸처럼 보인다.',
      whyBreaks: '과하게 늘이면 진지한 액션이 순식간에 말랑한 젤리 슬랩스틱으로 바뀐다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'smearFrame',
      name: '스미어 프레임',
      category: 'visual',
      unit: 'multiplier',
      unitLabel: '배율 (궤적 폭·농도)',
      suffix: 'x',
      min: 0,
      max: 2.4,
      step: 0.05,
      core: true,
      whyWorks: '빠른 칼끝 궤적을 한 프레임에 쭉 뭉개 그려야 실제 판정 범위와 속도감이 같이 산다.',
      whyBreaks: '과하게 두껍고 오래 남으면 궤적이 화면을 덮어 내 캐릭터 위치마저 가린다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'afterimage',
      name: '잔상',
      category: 'visual',
      unit: 'frames',
      unitLabel: '프레임 (잔류 수명)',
      suffix: 'f',
      min: 0,
      max: 14,
      step: 1,
      core: true,
      whyWorks: '대시나 강베기 뒤에 몸이 지나간 자취를 남기면 이동 속도가 실제보다 훨씬 빠르게 읽힌다.',
      whyBreaks: '잔상이 너무 진하고 많으면 본체랑 헷갈려서 회피 타이밍을 놓친다.',
      format: (v) => `${Math.round(v)} f`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'enemyStagger',
      name: '적 경직 포즈',
      category: 'visual',
      unit: 'frames',
      unitLabel: '프레임 (경직 유지)',
      suffix: 'f',
      min: 0,
      max: 26,
      step: 1,
      core: true,
      whyWorks: '맞은 부위가 뒤로 젖혀지는 전용 포즈가 들어가야 "저 놈이 지금 아파한다"가 전달된다.',
      whyBreaks: '경직이 너무 길면 적이 샌드백으로 굳어 긴장감과 공방 리듬이 사라진다.',
      format: (v) => `${Math.round(v)} f`,
      toExportValue: (v, enabled) => (enabled ? Math.round(v) : 0),
    },
    {
      key: 'hitVibrate',
      name: '적 타격 진동',
      category: 'visual',
      unit: 'px',
      unitLabel: '픽셀 (히트스톱 떨림)',
      suffix: 'px',
      min: 0,
      max: 12,
      step: 0.5,
      core: false,
      whyWorks: '히트스톱 동안 적이 미세하게 떨려야 화면이 멈춘 게 아니라 충격이 박히는 중임을 안다.',
      whyBreaks: '진동 폭이 크면 적이 순간이동하는 것처럼 지저분하게 번져 보인다.',
      format: (v) => `${v.toFixed(1)} px`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(1)) : 0),
    },
    {
      key: 'debris',
      name: '파편',
      category: 'vfx',
      unit: 'multiplier',
      unitLabel: '배율 (방출량·크기)',
      suffix: 'x',
      min: 0,
      max: 2.5,
      step: 0.05,
      core: true,
      whyWorks: '타점에서 사방으로 튕기는 스파크가 "정확히 어디가 맞았는지" 시선을 꽂아준다.',
      whyBreaks: '80마리 몰릴 때 무제한 뿌리면 색종이 폭죽이 돼서 적 공격 전조가 묻힌다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'groundMarks',
      name: '바닥 자국',
      category: 'vfx',
      unit: 'multiplier',
      unitLabel: '배율 (크기·잔류)',
      suffix: 'x',
      min: 0,
      max: 2.2,
      step: 0.05,
      core: true,
      whyWorks: '끌린 자국과 칼자국이 바닥에 남아야 방금 싸움의 무게가 공간에 쌓인다.',
      whyBreaks: '안 지우고 쌓아두면 바닥 명암이 지저분해져 그림자와 판정 경계가 흐려진다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'impactRing',
      name: '임팩트 링',
      category: 'vfx',
      unit: 'multiplier',
      unitLabel: '배율 (충격파 반경)',
      suffix: 'x',
      min: 0,
      max: 2.2,
      step: 0.05,
      core: false,
      whyWorks: '타점에 짧은 충격파 링을 한 겹만 쳐줘도 광역 타격의 중심점이 한눈에 잡힌다.',
      whyBreaks: '링과 섬광을 겹겹이 올리면 화면 전체가 번쩍거려 시인성과 눈 건강을 같이 잃는다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'damageNumbers',
      name: '데미지 숫자',
      category: 'vfx',
      unit: 'multiplier',
      unitLabel: '배율 (표기 크기·탄성)',
      suffix: 'x',
      min: 0,
      max: 2.2,
      step: 0.05,
      core: true,
      whyWorks: '강타·치명타만 크게 튀어 오르게 차등을 두면 강한 기술을 맞췄다는 보상이 숫자로 꽂힌다.',
      whyBreaks: '80마리 동시 타격에 숫자를 다 띄우면 적 대신 엑셀 표를 때리는 화면이 된다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'impactAudio',
      name: '타격음 레이어',
      category: 'audio',
      unit: 'multiplier',
      unitLabel: '배율 (트랜지언트·금속음)',
      suffix: 'x',
      min: 0,
      max: 1.6,
      step: 0.05,
      core: true,
      whyWorks: '베는 소리·충격음·금속음이 겹쳐 터져야 귀가 재질과 위력을 한 번에 구분한다.',
      whyBreaks: '한 프레임에 소리를 제한 없이 겹치면 볼륨이 찢어지고 귀가 금방 피로해진다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'subBass',
      name: '저음 바디',
      category: 'audio',
      unit: 'multiplier',
      unitLabel: '배율 (60~90Hz 저역 펀치)',
      suffix: 'x',
      min: 0,
      max: 2.0,
      step: 0.05,
      core: false,
      whyWorks: '60~90Hz 저역 펀치가 받쳐줘야 칼질이 종이 찢기가 아니라 묵직한 타격이 된다.',
      whyBreaks: '저음 꼬리가 길게 남으면 연타할 때 웅웅거리는 소음 덩어리로 뭉개진다.',
      format: (v) => `${v.toFixed(2)} x`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
    {
      key: 'pitchVar',
      name: '피치 변화',
      category: 'audio',
      unit: 'semitones',
      unitLabel: '반음 (콤보 상승·랜덤폭)',
      suffix: 'st',
      min: 0,
      max: 8,
      step: 0.25,
      core: true,
      whyWorks: '연타마다 피치를 살짝 올리고 미세하게 흔들어야 기계음 같은 반복 피로가 사라진다.',
      whyBreaks: '변동폭이 너무 크면 진중한 검격이 장난감 삑삑이처럼 들려 톤이 깨진다.',
      format: (v) => `${v.toFixed(2)} st`,
      toExportValue: (v, enabled) => (enabled ? Number(v.toFixed(2)) : 0),
    },
  ];

  const ELEMENT_MAP = {};
  for (const def of ELEMENT_DEFS) {
    ELEMENT_MAP[def.key] = def;
  }

  /**
   * Four canonical presets.
   * ZERO preset-name branching exists in sim/audio/render; all differences come purely from these numbers.
   */
  const PRESET_DEFS = {
    flat: {
      id: 'flat',
      name: '밋밋함',
      shortDesc: '타격감 0% — 순수 판정과 이동만 존재',
      color: '#64748b',
      values: {
        hitstop: [false, 0],
        cameraShake: [false, 0],
        zoomPunch: [false, 0],
        slowMo: [false, 0],
        knockback: [false, 0],
        attackLunge: [false, 0],
        inputBuffer: [false, 0],
        directionAssist: [false, 0],
        hitFlash: [false, 0],
        squashStretch: [false, 0],
        smearFrame: [false, 0],
        afterimage: [false, 0],
        enemyStagger: [false, 0],
        hitVibrate: [false, 0],
        debris: [false, 0],
        groundMarks: [false, 0],
        impactRing: [false, 0],
        damageNumbers: [false, 0],
        impactAudio: [false, 0],
        subBass: [false, 0],
        pitchVar: [false, 0],
      },
    },
    heavy: {
      id: 'heavy',
      name: '묵직함',
      shortDesc: '긴 히트스톱·깊은 저음 바디·강한 넉백과 바닥 파임',
      color: '#ff6b3d',
      values: {
        hitstop: [true, 6],
        cameraShake: [true, 11.0],
        zoomPunch: [true, 0.09],
        slowMo: [true, 0.65],
        knockback: [true, 440],
        attackLunge: [true, 44],
        inputBuffer: [true, 9],
        directionAssist: [true, 30],
        hitFlash: [true, 3],
        squashStretch: [true, 0.34],
        smearFrame: [true, 1.15],
        afterimage: [true, 4],
        enemyStagger: [true, 18],
        hitVibrate: [true, 5.0],
        debris: [true, 1.25],
        groundMarks: [true, 1.5],
        impactRing: [true, 1.2],
        damageNumbers: [true, 1.2],
        impactAudio: [true, 1.05],
        subBass: [true, 1.6],
        pitchVar: [true, 1.25],
      },
    },
    snappy: {
      id: 'snappy',
      name: '경쾌함',
      shortDesc: '짧고 칼같은 히트스톱·맑은 고역 피치 상승·빠른 전진과 잔상',
      color: '#38bdf8',
      values: {
        hitstop: [true, 2],
        cameraShake: [true, 4.5],
        zoomPunch: [true, 0.03],
        slowMo: [true, 0.15],
        knockback: [true, 230],
        attackLunge: [true, 64],
        inputBuffer: [true, 11],
        directionAssist: [true, 45],
        hitFlash: [true, 2],
        squashStretch: [true, 0.24],
        smearFrame: [true, 1.45],
        afterimage: [true, 9],
        enemyStagger: [true, 10],
        hitVibrate: [true, 2.0],
        debris: [true, 1.05],
        groundMarks: [true, 0.45],
        impactRing: [true, 0.75],
        damageNumbers: [true, 0.95],
        impactAudio: [true, 1.15],
        subBass: [true, 0.15],
        pitchVar: [true, 5.25],
      },
    },
    overcooked: {
      id: 'overcooked',
      name: '과함',
      shortDesc: '모든 요소 과잉 — 렉 같은 멈춤·멀미·시인성 붕괴 체감',
      color: '#e879f9',
      values: {
        hitstop: [true, 12],
        cameraShake: [true, 25.0],
        zoomPunch: [true, 0.19],
        slowMo: [true, 0.8],
        knockback: [true, 680],
        attackLunge: [true, 86],
        inputBuffer: [true, 16],
        directionAssist: [true, 75],
        hitFlash: [true, 8],
        squashStretch: [true, 0.62],
        smearFrame: [true, 2.3],
        afterimage: [true, 14],
        enemyStagger: [true, 26],
        hitVibrate: [true, 11.0],
        debris: [true, 2.45],
        groundMarks: [true, 2.15],
        impactRing: [true, 2.1],
        damageNumbers: [true, 2.1],
        impactAudio: [true, 1.55],
        subBass: [true, 1.95],
        pitchVar: [true, 7.5],
      },
    },
  };

  const PRESET_ORDER = ['flat', 'heavy', 'snappy', 'overcooked'];

  const VFX_BUDGET_POLICY = {
    tiers: [
      {
        tier: 'P0',
        name: '절대 보존',
        color: '#22c55e',
        items: '플레이어 실루엣·칼 궤적 코어, 적 공격 전조 텔레그래프, 1차 히트 플래시·경직 포즈',
        rule: '80마리 난전에서도 절대 드롭하지 않고 최상위 대비를 보장',
      },
      {
        tier: 'P1',
        name: '통합·상한',
        color: '#38bdf8',
        items: '히트스톱·카메라 셰이크(스윙당 1회 병합), 타격음 보이스(최대 6), 임팩트 링(최대 6)',
        rule: '다중 적 동시 피격 시 중첩 폭발 대신 타격 중심 1회 대표 연출로 통합',
      },
      {
        tier: 'P2',
        name: '병합·요약',
        color: '#f5b841',
        items: '데미지 숫자(최대 18, 초과 시 다중타격 요약 배지), 플레이어 잔상(최대 8)',
        rule: '치명타·가드브레이크만 개별 유지하고 일반타는 묶음 숫자(×N)로 병합',
      },
      {
        tier: 'P3',
        name: '강제 캡',
        color: '#fb923c',
        items: '파편·스파크(최대 140, 스윙당 상한 28)',
        rule: '가장 오래되고 투명한 입자부터 순환 버퍼로 즉시 교체',
      },
      {
        tier: 'P4',
        name: '우선 제거',
        color: '#f43f5e',
        items: '바닥 자국(최대 45, 과밀 시 3배 가속 페이드), 보조 잔광·먼지',
        rule: '적 30마리 이상 과밀 시 가장 먼저 감쇄하여 바닥 대비와 그림자를 보호',
      },
    ],
    caps: {
      maxParticles: 140,
      maxParticlesPerSwing: 28,
      maxDamageNumbers: 18,
      maxGroundDecals: 45,
      maxImpactRings: 6,
      maxAfterimages: 8,
      maxAudioVoices: 6,
    },
  };

  function createConfigFromPreset(presetId) {
    const preset = PRESET_DEFS[presetId] || PRESET_DEFS.heavy;
    const elements = {};
    for (const def of ELEMENT_DEFS) {
      const pair = preset.values[def.key] || [false, 0];
      elements[def.key] = {
        enabled: Boolean(pair[0]),
        value: Number(pair[1]),
      };
    }
    return {
      presetId: preset.id,
      elements,
    };
  }

  function cloneConfig(cfg) {
    const elements = {};
    for (const def of ELEMENT_DEFS) {
      const src = cfg.elements[def.key];
      elements[def.key] = {
        enabled: Boolean(src.enabled),
        value: Number(src.value),
      };
    }
    return {
      presetId: cfg.presetId,
      elements,
    };
  }

  function getEffectiveValue(cfg, key) {
    const entry = cfg.elements[key];
    if (!entry || !entry.enabled) return 0;
    return entry.value;
  }

  function detectMatchingPreset(cfg) {
    for (const id of PRESET_ORDER) {
      const preset = PRESET_DEFS[id];
      let match = true;
      for (const def of ELEMENT_DEFS) {
        const cur = cfg.elements[def.key];
        const target = preset.values[def.key];
        if (Boolean(cur.enabled) !== Boolean(target[0])) {
          match = false;
          break;
        }
        if (Math.abs(Number(cur.value) - Number(target[1])) > 1e-4) {
          match = false;
          break;
        }
      }
      if (match) return id;
    }
    return 'custom';
  }

  function exportConfigToJSON(cfg, budgetEnabled) {
    const effects = {};
    for (const def of ELEMENT_DEFS) {
      const entry = cfg.elements[def.key];
      effects[def.key] = {
        label: def.name,
        enabled: entry.enabled,
        value: def.toExportValue(entry.value, entry.enabled),
        rawSliderValue: Number(entry.value),
        unit: def.unit,
        unitLabel: def.unitLabel,
      };
    }
    const payload = {
      schema: 'hit-feel-lab/v1',
      preset: detectMatchingPreset(cfg),
      simulationRateHz: 60,
      exportedAt: new Date().toISOString(),
      effects,
      vfxBudgetPolicy: {
        enabled: Boolean(budgetEnabled),
        caps: Object.assign({}, VFX_BUDGET_POLICY.caps),
      },
    };
    return JSON.stringify(payload, null, 2);
  }

  function importConfigFromJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !parsed.effects) {
      throw new Error('유효한 타격감 설정 JSON이 아닙니다 (effects 필드 누락).');
    }
    const cfg = createConfigFromPreset('flat');
    for (const def of ELEMENT_DEFS) {
      const item = parsed.effects[def.key];
      if (!item) continue;
      const enabled = Boolean(item.enabled);
      let val = typeof item.rawSliderValue === 'number' ? item.rawSliderValue : Number(item.value);
      if (typeof item.rawSliderValue !== 'number') {
        if (def.key === 'zoomPunch' && val >= 1) val = val - 1;
        if (def.key === 'slowMo' && val > 0 && val <= 1) val = 1 - val;
      }
      if (!Number.isFinite(val)) val = 0;
      val = Math.max(def.min, Math.min(def.max, val));
      cfg.elements[def.key] = { enabled, value: val };
    }
    cfg.presetId = detectMatchingPreset(cfg);
    return cfg;
  }

  App.Config = {
    CATEGORIES,
    ELEMENT_DEFS,
    ELEMENT_MAP,
    PRESET_DEFS,
    PRESET_ORDER,
    VFX_BUDGET_POLICY,
    createConfigFromPreset,
    cloneConfig,
    getEffectiveValue,
    detectMatchingPreset,
    exportConfigToJSON,
    importConfigFromJSON,
  };
})(window.HitFeelLab = window.HitFeelLab || {});
