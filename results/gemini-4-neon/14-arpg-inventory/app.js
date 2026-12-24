(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // out/src/data/world.js
  function formatStatLine(statKey, value) {
    const meta = STAT_META[statKey];
    if (!meta) return `${statKey} +${value}`;
    const rounded = Number.isInteger(value) ? value : Number(value.toFixed(1));
    if (statKey === "cdr") return `재사용 대기시간 -${rounded}%`;
    const sign = rounded >= 0 ? "+" : "";
    return `${meta.label} ${sign}${rounded}${meta.unit}`;
  }
  var WORLD, RARITIES, EQUIP_SLOTS, EQUIP_SLOT_MAP, STASH_TABS, SETS, GEM_FAMILIES, GEM_TIERS, ITEM_TEMPLATES, TEMPLATE_MAP, STAT_META, PREFIXES, SUFFIXES, RARE_TITLE_A, RARE_TITLE_B;
  var init_world = __esm({
    "out/src/data/world.js"() {
      WORLD = {
        title: "솔트워크",
        subtitle: "염전·도기 원정대 장비 기록부",
        code: "SALTWORK // KILN ARCHIVE IV",
        baseResistCap: 75,
        backpackCols: 10,
        backpackRows: 6,
        stashCols: 10,
        stashRows: 6
      };
      RARITIES = {
        common: {
          id: "common",
          rank: 0,
          name: "일반",
          materialName: "소성토",
          stamp: "·",
          stampName: "원점",
          code: "I",
          color: "#5F5B54",
          bg: "#E8E2D6",
          border: "#9A9284",
          accent: "#6F695F",
          pattern: "none",
          dismantleYield: { brass: 2, glaze: 1, crystal: 0 }
        },
        magic: {
          id: "magic",
          rank: 1,
          name: "세공",
          materialName: "청화",
          stamp: "◆",
          stampName: "마름모",
          code: "II",
          color: "#194E8A",
          bg: "#DDE7F2",
          border: "#2E66A8",
          accent: "#1E5494",
          pattern: "stripe",
          dismantleYield: { brass: 4, glaze: 3, crystal: 0 }
        },
        rare: {
          id: "rare",
          rank: 2,
          name: "명품",
          materialName: "황동",
          stamp: "✦",
          stampName: "사각별",
          code: "III",
          color: "#8C4E08",
          bg: "#F3E5CE",
          border: "#B8731A",
          accent: "#9E5C0C",
          pattern: "hatch",
          dismantleYield: { brass: 8, glaze: 5, crystal: 1 }
        },
        unique: {
          id: "unique",
          rank: 3,
          name: "유물",
          materialName: "진사",
          stamp: "⬢",
          stampName: "육각인",
          code: "IV",
          color: "#94221E",
          bg: "#F3DDD8",
          border: "#B5382C",
          accent: "#A12922",
          pattern: "cross",
          dismantleYield: { brass: 14, glaze: 10, crystal: 3 }
        },
        set: {
          id: "set",
          rank: 4,
          name: "세트",
          materialName: "비취",
          stamp: "◎",
          stampName: "이중환",
          code: "S",
          color: "#0E5D46",
          bg: "#D8ECE4",
          border: "#1B7B5E",
          accent: "#136B50",
          pattern: "step",
          dismantleYield: { brass: 12, glaze: 12, crystal: 3 }
        }
      };
      EQUIP_SLOTS = [
        { id: "shoulders", name: "어깨보호구", short: "어깨", row: 0, col: 0, accepts: ["shoulders"] },
        { id: "helm", name: "투구", short: "투구", row: 0, col: 1, accepts: ["helm"] },
        { id: "amulet", name: "목걸이", short: "목걸이", row: 0, col: 2, accepts: ["amulet"] },
        { id: "gloves", name: "장갑", short: "장갑", row: 1, col: 0, accepts: ["gloves"] },
        { id: "chest", name: "갑옷", short: "갑옷", row: 1, col: 1, accepts: ["chest"] },
        { id: "cloak", name: "망토", short: "망토", row: 1, col: 2, accepts: ["cloak"] },
        { id: "mainHand", name: "주무기", short: "주무기", row: 2, col: 0, accepts: ["weapon1h", "weapon2h"] },
        { id: "belt", name: "허리띠", short: "허리띠", row: 2, col: 1, accepts: ["belt"] },
        { id: "offHand", name: "보조장비", short: "보조", row: 2, col: 2, accepts: ["offHand"] },
        { id: "ring1", name: "왼손 반지", short: "왼반지", row: 3, col: 0, accepts: ["ring"] },
        { id: "boots", name: "장화", short: "장화", row: 3, col: 1, accepts: ["boots"] },
        { id: "ring2", name: "오른손 반지", short: "오른반지", row: 3, col: 2, accepts: ["ring"] }
      ];
      EQUIP_SLOT_MAP = Object.fromEntries(EQUIP_SLOTS.map((s) => [s.id, s]));
      STASH_TABS = [
        { id: "stash-0", index: 0, roman: "Ⅰ", name: "병기창", subtitle: "무기·방어구" },
        { id: "stash-1", index: 1, roman: "Ⅱ", name: "장신구함", subtitle: "반지·목걸이·세트" },
        { id: "stash-2", index: 2, roman: "Ⅲ", name: "유약·보석", subtitle: "보석·소켓 장비" },
        { id: "stash-3", index: 3, roman: "Ⅳ", name: "원정 예비", subtitle: "혼합 전리품" }
      ];
      SETS = {
        saltWarden: {
          id: "saltWarden",
          name: "염전 파수꾼의 맹세",
          short: "염전 파수꾼",
          theme: "해안 염전의 소금 성벽을 지키던 중장 방패병의 도기 갑주",
          slots: ["helm", "chest", "gloves", "boots", "offHand"],
          bonuses: [
            {
              count: 2,
              label: "방어도 +260, 화염 저항 +16%",
              stats: { armor: 260, fireRes: 16 }
            },
            {
              count: 4,
              label: "초당 피해 +18%, 모든 저항 +10%, 막기 확률 +8%",
              stats: { dmgPct: 18, allRes: 10, blockChance: 8 }
            }
          ]
        },
        kilnMaster: {
          id: "kilnMaster",
          name: "가마 장인의 유약",
          short: "가마 장인",
          theme: "고온 가마의 불꽃을 유약에 가둔 연금 도공의 예복",
          slots: ["mainHand", "helm", "cloak", "amulet"],
          bonuses: [
            {
              count: 2,
              label: "화염 피해 +24%, 공격 속도 +8%",
              stats: { fireDmgPct: 24, attackSpeed: 8 }
            },
            {
              count: 4,
              label: "치명타 피해 +45%, 화염 저항 상한 +5%",
              stats: { critDmg: 45, fireResCapBonus: 5 }
            }
          ]
        },
        tideStalker: {
          id: "tideStalker",
          name: "조수 추적자의 돛",
          short: "조수 추적자",
          theme: "썰물 틈새를 가로지르는 신속 척후대의 경량 장비",
          slots: ["mainHand", "shoulders", "gloves", "belt"],
          bonuses: [
            {
              count: 2,
              label: "치명타 확률 +7%, 공격 속도 +10%",
              stats: { critChance: 7, attackSpeed: 10 }
            },
            {
              count: 4,
              label: "초당 피해 +20%, 이동 속도 +12%",
              stats: { dmgPct: 20, moveSpeed: 12 }
            }
          ]
        },
        brassSurveyor: {
          id: "brassSurveyor",
          name: "황동 계측관의 인장",
          short: "황동 계측관",
          theme: "염도와 풍향을 재던 측량 길드의 정밀 황동 장신구",
          slots: ["ring1", "ring2", "amulet"],
          bonuses: [
            {
              count: 2,
              label: "모든 저항 +12%, 최대 생명력 +180",
              stats: { allRes: 12, maxHp: 180 }
            },
            {
              count: 3,
              label: "장착 보석 효과 +35%, 초당 피해 +14%",
              stats: { gemPowerPct: 35, dmgPct: 14 }
            }
          ]
        }
      };
      GEM_FAMILIES = {
        cinnabar: {
          id: "cinnabar",
          name: "진사석",
          element: "화염",
          cut: "hex",
          // Hexagon cut
          cutLabel: "육각 연마",
          color: "#C23B2B",
          light: "#F4A698",
          dark: "#6D1710",
          effects: {
            weapon: { stat: "flatFireDmg", values: [10, 18, 28], label: "화염 피해" },
            armor: { stat: "fireRes", values: [10, 16, 24], label: "화염 저항" },
            jewelry: { stat: "critDmg", values: [12, 20, 32], label: "치명타 피해" }
          }
        },
        cobalt: {
          id: "cobalt",
          name: "청금석",
          element: "냉기",
          cut: "drop",
          // Teardrop cut
          cutLabel: "물방울 연마",
          color: "#1D5CA8",
          light: "#9EC5F2",
          dark: "#0E2E5A",
          effects: {
            weapon: { stat: "flatColdDmg", values: [9, 17, 26], label: "냉기 피해" },
            armor: { stat: "coldRes", values: [10, 16, 24], label: "냉기 저항" },
            jewelry: { stat: "cdr", values: [4, 7, 10], label: "재사용 대기시간 감소" }
          }
        },
        amber: {
          id: "amber",
          name: "호박석",
          element: "번개",
          cut: "lozenge",
          // Diamond/marquise cut
          cutLabel: "마름모 연마",
          color: "#C97B14",
          light: "#F7D28B",
          dark: "#6E3E05",
          effects: {
            weapon: { stat: "attackSpeed", values: [5, 8, 12], label: "공격 속도" },
            armor: { stat: "lightRes", values: [10, 16, 24], label: "번개 저항" },
            jewelry: { stat: "critChance", values: [2.5, 4, 6], label: "치명타 확률" }
          }
        },
        celadon: {
          id: "celadon",
          name: "비취석",
          element: "활력",
          cut: "octagon",
          // Emerald octagon cut
          cutLabel: "팔각 연마",
          color: "#167C5E",
          light: "#93DEC4",
          dark: "#0A4030",
          effects: {
            weapon: { stat: "lifeOnHit", values: [12, 22, 36], label: "적중 시 생명력" },
            armor: { stat: "maxHp", values: [80, 145, 230], label: "최대 생명력" },
            jewelry: { stat: "armor", values: [85, 150, 240], label: "방어도" }
          }
        },
        brineQuartz: {
          id: "brineQuartz",
          name: "소금수정",
          element: "염화",
          cut: "prism",
          // Tall crystal prism
          cutLabel: "기둥 결정",
          color: "#5E6E78",
          light: "#DCE7EE",
          dark: "#2C3740",
          effects: {
            weapon: { stat: "flatPhysDmg", values: [11, 20, 32], label: "물리 피해" },
            armor: { stat: "allRes", values: [5, 9, 14], label: "모든 저항" },
            jewelry: { stat: "dmgPct", values: [5, 9, 14], label: "초당 피해 증폭" }
          }
        }
      };
      GEM_TIERS = [
        { tier: 0, prefix: "조약", label: "1단계 · 조약" },
        { tier: 1, prefix: "연마된", label: "2단계 · 연마" },
        { tier: 2, prefix: "결정화", label: "3단계 · 결정" }
      ];
      ITEM_TEMPLATES = [
        // 1H Weapons
        {
          key: "sword1h",
          name: "한손검",
          slotType: "weapon1h",
          category: "weapon",
          handed: "1h",
          w: 1,
          h: 3,
          maxSockets: 2,
          baseMinDmg: 36,
          baseMaxDmg: 58,
          baseAps: 1.4,
          keywords: ["검", "한손", "한손검", "무기", "도검"],
          materials: ["염화강", "황동날", "청화유약", "소금강철", "단조철"]
        },
        {
          key: "axe1h",
          name: "한손 도끼",
          slotType: "weapon1h",
          category: "weapon",
          handed: "1h",
          w: 2,
          h: 3,
          maxSockets: 2,
          baseMinDmg: 42,
          baseMaxDmg: 68,
          baseAps: 1.28,
          keywords: ["도끼", "한손", "한손도끼", "무기"],
          materials: ["수문장", "해안철", "황동자루", "소금날", "검은가마"]
        },
        {
          key: "dagger",
          name: "단검",
          slotType: "weapon1h",
          category: "weapon",
          handed: "1h",
          w: 1,
          h: 2,
          maxSockets: 1,
          baseMinDmg: 26,
          baseMaxDmg: 42,
          baseAps: 1.68,
          keywords: ["단검", "검", "한손", "무기", "비수"],
          materials: ["조수날", "유약비수", "어부철", "백염", "황동침"]
        },
        {
          key: "mace",
          name: "철퇴",
          slotType: "weapon1h",
          category: "weapon",
          handed: "1h",
          w: 1,
          h: 3,
          maxSockets: 2,
          baseMinDmg: 44,
          baseMaxDmg: 64,
          baseAps: 1.25,
          keywords: ["철퇴", "둔기", "한손", "무기"],
          materials: ["가마추", "염전봉", "황동두", "석회철", "도기추"]
        },
        {
          key: "wand",
          name: "마법봉",
          slotType: "weapon1h",
          category: "weapon",
          handed: "1h",
          w: 1,
          h: 3,
          maxSockets: 2,
          baseMinDmg: 32,
          baseMaxDmg: 56,
          baseAps: 1.48,
          keywords: ["마법봉", "완드", "한손", "무기", "지팡이"],
          materials: ["청화대", "유리관", "진사촉", "황동지시봉", "소금결정"]
        },
        // 2H Weapons (up to 2x4!)
        {
          key: "greatsword",
          name: "양손 대검",
          slotType: "weapon2h",
          category: "weapon",
          handed: "2h",
          w: 2,
          h: 4,
          maxSockets: 3,
          baseMinDmg: 76,
          baseMaxDmg: 122,
          baseAps: 1.15,
          keywords: ["대검", "검", "양손", "양손무기", "무기"],
          materials: ["백염강", "해벽철", "가마단조", "황동날개", "염장대검"]
        },
        {
          key: "greataxe",
          name: "양손 도끼",
          slotType: "weapon2h",
          category: "weapon",
          handed: "2h",
          w: 2,
          h: 4,
          maxSockets: 3,
          baseMinDmg: 84,
          baseMaxDmg: 132,
          baseAps: 1.08,
          keywords: ["도끼", "양손도끼", "양손", "양손무기", "무기"],
          materials: ["방파제", "소금분쇄", "쌍날황동", "해일철", "대형가마"]
        },
        {
          key: "spear",
          name: "미늘창",
          slotType: "weapon2h",
          category: "weapon",
          handed: "2h",
          w: 1,
          h: 4,
          maxSockets: 2,
          baseMinDmg: 70,
          baseMaxDmg: 114,
          baseAps: 1.24,
          keywords: ["창", "장창", "미늘창", "양손", "양손무기", "무기"],
          materials: ["염전작살", "등대창", "청동촉", "조류창", "황동깃"]
        },
        {
          key: "bow",
          name: "장궁",
          slotType: "weapon2h",
          category: "weapon",
          handed: "2h",
          w: 2,
          h: 4,
          maxSockets: 3,
          baseMinDmg: 62,
          baseMaxDmg: 108,
          baseAps: 1.38,
          keywords: ["활", "장궁", "양손", "양손무기", "무기"],
          materials: ["해풍목", "염장각궁", "황동시위", "부표목", "조수각궁"]
        },
        {
          key: "staff",
          name: "유약 지팡이",
          slotType: "weapon2h",
          category: "weapon",
          handed: "2h",
          w: 2,
          h: 4,
          maxSockets: 3,
          baseMinDmg: 74,
          baseMaxDmg: 118,
          baseAps: 1.2,
          keywords: ["지팡이", "스태프", "양손", "양손무기", "무기"],
          materials: ["가마심지", "청화기둥", "비취봉", "진사화로", "백염장"]
        },
        // Off-Hands
        {
          key: "shield",
          name: "방패",
          slotType: "offHand",
          category: "armor",
          handed: "off",
          w: 2,
          h: 3,
          maxSockets: 2,
          baseArmor: 245,
          baseBlock: 22,
          keywords: ["방패", "보조", "보조장비", "방어구"],
          materials: ["도기방벽", "황동테", "염전방패", "청화문장", "석회강판"]
        },
        {
          key: "focus",
          name: "염전 등불",
          slotType: "offHand",
          category: "armor",
          handed: "off",
          w: 2,
          h: 2,
          maxSockets: 2,
          baseArmor: 95,
          baseBlock: 0,
          baseSpellBonus: 18,
          keywords: ["등불", "향로", "보조", "보조장비", "촉매"],
          materials: ["황동격자", "진사유리", "해무등", "가마불씨", "청화향로"]
        },
        // Armor
        {
          key: "helm",
          name: "투구",
          slotType: "helm",
          category: "armor",
          w: 2,
          h: 2,
          maxSockets: 2,
          baseArmor: 155,
          keywords: ["투구", "모자", "머리", "방어구"],
          materials: ["가마철모", "황동차양", "도기투구", "염전면갑", "청화관"]
        },
        {
          key: "shoulders",
          name: "어깨보호구",
          slotType: "shoulders",
          category: "armor",
          w: 2,
          h: 2,
          maxSockets: 1,
          baseArmor: 135,
          keywords: ["어깨", "어깨보호구", "견갑", "방어구"],
          materials: ["겹도기", "황동경첩", "염전견갑", "가죽띠", "청화판"]
        },
        {
          key: "chest",
          name: "갑옷",
          slotType: "chest",
          category: "armor",
          w: 2,
          h: 3,
          maxSockets: 3,
          baseArmor: 310,
          keywords: ["갑옷", "흉갑", "상의", "방어구"],
          materials: ["소성흉갑", "황동미늘", "염전외투", "가마판금", "청화갑주"]
        },
        {
          key: "cloak",
          name: "망토",
          slotType: "cloak",
          category: "armor",
          w: 2,
          h: 3,
          maxSockets: 1,
          baseArmor: 115,
          keywords: ["망토", "외투", "등", "방어구"],
          materials: ["표백돛천", "염장포", "해무망토", "황동걸쇠", "방수마포"]
        },
        {
          key: "gloves",
          name: "장갑",
          slotType: "gloves",
          category: "armor",
          w: 2,
          h: 2,
          maxSockets: 1,
          baseArmor: 120,
          keywords: ["장갑", "건틀릿", "손", "방어구"],
          materials: ["가마가죽", "황동너클", "염전토시", "도기장갑", "석면포"]
        },
        {
          key: "belt",
          name: "허리띠",
          slotType: "belt",
          category: "armor",
          w: 2,
          h: 1,
          maxSockets: 1,
          baseArmor: 105,
          keywords: ["허리띠", "벨트", "허리", "방어구"],
          materials: ["황동버클", "선원가죽", "측량대", "염전띠", "리벳띠"]
        },
        {
          key: "boots",
          name: "장화",
          slotType: "boots",
          category: "armor",
          w: 2,
          h: 2,
          maxSockets: 1,
          baseArmor: 130,
          keywords: ["장화", "신발", "부츠", "발", "방어구"],
          materials: ["염전장화", "황동징", "방수각반", "석회밑창", "도기경갑"]
        },
        // Jewelry (1x1)
        {
          key: "amulet",
          name: "목걸이",
          slotType: "amulet",
          category: "jewelry",
          w: 1,
          h: 1,
          maxSockets: 1,
          keywords: ["목걸이", "부적", "아뮬렛", "장신구"],
          materials: ["황동나침", "청화패", "소금결합", "진사메달", "비취고리"]
        },
        {
          key: "ring",
          name: "반지",
          slotType: "ring",
          category: "jewelry",
          w: 1,
          h: 1,
          maxSockets: 1,
          keywords: ["반지", "가락지", "링", "장신구"],
          materials: ["황동인장", "청화가락지", "백염고리", "진사반지", "측량링"]
        }
      ];
      TEMPLATE_MAP = Object.fromEntries(ITEM_TEMPLATES.map((t) => [t.key, t]));
      STAT_META = {
        flatPhysDmg: { key: "flatPhysDmg", label: "물리 피해", unit: "", isPct: false, higherBetter: true, group: "offense" },
        flatFireDmg: { key: "flatFireDmg", label: "화염 피해", unit: "", isPct: false, higherBetter: true, group: "offense" },
        flatColdDmg: { key: "flatColdDmg", label: "냉기 피해", unit: "", isPct: false, higherBetter: true, group: "offense" },
        flatLightDmg: { key: "flatLightDmg", label: "번개 피해", unit: "", isPct: false, higherBetter: true, group: "offense" },
        dmgPct: { key: "dmgPct", label: "모든 피해", unit: "%", isPct: true, higherBetter: true, group: "offense" },
        fireDmgPct: { key: "fireDmgPct", label: "화염 피해 증폭", unit: "%", isPct: true, higherBetter: true, group: "offense" },
        attackSpeed: { key: "attackSpeed", label: "공격 속도", unit: "%", isPct: true, higherBetter: true, group: "offense" },
        critChance: { key: "critChance", label: "치명타 확률", unit: "%", isPct: true, higherBetter: true, group: "offense" },
        critDmg: { key: "critDmg", label: "치명타 피해", unit: "%", isPct: true, higherBetter: true, group: "offense" },
        armor: { key: "armor", label: "방어도", unit: "", isPct: false, higherBetter: true, group: "defense" },
        blockChance: { key: "blockChance", label: "막기 확률", unit: "%", isPct: true, higherBetter: true, group: "defense" },
        maxHp: { key: "maxHp", label: "최대 생명력", unit: "", isPct: false, higherBetter: true, group: "defense" },
        lifeOnHit: { key: "lifeOnHit", label: "적중 시 생명력", unit: "", isPct: false, higherBetter: true, group: "defense" },
        fireRes: { key: "fireRes", label: "화염 저항", unit: "%", isPct: true, higherBetter: true, group: "resist" },
        coldRes: { key: "coldRes", label: "냉기 저항", unit: "%", isPct: true, higherBetter: true, group: "resist" },
        lightRes: { key: "lightRes", label: "번개 저항", unit: "%", isPct: true, higherBetter: true, group: "resist" },
        allRes: { key: "allRes", label: "모든 저항", unit: "%", isPct: true, higherBetter: true, group: "resist" },
        moveSpeed: { key: "moveSpeed", label: "이동 속도", unit: "%", isPct: true, higherBetter: true, group: "utility" },
        cdr: { key: "cdr", label: "재사용 대기시간", unit: "%", isPct: true, higherBetter: true, group: "utility" },
        fireResCapBonus: { key: "fireResCapBonus", label: "화염 저항 상한", unit: "%", isPct: true, higherBetter: true, group: "resist" },
        gemPowerPct: { key: "gemPowerPct", label: "보석 효과 증폭", unit: "%", isPct: true, higherBetter: true, group: "utility" }
      };
      PREFIXES = [
        "그을린",
        "백염의",
        "유약 바른",
        "황동빛",
        "해무 젖은",
        "가마터의",
        "조수 넘는",
        "소금 결정",
        "진사 물든",
        "청화 문양",
        "방파제의",
        "측량관의",
        "풍화된",
        "불길 견딘",
        "등대지기의",
        "비취빛",
        "연마된",
        "염도 높은"
      ];
      SUFFIXES = [
        "수호",
        "심판",
        "파쇄",
        "집중",
        "항해",
        "안정",
        "격류",
        "예리함",
        "잔열",
        "서리",
        "낙뢰",
        "균형",
        "견고함",
        "관측"
      ];
      RARE_TITLE_A = [
        "백염",
        "가마터",
        "해무",
        "조수",
        "진사",
        "청화",
        "방파제",
        "소금꽃",
        "황동별",
        "등대",
        "갯벌",
        "유약",
        "화구",
        "썰물",
        "성벽",
        "측량선"
      ];
      RARE_TITLE_B = [
        "심판관",
        "파수꾼",
        "맹세",
        "송곳니",
        "나침반",
        "방벽",
        "불씨",
        "깃발",
        "인장",
        "균형추",
        "선봉",
        "관측자",
        "유산",
        "각인",
        "닻줄",
        "망루"
      ];
    }
  });

  // out/src/data/generator.js
  function createRng(seed = 20260414) {
    let s = seed >>> 0;
    return function rng() {
      s |= 0;
      s = s + 1831565813 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }
  function randInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }
  function allocItemId(prefix = "item") {
    return `${prefix}-${String(nextIdNum++).padStart(4, "0")}`;
  }
  function createGemItem(familyKey, tierIndex, rng = Math.random) {
    const fam = GEM_FAMILIES[familyKey];
    const tier = GEM_TIERS[tierIndex];
    return {
      id: allocItemId("gem"),
      kind: "gem",
      templateKey: "gem",
      slotType: "gem",
      category: "gem",
      gemFamily: familyKey,
      gemTier: tierIndex,
      name: `${tier.prefix} ${fam.name}`,
      subtypeLabel: `유약 보석 · ${fam.cutLabel}`,
      rarity: tierIndex === 2 ? "rare" : tierIndex === 1 ? "magic" : "common",
      w: 1,
      h: 1,
      rotated: false,
      sockets: 0,
      gems: [],
      affixes: {},
      level: 20 + tierIndex * 18,
      seed: Math.floor(rng() * 1e5),
      flavor: `${fam.element} 유약을 ${tier.label} 공정으로 구워낸 소켓 보석.`
    };
  }
  function buildEquipmentItem({
    templateKey,
    rarity,
    name,
    setId = null,
    level = 52,
    sockets = 0,
    gems = [],
    affixes = {},
    baseOverride = {},
    flavor = "",
    uniqueNote = "",
    seed = 1
  }) {
    const tpl = TEMPLATE_MAP[templateKey];
    const item = {
      id: allocItemId("eq"),
      kind: "equipment",
      templateKey,
      slotType: tpl.slotType,
      category: tpl.category,
      handed: tpl.handed || null,
      name,
      subtypeLabel: tpl.handed === "2h" ? `${tpl.name} (양손)` : tpl.handed === "1h" ? `${tpl.name} (한손)` : tpl.name,
      rarity,
      setId,
      w: tpl.w,
      h: tpl.h,
      rotated: false,
      sockets,
      gems,
      affixes: { ...affixes },
      level,
      seed,
      flavor,
      uniqueNote
    };
    if (tpl.category === "weapon") {
      const scale = 1 + (level - 40) * 0.014 + RARITIES[rarity].rank * 0.08;
      item.baseMinDmg = baseOverride.baseMinDmg ?? Math.round(tpl.baseMinDmg * scale);
      item.baseMaxDmg = baseOverride.baseMaxDmg ?? Math.round(tpl.baseMaxDmg * scale);
      item.baseAps = baseOverride.baseAps ?? tpl.baseAps;
    }
    if (tpl.baseArmor) {
      const scale = 1 + (level - 40) * 0.012 + RARITIES[rarity].rank * 0.07;
      item.baseArmor = baseOverride.baseArmor ?? Math.round(tpl.baseArmor * scale);
    }
    if (tpl.baseBlock) {
      item.baseBlock = baseOverride.baseBlock ?? tpl.baseBlock;
    }
    if (tpl.baseSpellBonus) {
      item.baseSpellBonus = baseOverride.baseSpellBonus ?? tpl.baseSpellBonus;
    }
    return item;
  }
  function generateProceduralItem(rng, forcedTemplate = null, forcedRarity = null) {
    const tpl = forcedTemplate ? TEMPLATE_MAP[forcedTemplate] : pick(rng, ITEM_TEMPLATES);
    let rarity = forcedRarity;
    if (!rarity) {
      const r = rng();
      if (r < 0.16) rarity = "common";
      else if (r < 0.48) rarity = "magic";
      else if (r < 0.84) rarity = "rare";
      else if (r < 0.93) rarity = "unique";
      else rarity = "set";
    }
    let setId = null;
    let name = "";
    let flavor = "";
    let uniqueNote = "";
    if (rarity === "set") {
      const compatibleSets = Object.values(SETS).filter((s) => {
        if (tpl.slotType === "ring") return s.slots.includes("ring1");
        if (tpl.slotType === "weapon1h" || tpl.slotType === "weapon2h") return s.slots.includes("mainHand");
        return s.slots.includes(tpl.slotType);
      });
      if (compatibleSets.length > 0) {
        const chosenSet = pick(rng, compatibleSets);
        setId = chosenSet.id;
        name = `${chosenSet.short}의 ${tpl.name}`;
        flavor = chosenSet.theme;
      } else {
        rarity = "rare";
      }
    }
    if (rarity === "common") {
      name = `${pick(rng, tpl.materials)} ${tpl.name}`;
      flavor = "염전 표준 규격으로 소성된 실용 장비.";
    } else if (rarity === "magic") {
      name = `${pick(rng, PREFIXES)} ${tpl.name}`;
      if (rng() > 0.45) name = `${name} · ${pick(rng, SUFFIXES)}`;
      flavor = "청화 유약으로 한 차례 재벌구이해 마력을 머금었다.";
    } else if (rarity === "rare") {
      name = `${pick(rng, RARE_TITLE_A)}의 ${pick(rng, RARE_TITLE_B)}`;
      flavor = `가마 장인이 황동 인장을 새겨 출고한 특주 ${tpl.name}.`;
    } else if (rarity === "unique") {
      name = `〈${pick(rng, RARE_TITLE_A)} ${pick(rng, RARE_TITLE_B)}〉`;
      flavor = "오래된 해안 가마 유적에서 온전한 유약 그대로 인양된 유물.";
      uniqueNote = pick(rng, [
        "염전 지대에서 화염·냉기 피해의 잔열이 2초 더 남는다.",
        "치명타 적중 시 도기 파편이 튀어 주변 적의 방어를 깎는다.",
        "저항 상한에 도달한 원소가 하나 이상이면 공격 속도가 안정된다.",
        "소켓에 보석을 장착하면 황동 테두리가 미세하게 공명한다."
      ]);
    }
    const affixCountByRarity = { common: 1, magic: 2, rare: 4, unique: 5, set: 4 };
    const targetCount = affixCountByRarity[rarity];
    const pool = [...AFFIX_POOLS[tpl.category]];
    const affixes = {};
    const tierMult = 0.72 + RARITIES[rarity].rank * 0.12 + rng() * 0.22;
    for (let i = 0; i < targetCount && pool.length > 0; i++) {
      const idx = Math.floor(rng() * pool.length);
      const entry = pool.splice(idx, 1)[0];
      if (entry.key === "moveSpeed" && tpl.key !== "boots" && tpl.key !== "cloak") {
        i--;
        continue;
      }
      const raw = entry.min + rng() * (entry.max - entry.min);
      const val = raw * Math.min(1.25, tierMult);
      affixes[entry.key] = entry.int ? Math.round(val) : Number(val.toFixed(1));
    }
    let sockets = 0;
    if (tpl.maxSockets > 0) {
      const roll = rng();
      if (rarity === "unique" || rarity === "set") {
        sockets = Math.min(tpl.maxSockets, roll < 0.25 ? 1 : roll < 0.78 ? 2 : tpl.maxSockets);
      } else if (rarity === "rare") {
        sockets = roll < 0.35 ? 0 : roll < 0.75 ? 1 : Math.min(tpl.maxSockets, 2);
      } else if (rarity === "magic") {
        sockets = roll < 0.65 ? 0 : 1;
      }
    }
    const gems = [];
    if (sockets > 0 && (rarity === "unique" || rarity === "set") && rng() < 0.28) {
      const famKeys = Object.keys(GEM_FAMILIES);
      gems.push(createGemItem(pick(rng, famKeys), randInt(rng, 0, 1), rng));
    }
    const level = randInt(rng, 42, 62);
    return buildEquipmentItem({
      templateKey: tpl.key,
      rarity,
      name,
      setId,
      level,
      sockets,
      gems,
      affixes,
      flavor,
      uniqueNote,
      seed: Math.floor(rng() * 1e5)
    });
  }
  function placeOnGrid(gridItems, cols, rows, item, preferredX = null, preferredY = null) {
    const occupied = Array.from({ length: rows }, () => Array(cols).fill(false));
    for (const placed of gridItems) {
      const pw = placed.rotated ? placed.h : placed.w;
      const ph = placed.rotated ? placed.w : placed.h;
      for (let dy = 0; dy < ph; dy++) {
        for (let dx = 0; dx < pw; dx++) {
          if (placed.y + dy < rows && placed.x + dx < cols) {
            occupied[placed.y + dy][placed.x + dx] = true;
          }
        }
      }
    }
    const fits = (x, y, w, h) => {
      if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          if (occupied[y + dy][x + dx]) return false;
        }
      }
      return true;
    };
    if (preferredX !== null && preferredY !== null && fits(preferredX, preferredY, item.w, item.h)) {
      item.x = preferredX;
      item.y = preferredY;
      gridItems.push(item);
      return true;
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (fits(x, y, item.w, item.h)) {
          item.x = x;
          item.y = y;
          gridItems.push(item);
          return true;
        }
      }
    }
    return false;
  }
  function generateInitialWorldState() {
    nextIdNum = 1;
    const rng = createRng(20261224);
    const equipped = {
      helm: buildEquipmentItem({
        templateKey: "helm",
        rarity: "rare",
        name: "해무의 도기 투구",
        level: 54,
        sockets: 1,
        gems: [createGemItem("celadon", 1, rng)],
        affixes: { maxHp: 130, coldRes: 22, lightRes: 14, armor: 85 },
        flavor: "소금바람을 막아주는 넓은 황동 차양이 달린 투구.",
        seed: 101
      }),
      shoulders: buildEquipmentItem({
        templateKey: "shoulders",
        rarity: "magic",
        name: "염전 수호의 어깨보호구",
        level: 50,
        sockets: 0,
        affixes: { armor: 92, lightRes: 22, maxHp: 95 },
        flavor: "겹친 소성토 판을 황동 리벳으로 이은 견갑.",
        seed: 102
      }),
      amulet: buildEquipmentItem({
        templateKey: "amulet",
        rarity: "set",
        setId: "brassSurveyor",
        name: "황동 계측관의 나침 목걸이",
        level: 56,
        sockets: 1,
        gems: [createGemItem("amber", 1, rng)],
        affixes: { critChance: 5.5, dmgPct: 11, coldRes: 16 },
        flavor: SETS.brassSurveyor.theme,
        seed: 103
      }),
      gloves: buildEquipmentItem({
        templateKey: "gloves",
        rarity: "rare",
        name: "가마터의 열기 장갑",
        level: 53,
        sockets: 0,
        affixes: { attackSpeed: 9, critChance: 4.5, fireRes: 14, maxHp: 80 },
        flavor: "불길 속 도기를 집어 올리던 장인의 석면 가죽 장갑.",
        seed: 104
      }),
      chest: buildEquipmentItem({
        templateKey: "chest",
        rarity: "set",
        setId: "saltWarden",
        name: "염전 파수꾼의 흉갑",
        level: 56,
        sockets: 2,
        gems: [createGemItem("celadon", 1, rng)],
        affixes: { maxHp: 185, armor: 140, coldRes: 18 },
        flavor: SETS.saltWarden.theme,
        seed: 105
      }),
      cloak: buildEquipmentItem({
        templateKey: "cloak",
        rarity: "rare",
        name: "표백 돛천의 항해 망토",
        level: 52,
        sockets: 1,
        gems: [],
        affixes: { allRes: 6, moveSpeed: 10, maxHp: 100, lightRes: 16 },
        flavor: "소금물에 여러 번 빨아 단단해진 돛천 망토.",
        seed: 106
      }),
      mainHand: buildEquipmentItem({
        templateKey: "sword1h",
        rarity: "rare",
        name: "백염의 선봉 직검",
        level: 55,
        sockets: 1,
        gems: [createGemItem("brineQuartz", 1, rng)],
        baseOverride: { baseMinDmg: 52, baseMaxDmg: 78, baseAps: 1.42 },
        affixes: { dmgPct: 14, flatPhysDmg: 18, attackSpeed: 8, critChance: 4.5 },
        flavor: "날 등선을 따라 염화 홈이 파인 원정대 표준 한손검.",
        seed: 107
      }),
      belt: buildEquipmentItem({
        templateKey: "belt",
        rarity: "rare",
        name: "측량사의 황동 허리띠",
        level: 52,
        sockets: 0,
        affixes: { maxHp: 135, coldRes: 16, lightRes: 18, armor: 75 },
        flavor: "무거운 계측추를 매달아도 처지지 않는 두꺼운 가죽 벨트.",
        seed: 108
      }),
      offHand: buildEquipmentItem({
        templateKey: "shield",
        rarity: "set",
        setId: "saltWarden",
        name: "염전 파수꾼의 도기 방패",
        level: 56,
        sockets: 1,
        gems: [],
        baseOverride: { baseArmor: 295, baseBlock: 25 },
        affixes: { maxHp: 140, fireRes: 12, coldRes: 15, blockChance: 6 },
        flavor: SETS.saltWarden.theme,
        seed: 109
      }),
      ring1: buildEquipmentItem({
        templateKey: "ring",
        rarity: "magic",
        name: "그을린 가마터 반지",
        level: 48,
        sockets: 0,
        affixes: { fireRes: 18, critChance: 3, maxHp: 60 },
        flavor: "불꽃 그을음이 얇게 입혀진 실용 반지.",
        seed: 110
      }),
      boots: buildEquipmentItem({
        templateKey: "boots",
        rarity: "rare",
        name: "방파제의 징박이 장화",
        level: 54,
        sockets: 0,
        affixes: { moveSpeed: 12, coldRes: 16, lightRes: 18, armor: 95 },
        flavor: "미끄러운 소금 바닥에서도 단단히 버티는 황동 징 장화.",
        seed: 111
      }),
      ring2: buildEquipmentItem({
        templateKey: "ring",
        rarity: "set",
        setId: "brassSurveyor",
        name: "황동 계측관의 인장 반지",
        level: 56,
        sockets: 1,
        gems: [],
        affixes: { critDmg: 28, attackSpeed: 7, lightRes: 14 },
        flavor: SETS.brassSurveyor.theme,
        seed: 112
      })
    };
    const backpack = [];
    const showcase2H = buildEquipmentItem({
      templateKey: "greatsword",
      rarity: "unique",
      name: "〈백염의 천칭〉",
      level: 60,
      sockets: 2,
      gems: [],
      baseOverride: { baseMinDmg: 108, baseMaxDmg: 162, baseAps: 1.2 },
      affixes: { dmgPct: 22, flatFireDmg: 28, critDmg: 42, critChance: 6.5, attackSpeed: 10 },
      flavor: "염전 법정의 저울추를 녹여 벼려낸 거대한 양손 대검.",
      uniqueNote: "양손 장착 시 막대한 화력을 내지만 보조 방패와 파수꾼 세트가 해제됩니다.",
      seed: 201
    });
    const showcase1H = buildEquipmentItem({
      templateKey: "sword1h",
      rarity: "unique",
      name: "〈가마심의 청화검〉",
      level: 59,
      sockets: 2,
      gems: [],
      baseOverride: { baseMinDmg: 60, baseMaxDmg: 92, baseAps: 1.48 },
      affixes: { dmgPct: 18, flatFireDmg: 24, critChance: 6, attackSpeed: 10 },
      flavor: "청화 유약이 날결을 따라 흐르는 날렵한 한손검.",
      uniqueNote: "빈 소켓 2개에 진사석이나 소금수정을 박으면 화력이 더 크게 뜁니다.",
      seed: 202
    });
    const showcaseRingTradeoff = buildEquipmentItem({
      templateKey: "ring",
      rarity: "rare",
      name: "조류의 송곳니 반지",
      level: 58,
      sockets: 1,
      gems: [],
      affixes: { dmgPct: 15, critChance: 6.5, critDmg: 34, attackSpeed: 9 },
      flavor: "공격 성능은 출중하지만 화염 보호 각인이 빠진 황동 반지.",
      seed: 203
    });
    const showcaseRingFire = buildEquipmentItem({
      templateKey: "ring",
      rarity: "rare",
      name: "화구의 진사 인장",
      level: 57,
      sockets: 1,
      gems: [],
      affixes: { fireRes: 28, critChance: 5.5, dmgPct: 10, maxHp: 115 },
      flavor: "불가마의 열기를 고스란히 버텨내는 두꺼운 진사 유약 반지.",
      seed: 204
    });
    const showcaseSetHelm = buildEquipmentItem({
      templateKey: "helm",
      rarity: "set",
      setId: "saltWarden",
      name: "염전 파수꾼의 투구",
      level: 57,
      sockets: 2,
      gems: [],
      affixes: { maxHp: 165, fireRes: 20, armor: 130, allRes: 9 },
      flavor: SETS.saltWarden.theme,
      seed: 205
    });
    const showcaseStaff = buildEquipmentItem({
      templateKey: "staff",
      rarity: "set",
      setId: "kilnMaster",
      name: "가마 장인의 유약 지팡이",
      level: 58,
      sockets: 2,
      gems: [],
      baseOverride: { baseMinDmg: 96, baseMaxDmg: 148, baseAps: 1.26 },
      affixes: { fireDmgPct: 26, flatFireDmg: 32, critChance: 7, cdr: 9 },
      flavor: SETS.kilnMaster.theme,
      seed: 206
    });
    const showcaseGloves = buildEquipmentItem({
      templateKey: "gloves",
      rarity: "set",
      setId: "tideStalker",
      name: "조수 추적자의 장갑",
      level: 58,
      sockets: 1,
      gems: [],
      affixes: { attackSpeed: 14, critChance: 7, critDmg: 34, coldRes: 18 },
      flavor: SETS.tideStalker.theme,
      seed: 207
    });
    const showcaseDagger = buildEquipmentItem({
      templateKey: "dagger",
      rarity: "rare",
      name: "썰물의 비취 비수",
      level: 55,
      sockets: 1,
      gems: [],
      affixes: { attackSpeed: 13, critChance: 6.5, flatColdDmg: 22, lifeOnHit: 24 },
      flavor: "가볍고 빠르게 찌르는 해안 척후대의 단검.",
      seed: 208
    });
    const showcaseFocus = buildEquipmentItem({
      templateKey: "focus",
      rarity: "unique",
      name: "〈재의 등불〉",
      level: 57,
      sockets: 2,
      gems: [],
      affixes: { dmgPct: 16, fireDmgPct: 18, critChance: 5.5, fireRes: 22, cdr: 8 },
      flavor: "꺼지지 않는 가마 재를 담은 황동 격자 등불.",
      uniqueNote: "방패 대신 장착하면 방어와 파수꾼 세트를 내주고 화력이 올라갑니다.",
      seed: 209
    });
    const showcaseBelt = buildEquipmentItem({
      templateKey: "belt",
      rarity: "set",
      setId: "tideStalker",
      name: "조수 추적자의 허리띠",
      level: 56,
      sockets: 1,
      gems: [],
      affixes: { maxHp: 155, allRes: 11, attackSpeed: 7, fireRes: 16 },
      flavor: SETS.tideStalker.theme,
      seed: 210
    });
    const showcaseGem1 = createGemItem("cinnabar", 2, rng);
    const showcaseGem2 = createGemItem("brineQuartz", 2, rng);
    const showcaseGem3 = createGemItem("cobalt", 1, rng);
    const showcaseGem4 = createGemItem("amber", 2, rng);
    const showcaseGem5 = createGemItem("celadon", 2, rng);
    const backpackPlacements = [
      [showcase2H, 0, 0],
      // 2x4 at top-left
      [showcase1H, 3, 0],
      // 1x3 leaving gap at col 2!
      [showcaseSetHelm, 5, 0],
      // 2x2 leaving gap at col 4!
      [showcaseRingTradeoff, 8, 0],
      // 1x1
      [showcaseRingFire, 9, 1],
      // 1x1 staggered
      [showcaseFocus, 3, 3],
      // 2x2 bottom-mid
      [showcaseGloves, 6, 3],
      // 2x2 bottom-right-ish
      [showcaseDagger, 2, 4],
      // 1x2 tucked near bottom
      [showcaseBelt, 0, 5],
      // 2x1 bottom-left
      [showcaseGem1, 4, 2],
      [showcaseGem2, 7, 1],
      [showcaseGem3, 9, 4],
      [showcaseGem4, 8, 5],
      [showcaseGem5, 5, 5],
      [showcaseStaff, 8, 2]
      // 2x4 won't fit at (8,2) since rows=6 -> fallback below
    ];
    for (const [item, px, py] of backpackPlacements) {
      if (!placeOnGrid(backpack, WORLD.backpackCols, WORLD.backpackRows, item, px, py)) {
        if (item !== showcaseStaff) {
          placeOnGrid(backpack, WORLD.backpackCols, WORLD.backpackRows, item);
        }
      }
    }
    const extraBagTemplates = ["amulet", "ring", "dagger", "belt"];
    for (const tk of extraBagTemplates) {
      const it = generateProceduralItem(rng, tk);
      placeOnGrid(backpack, WORLD.backpackCols, WORLD.backpackRows, it);
    }
    const stashes = [[], [], [], []];
    placeOnGrid(stashes[0], WORLD.stashCols, WORLD.stashRows, showcaseStaff, 0, 0);
    const armoryTemplates = [
      "bow",
      "greataxe",
      "spear",
      "greatsword",
      "axe1h",
      "mace",
      "wand",
      "sword1h",
      "dagger",
      "shield",
      "chest",
      "helm",
      "shoulders",
      "boots",
      "gloves",
      "cloak",
      "bow",
      "spear",
      "mace",
      "axe1h",
      "wand"
    ];
    for (const tk of armoryTemplates) {
      const it = generateProceduralItem(rng, tk);
      placeOnGrid(stashes[0], WORLD.stashCols, WORLD.stashRows, it);
    }
    const curatedFireRings = [
      { name: "가마벽의 진사 가락지", affixes: { fireRes: 26, maxHp: 110, critChance: 4.5, dmgPct: 8 } },
      { name: "백염 감시관의 반지", affixes: { fireRes: 31, allRes: 10, attackSpeed: 8 } },
      { name: "황동 계측관의 예비 반지", setId: "brassSurveyor", rarity: "set", affixes: { fireRes: 22, critDmg: 30, maxHp: 95 } },
      { name: "잔열의 청화 반지", affixes: { fireRes: 24, flatFireDmg: 16, critChance: 5 } }
    ];
    for (let i = 0; i < curatedFireRings.length; i++) {
      const cfg = curatedFireRings[i];
      const rItem = buildEquipmentItem({
        templateKey: "ring",
        rarity: cfg.rarity || "rare",
        setId: cfg.setId || null,
        name: cfg.name,
        level: 55 + i,
        sockets: i % 2 === 0 ? 1 : 0,
        affixes: cfg.affixes,
        flavor: "고온 가마 앞에서도 식지 않는 내화 유약 반지.",
        seed: 300 + i
      });
      placeOnGrid(stashes[1], WORLD.stashCols, WORLD.stashRows, rItem);
    }
    const curatedSetPieces = [
      { templateKey: "boots", setId: "saltWarden", name: "염전 파수꾼의 장화", affixes: { moveSpeed: 12, fireRes: 18, armor: 120, maxHp: 130 } },
      { templateKey: "gloves", setId: "saltWarden", name: "염전 파수꾼의 장갑", affixes: { attackSpeed: 9, armor: 110, coldRes: 20, maxHp: 115 } },
      { templateKey: "cloak", setId: "kilnMaster", name: "가마 장인의 유약 망토", affixes: { fireRes: 24, fireDmgPct: 16, cdr: 8, maxHp: 120 } },
      { templateKey: "amulet", setId: "kilnMaster", name: "가마 장인의 화로 목걸이", affixes: { fireDmgPct: 18, critDmg: 34, fireRes: 18, critChance: 5.5 } },
      { templateKey: "shoulders", setId: "tideStalker", name: "조수 추적자의 어깨보호구", affixes: { attackSpeed: 8, critChance: 4.5, lightRes: 22, maxHp: 110 } }
    ];
    for (let i = 0; i < curatedSetPieces.length; i++) {
      const cfg = curatedSetPieces[i];
      const sItem = buildEquipmentItem({
        templateKey: cfg.templateKey,
        rarity: "set",
        setId: cfg.setId,
        name: cfg.name,
        level: 57,
        sockets: 1,
        affixes: cfg.affixes,
        flavor: SETS[cfg.setId].theme,
        seed: 350 + i
      });
      placeOnGrid(stashes[1], WORLD.stashCols, WORLD.stashRows, sItem);
    }
    const reliquaryTemplates = [
      "ring",
      "amulet",
      "ring",
      "amulet",
      "ring",
      "belt",
      "ring",
      "amulet",
      "ring",
      "ring",
      "amulet",
      "belt",
      "ring",
      "amulet",
      "ring",
      "ring",
      "amulet",
      "ring",
      "ring",
      "amulet",
      "ring",
      "belt",
      "ring",
      "amulet"
    ];
    for (const tk of reliquaryTemplates) {
      const it = generateProceduralItem(rng, tk);
      placeOnGrid(stashes[1], WORLD.stashCols, WORLD.stashRows, it);
    }
    const gemFams = Object.keys(GEM_FAMILIES);
    for (let i = 0; i < 32; i++) {
      const fam = gemFams[i % gemFams.length];
      const tier = i < 12 ? 0 : i < 24 ? 1 : 2;
      const gem = createGemItem(fam, tier, rng);
      placeOnGrid(stashes[2], WORLD.stashCols, WORLD.stashRows, gem);
    }
    const socketGearTemplates = ["sword1h", "wand", "focus", "helm", "shield", "ring", "amulet", "dagger"];
    for (const tk of socketGearTemplates) {
      const it = generateProceduralItem(rng, tk, "rare");
      it.sockets = Math.max(1, TEMPLATE_MAP[tk].maxSockets);
      placeOnGrid(stashes[2], WORLD.stashCols, WORLD.stashRows, it);
    }
    const reserveTemplates = [
      "greatsword",
      "bow",
      "staff",
      "spear",
      "greataxe",
      "chest",
      "cloak",
      "shield",
      "focus",
      "helm",
      "shoulders",
      "gloves",
      "boots",
      "belt",
      "sword1h",
      "axe1h",
      "mace",
      "dagger",
      "wand",
      "ring",
      "amulet",
      "ring",
      "ring",
      "amulet",
      "dagger"
    ];
    for (const tk of reserveTemplates) {
      const it = generateProceduralItem(rng, tk);
      placeOnGrid(stashes[3], WORLD.stashCols, WORLD.stashRows, it);
    }
    return {
      equipped,
      backpack,
      stashes,
      materials: { brass: 48, glaze: 32, crystal: 9 }
    };
  }
  var nextIdNum, AFFIX_POOLS;
  var init_generator = __esm({
    "out/src/data/generator.js"() {
      init_world();
      nextIdNum = 1;
      AFFIX_POOLS = {
        weapon: [
          { key: "dmgPct", min: 8, max: 24, int: true },
          { key: "flatPhysDmg", min: 10, max: 32, int: true },
          { key: "flatFireDmg", min: 12, max: 34, int: true },
          { key: "flatColdDmg", min: 10, max: 30, int: true },
          { key: "flatLightDmg", min: 10, max: 30, int: true },
          { key: "attackSpeed", min: 5, max: 15, int: true },
          { key: "critChance", min: 2.5, max: 8.5, int: false },
          { key: "critDmg", min: 16, max: 46, int: true },
          { key: "lifeOnHit", min: 12, max: 36, int: true },
          { key: "fireRes", min: 10, max: 24, int: true }
        ],
        armor: [
          { key: "maxHp", min: 75, max: 220, int: true },
          { key: "armor", min: 55, max: 185, int: true },
          { key: "fireRes", min: 12, max: 32, int: true },
          { key: "coldRes", min: 12, max: 32, int: true },
          { key: "lightRes", min: 12, max: 32, int: true },
          { key: "allRes", min: 6, max: 15, int: true },
          { key: "moveSpeed", min: 6, max: 14, int: true },
          { key: "cdr", min: 4, max: 10, int: true },
          { key: "critChance", min: 2, max: 5.5, int: false },
          { key: "dmgPct", min: 5, max: 14, int: true }
        ],
        jewelry: [
          { key: "fireRes", min: 14, max: 34, int: true },
          { key: "coldRes", min: 14, max: 34, int: true },
          { key: "lightRes", min: 14, max: 34, int: true },
          { key: "allRes", min: 7, max: 16, int: true },
          { key: "critChance", min: 3, max: 8, int: false },
          { key: "critDmg", min: 16, max: 44, int: true },
          { key: "attackSpeed", min: 5, max: 13, int: true },
          { key: "dmgPct", min: 6, max: 18, int: true },
          { key: "maxHp", min: 65, max: 180, int: true },
          { key: "flatFireDmg", min: 8, max: 22, int: true },
          { key: "cdr", min: 4, max: 10, int: true }
        ]
      };
    }
  });

  // out/src/engine/grid.js
  function getItemDims(item, rotatedOverride = null) {
    const rot = rotatedOverride !== null ? rotatedOverride : Boolean(item.rotated);
    return {
      w: rot ? item.h : item.w,
      h: rot ? item.w : item.h
    };
  }
  function buildOccupancy(items, cols, rows, ignoreIds = /* @__PURE__ */ new Set()) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    for (const item of items) {
      if (ignoreIds.has(item.id)) continue;
      const { w, h } = getItemDims(item);
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const cx = item.x + dx;
          const cy = item.y + dy;
          if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
            grid[cy][cx] = item;
          }
        }
      }
    }
    return grid;
  }
  function canSocketGemInto(gemItem, targetItem) {
    if (!gemItem || gemItem.kind !== "gem") return false;
    if (!targetItem || targetItem.kind !== "equipment") return false;
    return (targetItem.sockets || 0) > (targetItem.gems?.length || 0);
  }
  function evaluateSinglePlacement(items, cols, rows, item, x, y, ignoreIds = /* @__PURE__ */ new Set()) {
    const { w, h } = getItemDims(item);
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) {
      return { status: "invalid", x, y, w, h, overlapped: [], reason: "격자 범위를 벗어났어요" };
    }
    const grid = buildOccupancy(items, cols, rows, ignoreIds);
    const overlappedMap = /* @__PURE__ */ new Map();
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const occupant = grid[y + dy][x + dx];
        if (occupant) overlappedMap.set(occupant.id, occupant);
      }
    }
    const overlapped = Array.from(overlappedMap.values());
    if (overlapped.length === 0) {
      return { status: "place", x, y, w, h, overlapped: [] };
    }
    if (overlapped.length === 1) {
      const target = overlapped[0];
      if (canSocketGemInto(item, target)) {
        return { status: "socket", x, y, w, h, overlapped, targetItem: target };
      }
      return { status: "swap", x, y, w, h, overlapped, targetItem: target };
    }
    return { status: "invalid", x, y, w, h, overlapped, reason: "두 개 이상 겹쳐 놓을 수 없어요" };
  }
  function findFirstFit(items, cols, rows, item, allowRotate = true, ignoreIds = /* @__PURE__ */ new Set()) {
    const grid = buildOccupancy(items, cols, rows, ignoreIds);
    const orientations = allowRotate && item.w !== item.h ? [Boolean(item.rotated), !Boolean(item.rotated)] : [Boolean(item.rotated)];
    for (const rot of orientations) {
      const { w, h } = getItemDims(item, rot);
      for (let y = 0; y <= rows - h; y++) {
        for (let x = 0; x <= cols - w; x++) {
          let free = true;
          for (let dy = 0; dy < h && free; dy++) {
            for (let dx = 0; dx < w; dx++) {
              if (grid[y + dy][x + dx]) {
                free = false;
                break;
              }
            }
          }
          if (free) return { x, y, rotated: rot, w, h };
        }
      }
    }
    return null;
  }
  function planBundlePlacement(items, cols, rows, bundleItems, anchorX, anchorY) {
    const grid = buildOccupancy(items, cols, rows);
    const placements = [];
    let allFit = true;
    const candidates = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const dist = Math.abs(x - anchorX) + Math.abs(y - anchorY) * 1.15;
        candidates.push({ x, y, dist });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x);
    const orderedBundle = [...bundleItems].sort((a, b) => b.w * b.h - a.w * a.h);
    for (const item of orderedBundle) {
      let placed = null;
      const rots = item.w !== item.h ? [Boolean(item.rotated), !Boolean(item.rotated)] : [Boolean(item.rotated)];
      for (const cand of candidates) {
        for (const rot of rots) {
          const { w, h } = getItemDims(item, rot);
          if (cand.x + w > cols || cand.y + h > rows) continue;
          let ok = true;
          for (let dy = 0; dy < h && ok; dy++) {
            for (let dx = 0; dx < w; dx++) {
              if (grid[cand.y + dy][cand.x + dx]) {
                ok = false;
                break;
              }
            }
          }
          if (ok) {
            placed = { item, x: cand.x, y: cand.y, rotated: rot, w, h };
            for (let dy = 0; dy < h; dy++) {
              for (let dx = 0; dx < w; dx++) {
                grid[cand.y + dy][cand.x + dx] = item;
              }
            }
            break;
          }
        }
        if (placed) break;
      }
      if (placed) {
        placements.push(placed);
      } else {
        allFit = false;
      }
    }
    return {
      status: allFit ? "place-bundle" : "invalid",
      allFit,
      placements,
      missingCount: bundleItems.length - placements.length
    };
  }
  function measureFreeSpaceQuality(items, cols, rows) {
    const grid = buildOccupancy(items, cols, rows);
    let emptyCells = 0;
    const heights = Array(cols).fill(0);
    let maxRectArea = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!grid[y][x]) {
          emptyCells++;
          heights[x] += 1;
        } else {
          heights[x] = 0;
        }
      }
      for (let x = 0; x < cols; x++) {
        let minH = heights[x];
        for (let x2 = x; x2 < cols && heights[x2] > 0; x2++) {
          minH = Math.min(minH, heights[x2]);
          maxRectArea = Math.max(maxRectArea, minH * (x2 - x + 1));
        }
      }
    }
    let freeRightCols = 0;
    for (let x = cols - 1; x >= 0; x--) {
      let colEmpty = true;
      for (let y = 0; y < rows; y++) {
        if (grid[y][x]) {
          colEmpty = false;
          break;
        }
      }
      if (colEmpty) freeRightCols++;
      else break;
    }
    return { emptyCells, maxRectArea, freeRightCols };
  }
  function computeAutoSortLayout(items, cols, rows, sortMode = "compact") {
    if (items.length === 0) {
      return { positions: [], beforeQuality: measureFreeSpaceQuality(items, cols, rows), afterQuality: measureFreeSpaceQuality(items, cols, rows), movedCount: 0 };
    }
    const beforeQuality = measureFreeSpaceQuality(items, cols, rows);
    const categoryRank = (it) => {
      if (it.kind === "gem") return 4;
      if (it.category === "weapon") return 0;
      if (it.category === "armor") return 1;
      if (it.category === "jewelry") return 2;
      return 3;
    };
    const baseOrderers = [
      // Strategy 1: Area desc -> Height desc -> Category -> Rarity desc
      (a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h) || categoryRank(a) - categoryRank(b) || RARITIES[b.rarity].rank - RARITIES[a.rarity].rank || a.name.localeCompare(b.name),
      // Strategy 2: Max side desc -> Area desc -> Rarity desc
      (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h || RARITIES[b.rarity].rank - RARITIES[a.rarity].rank,
      // Strategy 3: Rarity & Category grouped (still area-first within height classes)
      (a, b) => b.w * b.h - a.w * a.h || RARITIES[b.rarity].rank - RARITIES[a.rarity].rank || categoryRank(a) - categoryRank(b)
    ];
    const runPack = (ordered, preferColMajor) => {
      const grid = Array.from({ length: rows }, () => Array(cols).fill(false));
      const placed = [];
      for (const item of ordered) {
        let best = null;
        const rots = item.w !== item.h ? [false, true] : [false];
        for (const rot of rots) {
          const w = rot ? item.h : item.w;
          const h = rot ? item.w : item.h;
          for (let y = 0; y <= rows - h; y++) {
            for (let x = 0; x <= cols - w; x++) {
              let fits = true;
              for (let dy = 0; dy < h && fits; dy++) {
                for (let dx = 0; dx < w; dx++) {
                  if (grid[y + dy][x + dx]) {
                    fits = false;
                    break;
                  }
                }
              }
              if (!fits) continue;
              let contacts = 0;
              for (let dx = 0; dx < w; dx++) {
                if (y === 0 || grid[y - 1][x + dx]) contacts++;
                if (y + h === rows || grid[y + h][x + dx]) contacts++;
              }
              for (let dy = 0; dy < h; dy++) {
                if (x === 0 || grid[y + dy][x - 1]) contacts++;
                if (x + w === cols || grid[y + dy][x + w]) contacts++;
              }
              const rightEdge = x + w;
              const bottomEdge = y + h;
              const score = preferColMajor ? rightEdge * 100 + x * 24 + y * 5 - contacts * 9 + (rot ? 4 : 0) : bottomEdge * 90 + y * 22 + x * 6 - contacts * 9 + (rot ? 4 : 0);
              if (!best || score < best.score) {
                best = { id: item.id, item, x, y, rotated: rot, w, h, score };
              }
            }
          }
        }
        if (!best) return null;
        for (let dy = 0; dy < best.h; dy++) {
          for (let dx = 0; dx < best.w; dx++) {
            grid[best.y + dy][best.x + dx] = true;
          }
        }
        placed.push(best);
      }
      const simulated = placed.map((p) => ({ ...p.item, x: p.x, y: p.y, rotated: p.rotated }));
      const quality = measureFreeSpaceQuality(simulated, cols, rows);
      const rotPenalty = placed.reduce((acc, p) => acc + (p.rotated ? 1 : 0), 0);
      const overall = quality.maxRectArea * 10 + quality.freeRightCols * 18 - rotPenalty * 2;
      return { placed, quality, overall };
    };
    let winner = null;
    const orderers = sortMode === "rarity" ? [baseOrderers[2], baseOrderers[0]] : baseOrderers;
    for (const cmp of orderers) {
      const ordered = [...items].sort(cmp);
      for (const colMajor of [true, false]) {
        const res = runPack(ordered, colMajor);
        if (res && (!winner || res.overall > winner.overall)) {
          winner = res;
        }
      }
    }
    if (!winner) {
      return { positions: [], beforeQuality, afterQuality: beforeQuality, movedCount: 0 };
    }
    let movedCount = 0;
    const positions = winner.placed.map((p) => {
      const changed = p.x !== p.item.x || p.y !== p.item.y || p.rotated !== Boolean(p.item.rotated);
      if (changed) movedCount++;
      return { id: p.id, x: p.x, y: p.y, rotated: p.rotated, fromX: p.item.x, fromY: p.item.y };
    });
    return {
      positions,
      beforeQuality,
      afterQuality: winner.quality,
      movedCount
    };
  }
  var init_grid = __esm({
    "out/src/engine/grid.js"() {
      init_world();
    }
  });

  // out/src/engine/stats.js
  function getGemSlotCategory(item) {
    if (!item) return "armor";
    if (item.category === "weapon") return "weapon";
    if (item.category === "jewelry") return "jewelry";
    return "armor";
  }
  function getGemBonusForItem(gem, hostItem, gemPowerMultiplier = 1) {
    const fam = GEM_FAMILIES[gem.gemFamily];
    if (!fam) return null;
    const cat = getGemSlotCategory(hostItem);
    const spec = fam.effects[cat];
    const rawVal = spec.values[gem.gemTier || 0];
    const scaled = Number((rawVal * gemPowerMultiplier).toFixed(1));
    return {
      stat: spec.stat,
      value: scaled,
      label: spec.label,
      family: fam
    };
  }
  function computeItemStandaloneDps(item) {
    if (!item || item.category !== "weapon") return 0;
    const baseAvg = ((item.baseMinDmg || 0) + (item.baseMaxDmg || 0)) / 2;
    const flatBonus = (item.affixes?.flatPhysDmg || 0) + (item.affixes?.flatFireDmg || 0) + (item.affixes?.flatColdDmg || 0) + (item.affixes?.flatLightDmg || 0);
    let gemFlat = 0;
    let gemAs = 0;
    for (const gem of item.gems || []) {
      const b = getGemBonusForItem(gem, item, 1);
      if (!b) continue;
      if (b.stat.startsWith("flat")) gemFlat += b.value;
      if (b.stat === "attackSpeed") gemAs += b.value;
    }
    const dmgPct = (item.affixes?.dmgPct || 0) + (item.affixes?.fireDmgPct || 0) * 0.45;
    const aps = (item.baseAps || 1.2) * (1 + ((item.affixes?.attackSpeed || 0) + gemAs) / 100);
    return Math.round((baseAvg + flatBonus + gemFlat) * (1 + dmgPct / 100) * aps);
  }
  function getItemEffectiveStat(item, statKey) {
    if (!item) return 0;
    if (statKey === "dps") return computeItemStandaloneDps(item);
    let total = item.affixes?.[statKey] || 0;
    if (statKey === "armor" && item.baseArmor) total += item.baseArmor;
    if (statKey === "blockChance" && item.baseBlock) total += item.baseBlock;
    if ((statKey === "fireRes" || statKey === "coldRes" || statKey === "lightRes") && item.affixes?.allRes) {
      total += item.affixes.allRes;
    }
    for (const gem of item.gems || []) {
      const b = getGemBonusForItem(gem, item, 1);
      if (!b) continue;
      if (b.stat === statKey) total += b.value;
      if ((statKey === "fireRes" || statKey === "coldRes" || statKey === "lightRes") && b.stat === "allRes") {
        total += b.value;
      }
    }
    return Number(total.toFixed(1));
  }
  function computeCharacterStats(equipped) {
    const totals = {
      flatPhysDmg: 14,
      flatFireDmg: 0,
      flatColdDmg: 0,
      flatLightDmg: 0,
      dmgPct: 0,
      fireDmgPct: 0,
      attackSpeed: 0,
      critChance: 10,
      // base 10%
      critDmg: 150,
      // base 150%
      armor: 220,
      blockChance: 0,
      maxHp: 900,
      lifeOnHit: 0,
      fireRes: 0,
      coldRes: 0,
      lightRes: 0,
      allRes: 0,
      moveSpeed: 100,
      cdr: 0,
      fireResCapBonus: 0,
      gemPowerPct: 0
    };
    const setCounts = {};
    const equippedItems = Object.values(equipped).filter(Boolean);
    for (const item of equippedItems) {
      if (item.setId && SETS[item.setId]) {
        setCounts[item.setId] = (setCounts[item.setId] || 0) + 1;
      }
    }
    const activeSets = {};
    for (const [setId, count] of Object.entries(setCounts)) {
      const setDef = SETS[setId];
      const activeBonuses = setDef.bonuses.filter((b) => count >= b.count);
      activeSets[setId] = {
        set: setDef,
        count,
        activeBonuses,
        activeTierCounts: activeBonuses.map((b) => b.count)
      };
      for (const bonus of activeBonuses) {
        for (const [k, v] of Object.entries(bonus.stats)) {
          totals[k] = (totals[k] || 0) + v;
        }
      }
    }
    const gemMult = 1 + (totals.gemPowerPct || 0) / 100;
    const mainWeapon = equipped.mainHand;
    let weaponBaseAvg = 22;
    let weaponBaseAps = 1.2;
    if (mainWeapon) {
      weaponBaseAvg = ((mainWeapon.baseMinDmg || 20) + (mainWeapon.baseMaxDmg || 30)) / 2;
      weaponBaseAps = mainWeapon.baseAps || 1.25;
    }
    let equippedGemCount = 0;
    for (const item of equippedItems) {
      if (item.baseArmor) totals.armor += item.baseArmor;
      if (item.baseBlock) totals.blockChance += item.baseBlock;
      if (item.baseSpellBonus) totals.flatFireDmg += item.baseSpellBonus;
      for (const [k, v] of Object.entries(item.affixes || {})) {
        totals[k] = (totals[k] || 0) + v;
      }
      for (const gem of item.gems || []) {
        equippedGemCount++;
        const bonus = getGemBonusForItem(gem, item, gemMult);
        if (bonus) {
          totals[bonus.stat] = (totals[bonus.stat] || 0) + bonus.value;
        }
      }
    }
    const physHit = weaponBaseAvg + totals.flatPhysDmg;
    const fireHit = totals.flatFireDmg * (1 + totals.fireDmgPct / 100);
    const elemHit = fireHit + totals.flatColdDmg + totals.flatLightDmg;
    const totalHit = (physHit + elemHit) * (1 + totals.dmgPct / 100);
    const aps = Number((weaponBaseAps * (1 + totals.attackSpeed / 100)).toFixed(2));
    const critChance = Math.min(95, Number(totals.critChance.toFixed(1)));
    const critMult = totals.critDmg / 100;
    const critFactor = 1 + critChance / 100 * (critMult - 1);
    const dps = Math.round(totalHit * aps * critFactor);
    const fireCap = WORLD.baseResistCap + (totals.fireResCapBonus || 0);
    const coldCap = WORLD.baseResistCap;
    const lightCap = WORLD.baseResistCap;
    const fireRaw = Math.round(totals.fireRes + totals.allRes);
    const coldRaw = Math.round(totals.coldRes + totals.allRes);
    const lightRaw = Math.round(totals.lightRes + totals.allRes);
    const resists = {
      fire: { key: "fire", name: "화염 저항", raw: fireRaw, effective: Math.min(fireCap, Math.max(-50, fireRaw)), cap: fireCap, capped: fireRaw >= fireCap },
      cold: { key: "cold", name: "냉기 저항", raw: coldRaw, effective: Math.min(coldCap, Math.max(-50, coldRaw)), cap: coldCap, capped: coldRaw >= coldCap },
      light: { key: "light", name: "번개 저항", raw: lightRaw, effective: Math.min(lightCap, Math.max(-50, lightRaw)), cap: lightCap, capped: lightRaw >= lightCap }
    };
    const armorDr = totals.armor / (totals.armor + 1250);
    const blockEff = Math.min(60, totals.blockChance) / 100;
    const avgResEff = (resists.fire.effective + resists.cold.effective + resists.light.effective) / 300;
    const physMit = (1 - armorDr) * (1 - blockEff * 0.45);
    const elemMit = Math.max(0.15, 1 - avgResEff);
    const blendedMit = physMit * 0.55 + elemMit * 0.45;
    const ehp = Math.round(totals.maxHp / Math.max(0.18, blendedMit));
    return {
      dps,
      ehp,
      aps,
      critChance,
      critDmg: Math.round(totals.critDmg),
      maxHp: Math.round(totals.maxHp),
      armor: Math.round(totals.armor),
      armorDrPct: Math.round(armorDr * 100),
      blockChance: Math.round(Math.min(60, totals.blockChance)),
      lifeOnHit: Math.round(totals.lifeOnHit),
      moveSpeed: Math.round(totals.moveSpeed),
      cdr: Math.min(50, Math.round(totals.cdr)),
      resists,
      activeSets,
      equippedGemCount,
      gemPowerPct: Math.round(totals.gemPowerPct)
    };
  }
  var init_stats = __esm({
    "out/src/engine/stats.js"() {
      init_world();
    }
  });

  // out/src/engine/compare.js
  function getCandidateTargetSlots(item) {
    if (!item || item.kind !== "equipment") return [];
    if (item.slotType === "ring") return ["ring1", "ring2"];
    if (item.slotType === "weapon1h" || item.slotType === "weapon2h") return ["mainHand"];
    return [item.slotType];
  }
  function simulateSingleSlot(equipped, candidate, targetSlot) {
    const before = computeCharacterStats(equipped);
    const next = { ...equipped };
    const replacedItems = [];
    const contextNotes = [];
    if (targetSlot === "mainHand") {
      if (candidate.handed === "2h") {
        if (next.mainHand) replacedItems.push({ slot: "mainHand", item: next.mainHand });
        if (next.offHand) {
          replacedItems.push({ slot: "offHand", item: next.offHand });
          contextNotes.push(`양손 무기 장착으로 보조장비 [${next.offHand.name}]가 함께 해제돼요.`);
        }
        next.mainHand = candidate;
        next.offHand = null;
      } else {
        if (next.mainHand) {
          replacedItems.push({ slot: "mainHand", item: next.mainHand });
          if (next.mainHand.handed === "2h") {
            contextNotes.push("현재 양손 무기가 해제되어 보조장비 칸이 비게 돼요.");
          }
        }
        next.mainHand = candidate;
      }
    } else if (targetSlot === "offHand") {
      if (next.offHand) replacedItems.push({ slot: "offHand", item: next.offHand });
      if (next.mainHand && next.mainHand.handed === "2h") {
        replacedItems.push({ slot: "mainHand", item: next.mainHand });
        contextNotes.push(`장착 중인 양손 무기 [${next.mainHand.name}]가 함께 해제돼요.`);
        next.mainHand = null;
      }
      next.offHand = candidate;
    } else {
      if (next[targetSlot]) replacedItems.push({ slot: targetSlot, item: next[targetSlot] });
      next[targetSlot] = candidate;
    }
    const after = computeCharacterStats(next);
    const dpsDelta = after.dps - before.dps;
    const dpsPct = before.dps > 0 ? Number((dpsDelta / before.dps * 100).toFixed(1)) : 0;
    const ehpDelta = after.ehp - before.ehp;
    const ehpPct = before.ehp > 0 ? Number((ehpDelta / before.ehp * 100).toFixed(1)) : 0;
    const resistAlerts = [];
    for (const rKey of ["fire", "cold", "light"]) {
      const bR = before.resists[rKey];
      const aR = after.resists[rKey];
      const diffEff = aR.effective - bR.effective;
      if (bR.capped && !aR.capped) {
        resistAlerts.push({
          type: "cap-breach",
          key: rKey,
          name: aR.name,
          before: bR.effective,
          after: aR.effective,
          cap: aR.cap,
          severity: "high",
          phrase: `${aR.name}이 상한(${aR.cap}%) 아래인 ${aR.effective}%로 떨어져요`
        });
      } else if (!bR.capped && aR.capped) {
        resistAlerts.push({
          type: "cap-reach",
          key: rKey,
          name: aR.name,
          before: bR.effective,
          after: aR.effective,
          cap: aR.cap,
          severity: "good",
          phrase: `${aR.name}이 상한(${aR.cap}%)에 도달해요`
        });
      } else if (diffEff <= -10) {
        resistAlerts.push({
          type: "res-drop",
          key: rKey,
          name: aR.name,
          before: bR.effective,
          after: aR.effective,
          cap: aR.cap,
          severity: "medium",
          phrase: `${aR.name}이 ${aR.effective}%로 ${Math.abs(diffEff)}%p 줄어요`
        });
      } else if (diffEff >= 10) {
        resistAlerts.push({
          type: "res-gain",
          key: rKey,
          name: aR.name,
          before: bR.effective,
          after: aR.effective,
          cap: aR.cap,
          severity: "good",
          phrase: `${aR.name} +${diffEff}%p`
        });
      }
    }
    const setChanges = [];
    const allSetIds = /* @__PURE__ */ new Set([...Object.keys(before.activeSets), ...Object.keys(after.activeSets)]);
    for (const sid of allSetIds) {
      const setDef = SETS[sid];
      const bTiers = before.activeSets[sid]?.activeTierCounts || [];
      const aTiers = after.activeSets[sid]?.activeTierCounts || [];
      for (const tier of bTiers) {
        if (!aTiers.includes(tier)) {
          const bonusDef = setDef.bonuses.find((b) => b.count === tier);
          setChanges.push({
            type: "broken",
            setId: sid,
            setName: setDef.short,
            fullName: setDef.name,
            tier,
            detail: bonusDef?.label || "",
            phrase: `[${setDef.short} ${tier}세트] 효과가 깨져요`
          });
        }
      }
      for (const tier of aTiers) {
        if (!bTiers.includes(tier)) {
          const bonusDef = setDef.bonuses.find((b) => b.count === tier);
          setChanges.push({
            type: "activated",
            setId: sid,
            setName: setDef.short,
            fullName: setDef.name,
            tier,
            detail: bonusDef?.label || "",
            phrase: `[${setDef.short} ${tier}세트] 효과가 켜져요`
          });
        }
      }
    }
    const replacedGemsCount = replacedItems.reduce((sum, r) => sum + (r.item.gems?.length || 0), 0);
    const candidateOpenSockets = Math.max(0, (candidate.sockets || 0) - (candidate.gems?.length || 0));
    const gemNotes = [];
    if (replacedGemsCount > 0) {
      gemNotes.push(`현재 장착 중인 보석 ${replacedGemsCount}개 효과를 포함한 비교예요.`);
    }
    if (candidateOpenSockets > 0) {
      gemNotes.push(`빈 소켓 ${candidateOpenSockets}개가 있어 보석을 박으면 더 강해져요.`);
    }
    const capBreaches = resistAlerts.filter((a) => a.type === "cap-breach");
    const capReaches = resistAlerts.filter((a) => a.type === "cap-reach");
    const brokenSets = setChanges.filter((s) => s.type === "broken");
    const gainedSets = setChanges.filter((s) => s.type === "activated");
    let score = dpsPct * 1.35 + ehpPct * 0.9;
    score -= capBreaches.length * 16;
    score += capReaches.length * 10;
    score -= brokenSets.length * 18;
    score += gainedSets.length * 18;
    score += candidateOpenSockets * 2.5;
    let verdict = "tradeoff";
    let verdictLabel = "상황별 선택";
    let verdictSymbol = "◆";
    const strongOffenseGain = dpsPct >= 3;
    const strongDefenseGain = ehpPct >= 4;
    const hasSeriousDownside = capBreaches.length > 0 || brokenSets.length > 0 || ehpPct <= -10 || dpsPct <= -8;
    if (gainedSets.length > 0 && !hasSeriousDownside && score >= 4) {
      verdict = "set-upgrade";
      verdictLabel = "세트 완성 추천";
      verdictSymbol = "◎";
    } else if (score >= 5 && !hasSeriousDownside) {
      verdict = "upgrade";
      verdictLabel = "추천 교체";
      verdictSymbol = "▲";
    } else if (score <= -6 && !strongOffenseGain && !strongDefenseGain && gainedSets.length === 0) {
      verdict = "downgrade";
      verdictLabel = "교체 비추천";
      verdictSymbol = "▼";
    } else {
      verdict = "tradeoff";
      verdictLabel = "장단점 있음";
      verdictSymbol = "◆";
    }
    const headline = buildNaturalHeadline({
      targetSlot,
      isRing: candidate.slotType === "ring",
      candidate,
      replacedItems,
      dpsPct,
      ehpPct,
      capBreaches,
      capReaches,
      brokenSets,
      gainedSets,
      verdict,
      resistAlerts
    });
    const statDiffs = [];
    const pushDiff = (label, beforeVal, afterVal, unit = "", suffix = "") => {
      const diff = Number((afterVal - beforeVal).toFixed(1));
      if (Math.abs(diff) < 0.05) return;
      statDiffs.push({ label, before: beforeVal, after: afterVal, diff, unit, suffix });
    };
    pushDiff("초당 피해", before.dps, after.dps, "");
    pushDiff("유효 생존력", before.ehp, after.ehp, "");
    pushDiff("최대 생명력", before.maxHp, after.maxHp, "");
    pushDiff("방어도", before.armor, after.armor, "");
    pushDiff("막기 확률", before.blockChance, after.blockChance, "%");
    pushDiff("치명타 확률", before.critChance, after.critChance, "%");
    pushDiff("공격 속도", before.aps, after.aps, "/s");
    pushDiff("화염 저항", before.resists.fire.effective, after.resists.fire.effective, "%", after.resists.fire.capped ? " (상한)" : "");
    pushDiff("냉기 저항", before.resists.cold.effective, after.resists.cold.effective, "%", after.resists.cold.capped ? " (상한)" : "");
    pushDiff("번개 저항", before.resists.light.effective, after.resists.light.effective, "%", after.resists.light.capped ? " (상한)" : "");
    pushDiff("이동 속도", before.moveSpeed, after.moveSpeed, "%");
    return {
      targetSlot,
      targetSlotName: EQUIP_SLOT_MAP[targetSlot]?.name || targetSlot,
      replacedItems,
      before,
      after,
      dpsDelta,
      dpsPct,
      ehpDelta,
      ehpPct,
      resistAlerts,
      setChanges,
      contextNotes,
      gemNotes,
      score,
      verdict,
      verdictLabel,
      verdictSymbol,
      headline,
      statDiffs: statDiffs.slice(0, 7)
    };
  }
  function fmtSignedPct(v) {
    const r = Number(v.toFixed(1));
    return `${r >= 0 ? "+" : ""}${r}%`;
  }
  function buildNaturalHeadline({
    targetSlot,
    isRing,
    candidate,
    replacedItems,
    dpsPct,
    ehpPct,
    capBreaches,
    capReaches,
    brokenSets,
    gainedSets,
    verdict,
    resistAlerts
  }) {
    const slotLead = isRing ? `${EQUIP_SLOT_MAP[targetSlot].name} 대신 끼면 ` : "끼면 ";
    const gains = [];
    const losses = [];
    if (gainedSets.length > 0) {
      gains.push(`[${gainedSets[0].setName} ${gainedSets[0].tier}세트]가 켜지고`);
    }
    if (dpsPct >= 1.5) {
      gains.push(`초당 피해 ${fmtSignedPct(dpsPct)}`);
    }
    if (ehpPct >= 2.5) {
      gains.push(`생존력 ${fmtSignedPct(ehpPct)}`);
    }
    if (capReaches.length > 0) {
      gains.push(`${capReaches[0].name} 상한(${capReaches[0].cap}%) 도달`);
    }
    const unequippedOffhand = candidate.handed === "2h" && replacedItems.some((r) => r.slot === "offHand");
    if (brokenSets.length > 0) {
      losses.push(`[${brokenSets[0].setName} ${brokenSets[0].tier}세트]가 깨지고`);
    }
    if (capBreaches.length > 0) {
      const b = capBreaches[0];
      losses.push(`${b.name}이 상한(${b.cap}%) 아래인 ${b.after}%로 떨어져요`);
    } else if (unequippedOffhand && ehpPct <= -6) {
      losses.push(`보조장비가 해제돼 생존력이 ${Math.abs(Math.round(ehpPct))}% 줄어요`);
    } else if (ehpPct <= -5) {
      losses.push(`생존력이 ${Math.abs(Math.round(ehpPct))}% 줄어요`);
    } else if (dpsPct <= -2) {
      losses.push(`초당 피해가 ${Math.abs(Number(dpsPct.toFixed(1)))}% 줄어요`);
    } else {
      const resDrop = resistAlerts.find((a) => a.type === "res-drop");
      if (resDrop) losses.push(resDrop.phrase);
    }
    const cleanJoin = (parts) => {
      if (parts.length === 0) return "";
      if (parts.length === 1) return parts[0];
      if (parts[0].endsWith("고")) return `${parts[0]} ${parts[1]}`;
      return `${parts[0]}·${parts[1]}`;
    };
    if (gains.length > 0 && losses.length > 0) {
      const gainText = cleanJoin(gains.slice(0, 2));
      const lossText = cleanJoin(losses.slice(0, 2));
      const ending = lossText.endsWith("요") ? "" : " 손해예요";
      const extraOffhand = unequippedOffhand && !lossText.includes("보조장비") ? "보조장비 해제로 " : "";
      return `${slotLead}${gainText}, 대신 ${extraOffhand}${lossText}${ending}.`;
    }
    if (gains.length > 0) {
      const gainText = cleanJoin(gains.slice(0, 2));
      if (gainText.endsWith("도달")) return `${slotLead}${gainText}하며 뚜렷하게 강해져요.`;
      return `${slotLead}${gainText} 올라 바로 교체할 만해요.`;
    }
    if (losses.length > 0) {
      const lossText = cleanJoin(losses.slice(0, 2));
      const ending = lossText.endsWith("요") ? "" : " 떨어져요";
      return `${slotLead}이득 없이 ${lossText}${ending}.`;
    }
    if (verdict === "upgrade") return `${slotLead}전반적 전투력이 소폭 올라요.`;
    if (verdict === "downgrade") return `${slotLead}지금 낀 장비보다 전반적으로 약해져요.`;
    return `${slotLead}전투력 차이는 크지 않아요 (세부 옵션 취향 선택).`;
  }
  function compareItem(equipped, item, preferredRingSlot = null) {
    if (!item) return null;
    const equippedEntry = Object.entries(equipped).find(([, eq]) => eq && eq.id === item.id);
    if (equippedEntry) {
      const [slotId] = equippedEntry;
      const stats = computeCharacterStats(equipped);
      return {
        mode: "equipped",
        item,
        targetSlot: slotId,
        targetSlotName: EQUIP_SLOT_MAP[slotId]?.name || slotId,
        verdict: "equipped",
        verdictLabel: "장착 중",
        verdictSymbol: "＝",
        headline: `현재 [${EQUIP_SLOT_MAP[slotId]?.name}] 칸에 장착 중인 장비예요.`,
        stats,
        activeSets: stats.activeSets
      };
    }
    if (item.kind === "gem") {
      return {
        mode: "gem",
        item,
        verdict: "gem",
        verdictLabel: "소켓 보석",
        verdictSymbol: "◇",
        headline: "빈 소켓이 있는 장비에 끌어다 놓거나 [보석 장착]으로 박을 수 있어요."
      };
    }
    const candidateSlots = getCandidateTargetSlots(item);
    if (candidateSlots.length === 2) {
      const sim1 = simulateSingleSlot(equipped, item, "ring1");
      const sim2 = simulateSingleSlot(equipped, item, "ring2");
      let recommendedSlot = "ring1";
      if (!equipped.ring1 && equipped.ring2) recommendedSlot = "ring1";
      else if (equipped.ring1 && !equipped.ring2) recommendedSlot = "ring2";
      else recommendedSlot = sim1.score >= sim2.score ? "ring1" : "ring2";
      const activeSlot = preferredRingSlot && (preferredRingSlot === "ring1" || preferredRingSlot === "ring2") ? preferredRingSlot : recommendedSlot;
      const activeSim = activeSlot === "ring1" ? sim1 : sim2;
      const otherSim = activeSlot === "ring1" ? sim2 : sim1;
      return {
        mode: "compare",
        item,
        isRingPair: true,
        recommendedSlot,
        activeSlot,
        activeSim,
        otherSim,
        ringSims: { ring1: sim1, ring2: sim2 },
        ...activeSim
      };
    }
    const targetSlot = candidateSlots[0];
    const sim = simulateSingleSlot(equipped, item, targetSlot);
    return {
      mode: "compare",
      item,
      isRingPair: false,
      ...sim
    };
  }
  var init_compare = __esm({
    "out/src/engine/compare.js"() {
      init_world();
      init_stats();
    }
  });

  // out/src/engine/search.js
  function parseSearchQuery(rawQuery) {
    const trimmed = (rawQuery || "").trim();
    if (!trimmed) return { empty: true, raw: "", chips: [], predicates: [] };
    let remaining = trimmed;
    const chips = [];
    const predicates = [];
    const socketNumRe = /(?:소켓\s*(\d+)\s*(?:개|칸)?\s*(이상|초과|이하|미만|\+|>=|>|<=|<)?)|(?:(\d+)\s*소켓)/i;
    const sockMatch = remaining.match(socketNumRe);
    if (sockMatch) {
      const num = Number(sockMatch[1] || sockMatch[3]);
      const opWord = sockMatch[2] || "이상";
      const op = opWord === "초과" || opWord === ">" ? ">" : opWord === "이하" || opWord === "<=" ? "<=" : opWord === "미만" || opWord === "<" ? "<" : ">=";
      chips.push(`소켓 ${op} ${num}`);
      predicates.push((item) => {
        const s = item.sockets || 0;
        if (op === ">") return s > num;
        if (op === "<=") return s <= num;
        if (op === "<") return s < num;
        return s >= num;
      });
      remaining = remaining.replace(sockMatch[0], " ");
    } else if (/빈\s*소켓/.test(remaining)) {
      chips.push("빈 소켓 있음");
      predicates.push((item) => (item.sockets || 0) > (item.gems?.length || 0));
      remaining = remaining.replace(/빈\s*소켓/, " ");
    } else if (/소켓\s*(?:있는|있음|달린)/.test(remaining)) {
      chips.push("소켓 ≥ 1");
      predicates.push((item) => (item.sockets || 0) >= 1);
      remaining = remaining.replace(/소켓\s*(?:있는|있음|달린)/, " ");
    } else if (/보석\s*(?:박힌|장착)/.test(remaining)) {
      chips.push("보석 장착됨");
      predicates.push((item) => (item.gems?.length || 0) > 0);
      remaining = remaining.replace(/보석\s*(?:박힌|장착)/, " ");
    }
    for (const stat of STAT_ALIASES) {
      const nameGroup = stat.patterns.join("|");
      const re = new RegExp(
        `(?:${nameGroup})\\s*(?:(>=|>|<=|<)?\\s*(\\d+(?:\\.\\d+)?)\\s*%?\\s*(이상|초과|넘는|보다\\s*큰|이하|미만|\\+)?)`,
        "i"
      );
      const m = remaining.match(re);
      if (m) {
        const preOp = m[1];
        const val = Number(m[2]);
        const postOp = (m[3] || "").replace(/\s+/g, "");
        if (!Number.isNaN(val)) {
          let op = ">=";
          if (preOp === ">" || postOp === "초과" || postOp === "넘는" || postOp === "보다큰") op = ">";
          else if (preOp === "<=" || postOp === "이하") op = "<=";
          else if (preOp === "<" || postOp === "미만") op = "<";
          const opSymbol = op === ">=" ? "≥" : op === "<=" ? "≤" : op;
          chips.push(`${stat.label} ${opSymbol} ${val}${stat.unit}`);
          predicates.push((item) => {
            const v = getItemEffectiveStat(item, stat.key);
            if (op === ">") return v > val;
            if (op === "<=") return v <= val && v > 0;
            if (op === "<") return v < val && v > 0;
            return v >= val;
          });
          remaining = remaining.replace(m[0], " ");
        } else {
          chips.push(`${stat.label} 보유`);
          predicates.push((item) => getItemEffectiveStat(item, stat.key) > 0);
          remaining = remaining.replace(m[0], " ");
        }
      }
    }
    const upgradeRe = /(?:업그레이드|더\s*좋은|추천\s*장비|추천|강해지는|오르는)/i;
    if (upgradeRe.test(remaining)) {
      chips.push("장착 대비 추천");
      predicates.push((item, ctx) => {
        if (!ctx?.equipped || item.kind !== "equipment") return false;
        const cmp = compareItem(ctx.equipped, item);
        return cmp && (cmp.verdict === "upgrade" || cmp.verdict === "set-upgrade");
      });
      remaining = remaining.replace(upgradeRe, " ");
    }
    const sizeMatch = remaining.match(/(\d)\s*[x×]\s*(\d)/i);
    if (sizeMatch) {
      const sw = Number(sizeMatch[1]);
      const sh = Number(sizeMatch[2]);
      chips.push(`크기 ${sw}×${sh}`);
      predicates.push((item) => item.w === sw && item.h === sh || item.w === sh && item.h === sw);
      remaining = remaining.replace(sizeMatch[0], " ");
    }
    for (const setDef of Object.values(SETS)) {
      const tokens = [setDef.name, setDef.short, ...setDef.short.split(" ")].filter((t) => t.length >= 2);
      const matched = tokens.find((t) => remaining.includes(t));
      if (matched) {
        chips.push(`세트: ${setDef.short}`);
        predicates.push((item) => item.setId === setDef.id);
        remaining = remaining.replace(matched, " ");
        break;
      }
    }
    for (const rar of RARITY_ALIASES) {
      const found = rar.words.find((w) => remaining.includes(w));
      if (found) {
        chips.push(`등급: ${rar.label}`);
        predicates.push((item) => item.rarity === rar.key);
        remaining = remaining.replace(found, " ");
        break;
      }
    }
    for (const typeDef of TYPE_ALIASES) {
      const found = typeDef.words.find((w) => remaining.includes(w));
      if (found) {
        chips.push(`분류: ${typeDef.label}`);
        predicates.push(typeDef.match);
        remaining = remaining.replace(found, " ");
        break;
      }
    }
    const leftoverTokens = remaining.replace(/[,·/()]/g, " ").split(/\s+/).map((t) => t.trim()).filter((t) => t.length > 0 && !["인", "있는", "찾아줘", "보여줘", "장비", "아이템"].includes(t));
    for (const token of leftoverTokens) {
      const lower = token.toLowerCase();
      chips.push(`검색어: "${token}"`);
      predicates.push((item) => {
        const hay = [
          item.name,
          item.subtypeLabel,
          item.flavor,
          item.uniqueNote,
          RARITIES[item.rarity]?.name,
          item.setId ? SETS[item.setId]?.name : "",
          item.gemFamily ? GEM_FAMILIES[item.gemFamily]?.name + " " + GEM_FAMILIES[item.gemFamily]?.element : "",
          ...TEMPLATE_MAP[item.templateKey]?.keywords || []
        ].join(" ").toLowerCase();
        return hay.includes(lower);
      });
    }
    return {
      empty: predicates.length === 0,
      raw: trimmed,
      chips,
      predicates
    };
  }
  function matchesParsedQuery(item, parsed, ctx = {}) {
    if (!parsed || parsed.empty) return true;
    return parsed.predicates.every((fn) => fn(item, ctx));
  }
  var STAT_ALIASES, TYPE_ALIASES, RARITY_ALIASES, SEARCH_PRESETS;
  var init_search = __esm({
    "out/src/engine/search.js"() {
      init_world();
      init_stats();
      init_compare();
      STAT_ALIASES = [
        { key: "fireRes", label: "화염 저항", unit: "%", patterns: ["화염\\s*저항", "화저", "불\\s*저항"] },
        { key: "coldRes", label: "냉기 저항", unit: "%", patterns: ["냉기\\s*저항", "냉저", "얼음\\s*저항"] },
        { key: "lightRes", label: "번개 저항", unit: "%", patterns: ["번개\\s*저항", "번저", "전기\\s*저항"] },
        { key: "allRes", label: "모든 저항", unit: "%", patterns: ["모든\\s*저항", "모저", "전체\\s*저항"] },
        { key: "dps", label: "초당 피해", unit: "", patterns: ["초당\\s*피해", "초피", "dps", "공격력"] },
        { key: "dmgPct", label: "모든 피해", unit: "%", patterns: ["모든\\s*피해", "피해\\s*증폭", "피해\\s*증가"] },
        { key: "fireDmgPct", label: "화염 피해 증폭", unit: "%", patterns: ["화염\\s*피해"] },
        { key: "critChance", label: "치명타 확률", unit: "%", patterns: ["치명타\\s*확률", "치확", "크리\\s*확률", "치명타"] },
        { key: "critDmg", label: "치명타 피해", unit: "%", patterns: ["치명타\\s*피해", "치피", "크리\\s*피해"] },
        { key: "attackSpeed", label: "공격 속도", unit: "%", patterns: ["공격\\s*속도", "공속"] },
        { key: "armor", label: "방어도", unit: "", patterns: ["방어도", "방어력"] },
        { key: "blockChance", label: "막기 확률", unit: "%", patterns: ["막기\\s*확률", "막기", "블럭"] },
        { key: "maxHp", label: "최대 생명력", unit: "", patterns: ["최대\\s*생명력", "생명력", "체력", "피통", "hp"] },
        { key: "moveSpeed", label: "이동 속도", unit: "%", patterns: ["이동\\s*속도", "이속"] },
        { key: "cdr", label: "재사용 대기시간", unit: "%", patterns: ["재사용\\s*대기시간", "쿨감", "쿨다운"] },
        { key: "lifeOnHit", label: "적중 시 생명력", unit: "", patterns: ["적중\\s*시\\s*생명력", "적생", "흡혈"] }
      ];
      TYPE_ALIASES = [
        { label: "반지", match: (it) => it.templateKey === "ring", words: ["반지", "가락지", "링"] },
        { label: "목걸이", match: (it) => it.templateKey === "amulet", words: ["목걸이", "아뮬렛", "부적"] },
        { label: "투구", match: (it) => it.templateKey === "helm", words: ["투구", "모자", "머리"] },
        { label: "어깨", match: (it) => it.templateKey === "shoulders", words: ["어깨보호구", "어깨", "견갑"] },
        { label: "갑옷", match: (it) => it.templateKey === "chest", words: ["갑옷", "흉갑", "상의"] },
        { label: "망토", match: (it) => it.templateKey === "cloak", words: ["망토"] },
        { label: "장갑", match: (it) => it.templateKey === "gloves", words: ["장갑", "건틀릿"] },
        { label: "허리띠", match: (it) => it.templateKey === "belt", words: ["허리띠", "벨트"] },
        { label: "장화", match: (it) => it.templateKey === "boots", words: ["장화", "신발", "부츠"] },
        { label: "방패", match: (it) => it.templateKey === "shield", words: ["방패"] },
        { label: "등불", match: (it) => it.templateKey === "focus", words: ["등불", "향로", "촉매"] },
        { label: "보조장비", match: (it) => it.slotType === "offHand", words: ["보조장비", "보조"] },
        { label: "양손 무기", match: (it) => it.handed === "2h", words: ["양손무기", "양손 무기", "양손"] },
        { label: "한손 무기", match: (it) => it.handed === "1h", words: ["한손무기", "한손 무기", "한손"] },
        { label: "대검", match: (it) => it.templateKey === "greatsword", words: ["대검"] },
        { label: "한손검", match: (it) => it.templateKey === "sword1h", words: ["한손검", "직검"] },
        { label: "검", match: (it) => ["sword1h", "greatsword", "dagger"].includes(it.templateKey), words: ["검"] },
        { label: "도끼", match: (it) => ["axe1h", "greataxe"].includes(it.templateKey), words: ["도끼"] },
        { label: "단검", match: (it) => it.templateKey === "dagger", words: ["단검", "비수"] },
        { label: "철퇴", match: (it) => it.templateKey === "mace", words: ["철퇴", "둔기"] },
        { label: "창", match: (it) => it.templateKey === "spear", words: ["미늘창", "장창", "창"] },
        { label: "활", match: (it) => it.templateKey === "bow", words: ["장궁", "활"] },
        { label: "지팡이", match: (it) => it.templateKey === "staff", words: ["지팡이", "스태프"] },
        { label: "마법봉", match: (it) => it.templateKey === "wand", words: ["마법봉", "완드"] },
        { label: "무기", match: (it) => it.category === "weapon", words: ["무기"] },
        { label: "방어구", match: (it) => it.category === "armor", words: ["방어구"] },
        { label: "장신구", match: (it) => it.category === "jewelry", words: ["장신구"] },
        { label: "보석", match: (it) => it.kind === "gem", words: ["보석", "유약석", "보옥"] }
      ];
      RARITY_ALIASES = [
        { key: "common", label: "일반", words: ["일반", "소성토"] },
        { key: "magic", label: "세공", words: ["세공", "청화", "마법"] },
        { key: "rare", label: "명품", words: ["명품", "희귀", "레어"] },
        { key: "unique", label: "유물", words: ["유물", "전설", "유니크", "고유"] },
        { key: "set", label: "세트", words: ["세트"] }
      ];
      SEARCH_PRESETS = [
        "화염 저항 20 이상 반지",
        "소켓 2개 이상 양손",
        "업그레이드",
        "염전 파수꾼",
        "보석"
      ];
    }
  });

  // out/src/engine/store.js
  var InventoryStore;
  var init_store = __esm({
    "out/src/engine/store.js"() {
      init_world();
      init_generator();
      init_grid();
      init_search();
      InventoryStore = class {
        constructor() {
          const init = generateInitialWorldState();
          this.equipped = init.equipped;
          this.backpack = init.backpack;
          this.stashes = init.stashes;
          this.materials = init.materials;
          this.activeStashTab = 0;
          this.mobileTab = "bag";
          this.carry = [];
          this.selectedItemId = this.backpack[0]?.id || null;
          this.hoverItemId = null;
          this.preferredRingSlot = null;
          this.multiGrabMode = false;
          this.recoveryStack = [];
          this.searchQuery = "";
          this.parsedSearch = parseSearchQuery("");
          this.inputMode = "kbm";
          this.gamepadEmulatorEnabled = false;
          this.focusTarget = { container: "backpack", x: 0, y: 0 };
          this.fontScaleStep = 0;
          this.colorblindBoost = false;
          this.soundMuted = false;
          this.sortMode = "compact";
          this.lastToast = null;
          this.listeners = /* @__PURE__ */ new Set();
        }
        subscribe(fn) {
          this.listeners.add(fn);
          return () => this.listeners.delete(fn);
        }
        emit(event = { type: "change" }) {
          for (const fn of this.listeners) fn(event, this);
        }
        toast(message, tone = "info") {
          this.lastToast = { id: Date.now() + Math.random(), message, tone };
          this.emit({ type: "toast", toast: this.lastToast });
        }
        getAllItemsCount() {
          const eq = Object.values(this.equipped).filter(Boolean).length;
          const bag = this.backpack.length;
          const st = this.stashes.reduce((s, tab) => s + tab.length, 0);
          const car = this.carry.length;
          return eq + bag + st + car;
        }
        getGrid(containerId) {
          if (containerId === "backpack") {
            return { items: this.backpack, cols: WORLD.backpackCols, rows: WORLD.backpackRows };
          }
          if (containerId.startsWith("stash-")) {
            const idx = Number(containerId.split("-")[1]);
            return { items: this.stashes[idx], cols: WORLD.stashCols, rows: WORLD.stashRows, stashIndex: idx };
          }
          return null;
        }
        findItemLocation(itemId) {
          if (!itemId) return null;
          for (const [slotId, it] of Object.entries(this.equipped)) {
            if (it && it.id === itemId) return { container: "equipped", slot: slotId, item: it };
          }
          const bagItem = this.backpack.find((i) => i.id === itemId);
          if (bagItem) return { container: "backpack", item: bagItem };
          for (let t = 0; t < this.stashes.length; t++) {
            const stItem = this.stashes[t].find((i) => i.id === itemId);
            if (stItem) return { container: `stash-${t}`, stashIndex: t, item: stItem };
          }
          const carryEntry = this.carry.find((c) => c.item.id === itemId);
          if (carryEntry) return { container: "carry", item: carryEntry.item, origin: carryEntry.origin };
          return null;
        }
        getActiveInspectItem() {
          if (this.carry.length > 0) return this.carry[0].item;
          if (this.hoverItemId) {
            const loc = this.findItemLocation(this.hoverItemId);
            if (loc) return loc.item;
          }
          if (this.selectedItemId) {
            const loc = this.findItemLocation(this.selectedItemId);
            if (loc) return loc.item;
          }
          return null;
        }
        setInputMode(mode) {
          if (this.inputMode === mode) return;
          this.inputMode = mode;
          this.emit({ type: "input-mode", mode });
        }
        setGamepadEmulator(enabled) {
          this.gamepadEmulatorEnabled = enabled;
          if (enabled) {
            this.inputMode = "gamepad";
          }
          this.emit({ type: "change" });
        }
        setFontScaleStep(step) {
          this.fontScaleStep = Math.max(0, Math.min(2, step));
          this.emit({ type: "prefs" });
        }
        toggleColorblindBoost() {
          this.colorblindBoost = !this.colorblindBoost;
          this.emit({ type: "prefs" });
        }
        toggleSoundMuted() {
          this.soundMuted = !this.soundMuted;
          this.emit({ type: "prefs" });
        }
        setActiveStashTab(idx) {
          const clamped = Math.max(0, Math.min(STASH_TABS.length - 1, idx));
          if (this.activeStashTab === clamped) return;
          this.activeStashTab = clamped;
          this.emit({ type: "change" });
        }
        setMobileTab(tab) {
          if (this.mobileTab === tab) return;
          this.mobileTab = tab;
          this.emit({ type: "change" });
        }
        setSearchQuery(q) {
          this.searchQuery = q;
          this.parsedSearch = parseSearchQuery(q);
          this.emit({ type: "search" });
        }
        selectItem(itemId, resetRing = true) {
          this.selectedItemId = itemId;
          if (resetRing) this.preferredRingSlot = null;
          this.emit({ type: "select" });
        }
        setHoverItem(itemId) {
          if (this.hoverItemId === itemId) return;
          this.hoverItemId = itemId;
          this.emit({ type: "hover" });
        }
        toggleRingCompareSlot() {
          if (this.preferredRingSlot === "ring1") this.preferredRingSlot = "ring2";
          else if (this.preferredRingSlot === "ring2") this.preferredRingSlot = "ring1";
          else this.preferredRingSlot = "ring2";
          this.emit({ type: "select" });
        }
        setRingCompareSlot(slotId) {
          this.preferredRingSlot = slotId;
          this.emit({ type: "select" });
        }
        // Remove item from its container without touching carry
        _detachItem(loc) {
          if (!loc) return null;
          if (loc.container === "equipped") {
            const it = this.equipped[loc.slot];
            this.equipped[loc.slot] = null;
            return it;
          }
          const grid = this.getGrid(loc.container);
          if (grid) {
            const idx = grid.items.findIndex((i) => i.id === loc.item.id);
            if (idx !== -1) return grid.items.splice(idx, 1)[0];
          }
          return null;
        }
        // Pick up single item OR add to multi-grab carry bundle!
        pickupItem(itemId, addToBundle = false) {
          const loc = this.findItemLocation(itemId);
          if (!loc || loc.container === "carry") return false;
          if (!addToBundle && this.carry.length > 0) {
            this.cancelCarry();
          }
          const origin = {
            container: loc.container,
            slot: loc.slot || null,
            x: loc.item.x,
            y: loc.item.y,
            rotated: Boolean(loc.item.rotated)
          };
          const item = this._detachItem(loc);
          if (!item) return false;
          this.carry.push({ item, origin });
          this.selectedItemId = item.id;
          this.emit({ type: "pickup", item, count: this.carry.length });
          return true;
        }
        // Rotate carried item (or rotate focused item in place if it fits!)
        rotateActiveItem(itemId = null) {
          if (this.carry.length > 0) {
            const primary = this.carry[0].item;
            if (primary.w === primary.h) {
              this.toast("정사각형 아이템은 회전해도 크기가 같아요.", "info");
              return false;
            }
            primary.rotated = !primary.rotated;
            this.emit({ type: "rotate", item: primary });
            return true;
          }
          const targetId = itemId || this.selectedItemId;
          const loc = this.findItemLocation(targetId);
          if (!loc || loc.container === "equipped") return false;
          const item = loc.item;
          if (item.w === item.h) {
            this.toast("정사각형 아이템은 회전해도 크기가 같아요.", "info");
            return false;
          }
          const grid = this.getGrid(loc.container);
          if (!grid) return false;
          const prevRot = Boolean(item.rotated);
          item.rotated = !prevRot;
          const check = evaluateSinglePlacement(
            grid.items,
            grid.cols,
            grid.rows,
            item,
            item.x,
            item.y,
            /* @__PURE__ */ new Set([item.id])
          );
          if (check.status === "place") {
            this.emit({ type: "rotate", item });
            return true;
          }
          item.rotated = prevRot;
          this.pickupItem(item.id, false);
          if (this.carry[0]) {
            this.carry[0].item.rotated = !prevRot;
            this.emit({ type: "rotate", item: this.carry[0].item });
            this.toast("제자리 회전 공간이 좁아 회전 상태로 들었어요. 놓을 칸을 골라주세요.", "info");
            return true;
          }
          return false;
        }
        // Cancel carry and return all carried items back to original positions (or first fit)
        cancelCarry() {
          if (this.carry.length === 0) return false;
          const returning = [...this.carry];
          this.carry = [];
          for (const entry of returning) {
            const { item, origin } = entry;
            item.rotated = Boolean(origin.rotated);
            if (origin.container === "equipped" && origin.slot && !this.equipped[origin.slot]) {
              this.equipped[origin.slot] = item;
              continue;
            }
            const origGrid = this.getGrid(origin.container);
            if (origGrid && origin.x !== void 0 && origin.y !== void 0) {
              const check = evaluateSinglePlacement(origGrid.items, origGrid.cols, origGrid.rows, item, origin.x, origin.y);
              if (check.status === "place") {
                item.x = origin.x;
                item.y = origin.y;
                origGrid.items.push(item);
                continue;
              }
            }
            const searchGrids = [
              origGrid,
              this.getGrid("backpack"),
              ...this.stashes.map((_, i) => this.getGrid(`stash-${i}`))
            ].filter(Boolean);
            let restored = false;
            for (const g of searchGrids) {
              const fit = findFirstFit(g.items, g.cols, g.rows, item, true);
              if (fit) {
                item.x = fit.x;
                item.y = fit.y;
                item.rotated = fit.rotated;
                g.items.push(item);
                restored = true;
                break;
              }
            }
            if (!restored) {
              this.carry.push(entry);
            }
          }
          this.emit({ type: "cancel-carry" });
          return true;
        }
        // Drop carried item(s) onto a grid cell (handles Place, 1-to-1 Swap, Gem Socket, and Multi-Bundle Place!)
        dropOnGrid(containerId, x, y) {
          if (this.carry.length === 0) return { ok: false };
          const grid = this.getGrid(containerId);
          if (!grid) return { ok: false };
          if (this.carry.length > 1) {
            const bundleItems = this.carry.map((c) => c.item);
            const plan = planBundlePlacement(grid.items, grid.cols, grid.rows, bundleItems, x, y);
            if (!plan.allFit) {
              this.toast(`빈칸이 부족해 ${plan.missingCount}개를 놓을 수 없어요.`, "warn");
              this.emit({ type: "invalid" });
              return { ok: false };
            }
            for (const p of plan.placements) {
              p.item.x = p.x;
              p.item.y = p.y;
              p.item.rotated = p.rotated;
              grid.items.push(p.item);
            }
            const count = this.carry.length;
            this.selectedItemId = this.carry[0].item.id;
            this.carry = [];
            this.multiGrabMode = false;
            this.toast(`${count}개 아이템을 한꺼번에 놓았어요.`, "good");
            this.emit({ type: "drop-bundle", containerId, count });
            return { ok: true, action: "bundle" };
          }
          const entry = this.carry[0];
          const item = entry.item;
          const evalRes = evaluateSinglePlacement(grid.items, grid.cols, grid.rows, item, x, y);
          if (evalRes.status === "place") {
            item.x = x;
            item.y = y;
            grid.items.push(item);
            this.carry = [];
            this.selectedItemId = item.id;
            this.emit({ type: "drop", item, containerId });
            return { ok: true, action: "place" };
          }
          if (evalRes.status === "socket") {
            const host = evalRes.targetItem;
            host.gems = host.gems || [];
            host.gems.push(item);
            this.carry = [];
            this.selectedItemId = host.id;
            this.toast(`[${item.name}]을(를) [${host.name}] 소켓에 장착했어요.`, "good");
            this.emit({ type: "socket", gem: item, host });
            return { ok: true, action: "socket" };
          }
          if (evalRes.status === "swap") {
            const displaced = evalRes.targetItem;
            const dIdx = grid.items.findIndex((i) => i.id === displaced.id);
            if (dIdx !== -1) grid.items.splice(dIdx, 1);
            item.x = x;
            item.y = y;
            grid.items.push(item);
            this.carry = [{
              item: displaced,
              origin: { container: containerId, x: displaced.x, y: displaced.y, rotated: Boolean(displaced.rotated) }
            }];
            this.selectedItemId = displaced.id;
            this.toast(`[${item.name}] 놓고 [${displaced.name}]과(와) 교환했어요.`, "info");
            this.emit({ type: "swap", placed: item, picked: displaced, containerId });
            return { ok: true, action: "swap" };
          }
          this.toast(evalRes.reason || "여기에 놓을 수 없어요.", "warn");
          this.emit({ type: "invalid" });
          return { ok: false };
        }
        canEquipInSlot(item, slotId) {
          if (!item || item.kind !== "equipment") return false;
          const slotDef = EQUIP_SLOT_MAP[slotId];
          if (!slotDef) return false;
          return slotDef.accepts.includes(item.slotType);
        }
        // Drop carried item onto Equipment slot (also handles gem socketing directly into equipped gear!)
        dropOnEquipSlot(slotId) {
          if (this.carry.length !== 1) {
            if (this.carry.length > 1) {
              this.toast("여러 개를 들고 있을 때는 격자 칸에만 놓을 수 있어요.", "warn");
              this.emit({ type: "invalid" });
            }
            return { ok: false };
          }
          const entry = this.carry[0];
          const item = entry.item;
          if (item.kind === "gem" && this.equipped[slotId] && canSocketGemInto(item, this.equipped[slotId])) {
            const host = this.equipped[slotId];
            host.gems = host.gems || [];
            host.gems.push(item);
            this.carry = [];
            this.selectedItemId = host.id;
            this.toast(`장착 중인 [${host.name}]에 [${item.name}]을(를) 박았어요.`, "good");
            this.emit({ type: "socket", gem: item, host });
            return { ok: true, action: "socket" };
          }
          if (!this.canEquipInSlot(item, slotId)) {
            this.toast(`[${EQUIP_SLOT_MAP[slotId]?.name}] 칸에 장착할 수 없는 종류예요.`, "warn");
            this.emit({ type: "invalid" });
            return { ok: false };
          }
          if (slotId === "mainHand" && item.handed === "2h" && this.equipped.mainHand && this.equipped.offHand) {
            const offItem = this.equipped.offHand;
            const fit = findFirstFit(this.backpack, WORLD.backpackCols, WORLD.backpackRows, offItem, true);
            if (!fit) {
              this.toast("양손 무기를 끼려면 보조장비를 보관할 가방 빈칸이 필요해요.", "warn");
              this.emit({ type: "invalid" });
              return { ok: false };
            }
            offItem.x = fit.x;
            offItem.y = fit.y;
            offItem.rotated = fit.rotated;
            this.backpack.push(offItem);
            const prevMain = this.equipped.mainHand;
            item.rotated = false;
            this.equipped.mainHand = item;
            this.equipped.offHand = null;
            this.carry = [{ item: prevMain, origin: { container: "equipped", slot: "mainHand", rotated: false } }];
            this.selectedItemId = item.id;
            this.toast(`양손 무기 장착! 보조장비 [${offItem.name}]는 가방으로 옮겼어요.`, "info");
            this.emit({ type: "equip", item, slotId });
            return { ok: true, action: "equip-2h-swap" };
          }
          if (slotId === "mainHand" && item.handed === "2h" && !this.equipped.mainHand && this.equipped.offHand) {
            const prevOff = this.equipped.offHand;
            item.rotated = false;
            this.equipped.mainHand = item;
            this.equipped.offHand = null;
            this.carry = [{ item: prevOff, origin: { container: "equipped", slot: "offHand", rotated: false } }];
            this.selectedItemId = item.id;
            this.emit({ type: "equip", item, slotId });
            return { ok: true, action: "equip" };
          }
          if (slotId === "offHand" && this.equipped.mainHand && this.equipped.mainHand.handed === "2h") {
            const prev2H = this.equipped.mainHand;
            item.rotated = false;
            this.equipped.mainHand = null;
            this.equipped.offHand = item;
            this.carry = [{ item: prev2H, origin: { container: "equipped", slot: "mainHand", rotated: false } }];
            this.selectedItemId = item.id;
            this.toast(`보조장비를 장착하며 양손 무기 [${prev2H.name}]를 해제했어요.`, "info");
            this.emit({ type: "equip", item, slotId });
            return { ok: true, action: "equip" };
          }
          const prev = this.equipped[slotId];
          item.rotated = false;
          this.equipped[slotId] = item;
          if (prev) {
            this.carry = [{ item: prev, origin: { container: "equipped", slot: slotId, rotated: false } }];
            this.selectedItemId = item.id;
            this.toast(`[${item.name}] 장착, [${prev.name}]을(를) 손에 들었어요.`, "good");
          } else {
            this.carry = [];
            this.selectedItemId = item.id;
            this.toast(`[${item.name}]을(를) 장착했어요.`, "good");
          }
          this.emit({ type: "equip", item, slotId });
          return { ok: true, action: "equip" };
        }
        // Quick Right-Click / Button Equip or Unequip
        quickEquipOrUnequip(itemId, explicitSlot = null) {
          const loc = this.findItemLocation(itemId);
          if (!loc || loc.container === "carry") return false;
          const item = loc.item;
          if (loc.container === "equipped") {
            const fit = findFirstFit(this.backpack, WORLD.backpackCols, WORLD.backpackRows, item, true);
            if (!fit) {
              this.toast("가방에 빈칸이 없어 해제할 수 없어요.", "warn");
              this.emit({ type: "invalid" });
              return false;
            }
            this.equipped[loc.slot] = null;
            item.x = fit.x;
            item.y = fit.y;
            item.rotated = fit.rotated;
            this.backpack.push(item);
            this.selectedItemId = item.id;
            this.toast(`[${item.name}]을(를) 가방으로 해제했어요.`, "info");
            this.emit({ type: "equip", item, slotId: loc.slot });
            return true;
          }
          if (item.kind === "gem") {
            const host = Object.values(this.equipped).find((eq) => eq && canSocketGemInto(item, eq));
            if (!host) {
              this.toast("빈 소켓이 있는 장착 장비가 없어요. 소켓 장비 위로 직접 옮겨 주세요.", "warn");
              this.emit({ type: "invalid" });
              return false;
            }
            this._detachItem(loc);
            host.gems = host.gems || [];
            host.gems.push(item);
            this.selectedItemId = host.id;
            this.toast(`[${item.name}]을(를) [${host.name}]에 장착했어요.`, "good");
            this.emit({ type: "socket", gem: item, host });
            return true;
          }
          let slotId = explicitSlot;
          if (!slotId) {
            if (item.slotType === "ring") {
              slotId = this.preferredRingSlot || (!this.equipped.ring1 ? "ring1" : !this.equipped.ring2 ? "ring2" : "ring1");
            } else if (item.slotType === "weapon1h" || item.slotType === "weapon2h") {
              slotId = "mainHand";
            } else {
              slotId = item.slotType;
            }
          }
          const originGrid = this.getGrid(loc.container) || this.getGrid("backpack");
          const displaced = [];
          if (slotId === "mainHand" && item.handed === "2h") {
            if (this.equipped.mainHand) displaced.push(this.equipped.mainHand);
            if (this.equipped.offHand) displaced.push(this.equipped.offHand);
          } else if (slotId === "offHand" && this.equipped.mainHand?.handed === "2h") {
            displaced.push(this.equipped.mainHand);
          } else if (this.equipped[slotId]) {
            displaced.push(this.equipped[slotId]);
          }
          const origX = item.x;
          const origY = item.y;
          const origRot = Boolean(item.rotated);
          this._detachItem(loc);
          const placements = [];
          const tempItems = [...originGrid.items];
          let allDisplacedFit = true;
          for (const d of displaced) {
            const fit = findFirstFit(tempItems, originGrid.cols, originGrid.rows, d, true);
            if (!fit) {
              allDisplacedFit = false;
              break;
            }
            placements.push({ item: d, fit });
            tempItems.push({ ...d, x: fit.x, y: fit.y, rotated: fit.rotated });
          }
          if (!allDisplacedFit) {
            item.x = origX;
            item.y = origY;
            item.rotated = origRot;
            originGrid.items.push(item);
            this.toast("교체된 장비를 넣을 빈칸이 부족해요.", "warn");
            this.emit({ type: "invalid" });
            return false;
          }
          if (slotId === "mainHand" && item.handed === "2h") {
            this.equipped.mainHand = item;
            this.equipped.offHand = null;
          } else if (slotId === "offHand" && this.equipped.mainHand?.handed === "2h") {
            this.equipped.mainHand = null;
            this.equipped.offHand = item;
          } else {
            this.equipped[slotId] = item;
          }
          item.rotated = false;
          for (const p of placements) {
            p.item.x = p.fit.x;
            p.item.y = p.fit.y;
            p.item.rotated = p.fit.rotated;
            originGrid.items.push(p.item);
          }
          this.selectedItemId = item.id;
          this.toast(`[${item.name}] 장착 완료!`, "good");
          this.emit({ type: "equip", item, slotId });
          return true;
        }
        // Unsocket a gem from an item back into backpack (or stash)
        unsocketGem(hostItemId, gemIndex) {
          const loc = this.findItemLocation(hostItemId);
          if (!loc || !loc.item.gems || !loc.item.gems[gemIndex]) return false;
          const gem = loc.item.gems[gemIndex];
          const fit = findFirstFit(this.backpack, WORLD.backpackCols, WORLD.backpackRows, gem, false);
          if (!fit) {
            this.toast("가방에 빈칸이 없어 보석을 분리할 수 없어요.", "warn");
            this.emit({ type: "invalid" });
            return false;
          }
          loc.item.gems.splice(gemIndex, 1);
          gem.x = fit.x;
          gem.y = fit.y;
          gem.rotated = false;
          this.backpack.push(gem);
          this.toast(`[${gem.name}]을(를) 분리해 가방에 보관했어요.`, "info");
          this.emit({ type: "unsocket", gem, host: loc.item });
          return true;
        }
        // Socket a specific gem (by ID) into a specific host item (by ID)
        socketGemById(gemId, hostItemId) {
          const gemLoc = this.findItemLocation(gemId);
          const hostLoc = this.findItemLocation(hostItemId);
          if (!gemLoc || !hostLoc) return false;
          if (!canSocketGemInto(gemLoc.item, hostLoc.item)) return false;
          const gem = this._detachItem(gemLoc);
          hostLoc.item.gems = hostLoc.item.gems || [];
          hostLoc.item.gems.push(gem);
          this.toast(`[${gem.name}]을(를) [${hostLoc.item.name}]에 장착했어요.`, "good");
          this.emit({ type: "socket", gem, host: hostLoc.item });
          return true;
        }
        // Auto-Sort container ('backpack' or 'stash-N'), returning movement map for FLIP trajectory animation!
        autoSort(containerId) {
          const grid = this.getGrid(containerId);
          if (!grid) return null;
          const result = computeAutoSortLayout(grid.items, grid.cols, grid.rows, this.sortMode);
          if (result.positions.length === 0) return result;
          const posMap = new Map(result.positions.map((p) => [p.id, p]));
          for (const item of grid.items) {
            const p = posMap.get(item.id);
            if (p) {
              item.x = p.x;
              item.y = p.y;
              item.rotated = p.rotated;
            }
          }
          const gain = result.afterQuality.maxRectArea - result.beforeQuality.maxRectArea;
          const gainText = gain > 0 ? `연속 빈칸 영역 +${gain}칸 확보` : `최대 연속 빈칸 ${result.afterQuality.maxRectArea}칸 유지`;
          this.toast(`자동 정렬 완료 · ${result.movedCount}개 이동 (${gainText})`, "good");
          this.emit({ type: "auto-sort", containerId, result });
          return result;
        }
        // Discard or Dismantle item (or entire carried bundle!) -> pushed onto Undo/Recovery stack!
        discardOrDismantle(targetItemId = null, mode = "discard") {
          const entries = [];
          if (!targetItemId && this.carry.length > 0) {
            for (const c of this.carry) {
              entries.push({ item: c.item, origin: c.origin });
            }
            this.carry = [];
          } else if (targetItemId) {
            const loc = this.findItemLocation(targetItemId);
            if (!loc) return false;
            if (loc.container === "carry") {
              const idx = this.carry.findIndex((c) => c.item.id === targetItemId);
              if (idx !== -1) {
                entries.push(this.carry.splice(idx, 1)[0]);
              }
            } else {
              const origin = {
                container: loc.container,
                slot: loc.slot || null,
                x: loc.item.x,
                y: loc.item.y,
                rotated: Boolean(loc.item.rotated)
              };
              const item = this._detachItem(loc);
              if (item) entries.push({ item, origin });
            }
          }
          if (entries.length === 0) return false;
          const gained = { brass: 0, glaze: 0, crystal: 0 };
          for (const entry of entries) {
            const y = mode === "dismantle" ? RARITIES[entry.item.rarity].dismantleYield : { brass: 0, glaze: 0, crystal: 0 };
            gained.brass += y.brass;
            gained.glaze += y.glaze;
            gained.crystal += y.crystal;
            this.materials.brass += y.brass;
            this.materials.glaze += y.glaze;
            this.materials.crystal += y.crystal;
            this.recoveryStack.unshift({
              id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              mode,
              item: entry.item,
              origin: entry.origin,
              yield: y,
              timestamp: Date.now()
            });
          }
          if (this.recoveryStack.length > 30) this.recoveryStack.length = 30;
          if (this.selectedItemId && entries.some((e) => e.item.id === this.selectedItemId)) {
            this.selectedItemId = this.backpack[0]?.id || Object.values(this.equipped).find(Boolean)?.id || null;
          }
          if (mode === "dismantle") {
            const parts = [];
            if (gained.brass) parts.push(`황동 +${gained.brass}`);
            if (gained.glaze) parts.push(`유약 +${gained.glaze}`);
            if (gained.crystal) parts.push(`결정 +${gained.crystal}`);
            const label = entries.length === 1 ? `[${entries[0].item.name}] 분해 완료` : `${entries.length}개 일괄 분해 완료`;
            this.toast(`${label} (${parts.join(", ")}) · 되돌리기 가능`, "warn");
            this.emit({ type: "dismantle", entries, gained });
          } else {
            const label = entries.length === 1 ? `[${entries[0].item.name}] 버림` : `${entries.length}개 버림`;
            this.toast(`${label} · Ctrl+Z 또는 복구 버튼으로 되돌릴 수 있어요.`, "info");
            this.emit({ type: "discard", entries });
          }
          return true;
        }
        // Restore latest (or specific) discarded/dismantled item
        undoLastRemoval(recordId = null) {
          if (this.recoveryStack.length === 0) {
            this.toast("되돌릴 항목이 없어요.", "info");
            return false;
          }
          const idx = recordId ? this.recoveryStack.findIndex((r) => r.id === recordId) : 0;
          if (idx === -1) return false;
          const rec = this.recoveryStack[idx];
          const { item, origin } = rec;
          let placed = false;
          if (origin.container === "equipped" && origin.slot && !this.equipped[origin.slot]) {
            this.equipped[origin.slot] = item;
            placed = true;
          }
          if (!placed) {
            const origGrid = this.getGrid(origin.container);
            if (origGrid && origin.x !== void 0 && origin.y !== void 0) {
              item.rotated = Boolean(origin.rotated);
              const evalRes = evaluateSinglePlacement(origGrid.items, origGrid.cols, origGrid.rows, item, origin.x, origin.y);
              if (evalRes.status === "place") {
                item.x = origin.x;
                item.y = origin.y;
                origGrid.items.push(item);
                placed = true;
              }
            }
            if (!placed) {
              const searchGrids = [
                origGrid,
                this.getGrid("backpack"),
                ...this.stashes.map((_, i) => this.getGrid(`stash-${i}`))
              ].filter(Boolean);
              for (const g of searchGrids) {
                const fit = findFirstFit(g.items, g.cols, g.rows, item, true);
                if (fit) {
                  item.x = fit.x;
                  item.y = fit.y;
                  item.rotated = fit.rotated;
                  g.items.push(item);
                  placed = true;
                  break;
                }
              }
            }
          }
          if (!placed) {
            this.toast("복구할 빈칸이 부족해요.", "warn");
            this.emit({ type: "invalid" });
            return false;
          }
          if (rec.mode === "dismantle" && rec.yield) {
            this.materials.brass = Math.max(0, this.materials.brass - rec.yield.brass);
            this.materials.glaze = Math.max(0, this.materials.glaze - rec.yield.glaze);
            this.materials.crystal = Math.max(0, this.materials.crystal - rec.yield.crystal);
          }
          this.recoveryStack.splice(idx, 1);
          this.selectedItemId = item.id;
          this.toast(`[${item.name}]을(를) 복구했어요.`, "good");
          this.emit({ type: "undo", item });
          return true;
        }
      };
    }
  });

  // out/src/audio/synth.js
  var SaltworkAudio;
  var init_synth = __esm({
    "out/src/audio/synth.js"() {
      SaltworkAudio = class {
        constructor() {
          this.ctx = null;
          this.muted = false;
          this._dismantleOsc = null;
          this._dismantleGain = null;
        }
        _ensureCtx() {
          if (this.muted) return null;
          if (typeof window === "undefined") return null;
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return null;
          if (!this.ctx) {
            try {
              this.ctx = new AudioCtx();
            } catch {
              return null;
            }
          }
          if (this.ctx.state === "suspended") {
            this.ctx.resume().catch(() => {
            });
          }
          return this.ctx;
        }
        setMuted(muted) {
          this.muted = Boolean(muted);
          if (this.muted) this.stopDismantleCharge();
        }
        _tone(freq, endFreq, dur, type = "triangle", gainPeak = 0.08, delay = 0) {
          const ctx = this._ensureCtx();
          if (!ctx) return;
          const now = ctx.currentTime + delay;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now);
          if (endFreq !== freq) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
          }
          gain.gain.setValueAtTime(1e-4, now);
          gain.gain.linearRampToValueAtTime(gainPeak, now + 8e-3);
          gain.gain.exponentialRampToValueAtTime(1e-4, now + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + dur + 0.02);
        }
        // Brass vernier click when moving focus or hovering
        playTick(pitchBoost = 0) {
          this._tone(680 + pitchBoost * 80, 320, 0.032, "triangle", 0.035);
        }
        // Weight-sensitive stoneware pickup
        playPickup(item) {
          if (!item) {
            this._tone(420, 560, 0.07, "triangle", 0.07);
            return;
          }
          if (item.kind === "gem") {
            this._tone(1180, 1520, 0.09, "sine", 0.065);
            this._tone(1760, 2020, 0.07, "sine", 0.035, 0.02);
            return;
          }
          const area = (item.w || 1) * (item.h || 1);
          const base = Math.max(190, 520 - area * 38);
          this._tone(base, base * 1.32, 0.085, "triangle", 0.08);
          this._tone(base * 2.1, base * 2.4, 0.045, "sine", 0.035, 0.015);
        }
        // Weighted ceramic settle on limestone
        playDrop(item) {
          const area = item ? (item.w || 1) * (item.h || 1) : 2;
          const base = Math.max(120, 310 - area * 22);
          this._tone(base * 1.4, base * 0.72, 0.11, "triangle", 0.095);
          this._tone(base * 2.7, base * 1.9, 0.05, "sine", 0.03, 0.012);
        }
        // Brass ratchet rotation (two quick clicks)
        playRotate() {
          this._tone(540, 720, 0.045, "square", 0.035, 0);
          this._tone(740, 960, 0.055, "triangle", 0.055, 0.045);
        }
        // Crisp brass buckle / armor equip latch
        playEquip() {
          this._tone(260, 180, 0.08, "triangle", 0.085, 0);
          this._tone(620, 880, 0.11, "sine", 0.065, 0.04);
          this._tone(930, 1240, 0.12, "sine", 0.04, 0.08);
        }
        // Swap double-clink
        playSwap() {
          this._tone(340, 260, 0.07, "triangle", 0.075, 0);
          this._tone(480, 660, 0.08, "triangle", 0.065, 0.055);
        }
        // Crystalline gem socketing chord
        playSocket() {
          this._tone(784, 784, 0.22, "sine", 0.065, 0);
          this._tone(1175, 1175, 0.24, "sine", 0.05, 0.04);
          this._tone(1568, 1568, 0.28, "sine", 0.045, 0.08);
        }
        // Porcelain tile cascading domino shimmer for Auto-Sort
        playSortCascade(count = 8) {
          const steps = Math.min(10, Math.max(4, count));
          const scale = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1318];
          for (let i = 0; i < steps; i++) {
            this._tone(scale[i], scale[i] * 1.04, 0.07, "triangle", 0.042, i * 0.032);
          }
        }
        // Undo reverse chime
        playUndo() {
          this._tone(440, 660, 0.09, "sine", 0.065, 0);
          this._tone(660, 990, 0.13, "sine", 0.055, 0.055);
        }
        // Soft discard swoosh
        playDiscard() {
          this._tone(360, 140, 0.12, "triangle", 0.065);
        }
        // Dull wood-thock for blocked drop
        playInvalid() {
          this._tone(160, 98, 0.11, "sawtooth", 0.05);
          this._tone(130, 88, 0.09, "triangle", 0.05, 0.06);
        }
        // Hold-to-dismantle rising kiln-grinder sweep
        updateDismantleCharge(progress) {
          const ctx = this._ensureCtx();
          if (!ctx) return;
          if (!this._dismantleOsc) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(140, ctx.currentTime);
            gain.gain.setValueAtTime(1e-3, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.06);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            this._dismantleOsc = osc;
            this._dismantleGain = gain;
          }
          const freq = 140 + progress * 440;
          this._dismantleOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
        }
        stopDismantleCharge() {
          if (this._dismantleOsc) {
            try {
              if (this._dismantleGain && this.ctx) {
                this._dismantleGain.gain.setTargetAtTime(1e-4, this.ctx.currentTime, 0.02);
              }
              this._dismantleOsc.stop(this.ctx ? this.ctx.currentTime + 0.04 : 0);
            } catch {
            }
            this._dismantleOsc = null;
            this._dismantleGain = null;
          }
        }
        playDismantleComplete() {
          this.stopDismantleCharge();
          this._tone(580, 120, 0.18, "sawtooth", 0.065, 0);
          this._tone(980, 1480, 0.14, "sine", 0.055, 0.05);
          this._tone(1320, 1760, 0.16, "sine", 0.04, 0.09);
        }
      };
    }
  });

  // out/src/render/icons.js
  function seededRand(seed) {
    let x = (seed * 9301 + 49297) % 233280;
    return () => {
      x = (x * 9301 + 49297) % 233280;
      return x / 233280;
    };
  }
  function getPalette(item) {
    const r = seededRand(item.seed || 7);
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const steelSets = [
      { main: "#8A959E", light: "#CFD8DF", dark: "#3E4852" },
      // Salt steel
      { main: "#9C8D78", light: "#DED2BF", dark: "#4B4033" },
      // Kiln bronze
      { main: "#6E8589", light: "#B9D0D4", dark: "#2E4347" },
      // Patina iron
      { main: "#7E8296", light: "#C4C8DB", dark: "#363A4D" }
      // Cobalt tempered
    ];
    const steel = steelSets[Math.floor(r() * steelSets.length)];
    const leatherSets = [
      { main: "#8F5B3C", light: "#C48E68", dark: "#4A2B18" },
      { main: "#6B5846", light: "#A8937E", dark: "#362B20" },
      { main: "#7E4738", light: "#B87C6A", dark: "#452117" }
    ];
    const leather = leatherSets[Math.floor(r() * leatherSets.length)];
    const brass = { main: "#C48A2D", light: "#F0CA78", dark: "#6E480E" };
    return {
      steel,
      leather,
      brass,
      accent: rar.accent,
      enamel: item.setId ? "#1B7B5E" : rar.border,
      ink: "#1F2429",
      r
    };
  }
  function drawGemSvg(item) {
    const fam = GEM_FAMILIES[item.gemFamily] || GEM_FAMILIES.cinnabar;
    const tier = item.gemTier || 0;
    const glow = tier === 2 ? `<circle cx="50" cy="50" r="41" fill="${fam.light}" opacity="0.35"/>` : "";
    const ring = tier >= 1 ? `<circle cx="50" cy="50" r="43" fill="none" stroke="#B68029" stroke-width="${tier === 2 ? 3 : 2}" stroke-dasharray="${tier === 2 ? "none" : "5 4"}"/>` : "";
    let shape = "";
    if (fam.cut === "hex") {
      shape = `
      <polygon points="50,12 82,30 82,70 50,88 18,70 18,30" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="50,12 82,30 50,50 18,30" fill="${fam.light}" opacity="0.55"/>
      <polygon points="50,50 82,30 82,70 50,88" fill="${fam.dark}" opacity="0.45"/>
      <polygon points="50,26 68,36 68,64 50,74 32,64 32,36" fill="${fam.light}" opacity="0.28" stroke="#FFF8EE" stroke-width="1.5"/>
    `;
    } else if (fam.cut === "drop") {
      shape = `
      <path d="M50,10 C68,36 82,50 82,64 C82,80 68,90 50,90 C32,90 18,80 18,64 C18,50 32,36 50,10 Z" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M50,14 C40,36 28,50 28,64 C28,74 37,82 50,82 L50,14 Z" fill="${fam.light}" opacity="0.48"/>
      <path d="M50,28 C58,44 66,54 66,64 C66,73 59,78 50,78 C41,78 34,73 34,64 C34,54 42,44 50,28 Z" fill="none" stroke="#FFF8EE" stroke-width="1.8" opacity="0.7"/>
    `;
    } else if (fam.cut === "lozenge") {
      shape = `
      <polygon points="50,9 84,50 50,91 16,50" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="50,9 84,50 50,50" fill="${fam.light}" opacity="0.58"/>
      <polygon points="50,50 84,50 50,91" fill="${fam.dark}" opacity="0.45"/>
      <polygon points="50,25 68,50 50,75 32,50" fill="${fam.light}" opacity="0.32" stroke="#FFF8EE" stroke-width="1.6"/>
    `;
    } else if (fam.cut === "octagon") {
      shape = `
      <polygon points="32,14 68,14 86,32 86,68 68,86 32,86 14,68 14,32" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="32,14 68,14 74,30 26,30" fill="${fam.light}" opacity="0.55"/>
      <polygon points="68,14 86,32 86,68 68,86 64,66 64,34" fill="${fam.dark}" opacity="0.42"/>
      <rect x="30" y="30" width="40" height="40" rx="3" fill="${fam.light}" opacity="0.25" stroke="#FFF8EE" stroke-width="1.8"/>
    `;
    } else {
      shape = `
      <polygon points="50,8 73,26 68,86 50,93 32,86 27,26" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="50,8 27,26 32,86 50,93" fill="${fam.light}" opacity="0.6"/>
      <polygon points="50,8 73,26 68,86 50,93" fill="${fam.dark}" opacity="0.32"/>
      <line x1="50" y1="8" x2="50" y2="93" stroke="#FFF8EE" stroke-width="2" opacity="0.8"/>
      <polyline points="29,34 50,25 71,34" fill="none" stroke="#FFF8EE" stroke-width="1.5" opacity="0.7"/>
    `;
    }
    const pips = Array.from({ length: tier + 1 }, (_, i) => {
      const cx = 50 + (i - tier / 2) * 11;
      return `<circle cx="${cx}" cy="92" r="3.4" fill="#FFF8EE" stroke="#1F2429" stroke-width="1.6"/>`;
    }).join("");
    return `<svg viewBox="0 0 100 100" class="item-svg" aria-hidden="true">${glow}${ring}${shape}${pips}</svg>`;
  }
  function renderItemSvg(item) {
    if (item.kind === "gem") return drawGemSvg(item);
    const p = getPalette(item);
    const k = item.templateKey;
    let vb = "0 0 100 100";
    let body = "";
    switch (k) {
      case "sword1h": {
        vb = "0 0 80 200";
        body = `
        <!-- Straight double-edged blade -->
        <polygon points="40,10 51,32 49,138 31,138 29,32" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="40,10 51,32 49,138 40,138" fill="${p.steel.dark}" opacity="0.38"/>
        <polygon points="40,12 40,136 31,136 30,33" fill="${p.steel.light}" opacity="0.45"/>
        <line x1="40" y1="26" x2="40" y2="132" stroke="${p.enamel}" stroke-width="3" stroke-linecap="round"/>
        <!-- Brass crossguard -->
        <path d="M14,136 Q40,144 66,136 L63,148 Q40,154 17,148 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="40" cy="144" r="5" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
        <!-- Wrapped leather grip -->
        <rect x="34" y="150" width="12" height="32" rx="3" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3"/>
        <line x1="34" y1="158" x2="46" y2="162" stroke="${p.leather.dark}" stroke-width="2"/>
        <line x1="34" y1="168" x2="46" y2="172" stroke="${p.leather.dark}" stroke-width="2"/>
        <!-- Pommel -->
        <polygon points="40,195 50,185 40,178 30,185" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.8"/>
      `;
        break;
      }
      case "greatsword": {
        vb = "0 0 110 220";
        body = `
        <!-- Massive broad two-handed blade with fuller & ricasso notches -->
        <polygon points="55,6 72,34 69,144 41,144 38,34" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <polygon points="55,8 71,35 68,143 55,143" fill="${p.steel.dark}" opacity="0.42"/>
        <polygon points="55,8 55,143 42,143 39,35" fill="${p.steel.light}" opacity="0.5"/>
        <rect x="51" y="34" width="8" height="96" rx="3" fill="${p.enamel}" opacity="0.85" stroke="${p.ink}" stroke-width="1.6"/>
        <!-- Ricasso side lugs -->
        <polygon points="38,118 28,125 40,132" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.4"/>
        <polygon points="72,118 82,125 70,132" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.4"/>
        <!-- Winged brass guard -->
        <path d="M12,138 L40,146 L55,152 L70,146 L98,138 L92,154 L55,162 L18,154 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="55,141 63,150 55,159 47,150" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
        <!-- Long 2H grip -->
        <rect x="48" y="160" width="14" height="42" rx="3" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3"/>
        <line x1="48" y1="170" x2="62" y2="174" stroke="${p.brass.light}" stroke-width="2.2"/>
        <line x1="48" y1="181" x2="62" y2="185" stroke="${p.brass.light}" stroke-width="2.2"/>
        <line x1="48" y1="192" x2="62" y2="196" stroke="${p.brass.light}" stroke-width="2.2"/>
        <!-- Heavy wheel pommel -->
        <circle cx="55" cy="208" r="9" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3"/>
        <circle cx="55" cy="208" r="3.5" fill="${p.enamel}"/>
      `;
        break;
      }
      case "axe1h": {
        vb = "0 0 120 180";
        body = `
        <!-- Wooden/brass haft -->
        <rect x="44" y="14" width="13" height="156" rx="5" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.2"/>
        <rect x="42" y="132" width="17" height="24" rx="2" fill="${p.leather.dark}" stroke="${p.ink}" stroke-width="2.2"/>
        <!-- Bearded crescent axehead -->
        <path d="M56,28 C78,24 98,16 106,24 C112,48 106,82 94,96 C82,92 68,78 56,74 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M98,22 C106,46 101,78 90,93" fill="none" stroke="${p.steel.light}" stroke-width="5" stroke-linecap="round"/>
        <!-- Back hammer poll & brass collar -->
        <polygon points="44,36 28,42 28,60 44,66" fill="${p.steel.dark}" stroke="${p.ink}" stroke-width="3"/>
        <rect x="40" y="34" width="21" height="34" rx="3" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <circle cx="50" cy="51" r="5" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
      `;
        break;
      }
      case "greataxe": {
        vb = "0 0 130 220";
        body = `
        <!-- Long polearm shaft -->
        <rect x="58" y="12" width="14" height="198" rx="5" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.4"/>
        <!-- Twin crescent war-axe blades -->
        <path d="M58,34 C38,28 20,16 12,26 C6,54 12,92 26,112 C40,100 50,86 58,82 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M72,34 C92,28 110,16 118,26 C124,54 118,92 104,112 C90,100 80,86 72,82 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M18,30 C13,56 18,88 28,104" fill="none" stroke="${p.steel.light}" stroke-width="5" stroke-linecap="round"/>
        <path d="M112,30 C117,56 112,88 102,104" fill="none" stroke="${p.steel.light}" stroke-width="5" stroke-linecap="round"/>
        <!-- Top spike -->
        <polygon points="65,4 74,28 56,28" fill="${p.steel.light}" stroke="${p.ink}" stroke-width="3"/>
        <!-- Central riveted brass mount -->
        <rect x="52" y="36" width="26" height="48" rx="4" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3"/>
        <polygon points="65,45 73,60 65,75 57,60" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
        <!-- Bottom iron cap -->
        <rect x="55" y="188" width="20" height="22" rx="4" fill="${p.brass.dark}" stroke="${p.ink}" stroke-width="2.8"/>
      `;
        break;
      }
      case "dagger": {
        vb = "0 0 80 140";
        body = `
        <!-- Curved leaf/kris dagger blade -->
        <path d="M44,10 C54,32 48,54 50,84 L32,84 C30,58 34,34 44,10 Z" fill="${p.steel.light}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M44,12 C48,36 45,58 46,84 L40,84 C39,58 40,34 44,12 Z" fill="${p.enamel}" opacity="0.65"/>
        <!-- Narrow brass guard -->
        <path d="M22,82 Q40,90 58,82 L55,92 Q40,97 25,92 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <!-- Tapered handle -->
        <rect x="35" y="93" width="11" height="28" rx="4" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <circle cx="40" cy="127" r="6" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.6"/>
      `;
        break;
      }
      case "mace": {
        vb = "0 0 90 190";
        body = `
        <!-- Shaft -->
        <rect x="39" y="64" width="12" height="114" rx="4" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.2"/>
        <rect x="37" y="138" width="16" height="32" rx="3" fill="${p.brass.dark}" stroke="${p.ink}" stroke-width="2.6"/>
        <!-- Flanged heavy mace head -->
        <ellipse cx="45" cy="46" rx="22" ry="26" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.2"/>
        <!-- Vertical radiating flanges -->
        <path d="M45,12 L52,22 L52,70 L45,78 L38,70 L38,22 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <path d="M18,46 L28,28 L34,64 Z" fill="${p.steel.light}" stroke="${p.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M72,46 L62,28 L56,64 Z" fill="${p.steel.dark}" stroke="${p.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="45" cy="46" r="7" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.2"/>
        <rect x="35" y="72" width="20" height="10" rx="2" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.6"/>
      `;
        break;
      }
      case "spear": {
        vb = "0 0 76 220";
        body = `
        <!-- Tall spear shaft -->
        <rect x="33" y="62" width="10" height="150" rx="4" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3"/>
        <!-- Leaf-shaped spearhead + side hook -->
        <polygon points="38,6 52,38 45,66 31,66 24,38" fill="${p.steel.light}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="38,6 52,38 45,66 38,66" fill="${p.steel.dark}" opacity="0.38"/>
        <path d="M45,56 L62,48 L56,66 L44,68 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- Brass socket & expedition ribbon -->
        <rect x="30" y="64" width="16" height="14" rx="2" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.6"/>
        <path d="M30,78 C20,90 16,104 22,118 C28,108 32,96 34,82 Z" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.2"/>
        <polygon points="38,216 44,204 32,204" fill="${p.brass.dark}" stroke="${p.ink}" stroke-width="2.2"/>
      `;
        break;
      }
      case "bow": {
        vb = "0 0 110 220";
        body = `
        <!-- Taut bowstring -->
        <line x1="30" y1="16" x2="30" y2="204" stroke="#4D473F" stroke-width="2.6" stroke-dasharray="none"/>
        <!-- Nocked arrow hint -->
        <line x1="22" y1="110" x2="96" y2="110" stroke="${p.brass.dark}" stroke-width="3"/>
        <polygon points="102,110 88,103 88,117" fill="${p.steel.light}" stroke="${p.ink}" stroke-width="2.4"/>
        <polygon points="24,110 15,103 20,110 15,117" fill="${p.enamel}" stroke="${p.ink}" stroke-width="1.8"/>
        <!-- Recurve laminated limbs -->
        <path d="M30,14 C62,22 86,58 76,110 C86,162 62,198 30,206 C46,184 64,154 60,110 C64,66 46,36 30,14 Z" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- Brass limb tips & central riser -->
        <rect x="61" y="94" width="16" height="32" rx="4" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <circle cx="69" cy="110" r="5" fill="${p.enamel}" stroke="${p.ink}" stroke-width="1.8"/>
        <circle cx="30" cy="16" r="5" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.4"/>
        <circle cx="30" cy="204" r="5" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.4"/>
      `;
        break;
      }
      case "staff": {
        vb = "0 0 110 220";
        body = `
        <!-- Fluted kiln staff -->
        <rect x="49" y="66" width="12" height="146" rx="4" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.2"/>
        <!-- Brass rings along shaft -->
        <rect x="46" y="88" width="18" height="8" rx="2" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.2"/>
        <rect x="46" y="148" width="18" height="8" rx="2" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.2"/>
        <!-- Ornate crescent kiln finial cradling glowing glaze orb -->
        <path d="M55,70 C24,66 16,32 34,12 C28,32 38,52 55,54 C72,52 82,32 76,12 C94,32 86,66 55,70 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="55" cy="34" r="16" fill="${p.enamel}" stroke="${p.ink}" stroke-width="3"/>
        <circle cx="50" cy="29" r="5.5" fill="#FFF8EE" opacity="0.68"/>
        <circle cx="55" cy="34" r="22" fill="none" stroke="${p.brass.light}" stroke-width="1.8" stroke-dasharray="4 4"/>
      `;
        break;
      }
      case "wand": {
        vb = "0 0 76 190";
        body = `
        <!-- Tapered fluted brass & ceramic rod -->
        <polygon points="38,34 45,168 31,168" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <line x1="38" y1="48" x2="38" y2="160" stroke="${p.brass.light}" stroke-width="2.2"/>
        <!-- Crown collar & crystal tip -->
        <polygon points="38,8 50,28 38,44 26,28" fill="${p.enamel}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="38,10 38,42 28,28" fill="#FFF8EE" opacity="0.45"/>
        <path d="M24,46 Q38,54 52,46" fill="none" stroke="${p.brass.dark}" stroke-width="4" stroke-linecap="round"/>
        <rect x="30" y="138" width="16" height="36" rx="4" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="2.8"/>
      `;
        break;
      }
      case "shield": {
        vb = "0 0 110 150";
        body = `
        <!-- Heater kite shield with glazed ceramic face & brass rim -->
        <path d="M14,16 Q55,6 96,16 L92,82 C90,114 72,134 55,142 C38,134 20,114 18,82 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M23,25 Q55,18 87,25 L84,80 C82,106 68,123 55,130 C42,123 28,106 26,80 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="2.6"/>
        <!-- Enamel cross/chevron heraldry -->
        <path d="M26,64 L55,82 L84,64 L84,78 L55,96 L26,78 Z" fill="${p.enamel}" opacity="0.88"/>
        <line x1="55" y1="22" x2="55" y2="128" stroke="${p.brass.light}" stroke-width="3" opacity="0.7"/>
        <!-- Central hammered boss -->
        <circle cx="55" cy="64" r="14" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="3"/>
        <circle cx="55" cy="64" r="5" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
      `;
        break;
      }
      case "focus": {
        vb = "0 0 100 100";
        body = `
        <!-- Brass hanging ring -->
        <circle cx="50" cy="14" r="7" fill="none" stroke="${p.brass.dark}" stroke-width="3.5"/>
        <!-- Kiln lantern hood -->
        <polygon points="28,28 50,18 72,28" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <!-- Glowing glass/glaze chamber -->
        <rect x="26" y="28" width="48" height="48" rx="8" fill="${p.enamel}" stroke="${p.ink}" stroke-width="3.2"/>
        <ellipse cx="50" cy="52" rx="14" ry="18" fill="#FFF3D6" opacity="0.82"/>
        <ellipse cx="50" cy="54" rx="7" ry="10" fill="${p.brass.light}"/>
        <!-- Brass lattice bars -->
        <line x1="50" y1="28" x2="50" y2="76" stroke="${p.ink}" stroke-width="2.8"/>
        <line x1="26" y1="52" x2="74" y2="52" stroke="${p.ink}" stroke-width="2.8"/>
        <!-- Base foot -->
        <polygon points="24,76 76,76 68,88 32,88" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
      `;
        break;
      }
      case "helm": {
        vb = "0 0 100 100";
        body = `
        <!-- Crest ridge -->
        <path d="M44,10 Q50,6 56,10 L58,28 L42,28 Z" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <!-- Dome sallet helmet -->
        <path d="M18,52 C18,26 32,16 50,16 C68,16 82,26 82,52 L88,78 C74,84 64,86 50,86 C36,86 26,84 12,78 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M22,48 C24,28 36,20 50,20 L50,52 Z" fill="${p.steel.light}" opacity="0.45"/>
        <!-- Brass brow band -->
        <path d="M17,50 Q50,58 83,50" fill="none" stroke="${p.brass.main}" stroke-width="7"/>
        <path d="M17,50 Q50,58 83,50" fill="none" stroke="${p.ink}" stroke-width="2.2"/>
        <!-- Visor slit & nasal guard -->
        <path d="M26,62 L44,66 L44,72 L24,68 Z" fill="#1F2429"/>
        <path d="M74,62 L56,66 L56,72 L76,68 Z" fill="#1F2429"/>
        <rect x="46" y="48" width="8" height="30" rx="2" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.4"/>
      `;
        break;
      }
      case "shoulders": {
        vb = "0 0 100 100";
        body = `
        <!-- Layered left & right pauldrons -->
        <path d="M10,56 C10,30 24,18 44,24 L42,74 C26,74 14,68 10,56 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M90,56 C90,30 76,18 56,24 L58,74 C74,74 86,68 90,56 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Layered lamellar plates -->
        <path d="M13,44 Q28,38 43,44" fill="none" stroke="${p.brass.main}" stroke-width="4"/>
        <path d="M87,44 Q72,38 57,44" fill="none" stroke="${p.brass.main}" stroke-width="4"/>
        <path d="M14,58 Q28,52 42,58" fill="none" stroke="${p.ink}" stroke-width="2.4"/>
        <path d="M86,58 Q72,52 58,58" fill="none" stroke="${p.ink}" stroke-width="2.4"/>
        <!-- Center leather yoke & clasp -->
        <rect x="38" y="34" width="24" height="16" rx="3" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <circle cx="50" cy="42" r="5" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
      `;
        break;
      }
      case "chest": {
        vb = "0 0 110 150";
        body = `
        <!-- Segmented Saltwork cuirass -->
        <path d="M22,18 L38,12 L55,24 L72,12 L88,18 L96,52 L84,64 L82,128 L55,140 L28,128 L26,64 L14,52 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M22,18 L38,12 L55,24 L55,138 L28,128 L26,64 L14,52 Z" fill="${p.steel.light}" opacity="0.32"/>
        <!-- Glazed enamel chest medallion -->
        <polygon points="55,38 72,58 55,82 38,58" fill="${p.enamel}" stroke="${p.brass.light}" stroke-width="3"/>
        <!-- Brass waist belt & tasset lines -->
        <rect x="27" y="88" width="56" height="13" rx="2" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="2.8"/>
        <rect x="48" y="86" width="14" height="17" rx="2" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.4"/>
        <line x1="28" y1="114" x2="82" y2="114" stroke="${p.brass.main}" stroke-width="3.5"/>
        <line x1="55" y1="101" x2="55" y2="136" stroke="${p.ink}" stroke-width="2.4"/>
      `;
        break;
      }
      case "cloak": {
        vb = "0 0 110 150";
        body = `
        <!-- Draped salt-bleached expedition cloak -->
        <path d="M30,20 Q55,10 80,20 L98,128 Q76,142 55,134 Q34,142 12,128 Z" fill="${p.enamel}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- Drape fold shadows -->
        <path d="M40,26 L30,132" stroke="${p.ink}" stroke-width="2.2" opacity="0.35"/>
        <path d="M70,26 L80,132" stroke="${p.ink}" stroke-width="2.2" opacity="0.35"/>
        <path d="M55,28 L55,132" stroke="#FFF8EE" stroke-width="2.4" opacity="0.3"/>
        <!-- Mantle collar & brass chain clasp -->
        <path d="M22,22 Q55,44 88,22 L80,46 Q55,58 30,46 Z" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="38" cy="30" r="5.5" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.4"/>
        <circle cx="72" cy="30" r="5.5" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2.4"/>
        <path d="M43,31 Q55,39 67,31" fill="none" stroke="${p.brass.light}" stroke-width="3"/>
      `;
        break;
      }
      case "gloves": {
        vb = "0 0 100 100";
        body = `
        <!-- Articulated gauntlet pair -->
        <path d="M18,54 L14,34 C14,28 22,28 22,34 L24,22 C24,16 32,16 32,22 L34,20 C34,14 42,14 42,20 L44,24 C44,18 52,18 52,24 L52,58 L46,84 L18,84 Z" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M82,54 L86,34 C86,28 78,28 78,34 L76,22 C76,16 68,16 68,22 L66,20 C66,14 58,14 58,20 L56,24 C56,18 48,18 48,24 L48,58 L54,84 L82,84 Z" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <!-- Brass knuckle bars & cuffs -->
        <rect x="20" y="42" width="28" height="9" rx="3" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.4"/>
        <rect x="52" y="42" width="28" height="9" rx="3" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="2.4"/>
        <rect x="16" y="68" width="32" height="12" rx="2" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.4"/>
        <rect x="52" y="68" width="32" height="12" rx="2" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.4"/>
      `;
        break;
      }
      case "belt": {
        vb = "0 0 150 76";
        body = `
        <!-- Wide riveted expedition leather strap -->
        <rect x="8" y="20" width="134" height="36" rx="8" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.4"/>
        <line x1="16" y1="28" x2="134" y2="28" stroke="${p.leather.light}" stroke-width="2" stroke-dasharray="6 4"/>
        <line x1="16" y1="48" x2="134" y2="48" stroke="${p.leather.dark}" stroke-width="2"/>
        <!-- Heavy brass central buckle -->
        <rect x="54" y="12" width="42" height="52" rx="6" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3.4"/>
        <rect x="64" y="22" width="22" height="32" rx="3" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.4"/>
        <line x1="54" y1="38" x2="76" y2="38" stroke="${p.brass.light}" stroke-width="4" stroke-linecap="round"/>
        <!-- Side rivets -->
        <circle cx="28" cy="38" r="4" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2"/>
        <circle cx="122" cy="38" r="4" fill="${p.brass.light}" stroke="${p.ink}" stroke-width="2"/>
      `;
        break;
      }
      case "boots": {
        vb = "0 0 100 100";
        body = `
        <!-- Back boot -->
        <path d="M52,16 L76,16 L76,62 L90,70 C94,74 92,82 86,82 L50,82 Z" fill="${p.leather.dark}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <!-- Front cuffed greave boot -->
        <path d="M18,22 L46,22 L46,66 L66,74 C70,78 68,88 60,88 L16,88 Z" fill="${p.leather.main}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Armored shin plate & cuff -->
        <rect x="15" y="18" width="34" height="14" rx="3" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.6"/>
        <rect x="20" y="38" width="24" height="24" rx="3" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="2.4"/>
        <path d="M16,82 L64,82" stroke="${p.brass.main}" stroke-width="5"/>
      `;
        break;
      }
      case "amulet": {
        vb = "0 0 100 100";
        body = `
        <!-- Braided brass chain -->
        <path d="M22,12 C22,38 36,48 50,50 C64,48 78,38 78,12" fill="none" stroke="${p.brass.main}" stroke-width="5" stroke-dasharray="5 3" stroke-linecap="round"/>
        <path d="M22,12 C22,38 36,48 50,50 C64,48 78,38 78,12" fill="none" stroke="${p.ink}" stroke-width="1.5"/>
        <!-- Medallion pendant -->
        <polygon points="50,42 74,62 50,90 26,62" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
        <polygon points="50,50 65,63 50,80 35,63" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2.4"/>
        <circle cx="50" cy="63" r="5.5" fill="#FFF8EE" opacity="0.8"/>
      `;
        break;
      }
      case "ring": {
        vb = "0 0 100 100";
        body = `
        <!-- Angled signet band -->
        <ellipse cx="50" cy="58" rx="28" ry="26" fill="none" stroke="${p.ink}" stroke-width="15"/>
        <ellipse cx="50" cy="58" rx="28" ry="26" fill="none" stroke="${p.brass.main}" stroke-width="9"/>
        <path d="M24,52 A28,26 0 0,1 76,52" fill="none" stroke="${p.brass.light}" stroke-width="3"/>
        <!-- Raised bezel setting & glazed stone -->
        <polygon points="50,14 68,28 62,44 38,44 32,28" fill="${p.brass.main}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="50,19 62,29 58,39 42,39 38,29" fill="${p.enamel}" stroke="${p.ink}" stroke-width="2"/>
        <circle cx="47" cy="28" r="3.5" fill="#FFF8EE" opacity="0.8"/>
      `;
        break;
      }
      default: {
        body = `<rect x="20" y="20" width="60" height="60" rx="8" fill="${p.steel.main}" stroke="${p.ink}" stroke-width="3"/>`;
      }
    }
    return `<svg viewBox="${vb}" class="item-svg" aria-hidden="true">${body}</svg>`;
  }
  function renderSlotPlaceholderSvg(slotId) {
    const icons = {
      helm: '<path d="M10,22 C10,12 15,8 20,8 C25,8 30,12 30,22 L32,30 L8,30 Z" /><line x1="12" y1="21" x2="28" y2="21"/>',
      shoulders: '<path d="M6,24 C6,14 12,10 18,12 L18,28 C12,28 8,26 6,24 Z M34,24 C34,14 28,10 22,12 L22,28 C28,28 32,26 34,24 Z"/>',
      amulet: '<path d="M11,8 C11,17 15,20 20,21 C25,20 29,17 29,8"/><polygon points="20,19 27,26 20,34 13,26"/>',
      gloves: '<path d="M12,32 L12,18 L15,12 L18,18 L20,10 L23,18 L26,12 L28,19 L28,32 Z"/>',
      chest: '<path d="M10,10 L16,8 L20,12 L24,8 L30,10 L32,18 L28,20 L27,33 L13,33 L12,20 L8,18 Z"/>',
      cloak: '<path d="M13,9 Q20,6 27,9 L33,33 Q20,36 7,33 Z"/>',
      mainHand: '<line x1="28" y1="8" x2="12" y2="28"/><line x1="11" y1="21" x2="19" y2="29"/><line x1="8" y1="32" x2="13" y2="27"/>',
      belt: '<rect x="6" y="15" width="28" height="10" rx="2"/><rect x="16" y="13" width="8" height="14" rx="1"/>',
      offHand: '<path d="M10,10 Q20,7 30,10 L29,22 C28,28 24,32 20,34 C16,32 12,28 11,22 Z"/>',
      ring1: '<circle cx="20" cy="23" r="9"/><polygon points="20,9 25,14 20,18 15,14"/>',
      boots: '<path d="M13,9 L23,9 L23,24 L31,27 L31,32 L12,32 Z"/>',
      ring2: '<circle cx="20" cy="23" r="9"/><polygon points="20,9 25,14 20,18 15,14"/>'
    };
    return `<svg viewBox="0 0 40 40" class="slot-placeholder-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[slotId] || ""}</svg>`;
  }
  var init_icons = __esm({
    "out/src/render/icons.js"() {
      init_world();
    }
  });

  // out/src/input/gamepad.js
  var DISMANTLE_HOLD_MS, GamepadController;
  var init_gamepad = __esm({
    "out/src/input/gamepad.js"() {
      init_world();
      init_grid();
      DISMANTLE_HOLD_MS = 750;
      GamepadController = class {
        constructor(store, audio, callbacks) {
          this.store = store;
          this.audio = audio;
          this.callbacks = callbacks;
          this.rafId = null;
          this.prevButtons = [];
          this.dirHold = { dir: null, start: 0, lastRepeat: 0 };
          this.dismantleHold = {
            active: false,
            itemId: null,
            startedAt: 0,
            progress: 0,
            source: null
            // 'gamepad' | 'emu' | 'pointer'
          };
          this.emuKeysHeld = /* @__PURE__ */ new Set();
          this._onKeyDown = this._onKeyDown.bind(this);
          this._onKeyUp = this._onKeyUp.bind(this);
          this._loop = this._loop.bind(this);
        }
        start() {
          window.addEventListener("keydown", this._onKeyDown);
          window.addEventListener("keyup", this._onKeyUp);
          this.rafId = requestAnimationFrame(this._loop);
        }
        stop() {
          window.removeEventListener("keydown", this._onKeyDown);
          window.removeEventListener("keyup", this._onKeyUp);
          if (this.rafId) cancelAnimationFrame(this.rafId);
          this.cancelDismantleHold();
        }
        // Trigger a discrete gamepad button press (from native pad, keyboard emulator, virtual pad UI, or Demo!)
        pressButton(btnName) {
          this.store.setInputMode("gamepad");
          this.callbacks.onButtonFlash?.(btnName, true);
          setTimeout(() => this.callbacks.onButtonFlash?.(btnName, false), 150);
          switch (btnName) {
            case "UP":
              this.navigate("up");
              break;
            case "DOWN":
              this.navigate("down");
              break;
            case "LEFT":
              this.navigate("left");
              break;
            case "RIGHT":
              this.navigate("right");
              break;
            case "A":
              this.actionConfirm();
              break;
            case "B":
              this.actionCancel();
              break;
            case "Y":
              this.actionMultiOrSocket();
              break;
            case "LB":
              this.actionLeftBumper();
              break;
            case "RB":
              this.actionRightBumper();
              break;
            case "LT":
              this.actionLeftTrigger();
              break;
            case "RT":
              this.actionRightTrigger();
              break;
            case "START":
              this.actionAutoSort();
              break;
            case "SELECT":
              this.actionUndo();
              break;
            default:
              break;
          }
        }
        startDismantleHold(source = "gamepad", explicitItemId = null) {
          const itemId = explicitItemId || this._getFocusedItemId();
          if (!itemId) {
            this.store.toast("분해할 아이템에 포커스를 맞춰 주세요.", "info");
            return false;
          }
          this.dismantleHold = {
            active: true,
            itemId,
            startedAt: performance.now(),
            progress: 0,
            source
          };
          this.callbacks.onButtonFlash?.("X", true);
          this.callbacks.onDismantleProgress?.(itemId, 0.01);
          return true;
        }
        cancelDismantleHold() {
          if (!this.dismantleHold.active) return;
          const prevId = this.dismantleHold.itemId;
          this.dismantleHold.active = false;
          this.dismantleHold.progress = 0;
          this.dismantleHold.itemId = null;
          this.audio.stopDismantleCharge();
          this.callbacks.onButtonFlash?.("X", false);
          this.callbacks.onDismantleProgress?.(prevId, 0);
        }
        _getFocusedItemId() {
          const f = this.store.focusTarget;
          if (!f) return this.store.selectedItemId;
          if (f.container === "equipped") {
            return this.store.equipped[f.slot]?.id || null;
          }
          const grid = this.store.getGrid(f.container);
          if (grid) {
            const occ = buildOccupancy(grid.items, grid.cols, grid.rows);
            return occ[f.y]?.[f.x]?.id || null;
          }
          return this.store.selectedItemId;
        }
        // Sync store selection to current spatial focus target
        syncSelectionToFocus() {
          const f = this.store.focusTarget;
          if (!f) return;
          if (f.container === "equipped") {
            const it = this.store.equipped[f.slot];
            if (it) this.store.selectItem(it.id);
          } else if (f.container === "backpack" || f.container.startsWith("stash-")) {
            const grid = this.store.getGrid(f.container);
            if (grid) {
              const occ = buildOccupancy(grid.items, grid.cols, grid.rows);
              const it = occ[f.y]?.[f.x];
              if (it) this.store.selectItem(it.id);
            }
          }
          this.callbacks.onRenderFocus?.();
        }
        // Geometric Spatial Focus Navigation!
        navigate(dir) {
          this.cancelDismantleHold();
          const f = this.store.focusTarget || { container: "backpack", x: 0, y: 0 };
          const dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
          const dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
          if (f.container === "equipped") {
            const curSlot = EQUIP_SLOTS.find((s) => s.id === f.slot) || EQUIP_SLOTS[0];
            const nextRow = curSlot.row + dy;
            const nextCol = curSlot.col + dx;
            const inSlot = EQUIP_SLOTS.find((s) => s.row === nextRow && s.col === nextCol);
            if (inSlot) {
              this.store.focusTarget = { container: "equipped", slot: inSlot.id };
              this.audio.playTick(0.4);
              this.syncSelectionToFocus();
              return;
            }
            if (this._jumpAcrossPanels(dir)) return;
            this.audio.playTick(-0.5);
            return;
          }
          if (f.container === "backpack" || f.container.startsWith("stash-")) {
            const containerId = f.container.startsWith("stash-") ? `stash-${this.store.activeStashTab}` : "backpack";
            const grid = this.store.getGrid(containerId);
            const occ = buildOccupancy(grid.items, grid.cols, grid.rows);
            const currentOcc = occ[f.y]?.[f.x] || null;
            const carrying = this.store.carry.length > 0;
            let maxX = grid.cols - 1;
            let maxY = grid.rows - 1;
            if (this.store.carry.length === 1) {
              const dims = getItemDims(this.store.carry[0].item);
              maxX = Math.max(0, grid.cols - dims.w);
              maxY = Math.max(0, grid.rows - dims.h);
            }
            let nx = f.x + dx;
            let ny = f.y + dy;
            if (!carrying && currentOcc) {
              while (nx >= 0 && nx < grid.cols && ny >= 0 && ny < grid.rows && occ[ny][nx]?.id === currentOcc.id) {
                nx += dx;
                ny += dy;
              }
            }
            if (nx >= 0 && nx <= maxX && ny >= 0 && ny <= maxY) {
              this.store.focusTarget = { container: containerId, x: nx, y: ny };
              this.audio.playTick(0);
              this.syncSelectionToFocus();
              return;
            }
            if (this._jumpAcrossPanels(dir)) return;
            this.audio.playTick(-0.5);
            return;
          }
        }
        // Real Geometric Bounding-Rect Panel Jumper
        // Reads live DOM rects of the Equipment grid, Backpack grid, and Stash grid so
        // focus transitions ALWAYS match visual placement at 1280x720, 4K, AND vertical Mobile!
        _jumpAcrossPanels(dir) {
          const rects = this.callbacks.getContainerRects?.();
          if (!rects) return false;
          const cur = this.store.focusTarget;
          const curKey = cur.container.startsWith("stash-") ? "stash" : cur.container;
          const curCellRect = this.callbacks.getFocusedCellRect?.() || rects[curKey];
          if (!curCellRect) return false;
          const cx = curCellRect.left + curCellRect.width / 2;
          const cy = curCellRect.top + curCellRect.height / 2;
          const candidates = ["equipped", "backpack", "stash"].filter((k) => k !== curKey && rects[k] && rects[k].width > 10 && rects[k].height > 10);
          let bestPanel = null;
          let bestScore = Infinity;
          for (const key of candidates) {
            const r = rects[key];
            const rx = r.left + r.width / 2;
            const ry = r.top + r.height / 2;
            const dx = rx - cx;
            const dy = ry - cy;
            if (dir === "right" && r.left + 8 < curCellRect.right - 10) continue;
            if (dir === "left" && r.right - 8 > curCellRect.left + 10) continue;
            if (dir === "down" && r.top + 8 < curCellRect.bottom - 10) continue;
            if (dir === "up" && r.bottom - 8 > curCellRect.top + 10) continue;
            const primary = dir === "left" || dir === "right" ? Math.abs(dx) : Math.abs(dy);
            const ortho = dir === "left" || dir === "right" ? Math.abs(dy) : Math.abs(dx);
            const score = primary + ortho * 1.6;
            if (score < bestScore) {
              bestScore = score;
              bestPanel = key;
            }
          }
          if (!bestPanel) return false;
          const targetRect = rects[bestPanel];
          const relX = Math.max(0, Math.min(0.999, (cx - targetRect.left) / Math.max(1, targetRect.width)));
          const relY = Math.max(0, Math.min(0.999, (cy - targetRect.top) / Math.max(1, targetRect.height)));
          if (bestPanel === "equipped") {
            const col = dir === "left" ? 2 : dir === "right" ? 0 : Math.min(2, Math.floor(relX * 3));
            const row = dir === "up" ? 3 : dir === "down" ? 0 : Math.min(3, Math.floor(relY * 4));
            const slot = EQUIP_SLOTS.find((s) => s.row === row && s.col === col) || EQUIP_SLOTS[0];
            this.store.focusTarget = { container: "equipped", slot: slot.id };
          } else {
            const containerId = bestPanel === "stash" ? `stash-${this.store.activeStashTab}` : "backpack";
            const cols = WORLD.backpackCols;
            const rows = WORLD.backpackRows;
            let maxX = cols - 1;
            let maxY = rows - 1;
            if (this.store.carry.length === 1) {
              const dims = getItemDims(this.store.carry[0].item);
              maxX = Math.max(0, cols - dims.w);
              maxY = Math.max(0, rows - dims.h);
            }
            const x = dir === "left" ? maxX : dir === "right" ? 0 : Math.min(maxX, Math.floor(relX * cols));
            const y = dir === "up" ? maxY : dir === "down" ? 0 : Math.min(maxY, Math.floor(relY * rows));
            this.store.focusTarget = { container: containerId, x, y };
          }
          this.audio.playTick(1);
          this.syncSelectionToFocus();
          return true;
        }
        // (A) Pick up / Place / Swap / Socket
        actionConfirm() {
          const f = this.store.focusTarget;
          if (!f) return;
          if (this.store.carry.length > 0) {
            if (f.container === "equipped") {
              const res = this.store.dropOnEquipSlot(f.slot);
              if (res.ok) this.audio.playEquip();
              else this.audio.playInvalid();
            } else {
              const cid = f.container.startsWith("stash-") ? `stash-${this.store.activeStashTab}` : "backpack";
              const res = this.store.dropOnGrid(cid, f.x, f.y);
              if (res.ok) {
                if (res.action === "socket") this.audio.playSocket();
                else if (res.action === "swap") this.audio.playSwap();
                else this.audio.playDrop(this.store.getActiveInspectItem());
              } else {
                this.audio.playInvalid();
              }
            }
            this.syncSelectionToFocus();
            return;
          }
          const itemId = this._getFocusedItemId();
          if (itemId) {
            const loc = this.store.findItemLocation(itemId);
            if (this.store.pickupItem(itemId, false)) {
              this.audio.playPickup(loc?.item);
              if (loc && loc.container !== "equipped" && loc.item.x !== void 0) {
                this.store.focusTarget = { container: loc.container, x: loc.item.x, y: loc.item.y };
              }
              this.callbacks.onRenderFocus?.();
            }
          } else {
            this.audio.playTick(-0.6);
          }
        }
        // (B) Cancel carry OR quick equip/unequip when empty-handed? Better: B always cancels carry cleanly!
        actionCancel() {
          if (this.store.carry.length > 0) {
            this.store.cancelCarry();
            this.audio.playDrop();
            this.syncSelectionToFocus();
            return;
          }
          if (this.store.searchQuery) {
            this.store.setSearchQuery("");
            this.audio.playTick(-0.2);
          }
        }
        // (Y) Multi-Grab toggle/collect OR quick-equip if already selected?
        // Multi-grab add! Adds focused item into carry bundle!
        actionMultiOrSocket() {
          const itemId = this._getFocusedItemId();
          if (!itemId) {
            this.store.toast("다중 집기할 아이템 위로 포커스를 옮겨 주세요.", "info");
            return;
          }
          const loc = this.store.findItemLocation(itemId);
          if (this.store.pickupItem(itemId, true)) {
            this.audio.playPickup(loc?.item);
            this.store.toast(`다중 운반함: ${this.store.carry.length}개 담김 (A로 한꺼번에 놓기)`, "info");
            this.callbacks.onRenderFocus?.();
          }
        }
        // (LB) Rotate if carrying, otherwise Previous Stash Tab
        actionLeftBumper() {
          if (this.store.carry.length > 0) {
            if (this.store.rotateActiveItem()) this.audio.playRotate();
            this.callbacks.onRenderFocus?.();
            return;
          }
          const next = (this.store.activeStashTab + STASH_TABS.length - 1) % STASH_TABS.length;
          this.store.setActiveStashTab(next);
          if (this.store.focusTarget.container.startsWith("stash-")) {
            this.store.focusTarget = { ...this.store.focusTarget, container: `stash-${next}` };
          }
          this.audio.playTick(0.6);
          this.syncSelectionToFocus();
        }
        // (RB) Rotate if carrying, otherwise Next Stash Tab
        actionRightBumper() {
          if (this.store.carry.length > 0) {
            if (this.store.rotateActiveItem()) this.audio.playRotate();
            this.callbacks.onRenderFocus?.();
            return;
          }
          const next = (this.store.activeStashTab + 1) % STASH_TABS.length;
          this.store.setActiveStashTab(next);
          if (this.store.focusTarget.container.startsWith("stash-")) {
            this.store.focusTarget = { ...this.store.focusTarget, container: `stash-${next}` };
          }
          this.audio.playTick(0.8);
          this.syncSelectionToFocus();
        }
        // (LT) Toggle Ring Comparison Slot (Ring1 <-> Ring2) or Quick Equip focused item
        actionLeftTrigger() {
          const inspect = this.store.getActiveInspectItem();
          if (inspect && inspect.slotType === "ring") {
            this.store.toggleRingCompareSlot();
            this.audio.playTick(1.1);
            return;
          }
          const order = ["equipped", "backpack", `stash-${this.store.activeStashTab}`];
          const curIdx = order.findIndex((k) => k === this.store.focusTarget.container || k.startsWith("stash-") && this.store.focusTarget.container.startsWith("stash-"));
          const next = order[(curIdx + order.length - 1) % order.length];
          this.store.focusTarget = next === "equipped" ? { container: "equipped", slot: "mainHand" } : { container: next, x: 0, y: 0 };
          this.audio.playTick(0.9);
          this.syncSelectionToFocus();
        }
        // (RT) Quick Equip / Unequip focused item (or switch ring slot if ring)
        actionRightTrigger() {
          if (this.store.carry.length > 0) {
            this.store.toggleRingCompareSlot();
            this.audio.playTick(1.1);
            return;
          }
          const itemId = this._getFocusedItemId();
          if (itemId && this.store.quickEquipOrUnequip(itemId)) {
            this.audio.playEquip();
            this.syncSelectionToFocus();
          }
        }
        actionAutoSort() {
          const target = this.store.focusTarget?.container?.startsWith("stash-") ? `stash-${this.store.activeStashTab}` : "backpack";
          this.callbacks.onTriggerAutoSort?.(target);
        }
        actionUndo() {
          if (this.store.undoLastRemoval()) {
            this.audio.playUndo();
          }
        }
        // Keyboard Gamepad Emulator handler
        _onKeyDown(e) {
          const tag = document.activeElement?.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA") {
            if (e.key === "Escape") {
              document.activeElement.blur();
              return;
            }
            if (e.key !== "F8") return;
            document.activeElement.blur();
          }
          if (e.key === "F8" || e.key.toLowerCase() === "g" && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            this.store.setGamepadEmulator(!this.store.gamepadEmulatorEnabled);
            this.audio.playTick(1.2);
            this.store.toast(
              this.store.gamepadEmulatorEnabled ? "게임패드 흉내내기 켜짐 · WASD/방향키 이동 · Enter(A) 집기 · J(X 길게) 분해 · Q/E(LB/RB) 회전/탭" : "게임패드 흉내내기 꺼짐 · 키보드+마우스 모드로 돌아왔어요.",
              "info"
            );
            this.syncSelectionToFocus();
            return;
          }
          if (!this.store.gamepadEmulatorEnabled) return;
          const k = e.key.toLowerCase();
          const map = {
            arrowup: "UP",
            w: "UP",
            arrowdown: "DOWN",
            s: "DOWN",
            arrowleft: "LEFT",
            a: "LEFT",
            arrowright: "RIGHT",
            d: "RIGHT",
            enter: "A",
            " ": "A",
            backspace: "B",
            escape: "B",
            i: "Y",
            q: "LB",
            e: "RB",
            u: "LT",
            o: "RT",
            tab: "START",
            z: "SELECT"
          };
          if (k === "j") {
            e.preventDefault();
            if (!e.repeat && !this.dismantleHold.active) {
              this.store.setInputMode("gamepad");
              this.startDismantleHold("emu");
            }
            return;
          }
          const btn = map[k];
          if (btn) {
            e.preventDefault();
            if (["UP", "DOWN", "LEFT", "RIGHT"].includes(btn) || !e.repeat) {
              this.pressButton(btn);
            }
          }
        }
        _onKeyUp(e) {
          if (!this.store.gamepadEmulatorEnabled) return;
          if (e.key.toLowerCase() === "j" && this.dismantleHold.active && this.dismantleHold.source === "emu") {
            this.cancelDismantleHold();
          }
        }
        _loop(now) {
          if (this.dismantleHold.active) {
            const elapsed = now - this.dismantleHold.startedAt;
            const prog = Math.min(1, elapsed / DISMANTLE_HOLD_MS);
            this.dismantleHold.progress = prog;
            this.audio.updateDismantleCharge(prog);
            this.callbacks.onDismantleProgress?.(this.dismantleHold.itemId, prog);
            if (prog >= 1) {
              const targetId = this.dismantleHold.itemId;
              this.dismantleHold.active = false;
              this.dismantleHold.progress = 0;
              this.dismantleHold.itemId = null;
              this.callbacks.onButtonFlash?.("X", false);
              this.callbacks.onDismantleProgress?.(targetId, 0);
              if (this.store.discardOrDismantle(targetId, "dismantle")) {
                this.audio.playDismantleComplete();
                this.syncSelectionToFocus();
              }
            }
          }
          const pads = navigator.getGamepads ? navigator.getGamepads() : [];
          const pad = Array.from(pads || []).find((p) => p && p.connected);
          if (pad) {
            const pressed = pad.buttons.map((b) => Boolean(b && b.pressed));
            const was = (idx) => Boolean(this.prevButtons[idx]);
            const edge = (idx) => pressed[idx] && !was(idx);
            const axX = pad.axes[0] || 0;
            const axY = pad.axes[1] || 0;
            let curDir = null;
            if (pressed[12] || axY < -0.45) curDir = "UP";
            else if (pressed[13] || axY > 0.45) curDir = "DOWN";
            else if (pressed[14] || axX < -0.45) curDir = "LEFT";
            else if (pressed[15] || axX > 0.45) curDir = "RIGHT";
            if (curDir) {
              if (this.dirHold.dir !== curDir) {
                this.dirHold = { dir: curDir, start: now, lastRepeat: now };
                this.pressButton(curDir);
              } else if (now - this.dirHold.start > 260 && now - this.dirHold.lastRepeat > 95) {
                this.dirHold.lastRepeat = now;
                this.pressButton(curDir);
              }
            } else {
              this.dirHold.dir = null;
            }
            if (edge(0)) this.pressButton("A");
            if (edge(1)) this.pressButton("B");
            if (edge(3)) this.pressButton("Y");
            if (edge(4)) this.pressButton("LB");
            if (edge(5)) this.pressButton("RB");
            if (edge(6)) this.pressButton("LT");
            if (edge(7)) this.pressButton("RT");
            if (edge(9)) this.pressButton("START");
            if (edge(8)) this.pressButton("SELECT");
            if (pressed[2] && !was(2)) {
              this.store.setInputMode("gamepad");
              this.startDismantleHold("gamepad");
            } else if (!pressed[2] && was(2) && this.dismantleHold.active && this.dismantleHold.source === "gamepad") {
              this.cancelDismantleHold();
            }
            this.prevButtons = pressed;
          }
          this.rafId = requestAnimationFrame(this._loop);
        }
      };
    }
  });

  // out/src/ui/app.js
  function esc(str) {
    return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var SaltworkApp;
  var init_app = __esm({
    "out/src/ui/app.js"() {
      init_world();
      init_icons();
      init_grid();
      init_stats();
      init_compare();
      init_search();
      init_gamepad();
      SaltworkApp = class {
        constructor(rootEl, store, audio) {
          this.root = rootEl;
          this.store = store;
          this.audio = audio;
          this.pointerPos = { x: -999, y: -999 };
          this.hoverGridCell = null;
          this.hoverEquipSlot = null;
          this.dragSession = null;
          this.dismantleProgress = { itemId: null, value: 0 };
          this.showRecoveryDrawer = false;
          this.showSocketModalFor = null;
          this.showMobileSettings = false;
          this.vpadCollapsed = false;
          this.vpadFlashes = /* @__PURE__ */ new Set();
          this.toastTimer = null;
          this.gamepad = new GamepadController(store, audio, {
            onRenderFocus: () => this.renderFocusAndPreview(),
            onDismantleProgress: (itemId, progress) => this._handleDismantleProgress(itemId, progress),
            onButtonFlash: (btn, on) => this._flashVpadButton(btn, on),
            getContainerRects: () => this._getContainerRects(),
            getFocusedCellRect: () => this._getFocusedCellRect(),
            onTriggerAutoSort: (cid) => this.runAutoSortWithAnimation(cid)
          });
          this._buildShell();
          this._bindGlobalEvents();
          this.store.subscribe((ev) => this._onStoreEvent(ev));
          this.applyPreferences();
          this.renderAll();
          this.gamepad.start();
        }
        _buildShell() {
          this.root.innerHTML = `
      <div class="app-shell" data-input-mode="kbm">
        <!-- TOP HEADER BAR -->
        <header class="topbar" role="banner">
          <div class="brand-block">
            <div class="brand-seal" aria-hidden="true">염</div>
            <div class="brand-titles">
              <div class="brand-name">${WORLD.title} <span class="brand-code">SALTWORK</span></div>
              <div class="brand-sub">${WORLD.subtitle}</div>
            </div>
          </div>

          <div class="search-cluster">
            <div class="search-input-wrap">
              <span class="search-glyph" aria-hidden="true">⌕</span>
              <input
                type="search"
                id="search-input"
                class="search-input"
                placeholder="말하듯 검색: 화염 저항 20 이상 반지, 소켓 2개 이상 양손, 업그레이드..."
                aria-label="자연어 아이템 검색"
                autocomplete="off"
              />
              <button type="button" id="btn-search-clear" class="icon-btn-mini hidden" title="검색 지우기" aria-label="검색 지우기">✕</button>
            </div>
            <div class="search-presets" id="search-presets" aria-label="추천 검색 예시"></div>
            <div class="search-chips hidden" id="search-chips" aria-live="polite"></div>
          </div>

          <div class="toolbar-controls" id="toolbar-controls">
            <div class="seg-group" role="group" aria-label="글자 크기 3단계">
              <button type="button" class="seg-btn" data-font-step="0" title="글자 보통">가</button>
              <button type="button" class="seg-btn" data-font-step="1" title="글자 크게">가+</button>
              <button type="button" class="seg-btn" data-font-step="2" title="글자 아주 크게">가++</button>
            </div>
            <button type="button" id="btn-cb-boost" class="tool-btn" title="색약 표식 강조 (등급 도형·패턴 확대)">
              <span class="tool-glyph">◎</span><span class="tool-label">등급표식</span>
            </button>
            <button type="button" id="btn-gamepad-emu" class="tool-btn" title="키보드로 게임패드 흉내내기 (단축키 G)">
              <span class="tool-glyph">⊞</span><span class="tool-label">패드 흉내</span>
            </button>
            <button type="button" id="btn-sound" class="tool-btn" title="효과음 켜기/끄기">
              <span class="tool-glyph">♪</span><span class="tool-label">소리</span>
            </button>
            <button type="button" id="btn-demo" class="tool-btn tool-btn-accent" title="심사용 자동 시연 실행">
              <span class="tool-glyph">▶</span><span class="tool-label">시연</span>
            </button>
          </div>

          <button type="button" id="btn-mobile-settings" class="mobile-only-btn" aria-label="화면·입력 설정">⚙</button>
        </header>

        <!-- MOBILE SETTINGS POPOVER -->
        <div id="mobile-settings-drawer" class="mobile-settings-drawer hidden"></div>

        <!-- MOBILE MINI STAT RIBBON + VIEW TABS -->
        <div class="mobile-chrome" id="mobile-chrome">
          <div class="mobile-stat-ribbon" id="mobile-stat-ribbon"></div>
          <nav class="mobile-nav" id="mobile-nav" aria-label="화면 전환">
            <button type="button" class="mnav-btn" data-mtab="equip">장비 (12)</button>
            <button type="button" class="mnav-btn active" data-mtab="bag">가방</button>
            <button type="button" class="mnav-btn" data-mtab="stash">창고</button>
            <button type="button" class="mnav-btn" data-mtab="compare">비교</button>
          </nav>
        </div>

        <!-- DEMO CHOREOGRAPHER BAR (inline so it never overlaps panels!) -->
        <div class="demo-banner hidden" id="demo-banner"></div>

        <!-- MAIN WORKSPACE -->
        <main class="workspace" id="workspace">
          <!-- ZONE 1: EQUIPMENT PAPERDOLL (12 SLOTS) + CHARACTER LEDGER -->
          <section class="panel panel-equip" data-pane="equip" aria-label="장착 장비 및 캐릭터 능력치">
            <div class="panel-head">
              <h2 class="panel-title">장비 <span class="panel-badge" id="equip-count-badge">12/12</span></h2>
              <div class="panel-head-right">
                <span class="materials-pill" id="materials-pill" title="분해 획득 자재 (황동 / 유약 / 결정)"></span>
              </div>
            </div>
            <div class="equip-body">
              <div class="paperdoll-grid" id="paperdoll-grid"></div>
              <div class="char-ledger" id="char-ledger"></div>
            </div>
          </section>

          <!-- ZONE 2: BACKPACK GRID (10x6) -->
          <section class="panel panel-bag" data-pane="bag" aria-label="원정 가방">
            <div class="panel-head">
              <h2 class="panel-title">가방 <span class="panel-badge" id="bag-count-badge"></span></h2>
              <div class="panel-actions">
                <button type="button" id="btn-multi-toggle" class="mini-btn" title="다중 집기 모드 (Shift+클릭)">다중 집기</button>
                <button type="button" id="btn-sort-bag" class="mini-btn mini-btn-primary" title="빈칸 최소화 자동 정렬 (단축키 S)">자동 정렬</button>
                <button type="button" id="btn-undo-bar" class="mini-btn" title="버린/분해한 아이템 되돌리기 (Ctrl+Z)">복구 <span id="undo-count-badge">0</span></button>
              </div>
            </div>
            <div class="grid-stage" id="bag-stage">
              <div class="grid-rulers-x" aria-hidden="true">${"ABCDEFGHIJ".split("").map((c) => `<span>${c}</span>`).join("")}</div>
              <div class="grid-row-wrap">
                <div class="grid-rulers-y" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map((n) => `<span>${n}</span>`).join("")}</div>
                <div class="inv-grid" id="grid-backpack" data-container="backpack">
                  <div class="grid-cells" id="cells-backpack"></div>
                  <div class="grid-preview-layer" id="preview-backpack"></div>
                  <div class="grid-items-layer" id="items-backpack"></div>
                  <svg class="grid-trail-svg" id="trail-backpack" aria-hidden="true"></svg>
                  <div class="grid-focus-bracket hidden" id="focus-backpack"></div>
                </div>
              </div>
            </div>
            <div class="bag-bench">
              <div class="discard-well" id="discard-well" title="여기에 아이템을 놓아 버립니다 (되돌리기 가능)">
                <span class="discard-icon">⌫</span>
                <span class="discard-text">염전 폐기구 (놓아서 버리기 · 복구 가능)</span>
              </div>
              <button type="button" id="btn-recovery-drawer" class="mini-btn" title="버리거나 분해한 항목 목록 열기">복구함</button>
            </div>
          </section>

          <!-- ZONE 3: STASH (4 TABS x 10x6) -->
          <section class="panel panel-stash" data-pane="stash" aria-label="원정대 창고">
            <div class="panel-head stash-head">
              <div class="stash-tabs" id="stash-tabs" role="tablist" aria-label="창고 탭 4개"></div>
              <div class="panel-actions">
                <button type="button" id="btn-sort-stash" class="mini-btn mini-btn-primary" title="현재 창고 탭 자동 정렬">정렬</button>
              </div>
            </div>
            <div class="grid-stage" id="stash-stage">
              <div class="grid-rulers-x" aria-hidden="true">${"ABCDEFGHIJ".split("").map((c) => `<span>${c}</span>`).join("")}</div>
              <div class="grid-row-wrap">
                <div class="grid-rulers-y" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map((n) => `<span>${n}</span>`).join("")}</div>
                <div class="inv-grid" id="grid-stash" data-container="stash-0">
                  <div class="grid-cells" id="cells-stash"></div>
                  <div class="grid-preview-layer" id="preview-stash"></div>
                  <div class="grid-items-layer" id="items-stash"></div>
                  <svg class="grid-trail-svg" id="trail-stash" aria-hidden="true"></svg>
                  <div class="grid-focus-bracket hidden" id="focus-stash"></div>
                </div>
              </div>
            </div>
            <div class="stash-foot" id="stash-foot"></div>
          </section>

          <!-- ZONE 4: 2-SECOND CONCLUSION-FIRST COMPARISON & INSPECTOR -->
          <aside class="panel panel-inspector" data-pane="compare" aria-label="장비 비교 및 상세 감정">
            <div class="inspector-scroll" id="inspector-content"></div>
          </aside>
        </main>

        <!-- MOBILE QUICK COMPARISON & TOUCH ACTION BAR -->
        <div class="mobile-quick-bar" id="mobile-quick-bar"></div>

        <!-- CONTEXTUAL TRI-MODAL FOOTER HUD -->
        <footer class="hud-footer" id="hud-footer" role="contentinfo"></footer>

        <!-- FLOATING COMPACT CARRY TRAY (zero grid layout shift on pickup!) -->
        <div class="carry-dock hidden" id="carry-dock"></div>

        <!-- FLOATING POINTER CARRY GHOST -->
        <div class="carry-ghost hidden" id="carry-ghost" aria-hidden="true"></div>

        <!-- VIRTUAL GAMEPAD HUD (shown when Keyboard Gamepad Emulator is active) -->
        <div class="vpad-hud hidden" id="vpad-hud" aria-label="가상 게임패드 에뮬레이터"></div>

        <!-- RECOVERY / SOCKET OVERLAY DRAWER -->
        <div class="modal-backdrop hidden" id="modal-backdrop">
          <div class="modal-sheet" id="modal-sheet" role="dialog" aria-modal="true"></div>
        </div>

        <!-- DEMO CURSOR LAYER -->
        <div class="demo-cursor hidden" id="demo-cursor" aria-hidden="true">
          <svg viewBox="0 0 28 32" width="26" height="30">
            <path d="M3,2 L24,15 L14,17 L18,27 L13,29 L9,19 L3,25 Z" fill="#FFF8EE" stroke="#1F2429" stroke-width="2.4" stroke-linejoin="round"/>
            <circle cx="8" cy="10" r="2.2" fill="#C48422"/>
          </svg>
          <span class="demo-keycap hidden" id="demo-keycap"></span>
        </div>

        <!-- TOAST FEEDBACK -->
        <div class="toast-region" id="toast-region" aria-live="polite"></div>
      </div>
    `;
          this.el = {
            shell: this.root.querySelector(".app-shell"),
            searchInput: this.root.querySelector("#search-input"),
            searchClear: this.root.querySelector("#btn-search-clear"),
            searchPresets: this.root.querySelector("#search-presets"),
            searchChips: this.root.querySelector("#search-chips"),
            paperdoll: this.root.querySelector("#paperdoll-grid"),
            charLedger: this.root.querySelector("#char-ledger"),
            equipBadge: this.root.querySelector("#equip-count-badge"),
            materialsPill: this.root.querySelector("#materials-pill"),
            bagBadge: this.root.querySelector("#bag-count-badge"),
            undoBadge: this.root.querySelector("#undo-count-badge"),
            carryDock: this.root.querySelector("#carry-dock"),
            gridBackpack: this.root.querySelector("#grid-backpack"),
            cellsBackpack: this.root.querySelector("#cells-backpack"),
            previewBackpack: this.root.querySelector("#preview-backpack"),
            itemsBackpack: this.root.querySelector("#items-backpack"),
            trailBackpack: this.root.querySelector("#trail-backpack"),
            focusBackpack: this.root.querySelector("#focus-backpack"),
            discardWell: this.root.querySelector("#discard-well"),
            stashTabs: this.root.querySelector("#stash-tabs"),
            gridStash: this.root.querySelector("#grid-stash"),
            cellsStash: this.root.querySelector("#cells-stash"),
            previewStash: this.root.querySelector("#preview-stash"),
            itemsStash: this.root.querySelector("#items-stash"),
            trailStash: this.root.querySelector("#trail-stash"),
            focusStash: this.root.querySelector("#focus-stash"),
            stashFoot: this.root.querySelector("#stash-foot"),
            inspector: this.root.querySelector("#inspector-content"),
            hudFooter: this.root.querySelector("#hud-footer"),
            carryGhost: this.root.querySelector("#carry-ghost"),
            vpadHud: this.root.querySelector("#vpad-hud"),
            modalBackdrop: this.root.querySelector("#modal-backdrop"),
            modalSheet: this.root.querySelector("#modal-sheet"),
            mobileStatRibbon: this.root.querySelector("#mobile-stat-ribbon"),
            mobileNav: this.root.querySelector("#mobile-nav"),
            mobileQuickBar: this.root.querySelector("#mobile-quick-bar"),
            mobileSettingsDrawer: this.root.querySelector("#mobile-settings-drawer"),
            toastRegion: this.root.querySelector("#toast-region"),
            btnMultiToggle: this.root.querySelector("#btn-multi-toggle"),
            btnCbBoost: this.root.querySelector("#btn-cb-boost"),
            btnGamepadEmu: this.root.querySelector("#btn-gamepad-emu"),
            btnSound: this.root.querySelector("#btn-sound"),
            btnDemo: this.root.querySelector("#btn-demo")
          };
          this._populateCells(this.el.cellsBackpack, WORLD.backpackCols, WORLD.backpackRows);
          this._populateCells(this.el.cellsStash, WORLD.stashCols, WORLD.stashRows);
          this.el.searchPresets.innerHTML = SEARCH_PRESETS.map(
            (q) => `<button type="button" class="preset-chip" data-preset="${esc(q)}">${esc(q)}</button>`
          ).join("");
        }
        _populateCells(container, cols, rows) {
          let html = "";
          for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
              html += `<div class="grid-cell" data-x="${x}" data-y="${y}"></div>`;
            }
          }
          container.innerHTML = html;
        }
        _bindGlobalEvents() {
          this.root.addEventListener("click", (e) => {
            const fontBtn = e.target.closest("button[data-font-step]");
            if (fontBtn) {
              this.store.setFontScaleStep(Number(fontBtn.dataset.fontStep));
              this.audio.playTick(0.6);
              return;
            }
            const presetBtn = e.target.closest("button[data-preset]");
            if (presetBtn) {
              const q = presetBtn.dataset.preset;
              this.el.searchInput.value = q;
              this.store.setSearchQuery(q);
              this.audio.playTick(0.8);
              return;
            }
            const mtabBtn = e.target.closest("button[data-mtab]");
            if (mtabBtn) {
              this.store.setMobileTab(mtabBtn.dataset.mtab);
              this.audio.playTick(0.5);
              return;
            }
          });
          this.el.searchInput.addEventListener("input", (e) => {
            this.store.setSearchQuery(e.target.value);
          });
          this.el.searchClear.addEventListener("click", () => {
            this.el.searchInput.value = "";
            this.store.setSearchQuery("");
            this.el.searchInput.blur();
          });
          this.el.btnCbBoost.addEventListener("click", () => {
            this.store.toggleColorblindBoost();
            this.audio.playTick(0.9);
            this.store.toast(
              this.store.colorblindBoost ? "등급 표식 강조 켜짐 · 모든 타일에 도형·코드·패턴을 크게 표시해요." : "등급 표식 강조를 기본 단계로 되돌렸어요.",
              "info"
            );
          });
          this.el.btnGamepadEmu.addEventListener("click", () => {
            this.store.setGamepadEmulator(!this.store.gamepadEmulatorEnabled);
            this.audio.playTick(1.1);
            this.gamepad.syncSelectionToFocus();
          });
          this.el.btnSound.addEventListener("click", () => {
            this.store.toggleSoundMuted();
            this.audio.setMuted(this.store.soundMuted);
            if (!this.store.soundMuted) this.audio.playTick(1);
          });
          this.root.querySelector("#btn-mobile-settings").addEventListener("click", () => {
            this.showMobileSettings = !this.showMobileSettings;
            this.renderMobileSettings();
          });
          this.el.btnMultiToggle.addEventListener("click", () => {
            this.store.multiGrabMode = !this.store.multiGrabMode;
            this.audio.playTick(0.7);
            this.store.toast(
              this.store.multiGrabMode ? "다중 집기 모드 켜짐 · 여러 아이템을 차례로 클릭해 한꺼번에 담으세요." : "다중 집기 모드 꺼짐.",
              "info"
            );
            this.renderAll();
          });
          this.root.querySelector("#btn-sort-bag").addEventListener("click", () => {
            this.runAutoSortWithAnimation("backpack");
          });
          this.root.querySelector("#btn-sort-stash").addEventListener("click", () => {
            this.runAutoSortWithAnimation(`stash-${this.store.activeStashTab}`);
          });
          this.root.querySelector("#btn-undo-bar").addEventListener("click", () => {
            if (this.store.undoLastRemoval()) this.audio.playUndo();
          });
          this.root.querySelector("#btn-recovery-drawer").addEventListener("click", () => {
            this.showRecoveryDrawer = true;
            this.showSocketModalFor = null;
            this.renderModal();
          });
          this.el.modalBackdrop.addEventListener("click", (e) => {
            if (e.target === this.el.modalBackdrop) {
              this.showRecoveryDrawer = false;
              this.showSocketModalFor = null;
              this.renderModal();
            }
          });
          this.el.discardWell.addEventListener("pointerup", () => {
            if (this.store.carry.length > 0) {
              if (this.store.discardOrDismantle(null, "discard")) {
                this.audio.playDiscard();
              }
              this._endDragSession();
            }
          });
          this.el.discardWell.addEventListener("click", () => {
            if (this.store.carry.length > 0) {
              if (this.store.discardOrDismantle(null, "discard")) {
                this.audio.playDiscard();
              }
            }
          });
          this.el.stashTabs.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-stash-idx]");
            if (!btn) return;
            this.store.setActiveStashTab(Number(btn.dataset.stashIdx));
            this.audio.playTick(0.7);
          });
          this._bindGridPointerEvents(this.el.gridBackpack, () => "backpack");
          this._bindGridPointerEvents(this.el.gridStash, () => `stash-${this.store.activeStashTab}`);
          this._bindPaperdollPointerEvents();
          window.addEventListener("pointermove", (e) => this._onGlobalPointerMove(e));
          window.addEventListener("pointerup", (e) => this._onGlobalPointerUp(e));
          window.addEventListener("pointercancel", () => this._endDragSession());
          window.addEventListener("keydown", (e) => this._onKbmKeyDown(e));
        }
        _bindGridPointerEvents(gridEl, getContainerId) {
          gridEl.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            if (this.store.carry.length > 0) {
              this.store.cancelCarry();
              this.audio.playDrop();
              return;
            }
            const tile = e.target.closest(".item-tile");
            if (tile) {
              if (this.store.quickEquipOrUnequip(tile.dataset.itemId)) {
                this.audio.playEquip();
              } else {
                this.audio.playInvalid();
              }
            }
          });
          gridEl.addEventListener("pointerdown", (e) => {
            if (e.button === 2) return;
            const isTouch = e.pointerType === "touch";
            this.store.setInputMode(isTouch ? "touch" : "kbm");
            this.pointerPos = { x: e.clientX, y: e.clientY };
            const tile = e.target.closest(".item-tile");
            const containerId = getContainerId();
            const cell = this._clientToGridCell(gridEl, e.clientX, e.clientY, isTouch);
            if (cell) {
              this.store.focusTarget = { container: containerId, x: cell.x, y: cell.y };
            }
            if (this.store.carry.length > 0) {
              if (tile && (e.shiftKey || this.store.multiGrabMode)) {
                if (this.store.pickupItem(tile.dataset.itemId, true)) {
                  this.audio.playPickup(this.store.carry[this.store.carry.length - 1]?.item);
                  this._updateCarryGhostPosition();
                }
                return;
              }
              if (cell) {
                const dropCoords = this._computeDropOrigin(containerId, cell.x, cell.y);
                const res = this.store.dropOnGrid(containerId, dropCoords.x, dropCoords.y);
                this._playDropSound(res);
                this._updateCarryGhostPosition();
              }
              return;
            }
            if (tile) {
              const itemId = tile.dataset.itemId;
              this.store.selectItem(itemId);
              if (e.shiftKey || this.store.multiGrabMode) {
                if (this.store.pickupItem(itemId, true)) {
                  this.audio.playPickup(this.store.carry[this.store.carry.length - 1]?.item);
                  this._updateCarryGhostPosition();
                }
                return;
              }
              this.dragSession = {
                pointerId: e.pointerId,
                pointerType: e.pointerType,
                itemId,
                startX: e.clientX,
                startY: e.clientY,
                startedDrag: false,
                sourceContainer: containerId
              };
              if (!isTouch) {
                if (this.store.pickupItem(itemId, false)) {
                  this.audio.playPickup(this.store.carry[0]?.item);
                  this.dragSession.pickedOnDown = true;
                  this._updateCarryGhostPosition();
                }
              }
            }
          });
          gridEl.addEventListener("pointermove", (e) => {
            if (e.pointerType === "mouse" && this.store.inputMode === "gamepad" && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) {
              if (!this.store.gamepadEmulatorEnabled) {
                this.store.setInputMode("kbm");
              }
            }
            const tile = e.target.closest(".item-tile");
            if (this.store.carry.length === 0) {
              this.store.setHoverItem(tile ? tile.dataset.itemId : null);
            }
          });
          gridEl.addEventListener("pointerleave", () => {
            if (this.hoverGridCell && this.hoverGridCell.containerId === getContainerId()) {
              this.hoverGridCell = null;
              this.renderPreviews();
            }
            if (this.store.carry.length === 0) {
              this.store.setHoverItem(null);
            }
          });
        }
        _bindPaperdollPointerEvents() {
          this.el.paperdoll.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            if (this.store.carry.length > 0) {
              this.store.cancelCarry();
              this.audio.playDrop();
              return;
            }
            const slotEl = e.target.closest(".equip-slot");
            const itemId = slotEl?.dataset.itemId;
            if (itemId) {
              if (this.store.quickEquipOrUnequip(itemId)) this.audio.playEquip();
              else this.audio.playInvalid();
            }
          });
          this.el.paperdoll.addEventListener("pointerdown", (e) => {
            if (e.button === 2) return;
            const isTouch = e.pointerType === "touch";
            this.store.setInputMode(isTouch ? "touch" : "kbm");
            this.pointerPos = { x: e.clientX, y: e.clientY };
            const slotEl = e.target.closest(".equip-slot");
            if (!slotEl) return;
            const slotId = slotEl.dataset.slotId;
            this.store.focusTarget = { container: "equipped", slot: slotId };
            if (this.store.carry.length > 0) {
              const res = this.store.dropOnEquipSlot(slotId);
              if (res.ok) {
                if (res.action === "socket") this.audio.playSocket();
                else this.audio.playEquip();
              } else {
                this.audio.playInvalid();
              }
              this._updateCarryGhostPosition();
              return;
            }
            const item = this.store.equipped[slotId];
            if (item) {
              this.store.selectItem(item.id);
              this.dragSession = {
                pointerId: e.pointerId,
                pointerType: e.pointerType,
                itemId: item.id,
                startX: e.clientX,
                startY: e.clientY,
                startedDrag: false,
                sourceContainer: "equipped"
              };
              if (!isTouch) {
                if (this.store.pickupItem(item.id, false)) {
                  this.audio.playPickup(item);
                  this.dragSession.pickedOnDown = true;
                  this._updateCarryGhostPosition();
                }
              }
            }
          });
          this.el.paperdoll.addEventListener("pointermove", (e) => {
            const slotEl = e.target.closest(".equip-slot");
            const slotId = slotEl?.dataset.slotId || null;
            if (this.store.carry.length === 0) {
              this.store.setHoverItem(slotId ? this.store.equipped[slotId]?.id || null : null);
            }
          });
          this.el.paperdoll.addEventListener("pointerleave", () => {
            this.hoverEquipSlot = null;
            if (this.store.carry.length === 0) this.store.setHoverItem(null);
            this.renderPreviews();
          });
        }
        _onGlobalPointerMove(e) {
          this.pointerPos = { x: e.clientX, y: e.clientY };
          const isTouch = e.pointerType === "touch";
          if (this.dragSession && !this.dragSession.startedDrag) {
            const dist = Math.hypot(e.clientX - this.dragSession.startX, e.clientY - this.dragSession.startY);
            if (dist > (isTouch ? 10 : 7)) {
              this.dragSession.startedDrag = true;
              if (!this.dragSession.pickedOnDown && this.store.carry.length === 0) {
                if (this.store.pickupItem(this.dragSession.itemId, false)) {
                  this.audio.playPickup(this.store.carry[0]?.item);
                }
              }
            }
          }
          if (this.store.carry.length > 0) {
            this._updateCarryGhostPosition(isTouch);
            this._updateHoverTargetFromPointer(e.clientX, e.clientY, isTouch);
          }
        }
        _onGlobalPointerUp(e) {
          if (!this.dragSession) return;
          const session = this.dragSession;
          const isTouch = e.pointerType === "touch";
          if (session.startedDrag && this.store.carry.length > 0) {
            this._updateHoverTargetFromPointer(e.clientX, e.clientY, isTouch);
            const discardRect = this.el.discardWell.getBoundingClientRect();
            if (e.clientX >= discardRect.left && e.clientX <= discardRect.right && e.clientY >= discardRect.top && e.clientY <= discardRect.bottom) {
              if (this.store.discardOrDismantle(null, "discard")) {
                this.audio.playDiscard();
              }
              this._endDragSession();
              return;
            }
            if (this.hoverEquipSlot) {
              const res = this.store.dropOnEquipSlot(this.hoverEquipSlot);
              if (res.ok) {
                if (res.action === "socket") this.audio.playSocket();
                else this.audio.playEquip();
              } else {
                this.audio.playInvalid();
                this.store.cancelCarry();
              }
            } else if (this.hoverGridCell) {
              const dropCoords = this._computeDropOrigin(this.hoverGridCell.containerId, this.hoverGridCell.x, this.hoverGridCell.y);
              const res = this.store.dropOnGrid(this.hoverGridCell.containerId, dropCoords.x, dropCoords.y);
              this._playDropSound(res);
              if (!res.ok) this.store.cancelCarry();
            } else {
              this.store.cancelCarry();
              this.audio.playDrop();
            }
          }
          this._endDragSession();
        }
        _endDragSession() {
          this.dragSession = null;
          this.el.discardWell.classList.remove("drag-over");
          this.renderPreviews();
        }
        _playDropSound(res) {
          if (!res?.ok) {
            this.audio.playInvalid();
            return;
          }
          if (res.action === "socket") this.audio.playSocket();
          else if (res.action === "swap") this.audio.playSwap();
          else this.audio.playDrop(this.store.getActiveInspectItem());
        }
        _updateHoverTargetFromPointer(clientX, clientY, isTouch = false) {
          const sampleY = isTouch ? clientY - 44 : clientY;
          const dRect = this.el.discardWell.getBoundingClientRect();
          const overDiscard = clientX >= dRect.left && clientX <= dRect.right && sampleY >= dRect.top && sampleY <= dRect.bottom;
          this.el.discardWell.classList.toggle("drag-over", overDiscard);
          let foundGrid = null;
          for (const [el, cid] of [
            [this.el.gridBackpack, "backpack"],
            [this.el.gridStash, `stash-${this.store.activeStashTab}`]
          ]) {
            const cell = this._clientToGridCell(el, clientX, sampleY, false);
            if (cell) {
              foundGrid = { containerId: cid, x: cell.x, y: cell.y };
              break;
            }
          }
          let foundSlot = null;
          if (!foundGrid) {
            const slots = this.el.paperdoll.querySelectorAll(".equip-slot");
            for (const s of slots) {
              const r = s.getBoundingClientRect();
              if (clientX >= r.left && clientX <= r.right && sampleY >= r.top && sampleY <= r.bottom) {
                foundSlot = s.dataset.slotId;
                break;
              }
            }
          }
          const changed = this.hoverGridCell?.containerId !== foundGrid?.containerId || this.hoverGridCell?.x !== foundGrid?.x || this.hoverGridCell?.y !== foundGrid?.y || this.hoverEquipSlot !== foundSlot;
          this.hoverGridCell = foundGrid;
          this.hoverEquipSlot = foundSlot;
          if (changed) this.renderPreviews();
        }
        _clientToGridCell(gridEl, clientX, clientY, applyTouchOffset = false) {
          const r = gridEl.getBoundingClientRect();
          if (r.width < 10 || r.height < 10) return null;
          const py = applyTouchOffset ? clientY - 44 : clientY;
          if (clientX < r.left || clientX > r.right || py < r.top || py > r.bottom) return null;
          const cols = WORLD.backpackCols;
          const rows = WORLD.backpackRows;
          const x = Math.max(0, Math.min(cols - 1, Math.floor((clientX - r.left) / r.width * cols)));
          const y = Math.max(0, Math.min(rows - 1, Math.floor((py - r.top) / r.height * rows)));
          return { x, y };
        }
        // Center the footprint nicely under the cursor when carrying a multi-cell item
        _computeDropOrigin(containerId, cursorX, cursorY) {
          if (this.store.carry.length !== 1) return { x: cursorX, y: cursorY };
          const dims = getItemDims(this.store.carry[0].item);
          const grid = this.store.getGrid(containerId);
          const ox = cursorX - Math.floor((dims.w - 1) / 2);
          const oy = cursorY - Math.floor((dims.h - 1) / 2);
          return {
            x: Math.max(0, Math.min(grid.cols - dims.w, ox)),
            y: Math.max(0, Math.min(grid.rows - dims.h, oy))
          };
        }
        _onKbmKeyDown(e) {
          const tag = document.activeElement?.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA") {
            if (e.key === "Escape") {
              this.el.searchInput.blur();
            }
            return;
          }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
            e.preventDefault();
            if (this.store.undoLastRemoval()) this.audio.playUndo();
            return;
          }
          if ((e.key === "/" || e.key.toLowerCase() === "f" && !this.store.gamepadEmulatorEnabled) && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            this.el.searchInput.focus();
            this.el.searchInput.select();
            return;
          }
          if (this.store.gamepadEmulatorEnabled) return;
          const k = e.key.toLowerCase();
          if (k === "r") {
            e.preventDefault();
            this.store.setInputMode("kbm");
            const targetId = this.store.carry[0]?.item.id || this.store.hoverItemId || this.store.selectedItemId;
            if (this.store.rotateActiveItem(targetId)) {
              this.audio.playRotate();
              this._updateCarryGhostPosition();
              this.renderPreviews();
            }
            return;
          }
          if (k === "escape") {
            if (this.showRecoveryDrawer || this.showSocketModalFor) {
              this.showRecoveryDrawer = false;
              this.showSocketModalFor = null;
              this.renderModal();
              return;
            }
            if (this.store.carry.length > 0) {
              this.store.cancelCarry();
              this.audio.playDrop();
              return;
            }
            if (this.store.searchQuery) {
              this.el.searchInput.value = "";
              this.store.setSearchQuery("");
            }
            return;
          }
          if (["1", "2", "3", "4"].includes(k)) {
            this.store.setActiveStashTab(Number(k) - 1);
            this.audio.playTick(0.7);
            return;
          }
          if (k === "c" || k === "tab") {
            const inspect = this.store.getActiveInspectItem();
            if (inspect && inspect.slotType === "ring") {
              e.preventDefault();
              this.store.toggleRingCompareSlot();
              this.audio.playTick(1);
            }
            return;
          }
          if (k === "s") {
            e.preventDefault();
            this.runAutoSortWithAnimation("backpack");
            return;
          }
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            const targetId = this.store.carry.length > 0 ? null : this.store.hoverItemId || this.store.selectedItemId;
            if (this.store.discardOrDismantle(targetId, "discard")) {
              this.audio.playDiscard();
            }
            return;
          }
        }
        _onStoreEvent(ev) {
          if (ev.type === "prefs") {
            this.applyPreferences();
            this.renderMobileSettings();
            return;
          }
          if (ev.type === "toast") {
            this.showToast(ev.toast.message, ev.toast.tone);
            return;
          }
          if (ev.type === "hover") {
            this.renderInspector();
            this.renderMobileQuickBar();
            return;
          }
          if (ev.type === "select") {
            this.renderSelectionHighlight();
            this.renderInspector();
            this.renderMobileQuickBar();
            return;
          }
          if (ev.type === "input-mode") {
            this.el.shell.dataset.inputMode = this.store.inputMode;
            this.renderHudFooter();
            this.renderFocusAndPreview();
            return;
          }
          this.renderAll();
        }
        applyPreferences() {
          const scales = [1, 1.15, 1.3];
          const scale = scales[this.store.fontScaleStep] || 1;
          document.documentElement.style.setProperty("--font-scale", String(scale));
          this.el.shell.dataset.activeFontStep = String(this.store.fontScaleStep);
          this.el.shell.classList.toggle("cb-boost", this.store.colorblindBoost);
          this.root.querySelectorAll("button[data-font-step]").forEach((btn) => {
            btn.classList.toggle("active", Number(btn.dataset.fontStep) === this.store.fontScaleStep);
          });
          this.el.btnCbBoost.classList.toggle("active", this.store.colorblindBoost);
          this.el.btnGamepadEmu.classList.toggle("active", this.store.gamepadEmulatorEnabled);
          this.el.btnSound.classList.toggle("muted", this.store.soundMuted);
          this.el.btnSound.querySelector(".tool-label").textContent = this.store.soundMuted ? "음소거" : "소리";
        }
        renderAll() {
          this.el.shell.dataset.inputMode = this.store.inputMode;
          this.el.shell.dataset.mobileTab = this.store.mobileTab;
          this.el.btnMultiToggle.classList.toggle("active", this.store.multiGrabMode);
          this.el.btnGamepadEmu.classList.toggle("active", this.store.gamepadEmulatorEnabled);
          this.renderSearchUI();
          this.renderPaperdoll();
          this.renderCharLedger();
          this.renderGrid("backpack", this.el.itemsBackpack);
          this.renderStashTabs();
          this.el.gridStash.dataset.container = `stash-${this.store.activeStashTab}`;
          this.renderGrid(`stash-${this.store.activeStashTab}`, this.el.itemsStash);
          this.renderCarryDock();
          this.renderCarryGhost();
          this.renderInspector();
          this.renderHudFooter();
          this.renderVirtualGamepad();
          this.renderFocusAndPreview();
          this.renderMobileChrome();
          this.renderMobileQuickBar();
          this.renderModal();
        }
        renderSearchUI() {
          const parsed = this.store.parsedSearch;
          this.el.searchClear.classList.toggle("hidden", !this.store.searchQuery);
          if (parsed.empty) {
            this.el.searchChips.classList.add("hidden");
            this.el.searchPresets.classList.remove("hidden");
            return;
          }
          this.el.searchPresets.classList.add("hidden");
          this.el.searchChips.classList.remove("hidden");
          const ctx = { equipped: this.store.equipped };
          let totalMatches = 0;
          for (const it of Object.values(this.store.equipped)) {
            if (it && matchesParsedQuery(it, parsed, ctx)) totalMatches++;
          }
          for (const it of this.store.backpack) {
            if (matchesParsedQuery(it, parsed, ctx)) totalMatches++;
          }
          for (const tab of this.store.stashes) {
            for (const it of tab) {
              if (matchesParsedQuery(it, parsed, ctx)) totalMatches++;
            }
          }
          this.el.searchChips.innerHTML = parsed.chips.map((c) => `<span class="filter-chip">${esc(c)}</span>`).join("") + `<span class="filter-count ${totalMatches === 0 ? "zero" : ""}">일치 ${totalMatches}개</span>`;
        }
        renderPaperdoll() {
          const equipped = this.store.equipped;
          const parsed = this.store.parsedSearch;
          const ctx = { equipped };
          const is2H = equipped.mainHand?.handed === "2h";
          let equippedCount = 0;
          this.el.paperdoll.innerHTML = EQUIP_SLOTS.map((slot) => {
            const item = equipped[slot.id];
            if (item) equippedCount++;
            const lockedBy2H = slot.id === "offHand" && is2H && !item;
            const isSelected = item && item.id === this.store.selectedItemId;
            const isFocused = this.store.inputMode === "gamepad" && this.store.focusTarget?.container === "equipped" && this.store.focusTarget?.slot === slot.id;
            const matches = !item || parsed.empty || matchesParsedQuery(item, parsed, ctx);
            let carryHint = "";
            if (this.store.carry.length === 1) {
              const held = this.store.carry[0].item;
              if (held.kind === "gem" && item && canSocketGemInto(held, item)) {
                carryHint = "hint-socket";
              } else if (this.store.canEquipInSlot(held, slot.id)) {
                carryHint = "hint-compat";
              } else if (slot.id === "offHand" && held.handed === "2h" && item) {
                carryHint = "hint-displace";
              }
            }
            const rar = item ? RARITIES[item.rarity] : null;
            const socketDots = item && item.sockets > 0 ? this._renderSocketDots(item) : "";
            return `
        <div
          class="equip-slot ${item ? `rarity-${item.rarity}` : "is-empty"} ${lockedBy2H ? "is-2h-locked" : ""} ${isSelected ? "is-selected" : ""} ${isFocused ? "is-focused" : ""} ${!matches ? "search-dim" : !parsed.empty && item ? "search-hit" : ""} ${carryHint}"
          data-slot-id="${slot.id}"
          data-item-id="${item ? item.id : ""}"
          title="${item ? `${item.name} (${rar.name})` : slot.name}"
        >
          <span class="slot-label">${slot.short}</span>
          ${item ? `
            <span class="rarity-stamp" style="color:${rar.color}" title="${rar.name} (${rar.stampName})">${rar.stamp}<span class="cb-code">${rar.code}</span></span>
            <div class="slot-art">${renderItemSvg(item)}</div>
            ${socketDots}
            ${item.setId ? `<span class="set-pip" title="${esc(SETS[item.setId].name)}">S</span>` : ""}
            ${this._renderDismantleOverlay(item.id)}
          ` : lockedBy2H ? `
            <div class="slot-2h-ghost">
              ${renderItemSvg(equipped.mainHand)}
              <span class="slot-2h-tag">양손 점유</span>
            </div>
          ` : `
            <div class="slot-empty-icon">${renderSlotPlaceholderSvg(slot.id)}</div>
          `}
        </div>
      `;
          }).join("");
          this.el.equipBadge.textContent = `${equippedCount}/12`;
          this.el.materialsPill.innerHTML = `
      <span class="mat-chip" title="황동 파편">황동 <b>${this.store.materials.brass}</b></span>
      <span class="mat-chip" title="유약 가루">유약 <b>${this.store.materials.glaze}</b></span>
      <span class="mat-chip" title="염화 결정">결정 <b>${this.store.materials.crystal}</b></span>
    `;
        }
        renderCharLedger() {
          const st = computeCharacterStats(this.store.equipped);
          const resBar = (r, cls) => {
            const pct = Math.max(0, Math.min(100, r.effective / r.cap * 100));
            return `
        <div class="res-row ${cls} ${r.capped ? "is-capped" : ""}">
          <span class="res-name">${r.name.replace(" 저항", "")}</span>
          <div class="res-track" aria-label="${r.name} ${r.effective}% / 상한 ${r.cap}%">
            <div class="res-fill" style="width:${pct}%"></div>
            <div class="res-cap-tick" title="상한 ${r.cap}%"></div>
          </div>
          <span class="res-val">${r.effective}%${r.capped ? '<em class="cap-tag">상한</em>' : ""}</span>
        </div>
      `;
          };
          const setBadges = Object.values(st.activeSets).map((entry) => {
            const activeCount = entry.activeTierCounts.length;
            const maxNeed = entry.set.bonuses[entry.set.bonuses.length - 1].count;
            return `
        <div class="active-set-chip ${activeCount > 0 ? "is-on" : ""}" title="${esc(entry.set.bonuses.map((b) => `(${b.count}세트) ${b.label}`).join(" / "))}">
          <span class="set-glyph">◎</span>
          <span class="set-name">${esc(entry.set.short)}</span>
          <span class="set-cnt">${entry.count}/${maxNeed}</span>
        </div>
      `;
          }).join("");
          this.el.charLedger.innerHTML = `
      <div class="core-metrics">
        <div class="metric-card">
          <span class="metric-lbl">초당 피해</span>
          <strong class="metric-val">${st.dps.toLocaleString()}</strong>
          <span class="metric-sub">치확 ${st.critChance}% · ${st.aps}/s</span>
        </div>
        <div class="metric-card">
          <span class="metric-lbl">유효 생존력</span>
          <strong class="metric-val">${st.ehp.toLocaleString()}</strong>
          <span class="metric-sub">체력 ${st.maxHp} · 방어 ${st.armor}${st.blockChance ? ` · 막기 ${st.blockChance}%` : ""}</span>
        </div>
      </div>
      <div class="resist-panel">
        <div class="resist-head">
          <span>원소 저항</span>
          <span class="resist-cap-note">상한 ${st.resists.fire.cap}%</span>
        </div>
        ${resBar(st.resists.fire, "res-fire")}
        ${resBar(st.resists.cold, "res-cold")}
        ${resBar(st.resists.light, "res-light")}
      </div>
      <div class="sets-panel">
        <div class="sets-head">활성 세트 · 총 아이템 ${this.store.getAllItemsCount()}개</div>
        <div class="sets-list">${setBadges || '<span class="muted-note">장착된 세트 조각 없음</span>'}</div>
      </div>
    `;
        }
        renderGrid(containerId, itemsLayer) {
          const grid = this.store.getGrid(containerId);
          if (!grid) return;
          const parsed = this.store.parsedSearch;
          const ctx = { equipped: this.store.equipped };
          let usedCells = 0;
          itemsLayer.innerHTML = grid.items.map((item) => {
            const dims = getItemDims(item);
            usedCells += dims.w * dims.h;
            const rar = RARITIES[item.rarity];
            const isSelected = item.id === this.store.selectedItemId;
            const matches = parsed.empty || matchesParsedQuery(item, parsed, ctx);
            const socketDots = item.sockets > 0 ? this._renderSocketDots(item) : "";
            return `
        <div
          class="item-tile rarity-${item.rarity} pattern-${rar.pattern} ${item.rotated ? "is-rotated" : ""} ${isSelected ? "is-selected" : ""} ${!matches ? "search-dim" : !parsed.empty ? "search-hit" : ""}"
          data-item-id="${item.id}"
          data-container="${containerId}"
          style="--ix:${item.x};--iy:${item.y};--iw:${dims.w};--ih:${dims.h};"
          title="${esc(item.name)} (${rar.name} · ${dims.w}×${dims.h})"
        >
          <span class="rarity-stamp" style="color:${rar.color}">${rar.stamp}<span class="cb-code">${rar.code}</span></span>
          ${item.setId ? `<span class="set-pip" title="${esc(SETS[item.setId].name)}">S</span>` : ""}
          ${item.rotated ? `<span class="rot-pip" title="90° 회전됨">↻</span>` : ""}
          <div class="tile-art ${item.rotated ? "art-rotated" : ""}">${renderItemSvg(item)}</div>
          ${socketDots}
          ${this._renderDismantleOverlay(item.id)}
        </div>
      `;
          }).join("");
          if (containerId === "backpack") {
            this.el.bagBadge.textContent = `${usedCells}/${grid.cols * grid.rows}칸 · ${grid.items.length}개`;
            this.el.undoBadge.textContent = String(this.store.recoveryStack.length);
            this.root.querySelector("#btn-undo-bar").disabled = this.store.recoveryStack.length === 0;
          } else {
            const tab = STASH_TABS[this.store.activeStashTab];
            this.el.stashFoot.innerHTML = `
        <span>${tab.roman}. ${tab.name} (${tab.subtitle})</span>
        <span class="mono-num">${usedCells}/${grid.cols * grid.rows}칸 · ${grid.items.length}개 보관 중</span>
      `;
          }
        }
        _renderSocketDots(item) {
          const dots = [];
          for (let i = 0; i < (item.sockets || 0); i++) {
            const gem = item.gems?.[i];
            if (gem) {
              const fam = GEM_FAMILIES[gem.gemFamily];
              dots.push(`<span class="socket-dot filled" style="background:${fam.color};border-color:${fam.light}" title="${esc(gem.name)}"></span>`);
            } else {
              dots.push(`<span class="socket-dot empty" title="빈 소켓"></span>`);
            }
          }
          return `<div class="tile-sockets">${dots.join("")}</div>`;
        }
        _renderDismantleOverlay(itemId) {
          if (this.dismantleProgress.itemId !== itemId || this.dismantleProgress.value <= 0) return "";
          const pct = Math.round(this.dismantleProgress.value * 100);
          const dashOffset = 100 - pct;
          return `
      <div class="dismantle-ring-overlay">
        <svg viewBox="0 0 36 36" class="dismantle-ring-svg">
          <circle cx="18" cy="18" r="15" class="ring-bg"/>
          <circle cx="18" cy="18" r="15" class="ring-fg" stroke-dasharray="100" stroke-dashoffset="${dashOffset}"/>
        </svg>
        <span class="dismantle-pct">${pct}%</span>
      </div>
    `;
        }
        renderStashTabs() {
          const parsed = this.store.parsedSearch;
          const ctx = { equipped: this.store.equipped };
          this.el.stashTabs.innerHTML = STASH_TABS.map((tab) => {
            const items = this.store.stashes[tab.index];
            const matchCount = parsed.empty ? null : items.filter((it) => matchesParsedQuery(it, parsed, ctx)).length;
            const isActive = tab.index === this.store.activeStashTab;
            return `
        <button
          type="button"
          role="tab"
          aria-selected="${isActive}"
          class="stash-tab-btn ${isActive ? "active" : ""} ${matchCount > 0 ? "has-match" : ""}"
          data-stash-idx="${tab.index}"
          title="${tab.roman}. ${tab.name} (${tab.subtitle})"
        >
          <span class="tab-roman">${tab.roman}</span>
          <span class="tab-name">${tab.name}</span>
          ${matchCount !== null ? `<span class="tab-match-badge ${matchCount === 0 ? "zero" : ""}">${matchCount}</span>` : `<span class="tab-count">${items.length}</span>`}
        </button>
      `;
          }).join("");
        }
        renderCarryDock() {
          if (this.store.carry.length === 0) {
            this.el.carryDock.classList.add("hidden");
            return;
          }
          this.el.carryDock.classList.remove("hidden");
          const thumbs = this.store.carry.map((c, idx) => `
      <span class="carry-pill rarity-${c.item.rarity}" title="${esc(c.item.name)}">
        <span class="carry-pill-svg">${renderItemSvg(c.item)}</span>
        <span class="carry-pill-name">${esc(c.item.name)}</span>
        ${idx === 0 && c.item.w !== c.item.h ? `<span class="carry-dims">${getItemDims(c.item).w}×${getItemDims(c.item).h}</span>` : ""}
      </span>
    `).join("");
          this.el.carryDock.innerHTML = `
      <div class="carry-dock-head">
        <strong>운반 중 (${this.store.carry.length}개)</strong>
        <div class="carry-dock-btns">
          ${this.store.carry.length === 1 && this.store.carry[0].item.w !== this.store.carry[0].item.h ? `<button type="button" class="mini-btn" id="btn-carry-rot">회전 (R)</button>` : ""}
          <button type="button" class="mini-btn" id="btn-carry-discard">버리기</button>
          <button type="button" class="mini-btn" id="btn-carry-cancel">취소</button>
        </div>
      </div>
      <div class="carry-dock-items">${thumbs}</div>
    `;
          this.el.carryDock.querySelector("#btn-carry-rot")?.addEventListener("click", () => {
            if (this.store.rotateActiveItem()) {
              this.audio.playRotate();
              this._updateCarryGhostPosition();
              this.renderPreviews();
            }
          });
          this.el.carryDock.querySelector("#btn-carry-discard")?.addEventListener("click", () => {
            if (this.store.discardOrDismantle(null, "discard")) this.audio.playDiscard();
          });
          this.el.carryDock.querySelector("#btn-carry-cancel")?.addEventListener("click", () => {
            this.store.cancelCarry();
            this.audio.playDrop();
          });
        }
        renderCarryGhost() {
          if (this.store.carry.length === 0 || this.store.inputMode === "gamepad") {
            this.el.carryGhost.classList.add("hidden");
            return;
          }
          const primary = this.store.carry[0].item;
          const dims = getItemDims(primary);
          const rar = RARITIES[primary.rarity];
          this.el.carryGhost.classList.remove("hidden");
          this.el.carryGhost.className = `carry-ghost rarity-${primary.rarity}`;
          this.el.carryGhost.style.setProperty("--gw", String(dims.w));
          this.el.carryGhost.style.setProperty("--gh", String(dims.h));
          this.el.carryGhost.innerHTML = `
      <div class="ghost-art ${primary.rotated ? "art-rotated" : ""}">${renderItemSvg(primary)}</div>
      ${this.store.carry.length > 1 ? `<span class="ghost-stack-badge">×${this.store.carry.length}</span>` : ""}
      <span class="ghost-stamp" style="color:${rar.color}">${rar.stamp}</span>
    `;
          this._updateCarryGhostPosition(this.store.inputMode === "touch");
        }
        _updateCarryGhostPosition(isTouch = false) {
          if (this.store.carry.length === 0 || this.store.inputMode === "gamepad") {
            this.el.carryGhost.classList.add("hidden");
            return;
          }
          const yOff = isTouch ? -48 : 0;
          this.el.carryGhost.style.transform = `translate3d(${Math.round(this.pointerPos.x)}px, ${Math.round(this.pointerPos.y + yOff)}px, 0) translate(-50%, -50%)`;
        }
        renderSelectionHighlight() {
          this.root.querySelectorAll(".item-tile.is-selected, .equip-slot.is-selected").forEach((n) => n.classList.remove("is-selected"));
          if (this.store.selectedItemId) {
            this.root.querySelectorAll(`[data-item-id="${this.store.selectedItemId}"]`).forEach((n) => n.classList.add("is-selected"));
          }
        }
        // Render live Placement Preview (single, swap, socket, multi-bundle) AND Gamepad Focus Bracket!
        renderFocusAndPreview() {
          this.renderPreviews();
          const isPad = this.store.inputMode === "gamepad";
          this.el.focusBackpack.classList.add("hidden");
          this.el.focusStash.classList.add("hidden");
          this.el.paperdoll.querySelectorAll(".equip-slot.is-focused").forEach((n) => n.classList.remove("is-focused"));
          if (!isPad) return;
          const f = this.store.focusTarget;
          if (!f) return;
          if (f.container === "equipped") {
            const slotEl = this.el.paperdoll.querySelector(`[data-slot-id="${f.slot}"]`);
            slotEl?.classList.add("is-focused");
            return;
          }
          const isBag = f.container === "backpack";
          const bracket = isBag ? this.el.focusBackpack : this.el.focusStash;
          const containerId = isBag ? "backpack" : `stash-${this.store.activeStashTab}`;
          const grid = this.store.getGrid(containerId);
          let bx = f.x;
          let by = f.y;
          let bw = 1;
          let bh = 1;
          if (this.store.carry.length === 1) {
            const dims = getItemDims(this.store.carry[0].item);
            bw = dims.w;
            bh = dims.h;
            bx = Math.max(0, Math.min(grid.cols - bw, bx));
            by = Math.max(0, Math.min(grid.rows - bh, by));
          } else if (this.store.carry.length === 0) {
            const hovered = grid.items.find((it) => {
              const d = getItemDims(it);
              return f.x >= it.x && f.x < it.x + d.w && f.y >= it.y && f.y < it.y + d.h;
            });
            if (hovered) {
              const d = getItemDims(hovered);
              bx = hovered.x;
              by = hovered.y;
              bw = d.w;
              bh = d.h;
            }
          }
          bracket.classList.remove("hidden");
          bracket.style.setProperty("--ix", String(bx));
          bracket.style.setProperty("--iy", String(by));
          bracket.style.setProperty("--iw", String(bw));
          bracket.style.setProperty("--ih", String(bh));
        }
        renderPreviews() {
          this.el.previewBackpack.innerHTML = "";
          this.el.previewStash.innerHTML = "";
          this.root.querySelectorAll(".item-tile.swap-target, .item-tile.socket-target").forEach((n) => {
            n.classList.remove("swap-target", "socket-target");
          });
          this.el.paperdoll.querySelectorAll(".equip-slot.hover-drop").forEach((n) => n.classList.remove("hover-drop"));
          if (this.store.carry.length === 0) return;
          let target = null;
          if (this.store.inputMode === "gamepad") {
            const f = this.store.focusTarget;
            if (f && f.container === "equipped") {
              const slotEl = this.el.paperdoll.querySelector(`[data-slot-id="${f.slot}"]`);
              slotEl?.classList.add("hover-drop");
              return;
            }
            if (f && (f.container === "backpack" || f.container.startsWith("stash-"))) {
              const cid = f.container.startsWith("stash-") ? `stash-${this.store.activeStashTab}` : "backpack";
              target = { containerId: cid, x: f.x, y: f.y, exactOrigin: true };
            }
          } else {
            if (this.hoverEquipSlot) {
              const slotEl = this.el.paperdoll.querySelector(`[data-slot-id="${this.hoverEquipSlot}"]`);
              slotEl?.classList.add("hover-drop");
              return;
            }
            if (this.hoverGridCell) {
              target = { ...this.hoverGridCell, exactOrigin: false };
            }
          }
          if (!target) return;
          const grid = this.store.getGrid(target.containerId);
          const layer = target.containerId === "backpack" ? this.el.previewBackpack : this.el.previewStash;
          if (this.store.carry.length > 1) {
            const bundleItems = this.store.carry.map((c) => c.item);
            const plan = planBundlePlacement(grid.items, grid.cols, grid.rows, bundleItems, target.x, target.y);
            layer.innerHTML = plan.placements.map((p, i) => `
        <div class="preview-box ${plan.allFit ? "preview-valid" : "preview-invalid"}" style="--ix:${p.x};--iy:${p.y};--iw:${p.w};--ih:${p.h};">
          ${i === 0 ? `<span class="preview-badge">${plan.allFit ? `${bundleItems.length}개 일괄 놓기` : `${plan.missingCount}개 공간 부족`}</span>` : ""}
        </div>
      `).join("");
            return;
          }
          const held = this.store.carry[0].item;
          const dims = getItemDims(held);
          const origin = target.exactOrigin ? { x: Math.max(0, Math.min(grid.cols - dims.w, target.x)), y: Math.max(0, Math.min(grid.rows - dims.h, target.y)) } : this._computeDropOrigin(target.containerId, target.x, target.y);
          const evalRes = evaluateSinglePlacement(grid.items, grid.cols, grid.rows, held, origin.x, origin.y);
          const cls = evalRes.status === "place" ? "preview-valid" : evalRes.status === "swap" ? "preview-swap" : evalRes.status === "socket" ? "preview-socket" : "preview-invalid";
          const badge = evalRes.status === "swap" ? `교환: ${evalRes.targetItem.name}` : evalRes.status === "socket" ? "보석 장착" : evalRes.status === "invalid" ? "놓기 불가" : this.store.inputMode === "gamepad" ? "여기에 놓기 (A)" : "";
          if (evalRes.status === "swap" && evalRes.targetItem) {
            this.root.querySelector(`[data-item-id="${evalRes.targetItem.id}"]`)?.classList.add("swap-target");
          } else if (evalRes.status === "socket" && evalRes.targetItem) {
            this.root.querySelector(`[data-item-id="${evalRes.targetItem.id}"]`)?.classList.add("socket-target");
          }
          layer.innerHTML = `
      <div class="preview-box ${cls}" style="--ix:${origin.x};--iy:${origin.y};--iw:${dims.w};--ih:${dims.h};">
        ${this.store.inputMode === "gamepad" ? `<div class="preview-ghost-art ${held.rotated ? "art-rotated" : ""}">${renderItemSvg(held)}</div>` : ""}
        ${badge ? `<span class="preview-badge">${esc(badge)}</span>` : ""}
      </div>
    `;
        }
        // 2-Second Conclusion-First Comparison & Item Inspector Panel
        renderInspector() {
          const item = this.store.getActiveInspectItem();
          if (!item) {
            this.el.inspector.innerHTML = `
        <div class="inspector-empty">
          <div class="empty-seal">감정 대기</div>
          <p>아이템에 커서를 올리거나 선택하면<br/>현재 장착 장비와 비교한 <strong>결론</strong>을 2초 안에 알려드려요.</p>
        </div>
      `;
            return;
          }
          const cmp = compareItem(this.store.equipped, item, this.store.preferredRingSlot);
          const rar = RARITIES[item.rarity];
          const loc = this.store.findItemLocation(item.id);
          const isEquipped = loc?.container === "equipped";
          const standaloneDps = computeItemStandaloneDps(item);
          let verdictHtml = `
      <div class="verdict-banner verdict-${cmp.verdict}">
        <div class="verdict-top">
          <span class="verdict-tag"><span class="v-sym">${cmp.verdictSymbol}</span> ${cmp.verdictLabel}</span>
          ${cmp.mode === "compare" ? `<span class="verdict-target">비교: ${esc(cmp.targetSlotName)}${cmp.replacedItems.length === 2 ? " + 보조장비" : ""}</span>` : ""}
        </div>
        <p class="verdict-headline">${esc(cmp.headline)}</p>
        ${cmp.mode === "compare" ? `
          <div class="delta-chips">
            <div class="delta-chip ${cmp.dpsPct > 0.4 ? "pos" : cmp.dpsPct < -0.4 ? "neg" : "neu"}">
              <span class="dc-lbl">초당 피해</span>
              <strong class="dc-val">${cmp.dpsPct >= 0 ? "+" : ""}${cmp.dpsPct}%</strong>
            </div>
            <div class="delta-chip ${cmp.ehpPct > 0.4 ? "pos" : cmp.ehpPct < -0.4 ? "neg" : "neu"}">
              <span class="dc-lbl">생존력</span>
              <strong class="dc-val">${cmp.ehpPct >= 0 ? "+" : ""}${cmp.ehpPct}%</strong>
            </div>
            <div class="delta-chip ${this._getAlertChipTone(cmp)}">
              <span class="dc-lbl">저항·세트</span>
              <strong class="dc-val">${this._getAlertChipText(cmp)}</strong>
            </div>
          </div>
        ` : ""}
      </div>
    `;
          let ringSwitcherHtml = "";
          if (cmp.mode === "compare" && cmp.isRingPair) {
            const r1 = this.store.equipped.ring1;
            const r2 = this.store.equipped.ring2;
            const keyHint = this.store.inputMode === "gamepad" ? "LT" : "C";
            ringSwitcherHtml = `
        <div class="ring-switcher">
          <div class="rs-head">
            <span>비교 반지 칸 선택</span>
            <span class="rs-hint">단축키 ${keyHint} 전환</span>
          </div>
          <div class="rs-btns">
            <button type="button" class="rs-btn ${cmp.activeSlot === "ring1" ? "active" : ""}" data-ring-slot="ring1">
              <span>왼손 반지 ${cmp.recommendedSlot === "ring1" ? "<em>추천</em>" : ""}</span>
              <small>${esc(r1 ? r1.name : "비어 있음")} (${cmp.ringSims.ring1.dpsPct >= 0 ? "+" : ""}${cmp.ringSims.ring1.dpsPct}%)</small>
            </button>
            <button type="button" class="rs-btn ${cmp.activeSlot === "ring2" ? "active" : ""}" data-ring-slot="ring2">
              <span>오른손 반지 ${cmp.recommendedSlot === "ring2" ? "<em>추천</em>" : ""}</span>
              <small>${esc(r2 ? r2.name : "비어 있음")} (${cmp.ringSims.ring2.dpsPct >= 0 ? "+" : ""}${cmp.ringSims.ring2.dpsPct}%)</small>
            </button>
          </div>
        </div>
      `;
          }
          let alertsHtml = "";
          if (cmp.mode === "compare") {
            const alertItems = [];
            for (const sc of cmp.setChanges) {
              if (sc.type === "broken") {
                alertItems.push(`<li class="alert-row alert-danger"><b>◎ 세트 깨짐</b> ${esc(sc.fullName)} ${sc.tier}세트 해제 (${esc(sc.detail)})</li>`);
              } else {
                alertItems.push(`<li class="alert-row alert-good"><b>◎ 세트 완성</b> ${esc(sc.fullName)} ${sc.tier}세트 발동 (${esc(sc.detail)})</li>`);
              }
            }
            for (const ra of cmp.resistAlerts) {
              if (ra.type === "cap-breach") {
                alertItems.push(`<li class="alert-row alert-danger"><b>▲ 상한 이탈</b> ${esc(ra.phrase)}</li>`);
              } else if (ra.type === "cap-reach") {
                alertItems.push(`<li class="alert-row alert-good"><b>✓ 상한 도달</b> ${esc(ra.phrase)}</li>`);
              }
            }
            for (const cn of cmp.contextNotes) {
              alertItems.push(`<li class="alert-row alert-warn"><b>⇄ 양손 비교</b> ${esc(cn)}</li>`);
            }
            for (const gn of cmp.gemNotes) {
              alertItems.push(`<li class="alert-row alert-info"><b>◇ 소켓 참고</b> ${esc(gn)}</li>`);
            }
            if (alertItems.length > 0) {
              alertsHtml = `<ul class="compare-alerts">${alertItems.join("")}</ul>`;
            }
          }
          const affixLines = Object.entries(item.affixes || {}).map(([k, v]) => `<li>${esc(formatStatLine(k, v))}</li>`).join("");
          let gemEffectHtml = "";
          if (item.kind === "gem") {
            const fam = GEM_FAMILIES[item.gemFamily];
            const t = item.gemTier || 0;
            gemEffectHtml = `
        <ul class="affix-list">
          <li>무기 장착: <strong>${fam.effects.weapon.label} +${fam.effects.weapon.values[t]}</strong></li>
          <li>방어구 장착: <strong>${fam.effects.armor.label} +${fam.effects.armor.values[t]}%</strong></li>
          <li>장신구 장착: <strong>${fam.effects.jewelry.label} +${fam.effects.jewelry.values[t]}${fam.effects.jewelry.stat === "armor" ? "" : "%"}</strong></li>
        </ul>
      `;
          }
          let socketsHtml = "";
          if (item.sockets > 0) {
            const slots = [];
            for (let i = 0; i < item.sockets; i++) {
              const gem = item.gems?.[i];
              if (gem) {
                const b = getGemBonusForItem(gem, item, 1);
                slots.push(`
            <div class="socket-row filled">
              <span class="socket-mini-art">${renderItemSvg(gem)}</span>
              <span class="socket-desc"><b>${esc(gem.name)}</b> <small>${b ? formatStatLine(b.stat, b.value) : ""}</small></span>
              <button type="button" class="mini-btn" data-unsocket-host="${item.id}" data-unsocket-idx="${i}">분리</button>
            </div>
          `);
              } else {
                slots.push(`
            <div class="socket-row empty">
              <span class="socket-empty-ring">◯</span>
              <span class="socket-desc">빈 소켓</span>
              <button type="button" class="mini-btn mini-btn-primary" data-open-socket="${item.id}">보석 장착</button>
            </div>
          `);
              }
            }
            socketsHtml = `<div class="sockets-section"><div class="sub-head">소켓 (${item.gems?.length || 0}/${item.sockets})</div>${slots.join("")}</div>`;
          }
          let setSectionHtml = "";
          if (item.setId && SETS[item.setId]) {
            const sDef = SETS[item.setId];
            const st = computeCharacterStats(this.store.equipped);
            const curCount = st.activeSets[item.setId]?.count || 0;
            setSectionHtml = `
        <div class="set-info-box">
          <div class="set-info-head">◎ ${esc(sDef.name)} <span>(${curCount}조각 장착 중)</span></div>
          <ul class="set-bonus-list">
            ${sDef.bonuses.map((b) => `<li class="${curCount >= b.count ? "active" : ""}">(${b.count}세트) ${esc(b.label)}</li>`).join("")}
          </ul>
        </div>
      `;
          }
          let diffTableHtml = "";
          if (cmp.mode === "compare" && cmp.statDiffs.length > 0) {
            diffTableHtml = `
        <div class="diff-section">
          <div class="sub-head">핵심 수치 변화 (현재 → 교체 후)</div>
          <div class="diff-rows">
            ${cmp.statDiffs.map((d) => `
              <div class="diff-row">
                <span class="dr-lbl">${esc(d.label)}</span>
                <span class="dr-vals">${d.before}${d.unit} → <b>${d.after}${d.unit}</b>${esc(d.suffix)}</span>
                <span class="dr-delta ${d.diff > 0 ? "pos" : "neg"}">${d.diff > 0 ? "+" : ""}${d.diff}${d.unit}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `;
          }
          const canRot = item.w !== item.h && !isEquipped;
          const actionsHtml = `
      <div class="inspector-actions">
        ${item.kind === "equipment" ? `
          <button type="button" class="act-btn act-primary" data-act="equip" data-item-id="${item.id}">
            ${isEquipped ? "가방으로 해제" : cmp.isRingPair ? `${EQUIP_SLOT_MAP[cmp.activeSlot].short} 교체` : "장착 / 교체"}
          </button>
        ` : `
          <button type="button" class="act-btn act-primary" data-act="equip" data-item-id="${item.id}">빈 소켓에 바로 장착</button>
        `}
        <button type="button" class="act-btn" data-act="pickup" data-item-id="${item.id}">들기</button>
        ${canRot ? `<button type="button" class="act-btn" data-act="rotate" data-item-id="${item.id}">회전 (R)</button>` : ""}
        ${!isEquipped ? `<button type="button" class="act-btn" data-act="multi" data-item-id="${item.id}">다중 담기</button>` : ""}
        <button type="button" class="act-btn act-danger hold-dismantle-btn" data-act="hold-dismantle" data-item-id="${item.id}">
          길게 눌러 분해
        </button>
        <button type="button" class="act-btn" data-act="discard" data-item-id="${item.id}">버리기</button>
      </div>
    `;
          this.el.inspector.innerHTML = `
      ${verdictHtml}
      ${ringSwitcherHtml}
      ${alertsHtml}
      <div class="item-card rarity-${item.rarity}">
        <div class="item-card-head">
          <div class="item-card-art">${renderItemSvg(item)}</div>
          <div class="item-card-meta">
            <div class="ic-rarity-row">
              <span class="ic-rarity-pill" style="color:${rar.color};border-color:${rar.border};background:${rar.bg}">${rar.stamp} ${rar.name} · ${rar.materialName}</span>
              <span class="ic-size-pill">${getItemDims(item).w}×${getItemDims(item).h}</span>
              <span class="ic-lvl-pill">Lv.${item.level}</span>
            </div>
            <h3 class="ic-name">${esc(item.name)}</h3>
            <div class="ic-sub">${esc(item.subtypeLabel)}</div>
          </div>
        </div>
        <div class="ic-primary-stats">
          ${standaloneDps > 0 ? `<div class="primary-stat"><span>무기 초당 피해</span><strong>${standaloneDps}</strong> <small>(${item.baseMinDmg}–${item.baseMaxDmg}, ${item.baseAps}/s)</small></div>` : ""}
          ${item.baseArmor ? `<div class="primary-stat"><span>기본 방어도</span><strong>${item.baseArmor}</strong>${item.baseBlock ? ` <small>· 막기 ${item.baseBlock}%</small>` : ""}</div>` : ""}
        </div>
        ${affixLines ? `<ul class="affix-list">${affixLines}</ul>` : gemEffectHtml}
        ${item.uniqueNote ? `<p class="unique-note">⬢ ${esc(item.uniqueNote)}</p>` : ""}
        ${item.flavor ? `<p class="item-flavor">${esc(item.flavor)}</p>` : ""}
        ${socketsHtml}
        ${setSectionHtml}
      </div>
      ${diffTableHtml}
      ${actionsHtml}
    `;
          this.el.inspector.querySelectorAll("[data-ring-slot]").forEach((btn) => {
            btn.addEventListener("click", () => {
              this.store.setRingCompareSlot(btn.dataset.ringSlot);
              this.audio.playTick(0.9);
            });
          });
          this.el.inspector.querySelectorAll("[data-unsocket-host]").forEach((btn) => {
            btn.addEventListener("click", () => {
              if (this.store.unsocketGem(btn.dataset.unsocketHost, Number(btn.dataset.unsocketIdx))) {
                this.audio.playDrop();
              } else {
                this.audio.playInvalid();
              }
            });
          });
          this.el.inspector.querySelectorAll("[data-open-socket]").forEach((btn) => {
            btn.addEventListener("click", () => {
              this.showSocketModalFor = btn.dataset.openSocket;
              this.showRecoveryDrawer = false;
              this.renderModal();
            });
          });
          this.el.inspector.querySelectorAll("[data-act]").forEach((btn) => {
            const act = btn.dataset.act;
            const id = btn.dataset.itemId;
            if (act === "hold-dismantle") {
              btn.addEventListener("pointerdown", (e) => {
                e.preventDefault();
                this.gamepad.startDismantleHold("pointer", id);
              });
              btn.addEventListener("pointerup", () => this.gamepad.cancelDismantleHold());
              btn.addEventListener("pointerleave", () => this.gamepad.cancelDismantleHold());
              btn.addEventListener("pointercancel", () => this.gamepad.cancelDismantleHold());
              return;
            }
            btn.addEventListener("click", () => {
              if (act === "equip") {
                const explicit = cmp.isRingPair ? cmp.activeSlot : null;
                if (this.store.quickEquipOrUnequip(id, explicit)) this.audio.playEquip();
                else this.audio.playInvalid();
              } else if (act === "pickup") {
                if (this.store.pickupItem(id, false)) {
                  this.audio.playPickup(item);
                  if (this.store.mobileTab === "compare") this.store.setMobileTab("bag");
                }
              } else if (act === "rotate") {
                if (this.store.rotateActiveItem(id)) this.audio.playRotate();
              } else if (act === "multi") {
                if (this.store.pickupItem(id, true)) {
                  this.audio.playPickup(item);
                  this.store.toast(`다중 운반함: ${this.store.carry.length}개 담김`, "info");
                }
              } else if (act === "discard") {
                if (this.store.discardOrDismantle(id, "discard")) this.audio.playDiscard();
              }
            });
          });
        }
        _getAlertChipTone(cmp) {
          if (cmp.setChanges.some((s) => s.type === "broken") || cmp.resistAlerts.some((r) => r.type === "cap-breach")) return "neg";
          if (cmp.setChanges.some((s) => s.type === "activated") || cmp.resistAlerts.some((r) => r.type === "cap-reach")) return "pos";
          return "neu";
        }
        _getAlertChipText(cmp) {
          const broken = cmp.setChanges.find((s) => s.type === "broken");
          const breach = cmp.resistAlerts.find((r) => r.type === "cap-breach");
          if (broken && breach) return "세트 깨짐·상한 이탈";
          if (broken) return `${broken.setName} 깨짐`;
          if (breach) return `${breach.name.replace(" 저항", "")} 상한 이탈`;
          const gained = cmp.setChanges.find((s) => s.type === "activated");
          if (gained) return `${gained.setName} 발동!`;
          const reach = cmp.resistAlerts.find((r) => r.type === "cap-reach");
          if (reach) return `${reach.name.replace(" 저항", "")} 상한 도달`;
          return "안정 유지";
        }
        // Contextual Input-Mode Adaptive HUD Footer (morphs live on KBM <-> Gamepad <-> Touch!)
        renderHudFooter() {
          const mode = this.store.inputMode;
          const carrying = this.store.carry.length > 0;
          const inspect = this.store.getActiveInspectItem();
          const isRing = inspect?.slotType === "ring";
          const modeBadge = mode === "gamepad" ? `<span class="mode-badge mode-pad">⊞ 게임패드${this.store.gamepadEmulatorEnabled ? " (흉내내기)" : ""}</span>` : mode === "touch" ? `<span class="mode-badge mode-touch">◎ 터치 입력</span>` : `<span class="mode-badge mode-kbm">⌨ 키보드+마우스</span>`;
          let prompts = [];
          if (mode === "gamepad") {
            prompts = carrying ? [
              ["D-Pad", "위치 이동"],
              ["A", "놓기/교환"],
              ["LB/RB", "90° 회전"],
              ["B", "취소"],
              ["START", "자동정렬"]
            ] : [
              ["D-Pad", "공간 이동"],
              ["A", "집기"],
              ["Y", "다중 담기"],
              ["X 길게", "분해"],
              ["LB/RB", "창고 탭"],
              [isRing ? "LT" : "RT", isRing ? "반지 비교 전환" : "장착/해제"],
              ["START", "자동정렬"],
              ["SELECT", "복구"]
            ];
          } else if (mode === "touch") {
            prompts = carrying ? [
              ["칸 탭/드래그", "놓기·교환 (손가락 위 미리보기)"],
              ["회전 버튼", "90° 회전"],
              ["상단 탭", "창고/장비로 옮기기"]
            ] : [
              ["탭", "2초 비교 & 액션 바"],
              ["끌기", "바로 옮기기"],
              ["다중 집기", "여러 개 한꺼번에 이동"],
              ["길게 분해", "자재 회수"]
            ];
          } else {
            prompts = carrying ? [
              ["클릭", "놓기/교환/소켓"],
              ["R", "90° 회전"],
              ["Shift+클릭", "추가 다중 집기"],
              ["1–4", "창고 탭 이동"],
              ["Esc/우클릭", "취소"]
            ] : [
              ["클릭/드래그", "집기·교환"],
              ["Shift+클릭", "다중 집기"],
              ["R", "회전"],
              ["우클릭", "빠른 장착/해제"],
              ["S", "자동 정렬"],
              ["Del", "버리기"],
              ["Ctrl+Z", "복구"],
              ["G", "패드 흉내"]
            ];
          }
          this.el.hudFooter.innerHTML = `
      ${modeBadge}
      <div class="hud-prompts">
        ${prompts.map(([k, lbl]) => `<span class="hud-item"><kbd class="hud-key">${k}</kbd><span>${lbl}</span></span>`).join("")}
      </div>
    `;
        }
        // Mini Interactive Virtual Gamepad HUD for Evaluator Keyboard-Gamepad Mode
        renderVirtualGamepad() {
          if (!this.store.gamepadEmulatorEnabled) {
            this.el.vpadHud.classList.add("hidden");
            return;
          }
          this.el.vpadHud.classList.remove("hidden");
          const f = (b) => this.vpadFlashes.has(b) ? "pressed" : "";
          if (this.vpadCollapsed) {
            this.el.vpadHud.classList.add("is-collapsed");
            this.el.vpadHud.innerHTML = `
        <button type="button" class="vpad-expand-btn" id="btn-vpad-toggle">⊞ 가상 게임패드 펼치기 (WASD · Enter · J 길게)</button>
      `;
            this.el.vpadHud.querySelector("#btn-vpad-toggle").addEventListener("click", () => {
              this.vpadCollapsed = false;
              this.renderVirtualGamepad();
            });
            return;
          }
          this.el.vpadHud.classList.remove("is-collapsed");
          this.el.vpadHud.innerHTML = `
      <div class="vpad-head">
        <span>⊞ 게임패드 흉내내기 <small>(키보드 또는 클릭)</small></span>
        <div class="vpad-head-btns">
          <button type="button" class="vpad-mini" id="btn-vpad-toggle" title="접기">–</button>
          <button type="button" class="vpad-mini" id="btn-vpad-close" title="끄기 (G)">✕</button>
        </div>
      </div>
      <div class="vpad-shoulders">
        <button type="button" class="vp-sh ${f("LT")}" data-vbtn="LT">LT <small>U</small></button>
        <button type="button" class="vp-sh ${f("LB")}" data-vbtn="LB">LB <small>Q</small></button>
        <button type="button" class="vp-sh ${f("RB")}" data-vbtn="RB">RB <small>E</small></button>
        <button type="button" class="vp-sh ${f("RT")}" data-vbtn="RT">RT <small>O</small></button>
      </div>
      <div class="vpad-body">
        <div class="vpad-dpad">
          <span></span>
          <button type="button" class="vp-dir ${f("UP")}" data-vbtn="UP">▲<small>W</small></button>
          <span></span>
          <button type="button" class="vp-dir ${f("LEFT")}" data-vbtn="LEFT">◀<small>A</small></button>
          <span class="vp-center">┼</span>
          <button type="button" class="vp-dir ${f("RIGHT")}" data-vbtn="RIGHT">▶<small>D</small></button>
          <span></span>
          <button type="button" class="vp-dir ${f("DOWN")}" data-vbtn="DOWN">▼<small>S</small></button>
          <span></span>
        </div>
        <div class="vpad-mid">
          <button type="button" class="vp-sys ${f("SELECT")}" data-vbtn="SELECT">복구<small>Z</small></button>
          <button type="button" class="vp-sys ${f("START")}" data-vbtn="START">정렬<small>Tab</small></button>
        </div>
        <div class="vpad-face">
          <span></span>
          <button type="button" class="vp-face vp-y ${f("Y")}" data-vbtn="Y">Y<small>I 다중</small></button>
          <span></span>
          <button type="button" class="vp-face vp-x ${f("X")}" data-vhold="X">X<small>J 길게</small></button>
          <span></span>
          <button type="button" class="vp-face vp-b ${f("B")}" data-vbtn="B">B<small>Esc</small></button>
          <span></span>
          <button type="button" class="vp-face vp-a ${f("A")}" data-vbtn="A">A<small>Enter</small></button>
          <span></span>
        </div>
      </div>
    `;
          this.el.vpadHud.querySelector("#btn-vpad-toggle").addEventListener("click", () => {
            this.vpadCollapsed = true;
            this.renderVirtualGamepad();
          });
          this.el.vpadHud.querySelector("#btn-vpad-close").addEventListener("click", () => {
            this.store.setGamepadEmulator(false);
          });
          this.el.vpadHud.querySelectorAll("[data-vbtn]").forEach((btn) => {
            btn.addEventListener("click", () => this.gamepad.pressButton(btn.dataset.vbtn));
          });
          const xBtn = this.el.vpadHud.querySelector('[data-vhold="X"]');
          if (xBtn) {
            xBtn.addEventListener("pointerdown", (e) => {
              e.preventDefault();
              this.gamepad.startDismantleHold("pointer");
            });
            xBtn.addEventListener("pointerup", () => this.gamepad.cancelDismantleHold());
            xBtn.addEventListener("pointerleave", () => this.gamepad.cancelDismantleHold());
            xBtn.addEventListener("pointercancel", () => this.gamepad.cancelDismantleHold());
          }
        }
        _flashVpadButton(btn, on) {
          if (on) this.vpadFlashes.add(btn);
          else this.vpadFlashes.delete(btn);
          const el = this.el.vpadHud.querySelector(`[data-vbtn="${btn}"], [data-vhold="${btn}"]`);
          if (el) el.classList.toggle("pressed", on);
        }
        _handleDismantleProgress(itemId, progress) {
          this.dismantleProgress = { itemId: progress > 0 ? itemId : null, value: progress };
          this.root.querySelectorAll(".dismantle-ring-overlay").forEach((el) => el.remove());
          if (progress > 0 && itemId) {
            const host = this.root.querySelector(`[data-item-id="${itemId}"]`);
            if (host) {
              host.insertAdjacentHTML("beforeend", this._renderDismantleOverlay(itemId));
            }
          }
        }
        // Mobile Chrome & Quick Bottom Action Sheet
        renderMobileChrome() {
          const st = computeCharacterStats(this.store.equipped);
          this.el.mobileStatRibbon.innerHTML = `
      <span>초피 <b>${st.dps.toLocaleString()}</b></span>
      <span>생존 <b>${st.ehp.toLocaleString()}</b></span>
      <span class="${st.resists.fire.capped ? "cap-ok" : ""}">화 <b>${st.resists.fire.effective}%</b></span>
      <span class="${st.resists.cold.capped ? "cap-ok" : ""}">냉 <b>${st.resists.cold.effective}%</b></span>
      <span class="${st.resists.light.capped ? "cap-ok" : ""}">번 <b>${st.resists.light.effective}%</b></span>
    `;
          this.el.mobileNav.querySelectorAll("[data-mtab]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.mtab === this.store.mobileTab);
          });
        }
        renderMobileQuickBar() {
          const item = this.store.getActiveInspectItem();
          if (!item || this.store.mobileTab === "compare") {
            this.el.mobileQuickBar.innerHTML = "";
            this.el.mobileQuickBar.classList.add("empty");
            return;
          }
          this.el.mobileQuickBar.classList.remove("empty");
          const cmp = compareItem(this.store.equipped, item, this.store.preferredRingSlot);
          const loc = this.store.findItemLocation(item.id);
          const isEquipped = loc?.container === "equipped";
          this.el.mobileQuickBar.innerHTML = `
      <div class="mqb-verdict verdict-${cmp.verdict}">
        <span class="mqb-sym">${cmp.verdictSymbol}</span>
        <span class="mqb-text"><b>${esc(item.name)}</b> — ${esc(cmp.headline)}</span>
        <button type="button" class="mqb-detail-btn" id="mqb-open-cmp">상세</button>
      </div>
      <div class="mqb-actions">
        <button type="button" class="mqb-btn mqb-primary" data-mact="equip">${isEquipped ? "해제" : "장착"}</button>
        <button type="button" class="mqb-btn" data-mact="pickup">${this.store.carry.length > 0 ? "취소" : "들기"}</button>
        ${item.w !== item.h && !isEquipped ? `<button type="button" class="mqb-btn" data-mact="rotate">회전</button>` : ""}
        ${!isEquipped ? `<button type="button" class="mqb-btn" data-mact="multi">다중</button>` : ""}
        <button type="button" class="mqb-btn mqb-danger" data-mact="hold-dismantle">길게 분해</button>
      </div>
    `;
          this.el.mobileQuickBar.querySelector("#mqb-open-cmp")?.addEventListener("click", () => {
            this.store.setMobileTab("compare");
          });
          this.el.mobileQuickBar.querySelectorAll("[data-mact]").forEach((btn) => {
            const act = btn.dataset.mact;
            if (act === "hold-dismantle") {
              btn.addEventListener("pointerdown", (e) => {
                e.preventDefault();
                this.gamepad.startDismantleHold("pointer", item.id);
              });
              btn.addEventListener("pointerup", () => this.gamepad.cancelDismantleHold());
              btn.addEventListener("pointercancel", () => this.gamepad.cancelDismantleHold());
              return;
            }
            btn.addEventListener("click", () => {
              if (act === "equip") {
                if (this.store.quickEquipOrUnequip(item.id, cmp.isRingPair ? cmp.activeSlot : null)) this.audio.playEquip();
                else this.audio.playInvalid();
              } else if (act === "pickup") {
                if (this.store.carry.length > 0) {
                  this.store.cancelCarry();
                  this.audio.playDrop();
                } else if (this.store.pickupItem(item.id, false)) this.audio.playPickup(item);
              } else if (act === "rotate") {
                if (this.store.rotateActiveItem(item.id)) this.audio.playRotate();
              } else if (act === "multi") {
                if (this.store.pickupItem(item.id, true)) this.audio.playPickup(item);
              }
            });
          });
        }
        renderMobileSettings() {
          if (!this.showMobileSettings) {
            this.el.mobileSettingsDrawer.classList.add("hidden");
            return;
          }
          this.el.mobileSettingsDrawer.classList.remove("hidden");
          this.el.mobileSettingsDrawer.innerHTML = `
      <div class="msd-row">
        <span>글자 크기</span>
        <div class="seg-group">
          <button type="button" class="seg-btn ${this.store.fontScaleStep === 0 ? "active" : ""}" data-font-step="0">보통</button>
          <button type="button" class="seg-btn ${this.store.fontScaleStep === 1 ? "active" : ""}" data-font-step="1">크게</button>
          <button type="button" class="seg-btn ${this.store.fontScaleStep === 2 ? "active" : ""}" data-font-step="2">아주 크게</button>
        </div>
      </div>
      <div class="msd-row">
        <button type="button" class="tool-btn ${this.store.colorblindBoost ? "active" : ""}" id="msd-cb">◎ 등급표식 강조</button>
        <button type="button" class="tool-btn ${this.store.gamepadEmulatorEnabled ? "active" : ""}" id="msd-pad">⊞ 패드 흉내</button>
        <button type="button" class="tool-btn" id="msd-sound">${this.store.soundMuted ? "🔇 음소거" : "♪ 소리 켜짐"}</button>
        <button type="button" class="tool-btn tool-btn-accent" id="msd-demo">▶ 시연</button>
      </div>
    `;
          this.el.mobileSettingsDrawer.querySelector("#msd-cb").addEventListener("click", () => this.store.toggleColorblindBoost());
          this.el.mobileSettingsDrawer.querySelector("#msd-pad").addEventListener("click", () => {
            this.store.setGamepadEmulator(!this.store.gamepadEmulatorEnabled);
            this.showMobileSettings = false;
            this.renderMobileSettings();
          });
          this.el.mobileSettingsDrawer.querySelector("#msd-sound").addEventListener("click", () => {
            this.store.toggleSoundMuted();
            this.audio.setMuted(this.store.soundMuted);
          });
          this.el.mobileSettingsDrawer.querySelector("#msd-demo").addEventListener("click", () => {
            this.showMobileSettings = false;
            this.renderMobileSettings();
            this.onRequestDemo?.();
          });
        }
        // Recovery Drawer & Socket Picker Modal
        renderModal() {
          if (!this.showRecoveryDrawer && !this.showSocketModalFor) {
            this.el.modalBackdrop.classList.add("hidden");
            return;
          }
          this.el.modalBackdrop.classList.remove("hidden");
          if (this.showRecoveryDrawer) {
            const list = this.store.recoveryStack;
            this.el.modalSheet.innerHTML = `
        <div class="modal-head">
          <h3>복구함 · 최근 버림/분해 기록 (${list.length})</h3>
          <button type="button" class="mini-btn" id="btn-modal-close">닫기</button>
        </div>
        <div class="modal-body">
          ${list.length === 0 ? '<p class="muted-note">최근 버리거나 분해한 아이템이 없어요.</p>' : list.map((r) => `
            <div class="rec-row">
              <span class="rec-art">${renderItemSvg(r.item)}</span>
              <div class="rec-info">
                <strong>${esc(r.item.name)}</strong>
                <small>${r.mode === "dismantle" ? "분해됨" : "버려짐"} · ${RARITIES[r.item.rarity].name}</small>
              </div>
              <button type="button" class="mini-btn mini-btn-primary" data-restore-id="${r.id}">복구</button>
            </div>
          `).join("")}
        </div>
      `;
            this.el.modalSheet.querySelector("#btn-modal-close").addEventListener("click", () => {
              this.showRecoveryDrawer = false;
              this.renderModal();
            });
            this.el.modalSheet.querySelectorAll("[data-restore-id]").forEach((btn) => {
              btn.addEventListener("click", () => {
                if (this.store.undoLastRemoval(btn.dataset.restoreId)) this.audio.playUndo();
              });
            });
            return;
          }
          if (this.showSocketModalFor) {
            const hostLoc = this.store.findItemLocation(this.showSocketModalFor);
            if (!hostLoc) {
              this.showSocketModalFor = null;
              this.renderModal();
              return;
            }
            const host = hostLoc.item;
            const availableGems = [
              ...this.store.backpack.filter((i) => i.kind === "gem").map((g) => ({ gem: g, where: "가방" })),
              ...this.store.stashes.flatMap(
                (tab, ti) => tab.filter((i) => i.kind === "gem").map((g) => ({ gem: g, where: `창고 ${STASH_TABS[ti].roman}` }))
              )
            ];
            this.el.modalSheet.innerHTML = `
        <div class="modal-head">
          <h3>[${esc(host.name)}] 보석 장착</h3>
          <button type="button" class="mini-btn" id="btn-modal-close">닫기</button>
        </div>
        <div class="modal-body">
          ${availableGems.length === 0 ? '<p class="muted-note">가방이나 창고에 장착 가능한 보석이 없어요.</p>' : availableGems.slice(0, 24).map(({ gem, where }) => {
              const b = getGemBonusForItem(gem, host, 1);
              return `
              <div class="rec-row">
                <span class="rec-art">${renderItemSvg(gem)}</span>
                <div class="rec-info">
                  <strong>${esc(gem.name)}</strong>
                  <small>${where} · 장착 시 ${b ? esc(formatStatLine(b.stat, b.value)) : ""}</small>
                </div>
                <button type="button" class="mini-btn mini-btn-primary" data-pick-gem="${gem.id}">박기</button>
              </div>
            `;
            }).join("")}
        </div>
      `;
            this.el.modalSheet.querySelector("#btn-modal-close").addEventListener("click", () => {
              this.showSocketModalFor = null;
              this.renderModal();
            });
            this.el.modalSheet.querySelectorAll("[data-pick-gem]").forEach((btn) => {
              btn.addEventListener("click", () => {
                if (this.store.socketGemById(btn.dataset.pickGem, host.id)) {
                  this.audio.playSocket();
                  this.showSocketModalFor = null;
                  this.renderModal();
                }
              });
            });
          }
        }
        // FLIP Animated Auto-Sort with Visible Drafting Trajectory Trails!
        runAutoSortWithAnimation(containerId) {
          const itemsLayer = containerId === "backpack" ? this.el.itemsBackpack : this.el.itemsStash;
          const trailSvg = containerId === "backpack" ? this.el.trailBackpack : this.el.trailStash;
          const gridRect = itemsLayer.getBoundingClientRect();
          const beforeRects = /* @__PURE__ */ new Map();
          itemsLayer.querySelectorAll(".item-tile").forEach((el) => {
            beforeRects.set(el.dataset.itemId, el.getBoundingClientRect());
          });
          const result = this.store.autoSort(containerId);
          if (!result || result.movedCount === 0) {
            this.audio.playTick(0.4);
            return result;
          }
          this.audio.playSortCascade(result.movedCount);
          const trails = [];
          let moveIndex = 0;
          itemsLayer.querySelectorAll(".item-tile").forEach((el) => {
            const id = el.dataset.itemId;
            const before = beforeRects.get(id);
            if (!before) return;
            const after = el.getBoundingClientRect();
            const dx = before.left - after.left;
            const dy = before.top - after.top;
            if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
            const delay = Math.min(260, moveIndex * 18);
            moveIndex++;
            const x1 = before.left + before.width / 2 - gridRect.left;
            const y1 = before.top + before.height / 2 - gridRect.top;
            const x2 = after.left + after.width / 2 - gridRect.left;
            const y2 = after.top + after.height / 2 - gridRect.top;
            trails.push(`
        <g class="sort-trail-group" style="animation-delay:${delay}ms">
          <circle cx="${x1}" cy="${y1}" r="3.5" fill="#B8731A" opacity="0.65"/>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1B6B63" stroke-width="2" stroke-dasharray="4 4" opacity="0.72"/>
          <circle cx="${x2}" cy="${y2}" r="4" fill="#1B6B63"/>
        </g>
      `);
            el.style.transition = "none";
            el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.04)`;
            el.style.zIndex = "25";
            el.classList.add("is-sorting");
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                el.style.transition = `transform 420ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, box-shadow 420ms ease ${delay}ms`;
                el.style.transform = "translate3d(0, 0, 0) scale(1)";
                setTimeout(() => {
                  el.style.transition = "";
                  el.style.transform = "";
                  el.style.zIndex = "";
                  el.classList.remove("is-sorting");
                }, 470 + delay);
              });
            });
          });
          if (trails.length > 0) {
            trailSvg.setAttribute("viewBox", `0 0 ${Math.max(1, gridRect.width)} ${Math.max(1, gridRect.height)}`);
            trailSvg.innerHTML = trails.join("");
            setTimeout(() => {
              trailSvg.innerHTML = "";
            }, 950);
          }
          return result;
        }
        _getContainerRects() {
          return {
            equipped: this.el.paperdoll.getBoundingClientRect(),
            backpack: this.el.gridBackpack.getBoundingClientRect(),
            stash: this.el.gridStash.getBoundingClientRect()
          };
        }
        _getFocusedCellRect() {
          const f = this.store.focusTarget;
          if (!f) return null;
          if (f.container === "equipped") {
            return this.el.paperdoll.querySelector(`[data-slot-id="${f.slot}"]`)?.getBoundingClientRect() || null;
          }
          const gridEl = f.container === "backpack" ? this.el.gridBackpack : this.el.gridStash;
          const cell = gridEl.querySelector(`.grid-cell[data-x="${f.x}"][data-y="${f.y}"]`);
          return cell?.getBoundingClientRect() || null;
        }
        showToast(message, tone = "info") {
          this.el.toastRegion.innerHTML = `<div class="toast toast-${tone}">${esc(message)}</div>`;
          clearTimeout(this.toastTimer);
          this.toastTimer = setTimeout(() => {
            this.el.toastRegion.innerHTML = "";
          }, 3400);
        }
      };
    }
  });

  // out/src/demo/choreographer.js
  var DemoChoreographer;
  var init_choreographer = __esm({
    "out/src/demo/choreographer.js"() {
      init_grid();
      init_world();
      DemoChoreographer = class {
        constructor(app) {
          this.app = app;
          this.store = app.store;
          this.running = false;
          this.paused = false;
          this.runToken = 0;
          this.currentStep = 0;
          this.totalSteps = 7;
          this.bannerEl = app.root.querySelector("#demo-banner");
          this.cursorEl = app.root.querySelector("#demo-cursor");
          this.keycapEl = app.root.querySelector("#demo-keycap");
        }
        async _wait(ms, token) {
          const start = performance.now();
          let elapsed = 0;
          while (elapsed < ms) {
            if (!this.running || token !== this.runToken) throw new Error("DEMO_ABORT");
            await new Promise((r) => setTimeout(r, 40));
            if (!this.paused) {
              elapsed = performance.now() - start;
            } else {
              return new Promise((resolve, reject) => {
                const check = () => {
                  if (!this.running || token !== this.runToken) return reject(new Error("DEMO_ABORT"));
                  if (!this.paused) return this._wait(ms - elapsed, token).then(resolve, reject);
                  setTimeout(check, 80);
                };
                setTimeout(check, 80);
              });
            }
          }
        }
        _showBanner(stepNum, caption, done = false) {
          this.currentStep = stepNum;
          this.bannerEl.classList.remove("hidden");
          this.bannerEl.innerHTML = `
      <span class="demo-step-pill">${done ? "시연 완료" : `시연 ${stepNum}/${this.totalSteps}`}</span>
      <span class="demo-caption">${caption}</span>
      <div class="demo-ctrls">
        ${done ? `<button type="button" class="demo-btn" id="demo-restart">다시 보기</button>` : `<button type="button" class="demo-btn" id="demo-pause">${this.paused ? "재개" : "일시정지"}</button>`}
        <button type="button" class="demo-btn" id="demo-stop">직접 조작</button>
      </div>
    `;
          this.bannerEl.querySelector("#demo-pause")?.addEventListener("click", () => {
            this.paused = !this.paused;
            this._showBanner(stepNum, caption, false);
          });
          this.bannerEl.querySelector("#demo-restart")?.addEventListener("click", () => this.start());
          this.bannerEl.querySelector("#demo-stop")?.addEventListener("click", () => this.stop());
        }
        _setCursorVisible(vis) {
          this.cursorEl.classList.toggle("hidden", !vis);
        }
        _showKeycap(text) {
          if (!text) {
            this.keycapEl.classList.add("hidden");
            this.keycapEl.textContent = "";
          } else {
            this.keycapEl.textContent = text;
            this.keycapEl.classList.remove("hidden");
          }
        }
        async _moveCursorTo(x, y, token, waitMs = 460) {
          this._setCursorVisible(true);
          this.cursorEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
          this.app.pointerPos = { x, y };
          if (this.store.carry.length > 0) {
            this.app._updateCarryGhostPosition(false);
            this.app._updateHoverTargetFromPointer(x, y, false);
          }
          await this._wait(waitMs, token);
        }
        async _moveCursorToEl(el, token, waitMs = 480) {
          if (!el) return;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          await this._moveCursorTo(r.left + r.width / 2, r.top + r.height / 2, token, waitMs);
        }
        async _pulseClick(token) {
          this.cursorEl.classList.add("clicking");
          await this._wait(140, token);
          this.cursorEl.classList.remove("clicking");
          await this._wait(120, token);
        }
        _cellCenter(containerId, x, y) {
          const gridEl = containerId === "backpack" ? this.app.el.gridBackpack : this.app.el.gridStash;
          const cell = gridEl.querySelector(`.grid-cell[data-x="${x}"][data-y="${y}"]`);
          if (!cell) return null;
          const r = cell.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
        async start() {
          this.stop(true);
          this.running = true;
          this.paused = false;
          const token = ++this.runToken;
          this.store.cancelCarry();
          this.store.setGamepadEmulator(false);
          this.store.setInputMode("kbm");
          this.store.setSearchQuery("");
          this.app.el.searchInput.value = "";
          this.store.setMobileTab("bag");
          try {
            await this._wait(450, token);
            this._showBanner(1, "집기 & 놓일 자리 미리보기 — 아이템을 들어 빈칸에 미리 대봅니다");
            const sword = this.store.backpack.find((i) => i.templateKey === "sword1h") || this.store.backpack[0];
            if (sword) {
              const swordEl = this.app.root.querySelector(`[data-item-id="${sword.id}"]`);
              await this._moveCursorToEl(swordEl, token, 520);
              await this._pulseClick(token);
              this.store.pickupItem(sword.id, false);
              this.app.audio.playPickup(sword);
              const fit1 = findFirstFit(this.store.backpack, WORLD.backpackCols, WORLD.backpackRows, sword, false);
              if (fit1) {
                const pt = this._cellCenter("backpack", fit1.x, Math.min(WORLD.backpackRows - 1, fit1.y + 1));
                if (pt) await this._moveCursorTo(pt.x, pt.y, token, 620);
              }
              this._showBanner(2, "R 키로 90° 회전 — 1×3 무기를 3×1 가로로 돌려 배치합니다");
              this._showKeycap("R 회전");
              await this._wait(350, token);
              this.store.rotateActiveItem();
              this.app.audio.playRotate();
              this.app._updateCarryGhostPosition(false);
              this.app.renderPreviews();
              await this._wait(680, token);
              this._showKeycap("");
              const rotFit = findFirstFit(this.store.backpack, WORLD.backpackCols, WORLD.backpackRows, sword, false);
              if (rotFit) {
                const dropPt = this._cellCenter("backpack", rotFit.x + 1, rotFit.y);
                if (dropPt) await this._moveCursorTo(dropPt.x, dropPt.y, token, 540);
                await this._pulseClick(token);
                this.store.dropOnGrid("backpack", rotFit.x, rotFit.y);
                this.app.audio.playDrop(sword);
              } else {
                this.store.cancelCarry();
              }
              await this._wait(520, token);
            }
            this._showBanner(3, "겹쳐 교환 — 다른 아이템 위에 놓으면 즉시 자리를 맞바꿉니다");
            const gemA = this.store.backpack.find((i) => i.kind === "gem");
            const ringB = this.store.backpack.find((i) => i.templateKey === "ring" && i.id !== gemA?.id);
            if (gemA && ringB) {
              const gemEl = this.app.root.querySelector(`[data-item-id="${gemA.id}"]`);
              await this._moveCursorToEl(gemEl, token, 460);
              await this._pulseClick(token);
              this.store.pickupItem(gemA.id, false);
              this.app.audio.playPickup(gemA);
              const targetX = ringB.x;
              const targetY = ringB.y;
              const targetPt = this._cellCenter("backpack", targetX, targetY);
              if (targetPt) await this._moveCursorTo(targetPt.x, targetPt.y, token, 620);
              this._showKeycap("클릭 교환");
              await this._wait(420, token);
              await this._pulseClick(token);
              this._showKeycap("");
              this.store.dropOnGrid("backpack", targetX, targetY);
              this.app.audio.playSwap();
              await this._wait(540, token);
              if (this.store.carry.length > 0) {
                const held = this.store.carry[0].item;
                const fitR = findFirstFit(this.store.backpack, WORLD.backpackCols, WORLD.backpackRows, held, false);
                if (fitR) {
                  const pt = this._cellCenter("backpack", fitR.x, fitR.y);
                  if (pt) await this._moveCursorTo(pt.x, pt.y, token, 480);
                  await this._pulseClick(token);
                  this.store.dropOnGrid("backpack", fitR.x, fitR.y);
                  this.app.audio.playDrop(held);
                } else {
                  this.store.cancelCarry();
                }
              }
              await this._wait(420, token);
            }
            this._showBanner(4, "2초 결론 비교 — 양손 대검 vs 한손+방패(세트 깨짐) & 반지 좌/우 비교");
            const twoHander = this.store.backpack.find((i) => i.handed === "2h");
            if (twoHander) {
              const el2h = this.app.root.querySelector(`[data-item-id="${twoHander.id}"]`);
              await this._moveCursorToEl(el2h, token, 520);
              this.store.selectItem(twoHander.id);
              this.store.setHoverItem(twoHander.id);
              await this._wait(1400, token);
            }
            const tradeoffRing = this.store.backpack.find((i) => i.templateKey === "ring");
            if (tradeoffRing) {
              const elRing = this.app.root.querySelector(`[data-item-id="${tradeoffRing.id}"]`);
              await this._moveCursorToEl(elRing, token, 460);
              this.store.selectItem(tradeoffRing.id);
              this.store.setHoverItem(tradeoffRing.id);
              await this._wait(900, token);
              this._showKeycap("C 반지 비교 전환");
              this.store.toggleRingCompareSlot();
              this.app.audio.playTick(1.1);
              await this._wait(1e3, token);
              this._showKeycap("");
            }
            this._showBanner(4, '자연어 검색 — "화염 저항 20 이상 반지"로 가방·창고 전체 필터링');
            await this._moveCursorToEl(this.app.el.searchInput, token, 460);
            const q = "화염 저항 20 이상 반지";
            this.app.el.searchInput.value = q;
            this.store.setSearchQuery(q);
            await this._wait(1350, token);
            this.app.el.searchInput.value = "";
            this.store.setSearchQuery("");
            await this._wait(350, token);
            this._showBanner(5, "다중 집기 — Shift+클릭으로 여러 개를 한꺼번에 집어 옮깁니다");
            const multiTargets = this.store.backpack.filter((i) => i.w === 1 && i.h === 1).slice(0, 2);
            if (multiTargets.length >= 2) {
              this._showKeycap("Shift+클릭");
              for (const mt of multiTargets) {
                const mtEl = this.app.root.querySelector(`[data-item-id="${mt.id}"]`);
                await this._moveCursorToEl(mtEl, token, 420);
                await this._pulseClick(token);
                this.store.pickupItem(mt.id, true);
                this.app.audio.playPickup(mt);
                await this._wait(260, token);
              }
              this._showKeycap("");
              const dstPt = this._cellCenter("backpack", 8, 4);
              if (dstPt) await this._moveCursorTo(dstPt.x, dstPt.y, token, 580);
              await this._pulseClick(token);
              const dropRes = this.store.dropOnGrid("backpack", 8, 4);
              if (!dropRes.ok) this.store.cancelCarry();
              else this.app.audio.playDrop();
              await this._wait(480, token);
            }
            this._showBanner(6, "자동 정렬 — 빈칸을 최소화하고 궤적으로 이동 경로를 보여줍니다");
            const sortBtn = this.app.root.querySelector("#btn-sort-bag");
            await this._moveCursorToEl(sortBtn, token, 520);
            await this._pulseClick(token);
            this.app.runAutoSortWithAnimation("backpack");
            await this._wait(1350, token);
            this._showBanner(7, "게임패드 전환 — 하단 안내가 즉시 바뀌고 눈에 보이는 배치대로 이동합니다");
            this._setCursorVisible(false);
            this.store.setGamepadEmulator(true);
            this.store.focusTarget = { container: "backpack", x: 0, y: 0 };
            this.app.gamepad.syncSelectionToFocus();
            await this._wait(680, token);
            const padSteps = ["LEFT", "UP", "RIGHT", "RIGHT", "DOWN", "DOWN"];
            for (const dir of padSteps) {
              this.app.gamepad.pressButton(dir);
              await this._wait(380, token);
            }
            this.app.gamepad.pressButton("RB");
            await this._wait(420, token);
            this.app.gamepad.pressButton("LB");
            await this._wait(360, token);
            this._showBanner(7, "게임패드 길게 눌러 분해(X) → 복구(SELECT) 시연");
            const dismantleCand = this.store.backpack[this.store.backpack.length - 1];
            if (dismantleCand) {
              this.store.focusTarget = { container: "backpack", x: dismantleCand.x, y: dismantleCand.y };
              this.app.gamepad.syncSelectionToFocus();
              await this._wait(380, token);
              this.app.gamepad.startDismantleHold("demo", dismantleCand.id);
              await this._wait(920, token);
              await this._wait(580, token);
              this.app.gamepad.pressButton("SELECT");
              await this._wait(620, token);
            }
            this._showBanner(7, "모든 기능 시연이 끝났습니다. 지금 바로 직접 조작해 보세요!", true);
            this.running = false;
          } catch (err) {
            if (err?.message !== "DEMO_ABORT") {
              console.error("Demo error:", err);
            }
            this._setCursorVisible(false);
            this._showKeycap("");
          }
        }
        stop(silent = false) {
          this.running = false;
          this.paused = false;
          this.runToken++;
          this.app.gamepad.cancelDismantleHold();
          this._setCursorVisible(false);
          this._showKeycap("");
          if (!silent) {
            this.bannerEl.classList.add("hidden");
          }
        }
      };
    }
  });

  // out/src/main.js
  var require_main = __commonJS({
    "out/src/main.js"() {
      init_store();
      init_synth();
      init_app();
      init_choreographer();
      function bootstrap() {
        const root = document.getElementById("app");
        if (!root) return;
        const store = new InventoryStore();
        const audio = new SaltworkAudio();
        const app = new SaltworkApp(root, store, audio);
        const demo = new DemoChoreographer(app);
        app.onRequestDemo = () => demo.start();
        app.el.btnDemo?.addEventListener("click", () => {
          if (demo.running) demo.stop();
          else demo.start();
        });
        window.__saltwork = { store, audio, app, demo };
        const params = new URLSearchParams(window.location.search);
        if (params.get("demo") === "1") {
          setTimeout(() => demo.start(), 350);
        }
      }
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bootstrap);
      } else {
        bootstrap();
      }
    }
  });
  require_main();
})();
