// Auto-generated from out/src/*.js via scripts/build.mjs for zero-CORS file:// execution.
(function () {
  "use strict";
  const __mods = Object.create(null);

  // --- Module: rng.js ---
  __mods["rng.js"] = (function () {
    // Deterministic, seedable PRNG (Mulberry32) with safe fallback seed generation.

    function createSeed() {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        return arr[0] >>> 0;
      }
      return ((Date.now() ^ (Math.random() * 0x100000000)) >>> 0);
    }

    function createRng(seed = createSeed()) {
      let state = (seed >>> 0) || 0x9e3779b9;
      const rng = function nextFloat() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      rng.seed = seed >>> 0;
      rng.getState = () => state >>> 0;
      return rng;
    }

    return {
    createSeed,
    createRng
    };
  })();

  // --- Module: characters.js ---
  __mods["characters.js"] = (function () {
    // Complete 12-character roster for NOCTURNE CARILLON (천문 종루: 성명 공명).
    // Every character is engineered for unmistakable silhouette readability and procedural code rendering.

    const CHARACTERS = Object.freeze([
      // ===================== 5-STAR (3) =====================
      Object.freeze({
        id: 'solaris',
        name: '솔라리스',
        nameEn: 'SOLARIS',
        title: '백야의 일식 대사제',
        rarity: 5,
        order: 1,
        aspect: '일식 · 백열',
        quote: '“빛이 가려질 때 비로소 별의 뼈대가 드러난다.”',
        silhouetteTag: '거대 일식 후광 · 6개의 방사형 광창 · 태양을 받든 부유 자세',
        cutsceneDurationMs: 8600,
        palette: Object.freeze({
          primary: '#fbbf24',
          secondary: '#fffbeb',
          dark: '#140c08',
          accent: '#ea580c',
          glow: 'rgba(251, 191, 36, 0.72)'
        })
      }),
      Object.freeze({
        id: 'nereid',
        name: '네레이드',
        nameEn: 'NEREID',
        title: '심해 성좌의 선율사',
        rarity: 5,
        order: 2,
        aspect: '심해 · 조류',
        quote: '“가라앉은 별들은 모두 물결 아래에서 노래하지.”',
        silhouetteTag: 'S자 부유 실루엣 · 대형 초승달 하프 · 8자형 비단 베일',
        cutsceneDurationMs: 8600,
        palette: Object.freeze({
          primary: '#22d3ee',
          secondary: '#e0f2fe',
          dark: '#031224',
          accent: '#2dd4bf',
          glow: 'rgba(34, 211, 238, 0.72)'
        })
      }),
      Object.freeze({
        id: 'vesper',
        name: '베스퍼',
        nameEn: 'VESPER',
        title: '붉은 시계탑의 참수기사',
        rarity: 5,
        order: 3,
        aspect: '시각 · 참격',
        quote: '“멈춘 자정의 바늘이 네 운명을 둘로 가를 것이다.”',
        silhouetteTag: '낮은 돌진 자세 · 거대 시곗바늘 대검 · 찢긴 망토와 외뿔 투구',
        cutsceneDurationMs: 8800,
        palette: Object.freeze({
          primary: '#ef4444',
          secondary: '#fafafa',
          dark: '#16090c',
          accent: '#fb7185',
          glow: 'rgba(239, 68, 68, 0.75)'
        })
      }),

      // ===================== 4-STAR (4) =====================
      Object.freeze({
        id: 'myrrh',
        name: '미르',
        nameEn: 'MYRRH',
        title: '자수정의 모래시계 점성술사',
        rarity: 4,
        order: 4,
        aspect: '성좌 · 모래',
        quote: '“모래가 떨어지기 전에 별자리의 틈을 읽어야 해요.”',
        silhouetteTag: '거대한 기울어진 마녀 챙모자 · 옆에 떠 있는 대형 수정 모래시계',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#a855f7',
          secondary: '#f3e8ff',
          dark: '#160b29',
          accent: '#e2b874',
          glow: 'rgba(168, 85, 247, 0.65)'
        })
      }),
      Object.freeze({
        id: 'chiron',
        name: '카이론',
        nameEn: 'CHIRON',
        title: '성곽의 거대 방패수',
        rarity: 4,
        order: 5,
        aspect: '성벽 · 수호',
        quote: '“종루가 무너지기 전엔 내 방패가 먼저 부서질 뿐이다.”',
        silhouetteTag: '육각형 거대 성벽 방패 · 가시 돋친 중갑 견갑 · 직립 장창',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#818cf8',
          secondary: '#e2e8f0',
          dark: '#0f1329',
          accent: '#6366f1',
          glow: 'rgba(129, 140, 248, 0.65)'
        })
      }),
      Object.freeze({
        id: 'sylvia',
        name: '실비아',
        nameEn: 'SYLVIA',
        title: '밤올빼미의 사냥꾼',
        rarity: 4,
        order: 6,
        aspect: '월광 · 추적',
        quote: '“날갯짓 소리 없는 화살만이 어둠을 꿰뚫어.”',
        silhouetteTag: '길게 휘어진 초승달 장궁 · 어깨 위 날개 편 뿔올빼미 · 긴 스카프',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#c084fc',
          secondary: '#ecfdf5',
          dark: '#140c24',
          accent: '#10b981',
          glow: 'rgba(192, 132, 252, 0.65)'
        })
      }),
      Object.freeze({
        id: 'orpheo',
        name: '오르페오',
        nameEn: 'ORPHEO',
        title: '인형극장의 태엽 악사',
        rarity: 4,
        order: 7,
        aspect: '태엽 · 꼭두각시',
        quote: '“자, 태엽이 감겼으니 마지막 막을 올려 볼까요.”',
        silhouetteTag: '높은 실크햇 · 등 뒤 거대 황동 태엽 열쇠 · 매달린 인형 십자봉',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#e879f9',
          secondary: '#fef3c7',
          dark: '#1d0d2b',
          accent: '#f59e0b',
          glow: 'rgba(232, 121, 249, 0.65)'
        })
      }),

      // ===================== 3-STAR (5) =====================
      Object.freeze({
        id: 'rowan',
        name: '로완',
        nameEn: 'ROWAN',
        title: '종루의 등불지기',
        rarity: 3,
        order: 8,
        aspect: '등화 · 순찰',
        quote: '“안개가 짙은 밤일수록 종루의 등불은 꺼지면 안 되지.”',
        silhouetteTag: '종 모양 후드 우비 · 앞으로 뻗은 갈고리 지팡이와 매달린 등불',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#60a5fa',
          secondary: '#e2e8f0',
          dark: '#0f172a',
          accent: '#f59e0b',
          glow: 'rgba(96, 165, 250, 0.55)'
        })
      }),
      Object.freeze({
        id: 'tessa',
        name: '테사',
        nameEn: 'TESSA',
        title: '쌍단검의 지붕 곡예사',
        rarity: 3,
        order: 9,
        aspect: '질풍 · 기습',
        quote: '“첨탑 위에서 내려다보면 길은 다 이어져 있거든!”',
        silhouetteTag: '공중 도약 자세 · 솟구친 양갈래 머리 · 좌우로 펼친 쌍곡단검',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#38bdf8',
          secondary: '#e0f2fe',
          dark: '#0c1829',
          accent: '#7dd3fc',
          glow: 'rgba(56, 189, 248, 0.55)'
        })
      }),
      Object.freeze({
        id: 'bram',
        name: '브람',
        nameEn: 'BRAM',
        title: '청동 망치의 대장장이',
        rarity: 3,
        order: 10,
        aspect: '화덕 · 주조',
        quote: '“맑게 울리는 종은 언제나 뜨거운 망치질에서 태어나지.”',
        silhouetteTag: '다부진 광폭 자세 · 어깨에 걸친 거대 원통형 대장간 망치 · 네모 수염',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#7dd3fc',
          secondary: '#fed7aa',
          dark: '#171316',
          accent: '#fb923c',
          glow: 'rgba(125, 211, 252, 0.55)'
        })
      }),
      Object.freeze({
        id: 'iris',
        name: '이리스',
        nameEn: 'IRIS',
        title: '도서관의 부유 서기',
        rarity: 3,
        order: 11,
        aspect: '기록 · 성문',
        quote: '“울림이 멎기 전에 성명 기록부에 적어 두겠습니다.”',
        silhouetteTag: '단정한 사서 로브 · 펼친 대서적 · 어깨 위 날개처럼 떠 있는 책 2권',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#5eead4',
          secondary: '#fef3c7',
          dark: '#0b1e24',
          accent: '#93c5fd',
          glow: 'rgba(94, 234, 212, 0.55)'
        })
      }),
      Object.freeze({
        id: 'garen',
        name: '가렌',
        nameEn: 'GAREN',
        title: '초소의 창기병',
        rarity: 3,
        order: 12,
        aspect: '규율 · 성창',
        quote: '“종루 입구는 이상 무. 공명 의식을 시작하십시오.”',
        silhouetteTag: '곧은 수직 자세 · 높게 솟은 깃발 달린 장창 · 깃털 장식 투구',
        cutsceneDurationMs: 0,
        palette: Object.freeze({
          primary: '#93c5fd',
          secondary: '#f1f5f9',
          dark: '#0d152b',
          accent: '#60a5fa',
          glow: 'rgba(147, 197, 253, 0.55)'
        })
      })
    ]);

    const CHARACTERS_BY_ID = Object.freeze(
      Object.fromEntries(CHARACTERS.map((c) => [c.id, c]))
    );

    const POOL_BY_RARITY = Object.freeze({
      5: Object.freeze(CHARACTERS.filter((c) => c.rarity === 5)),
      4: Object.freeze(CHARACTERS.filter((c) => c.rarity === 4)),
      3: Object.freeze(CHARACTERS.filter((c) => c.rarity === 3))
    });

    function getCharacterById(id) {
      return CHARACTERS_BY_ID[id] || CHARACTERS[0];
    }

    return {
    getCharacterById,
    CHARACTERS,
    CHARACTERS_BY_ID,
    POOL_BY_RARITY
    };
  })();

  // --- Module: gacha.js ---
  __mods["gacha.js"] = (function () {
    // Pure gacha probability engine, batch outcome commitment, and exact Markov chain analyzer.
    // Rules:
    // - 5★ base rate: 0.6% (0.006); starting at 74th pull without 5★, +6%p (+0.06) per pull; 90th pull guaranteed (100%).
    // - 4★ base rate: 5.1% (0.051); if 4★ or higher hasn't dropped for 9 consecutive pulls, 10th pull guarantees 4★ or higher.
    // - Getting a 5★ resets the 5★ pity counter (and also satisfies "4★ or higher", resetting the 4★+ streak).
    // - Fakeout (4★ disguise flipping to 5★) occurs deterministically on a subset (~35%) of 5★ draws.

    const { POOL_BY_RARITY, getCharacterById } = __mods["characters.js"];

    const BASE_RATE_5 = 0.006;
    const SOFT_PITY_START_5 = 74; // 1-indexed pull count
    const SOFT_PITY_STEP_5 = 0.06;
    const HARD_PITY_5 = 90;

    const BASE_RATE_4 = 0.051;
    const HARD_PITY_4 = 10;

    const FAKEOUT_RATE_ON_5 = 0.35;

    function createInitialGachaState() {
      return Object.freeze({
        pity5: 0,      // consecutive pulls without 5★ (0..89)
        pity4: 0,      // consecutive pulls without 4★+ (0..9)
        totalPulls: 0
      });
    }

    /**
     * Probability of drawing a 5★ on the `pullIndex5`-th pull since last 5★ (1..90).
     */
    function getFiveStarRate(pullIndex5) {
      if (pullIndex5 >= HARD_PITY_5) return 1.0;
      if (pullIndex5 < SOFT_PITY_START_5) return BASE_RATE_5;
      return Math.min(1.0, BASE_RATE_5 + SOFT_PITY_STEP_5 * (pullIndex5 - (SOFT_PITY_START_5 - 1)));
    }

    /**
     * Probability of drawing a 4★ (disjoint from 5★) given 1-indexed counters (pullIndex5, pullIndex4).
     */
    function getFourStarRate(pullIndex5, pullIndex4) {
      const p5 = getFiveStarRate(pullIndex5);
      const remaining = Math.max(0, 1.0 - p5);
      if (pullIndex4 >= HARD_PITY_4) {
        return remaining; // guarantees 4★ or higher
      }
      return Math.min(BASE_RATE_4, remaining);
    }

    /**
     * Pure single-pull roll function. Used directly by both gameplay AND `?verify=1` 1,000,000 simulation.
     */
    function drawSingle(state, rng, force = null) {
      const pullIndex5 = state.pity5 + 1;
      const pullIndex4 = state.pity4 + 1;

      let rarity;
      let isFakeout = false;
      let forcedCharId = null;

      if (force && typeof force.rarity === 'number') {
        rarity = force.rarity;
        isFakeout = rarity === 5 ? Boolean(force.isFakeout) : false;
        forcedCharId = force.characterId || null;
      } else {
        const p5 = getFiveStarRate(pullIndex5);
        const p4 = getFourStarRate(pullIndex5, pullIndex4);
        const u = rng();

        if (u < p5) {
          rarity = 5;
          isFakeout = rng() < FAKEOUT_RATE_ON_5;
        } else if (u < p5 + p4) {
          rarity = 4;
        } else {
          rarity = 3;
        }
      }

      // Pick character uniformly from rarity pool unless explicitly specified
      let character;
      if (forcedCharId) {
        character = getCharacterById(forcedCharId);
      } else {
        const pool = POOL_BY_RARITY[rarity];
        const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
        character = pool[idx];
      }

      const nextPity5 = rarity === 5 ? 0 : state.pity5 + 1;
      const nextPity4 = rarity >= 4 ? 0 : state.pity4 + 1;

      const nextState = Object.freeze({
        pity5: nextPity5,
        pity4: nextPity4,
        totalPulls: state.totalPulls + 1
      });

      const item = Object.freeze({
        characterId: character.id,
        rarity,
        isFakeout,
        pity5AtPull: pullIndex5,
        pity4AtPull: pullIndex4,
        pullNumber: nextState.totalPulls
      });

      return { nextState, item };
    }

    /**
     * Atomically resolves a 1-pull or 10-pull batch at the exact moment a summon starts.
     * The returned SummonOutcome is completely frozen and immutable.
     *
     * forceMode options:
     * - null / undefined: normal RNG draw
     * - { type: 'single', rarity: 3|4|5, isFakeout?: boolean, characterId?: string }
     * - { type: 'ten_final_5', characterId?: string, isFakeout?: boolean }
     */
    function commitSummonBatch(stateBefore, count, rng, ownedSet, forceMode = null) {
      let cursor = stateBefore;
      const items = [];

      if (forceMode && forceMode.type === 'ten_final_5') {
        // 10-pull where slots 1..9 are realistic 3★/4★ mix (at least one 4★ for tempo contrast, no 5★ before slot 10)
        // and slot 10 is a guaranteed 5★ triggering the special 10th-slot finale!
        const scriptedRarities = [3, 3, 4, 3, 3, 3, 4, 3, 3, 5];
        for (let i = 0; i < 10; i++) {
          const r = scriptedRarities[i];
          const f = i === 9
            ? {
                rarity: 5,
                isFakeout: Boolean(forceMode.isFakeout),
                characterId: forceMode.characterId || null
              }
            : { rarity: r, isFakeout: false };
          const res = drawSingle(cursor, rng, f);
          cursor = res.nextState;
          items.push(res.item);
        }
      } else {
        for (let i = 0; i < count; i++) {
          const f = forceMode && forceMode.type === 'single' && i === 0
            ? {
                rarity: forceMode.rarity,
                isFakeout: Boolean(forceMode.isFakeout),
                characterId: forceMode.characterId || null
              }
            : null;
          const res = drawSingle(cursor, rng, f);
          cursor = res.nextState;
          items.push(res.item);
        }
      }

      let highestRarity = 3;
      for (let i = 0; i < items.length; i++) {
        if (items[i].rarity > highestRarity) highestRarity = items[i].rarity;
      }

      const hasTenthFiveStarFinale = items.length === 10 && items[9].rarity === 5;
      const onlyTenthIsFiveStar = hasTenthFiveStarFinale && items.slice(0, 9).every((it) => it.rarity < 5);

      // Determine what the initial Altar Bell ritual previews:
      // - Single pull: reflects the pull's rarity, or 4★ disguise if isFakeout is true!
      // - 10-pull:
      //   - If ONLY the 10th slot is 5★ and it is a dramatic finale, signal 4★ on initial bell if fakeout,
      //     or signal subtle 5★ anticipation (or 4★ disguise so 10th chime hits even harder when fakeout).
      //     Specifically: for `ten_final_5` or natural 10th-only 5★, preview 4★ on initial strike if fakeout,
      //     otherwise preview 5★ unless onlyTenthIsFiveStar has fakeout; wait—making onlyTenthIsFiveStar
      //     with `bellPreviewRarity = 4` when `items[9].isFakeout` and `5` otherwise keeps the tell rules 100% consistent!
      let bellPreviewRarity = highestRarity;
      let bellIsFakeout = false;

      if (items.length === 1) {
        bellIsFakeout = items[0].rarity === 5 && items[0].isFakeout;
        bellPreviewRarity = bellIsFakeout ? 4 : items[0].rarity;
      } else {
        // 10-pull: if there is a 5★ and ALL 5★ pulls in the batch are fakeouts (or the sole 10th-slot 5★ is fakeout),
        // disguise the opening bell as 4★ so the 10th-slot convergence / fakeout twist stays hidden!
        const fiveStars = items.filter((it) => it.rarity === 5);
        if (fiveStars.length > 0 && fiveStars.every((it) => it.isFakeout)) {
          bellPreviewRarity = 4;
          bellIsFakeout = false; // Twist happens during the 10-chime cascade on that slot!
        } else if (onlyTenthIsFiveStar && items[9].isFakeout) {
          bellPreviewRarity = 4;
          bellIsFakeout = false;
        } else {
          bellPreviewRarity = highestRarity;
          bellIsFakeout = false;
        }
      }

      // Track which items are newly discovered relative to ownedSet BEFORE this summon
      const seen = new Set(ownedSet || []);
      const newFlags = items.map((it) => {
        if (!seen.has(it.characterId)) {
          seen.add(it.characterId);
          return true;
        }
        return false;
      });

      const annotatedItems = Object.freeze(
        items.map((it, idx) =>
          Object.freeze({
            ...it,
            slotIndex: idx,
            isNew: newFlags[idx]
          })
        )
      );

      return Object.freeze({
        id: `summon_${cursor.totalPulls}_${items.length}`,
        count: items.length,
        items: annotatedItems,
        highestRarity,
        hasTenthFiveStarFinale,
        bellPreviewRarity,
        bellIsFakeout,
        stateBefore: Object.freeze({ ...stateBefore }),
        stateAfter: cursor,
        ownedAfter: Object.freeze(Array.from(seen))
      });
    }

    /**
     * Computes exact theoretical stationary rates via Markov chain analysis:
     * 1) 90-state exact Markov chain for 5★ (verified both via closed-form renewal AND matrix power iteration).
     * 2) 900-state joint Markov chain (pity5 in 0..89, pity4 in 0..9) for exact 5★, 4★, and 3★ rates.
     */
    function computeMarkovTheoretical() {
      // --- 1. Exact 90-state 5★ Markov chain ---
      // Closed-form renewal calculation: E[L] = sum_{k=0..89} prod_{j=1..k}(1 - p5(j))
      let survival = 1.0;
      let expectedPulls5 = 0.0;
      const closedDist5 = new Float64Array(HARD_PITY_5);
      for (let s = 0; s < HARD_PITY_5; s++) {
        closedDist5[s] = survival;
        expectedPulls5 += survival;
        survival *= 1.0 - getFiveStarRate(s + 1);
      }
      const exactRate5Closed = 1.0 / expectedPulls5;
      for (let s = 0; s < HARD_PITY_5; s++) {
        closedDist5[s] *= exactRate5Closed;
      }

      // Lazy power iteration (0.5 * pi + 0.5 * pi*T) from uniform start eliminates near-periodic
      // oscillations while preserving the exact stationary distribution pi * T = pi.
      let pi5 = new Float64Array(HARD_PITY_5);
      pi5.fill(1.0 / HARD_PITY_5);
      let next5 = new Float64Array(HARD_PITY_5);
      for (let iter = 0; iter < 8000; iter++) {
        next5.fill(0);
        for (let s = 0; s < HARD_PITY_5; s++) {
          const prob = pi5[s];
          if (prob === 0) continue;
          const p5 = getFiveStarRate(s + 1);
          next5[s] += 0.5 * prob;
          next5[0] += 0.5 * prob * p5;
          if (s + 1 < HARD_PITY_5) {
            next5[s + 1] += 0.5 * prob * (1.0 - p5);
          }
        }
        let diff = 0;
        for (let s = 0; s < HARD_PITY_5; s++) {
          diff += Math.abs(next5[s] - pi5[s]);
        }
        const tmp = pi5;
        pi5 = next5;
        next5 = tmp;
        if (diff < 1e-15) break;
      }
      let rate5Matrix = 0;
      for (let s = 0; s < HARD_PITY_5; s++) {
        rate5Matrix += pi5[s] * getFiveStarRate(s + 1);
      }

      // --- 2. Exact 900-state Joint (pity5, pity4) Markov chain ---
      const N = HARD_PITY_5 * HARD_PITY_4;
      let piJoint = new Float64Array(N);
      piJoint.fill(1.0 / N);
      let nextJoint = new Float64Array(N);

      for (let iter = 0; iter < 8000; iter++) {
        nextJoint.fill(0);
        for (let s5 = 0; s5 < HARD_PITY_5; s5++) {
          const p5 = getFiveStarRate(s5 + 1);
          const baseIdx = s5 * HARD_PITY_4;
          for (let s4 = 0; s4 < HARD_PITY_4; s4++) {
            const prob = piJoint[baseIdx + s4];
            if (prob === 0) continue;
            const p4 = getFourStarRate(s5 + 1, s4 + 1);
            const p3 = Math.max(0, 1.0 - p5 - p4);

            nextJoint[baseIdx + s4] += 0.5 * prob;
            // 5★ -> (0, 0)
            nextJoint[0] += 0.5 * prob * p5;
            // 4★ -> (s5 + 1, 0)
            if (p4 > 0 && s5 + 1 < HARD_PITY_5) {
              nextJoint[(s5 + 1) * HARD_PITY_4] += 0.5 * prob * p4;
            }
            // 3★ -> (s5 + 1, s4 + 1)
            if (p3 > 0 && s5 + 1 < HARD_PITY_5 && s4 + 1 < HARD_PITY_4) {
              nextJoint[(s5 + 1) * HARD_PITY_4 + (s4 + 1)] += 0.5 * prob * p3;
            }
          }
        }
        let diff = 0;
        for (let i = 0; i < N; i++) {
          diff += Math.abs(nextJoint[i] - piJoint[i]);
        }
        const tmp = piJoint;
        piJoint = nextJoint;
        nextJoint = tmp;
        if (diff < 1e-15) break;
      }

      let rate5Joint = 0;
      let rate4Joint = 0;
      let rate3Joint = 0;
      for (let s5 = 0; s5 < HARD_PITY_5; s5++) {
        const p5 = getFiveStarRate(s5 + 1);
        const baseIdx = s5 * HARD_PITY_4;
        for (let s4 = 0; s4 < HARD_PITY_4; s4++) {
          const prob = piJoint[baseIdx + s4];
          const p4 = getFourStarRate(s5 + 1, s4 + 1);
          const p3 = Math.max(0, 1.0 - p5 - p4);
          rate5Joint += prob * p5;
          rate4Joint += prob * p4;
          rate3Joint += prob * p3;
        }
      }

      return Object.freeze({
        expectedPulls5,
        rate5: exactRate5Closed,
        rate5Matrix,
        rate5Joint,
        rate4: rate4Joint,
        rate3: rate3Joint,
        matrixDelta: Math.abs(exactRate5Closed - rate5Matrix)
      });
    }

    return {
    createInitialGachaState,
    getFiveStarRate,
    getFourStarRate,
    drawSingle,
    commitSummonBatch,
    computeMarkovTheoretical,
    BASE_RATE_5,
    SOFT_PITY_START_5,
    SOFT_PITY_STEP_5,
    HARD_PITY_5,
    BASE_RATE_4,
    HARD_PITY_4,
    FAKEOUT_RATE_ON_5
    };
  })();

  // --- Module: ritualStateMachine.js ---
  __mods["ritualStateMachine.js"] = (function () {
    // Pure, deterministic playback state machine for the Nocturne Carillon Summon Ritual.
    // ZERO DOM dependencies, ZERO setTimeouts: advances strictly via advance(dtMs) and explicit user inputs.
    // Guarantees identical final outcome regardless of skip timing, playback speed (1x/2x), or tab backgrounding.

    const { getCharacterById } = __mods["characters.js"];

    const PHASE = Object.freeze({
      IDLE: 'IDLE',
      AWAIT_PULL: 'AWAIT_PULL',
      STRIKE_SWING: 'STRIKE_SWING',
      RESONANCE_BUILD: 'RESONANCE_BUILD',
      AWAIT_CLEAVE: 'AWAIT_CLEAVE',
      FAKEOUT_TWIST: 'FAKEOUT_TWIST',
      SHATTER_BURST: 'SHATTER_BURST',
      TEN_CASCADE: 'TEN_CASCADE',
      TEN_FINAL_CONVERGENCE: 'TEN_FINAL_CONVERGENCE',
      CINEMATIC_5STAR: 'CINEMATIC_5STAR',
      RESULT: 'RESULT'
    });

    const TIMINGS = Object.freeze({
      STRIKE_SWING_MS: 440,
      STRIKE_IMPACT_MS: 280,
      RESONANCE_BUILD_MS: 1180,
      FAKEOUT_TWIST_MS: 1950,
      FAKEOUT_FREEZE_START_MS: 680,
      FAKEOUT_SHATTER_MS: 960,
      SHATTER_BURST_MS: 640,
      TEN_SLOT_3_MS: 430,
      TEN_SLOT_4_MS: 1380,
      TEN_SLOT_5_PRE_MS: 520,
      TEN_SLOT_5_FAKE_PRE_MS: 1280,
      TEN_FINAL_CONVERGE_MS: 2150,
      DEMO_PULL_WAIT_MS: 920,
      DEMO_PULL_DRAG_MS: 880,
      DEMO_CLEAVE_WAIT_MS: 640,
      DEMO_CLEAVE_SWIPE_MS: 420,
      DEMO_FINAL_WAIT_MS: 650
    });

    const MAX_SUBSTEP_MS = 50;

    class RitualStateMachine {
      constructor() {
        this.phase = PHASE.IDLE;
        this.outcome = null;
        this.speed = 1; // 1 or 2
        this.autoGuide = false; // true in ?demo=1

        this.phaseElapsedMs = 0;
        this.ritualElapsedMs = 0;

        // Interactive tactile state
        this.pullProgress = 0;       // 0..1 downward drag tension
        this.isDraggingPull = false;
        this.quickPullActive = false;
        this.quickPullElapsedMs = 0;

        this.cleaveProgress = 0;     // 0..1 slash progress across glowing crack
        this.strikeImpactEmitted = false;
        this.fakeoutFreezeEmitted = false;
        this.fakeoutFlipEmitted = false;

        // 10-pull cascade tracking
        this.cascadeIndex = -1;      // 0..9
        this.cascadeSlotElapsedMs = 0;
        this.cascadeSubPhase = 'PLAY'; // 'PLAY' | 'FAKE_PRE' | 'WAIT_FINAL_TAP'
        this.revealedSlots = [];     // array of slot indices already docked
        this.activeCutsceneItem = null;
        this.cutsceneDurationMs = 0;
        this.cutsceneElapsedMs = 0;
        this.returnToCascadeAfterCutscene = false;

        // Demo ghost-hand coordinates (normalized 0..1 in stage space)
        this.demoHand = { active: false, x: 0.5, y: 0.72, pressing: false };

        // Outbound one-shot event queue for audio/FX hooks
        this._events = [];
      }

      _emit(type, payload = {}) {
        this._events.push({ type, ...payload });
      }

      drainEvents() {
        if (this._events.length === 0) return [];
        const out = this._events;
        this._events = [];
        return out;
      }

      setSpeed(speed) {
        this.speed = speed === 2 ? 2 : 1;
      }

      startRitual(outcome, options = {}) {
        if (!outcome || !Array.isArray(outcome.items) || outcome.items.length === 0) {
          throw new Error('Cannot start ritual without a committed SummonOutcome');
        }
        this.outcome = outcome;
        this.autoGuide = Boolean(options.autoGuide);

        this.phase = PHASE.AWAIT_PULL;
        this.phaseElapsedMs = 0;
        this.ritualElapsedMs = 0;

        this.pullProgress = 0;
        this.isDraggingPull = false;
        this.quickPullActive = false;
        this.quickPullElapsedMs = 0;
        this.cleaveProgress = 0;
        this.strikeImpactEmitted = false;
        this.fakeoutFreezeEmitted = false;
        this.fakeoutFlipEmitted = false;

        this.cascadeIndex = -1;
        this.cascadeSlotElapsedMs = 0;
        this.cascadeSubPhase = 'PLAY';
        this.revealedSlots = [];
        this.activeCutsceneItem = null;
        this.cutsceneDurationMs = 0;
        this.cutsceneElapsedMs = 0;
        this.returnToCascadeAfterCutscene = false;
        this.demoHand = { active: this.autoGuide, x: 0.5, y: 0.72, pressing: false };

        this._emit('RITUAL_START', {
          rarity: outcome.bellPreviewRarity,
          isFakeout: outcome.bellIsFakeout,
          count: outcome.count
        });

        if (options.startDirectlyInCutscene && outcome.items[0].rarity === 5) {
          this._enterCutscene(outcome.items[0], false);
        }
      }

      resetToIdle() {
        this.phase = PHASE.IDLE;
        this.outcome = null;
        this.phaseElapsedMs = 0;
        this.ritualElapsedMs = 0;
        this.pullProgress = 0;
        this.isDraggingPull = false;
        this.quickPullActive = false;
        this.cleaveProgress = 0;
        this.cascadeIndex = -1;
        this.revealedSlots = [];
        this.activeCutsceneItem = null;
        this.demoHand = { active: false, x: 0.5, y: 0.72, pressing: false };
        this._emit('RETURN_IDLE');
      }

      // --- Interactive Tactile Inputs ---

      beginPull() {
        if (this.phase !== PHASE.AWAIT_PULL) return;
        this.isDraggingPull = true;
        this.quickPullActive = false;
        this._emit('PULL_GRAB', {
          rarity: this.outcome.bellPreviewRarity,
          isFakeout: this.outcome.bellIsFakeout
        });
      }

      updatePull(progress) {
        if (this.phase !== PHASE.AWAIT_PULL) return;
        const clamped = Math.max(0, Math.min(1, progress));
        this.pullProgress = clamped;
        this._emit('PULL_TENSION', {
          progress: clamped,
          rarity: this.outcome.bellPreviewRarity
        });
      }

      releasePull() {
        if (this.phase !== PHASE.AWAIT_PULL) return;
        this.isDraggingPull = false;
        if (this.pullProgress >= 0.42) {
          this._triggerStrike();
        } else {
          // Snap smoothly back if barely tugged — unless quick tap was intended
          this.pullProgress = 0;
          this._emit('PULL_CANCEL');
        }
      }

      /**
       * Accessible one-tap alternative on the striker ring: smoothly draws and releases the pendulum.
       */
      triggerQuickPull() {
        if (this.phase !== PHASE.AWAIT_PULL || this.quickPullActive) return;
        this.quickPullActive = true;
        this.quickPullElapsedMs = 0;
        this._emit('PULL_GRAB', {
          rarity: this.outcome.bellPreviewRarity,
          isFakeout: this.outcome.bellIsFakeout
        });
      }

      /**
       * User swipes or taps across the ringing bell's glowing fracture seal.
       */
      updateCleave(progress) {
        if (this.phase !== PHASE.AWAIT_CLEAVE && this.phase !== PHASE.RESONANCE_BUILD) return;
        if (this.phase === PHASE.RESONANCE_BUILD && this.phaseElapsedMs < 550) return;
        this.cleaveProgress = Math.max(this.cleaveProgress, Math.min(1, progress));
        if (this.cleaveProgress >= 0.55) {
          this._completeCleave();
        }
      }

      triggerCleave() {
        if (this.phase === PHASE.AWAIT_CLEAVE) {
          this.cleaveProgress = 1;
          this._completeCleave();
        } else if (this.phase === PHASE.RESONANCE_BUILD && this.phaseElapsedMs >= 550) {
          this.cleaveProgress = 1;
          this._completeCleave();
        } else if (this.phase === PHASE.TEN_FINAL_CONVERGENCE && this.phaseElapsedMs >= 900) {
          this._triggerTenthFinaleLaunch();
        } else if (this.phase === PHASE.TEN_CASCADE) {
          // Allow brisk tap-to-advance on 4★ pause slot during 10-pull
          const item = this.outcome.items[this.cascadeIndex];
          if (item && item.rarity === 4 && this.cascadeSlotElapsedMs >= 420) {
            this._finishCurrentCascadeSlot();
          }
        }
      }

      /**
       * Skips from ANY point in the ritual directly to the final settled RESULT state.
       * Outcome, pity counters, and new-character flags remain 100% invariant.
       */
      skip() {
        if (!this.outcome || this.phase === PHASE.IDLE || this.phase === PHASE.RESULT) return;
        this.phase = PHASE.RESULT;
        this.phaseElapsedMs = 0;
        this.activeCutsceneItem = null;
        this.returnToCascadeAfterCutscene = false;
        this.isDraggingPull = false;
        this.quickPullActive = false;
        this.demoHand.active = false;
        this.revealedSlots = this.outcome.items.map((_, idx) => idx);
        this._emit('SKIP_TO_RESULT', { highestRarity: this.outcome.highestRarity });
      }

      // --- Internal Transitions ---

      _triggerStrike() {
        this.phase = PHASE.STRIKE_SWING;
        this.phaseElapsedMs = 0;
        this.quickPullActive = false;
        this.strikeImpactEmitted = false;
        this.demoHand.pressing = false;
        this._emit('STRIKE_RELEASE', {
          rarity: this.outcome.bellPreviewRarity,
          pullProgress: this.pullProgress
        });
      }

      _completeCleave() {
        this._emit('BELL_CLEAVE', {
          rarity: this.outcome.bellPreviewRarity,
          isFakeout: this.outcome.bellIsFakeout
        });
        if (this.outcome.count === 1 && this.outcome.bellIsFakeout) {
          this.phase = PHASE.FAKEOUT_TWIST;
          this.phaseElapsedMs = 0;
          this.fakeoutFreezeEmitted = false;
          this.fakeoutFlipEmitted = false;
        } else {
          this.phase = PHASE.SHATTER_BURST;
          this.phaseElapsedMs = 0;
          this._emit('SHATTER_BURST', { rarity: this.outcome.bellPreviewRarity });
        }
      }

      _enterCutscene(item, returnToCascade) {
        const ch = getCharacterById(item.characterId);
        this.phase = PHASE.CINEMATIC_5STAR;
        this.phaseElapsedMs = 0;
        this.activeCutsceneItem = item;
        this.cutsceneDurationMs = ch.cutsceneDurationMs || 8600;
        this.cutsceneElapsedMs = 0;
        this.returnToCascadeAfterCutscene = Boolean(returnToCascade);
        this.demoHand.active = false;
        this._emit('CINEMATIC_START', { characterId: item.characterId, durationMs: this.cutsceneDurationMs });
      }

      _startTenCascade() {
        this.phase = PHASE.TEN_CASCADE;
        this.phaseElapsedMs = 0;
        this.cascadeIndex = -1;
        this.revealedSlots = [];
        this._advanceToNextCascadeSlot();
      }

      _advanceToNextCascadeSlot() {
        this.cascadeIndex += 1;
        if (this.cascadeIndex >= this.outcome.items.length) {
          this._enterResult();
          return;
        }
        this.cascadeSlotElapsedMs = 0;
        const item = this.outcome.items[this.cascadeIndex];

        // Special 10th-slot 5★ Finale!
        if (this.cascadeIndex === 9 && item.rarity === 5) {
          this.phase = PHASE.TEN_FINAL_CONVERGENCE;
          this.phaseElapsedMs = 0;
          this.cascadeSubPhase = 'WAIT_FINAL_TAP';
          this._emit('TEN_FINAL_CONVERGENCE_START', { characterId: item.characterId });
          return;
        }

        if (item.rarity === 5 && item.isFakeout) {
          this.cascadeSubPhase = 'FAKE_PRE';
          this._emit('TEN_SLOT_CHIME', {
            slotIndex: this.cascadeIndex,
            rarity: 4, // disguised first!
            isFakeoutPre: true,
            characterId: item.characterId
          });
        } else {
          this.cascadeSubPhase = 'PLAY';
          this._emit('TEN_SLOT_CHIME', {
            slotIndex: this.cascadeIndex,
            rarity: item.rarity,
            isFakeoutPre: false,
            characterId: item.characterId
          });
        }
      }

      _triggerTenthFinaleLaunch() {
        const item = this.outcome.items[9];
        this._emit('TEN_FINAL_SHATTER', { characterId: item.characterId });
        this._enterCutscene(item, true);
      }

      _finishCurrentCascadeSlot() {
        if (!this.revealedSlots.includes(this.cascadeIndex)) {
          this.revealedSlots.push(this.cascadeIndex);
        }
        this._advanceToNextCascadeSlot();
      }

      _enterResult() {
        this.phase = PHASE.RESULT;
        this.phaseElapsedMs = 0;
        this.activeCutsceneItem = null;
        this.returnToCascadeAfterCutscene = false;
        this.demoHand.active = false;
        this.revealedSlots = this.outcome.items.map((_, idx) => idx);
        this._emit('RESULT_READY', {
          count: this.outcome.count,
          highestRarity: this.outcome.highestRarity
        });
      }

      // --- Deterministic Tick ---

      /**
       * Advances the state machine cleanly in bounded substeps so even massive dt spikes
       * (e.g. background tab jumps) never skip transitions or corrupt state.
       */
      advance(rawDtMs) {
        if (!this.outcome || this.phase === PHASE.IDLE || this.phase === PHASE.RESULT) {
          return;
        }
        const clampedTotal = Math.max(0, Number(rawDtMs) || 0) * this.speed;
        let remaining = clampedTotal;

        // Cap runaway loops defensively (max 60s simulated in one call)
        const maxBudget = 60000;
        if (remaining > maxBudget) remaining = maxBudget;

        while (remaining > 0 && this.phase !== PHASE.RESULT && this.phase !== PHASE.IDLE) {
          const step = Math.min(remaining, MAX_SUBSTEP_MS);
          this._step(step);
          remaining -= step;
        }
      }

      _step(dtMs) {
        this.phaseElapsedMs += dtMs;
        this.ritualElapsedMs += dtMs;

        switch (this.phase) {
          case PHASE.AWAIT_PULL: {
            if (this.quickPullActive) {
              this.quickPullElapsedMs += dtMs;
              const t = Math.min(1, this.quickPullElapsedMs / 560);
              // Smooth cubic ease-out tension draw
              this.pullProgress = 1 - Math.pow(1 - t, 3);
              this._emit('PULL_TENSION', {
                progress: this.pullProgress,
                rarity: this.outcome.bellPreviewRarity
              });
              if (t >= 1) {
                this._triggerStrike();
              }
            } else if (this.autoGuide) {
              // Demo mode: show first 1s subtle tell cleanly, then gracefully drag striker down and release
              this.demoHand.active = true;
              if (this.phaseElapsedMs < TIMINGS.DEMO_PULL_WAIT_MS) {
                this.demoHand.x = 0.5;
                this.demoHand.y = 0.72;
                this.demoHand.pressing = false;
              } else {
                const dragT = Math.min(1, (this.phaseElapsedMs - TIMINGS.DEMO_PULL_WAIT_MS) / TIMINGS.DEMO_PULL_DRAG_MS);
                const eased = dragT < 0.5 ? 2 * dragT * dragT : 1 - Math.pow(-2 * dragT + 2, 2) / 2;
                if (!this.demoHand.pressing) {
                  this.demoHand.pressing = true;
                  this._emit('PULL_GRAB', {
                    rarity: this.outcome.bellPreviewRarity,
                    isFakeout: this.outcome.bellIsFakeout
                  });
                }
                this.pullProgress = eased;
                this.demoHand.x = 0.5;
                this.demoHand.y = 0.72 + eased * 0.16;
                this._emit('PULL_TENSION', {
                  progress: eased,
                  rarity: this.outcome.bellPreviewRarity
                });
                if (dragT >= 1) {
                  this._triggerStrike();
                }
              }
            }
            break;
          }

          case PHASE.STRIKE_SWING: {
            if (!this.strikeImpactEmitted && this.phaseElapsedMs >= TIMINGS.STRIKE_IMPACT_MS) {
              this.strikeImpactEmitted = true;
              this._emit('BELL_IMPACT', {
                rarity: this.outcome.bellPreviewRarity,
                isFakeout: this.outcome.bellIsFakeout,
                count: this.outcome.count
              });
            }
            if (this.phaseElapsedMs >= TIMINGS.STRIKE_SWING_MS) {
              this.phase = PHASE.RESONANCE_BUILD;
              this.phaseElapsedMs = 0;
              this.cleaveProgress = 0;
              this._emit('RESONANCE_BLOOM', {
                rarity: this.outcome.bellPreviewRarity,
                isFakeout: this.outcome.bellIsFakeout
              });
            }
            break;
          }

          case PHASE.RESONANCE_BUILD: {
            if (this.phaseElapsedMs >= TIMINGS.RESONANCE_BUILD_MS) {
              this.phase = PHASE.AWAIT_CLEAVE;
              this.phaseElapsedMs = 0;
              this._emit('CLEAVE_READY', { rarity: this.outcome.bellPreviewRarity });
            }
            break;
          }

          case PHASE.AWAIT_CLEAVE: {
            if (this.autoGuide) {
              this.demoHand.active = true;
              if (this.phaseElapsedMs < TIMINGS.DEMO_CLEAVE_WAIT_MS) {
                this.demoHand.x = 0.24;
                this.demoHand.y = 0.48;
                this.demoHand.pressing = false;
              } else {
                const swipeT = Math.min(1, (this.phaseElapsedMs - TIMINGS.DEMO_CLEAVE_WAIT_MS) / TIMINGS.DEMO_CLEAVE_SWIPE_MS);
                this.demoHand.pressing = true;
                this.demoHand.x = 0.24 + swipeT * 0.52;
                this.demoHand.y = 0.48 - swipeT * 0.12;
                this.cleaveProgress = swipeT;
                if (swipeT >= 1) {
                  this.demoHand.active = false;
                  this._completeCleave();
                }
              }
            }
            break;
          }

          case PHASE.FAKEOUT_TWIST: {
            if (!this.fakeoutFreezeEmitted && this.phaseElapsedMs >= TIMINGS.FAKEOUT_FREEZE_START_MS) {
              this.fakeoutFreezeEmitted = true;
              this._emit('FAKEOUT_SILENCE_FREEZE');
            }
            if (!this.fakeoutFlipEmitted && this.phaseElapsedMs >= TIMINGS.FAKEOUT_SHATTER_MS) {
              this.fakeoutFlipEmitted = true;
              this._emit('FAKEOUT_GOLD_REVERSAL', { characterId: this.outcome.items[0].characterId });
            }
            if (this.phaseElapsedMs >= TIMINGS.FAKEOUT_TWIST_MS) {
              this._enterCutscene(this.outcome.items[0], false);
            }
            break;
          }

          case PHASE.SHATTER_BURST: {
            if (this.phaseElapsedMs >= TIMINGS.SHATTER_BURST_MS) {
              if (this.outcome.count === 1) {
                const item = this.outcome.items[0];
                if (item.rarity === 5) {
                  this._enterCutscene(item, false);
                } else {
                  this._enterResult();
                }
              } else {
                this._startTenCascade();
              }
            }
            break;
          }

          case PHASE.TEN_CASCADE: {
            this.cascadeSlotElapsedMs += dtMs;
            const item = this.outcome.items[this.cascadeIndex];
            if (!item) {
              this._enterResult();
              break;
            }
            if (item.rarity === 3) {
              if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_3_MS) {
                this._finishCurrentCascadeSlot();
              }
            } else if (item.rarity === 4) {
              if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_4_MS) {
                this._finishCurrentCascadeSlot();
              }
            } else if (item.rarity === 5) {
              if (this.cascadeSubPhase === 'FAKE_PRE') {
                if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_5_FAKE_PRE_MS) {
                  this._emit('FAKEOUT_GOLD_REVERSAL', { characterId: item.characterId });
                  this._enterCutscene(item, true);
                }
              } else {
                if (this.cascadeSlotElapsedMs >= TIMINGS.TEN_SLOT_5_PRE_MS) {
                  this._enterCutscene(item, true);
                }
              }
            }
            break;
          }

          case PHASE.TEN_FINAL_CONVERGENCE: {
            // 9 chimes converge starlight into the 10th keystone bell.
            // Auto-launches after convergence climax (or earlier if user taps the glowing 10th seal!).
            const autoTriggerAt = this.autoGuide
              ? TIMINGS.TEN_FINAL_CONVERGE_MS + TIMINGS.DEMO_FINAL_WAIT_MS
              : TIMINGS.TEN_FINAL_CONVERGE_MS + 1400; // gentle grace window for tactile tap, then auto-erupts smoothly
            if (this.autoGuide && this.phaseElapsedMs >= TIMINGS.TEN_FINAL_CONVERGE_MS * 0.72) {
              this.demoHand.active = true;
              this.demoHand.x = 0.5;
              this.demoHand.y = 0.42;
              this.demoHand.pressing = this.phaseElapsedMs >= TIMINGS.TEN_FINAL_CONVERGE_MS + 250;
            }
            if (this.phaseElapsedMs >= autoTriggerAt) {
              this.demoHand.active = false;
              this._triggerTenthFinaleLaunch();
            }
            break;
          }

          case PHASE.CINEMATIC_5STAR: {
            this.cutsceneElapsedMs += dtMs;
            if (this.cutsceneElapsedMs >= this.cutsceneDurationMs) {
              const wasCascade = this.returnToCascadeAfterCutscene;
              this.activeCutsceneItem = null;
              this.returnToCascadeAfterCutscene = false;
              if (wasCascade) {
                this.phase = PHASE.TEN_CASCADE;
                this.phaseElapsedMs = 0;
                this._finishCurrentCascadeSlot();
              } else {
                this._enterResult();
              }
            }
            break;
          }

          default:
            break;
        }
      }

      /**
       * Canonical snapshot of final result invariants for determinism verification.
       */
      getCanonicalOutcomeSnapshot() {
        if (!this.outcome) return null;
        return {
          phase: this.phase,
          count: this.outcome.count,
          items: this.outcome.items.map((it) => ({
            characterId: it.characterId,
            rarity: it.rarity,
            isFakeout: it.isFakeout,
            isNew: it.isNew,
            slotIndex: it.slotIndex
          })),
          stateAfter: { ...this.outcome.stateAfter },
          ownedAfter: [...this.outcome.ownedAfter],
          revealedCount: this.revealedSlots.length
        };
      }
    }

    return {
    RitualStateMachine,
    PHASE,
    TIMINGS
    };
  })();

  // --- Module: audio.js ---
  __mods["audio.js"] = (function () {
    // 100% Procedural Web Audio API sound engine for Nocturne Carillon.
    // Zero audio files, zero external network requests.
    // Handles autoplay unlocking, mute toggle, background tab suspension, and clean stop-on-skip.

    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.muted = false;
        this.tensionNodes = null;
        this.activeVoices = new Set();
      }

      _ensureContext() {
        if (this.muted) return null;
        if (typeof window === 'undefined') return null;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;

        if (!this.ctx) {
          try {
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.55;
            this.masterGain.connect(this.ctx.destination);
          } catch (_e) {
            return null;
          }
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      }

      unlock() {
        this._ensureContext();
      }

      setMuted(muted) {
        this.muted = Boolean(muted);
        if (this.muted) {
          this.stopTension();
          this.stopAllVoices();
        }
        if (this.masterGain && this.ctx) {
          try {
            this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
          } catch (_e) {}
        }
      }

      handleVisibilityChange(hidden) {
        if (!this.ctx) return;
        if (hidden) {
          this.stopTension();
          if (this.ctx.state === 'running') {
            this.ctx.suspend().catch(() => {});
          }
        } else if (!this.muted && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      }

      stopAllVoices() {
        this.stopTension();
        for (const stopFn of this.activeVoices) {
          try { stopFn(); } catch (_e) {}
        }
        this.activeVoices.clear();
      }

      _registerVoice(node, stopAt) {
        const cancel = () => {
          try { node.stop(); } catch (_e) {}
          try { node.disconnect(); } catch (_e) {}
        };
        this.activeVoices.add(cancel);
        node.onended = () => {
          this.activeVoices.delete(cancel);
        };
        if (stopAt !== undefined) {
          node.stop(stopAt);
        }
      }

      _tone(freq, startOffset, duration, type = 'sine', peakGain = 0.14, endFreq = null) {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime + startOffset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.025, duration * 0.2));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        this._registerVoice(osc, now + duration + 0.02);
      }

      _noiseBurst(startOffset, duration, filterFreq = 2200, q = 1.4, peakGain = 0.14, filterType = 'bandpass') {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const now = ctx.currentTime + startOffset;
        const src = ctx.createBufferSource();
        src.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.Q.setValueAtTime(q, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.015, duration * 0.15));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
        this._registerVoice(src, now + duration + 0.02);
      }

      // --- First 1-Second Subtle Tell & Tension Drag ---

      playGrabTell(rarity) {
        const ctx = this._ensureContext();
        if (!ctx) return;

        // Metallic chain clink shared across all rarities
        this._noiseBurst(0, 0.08, 3600, 3.5, 0.06);
        this._tone(220, 0, 0.55, 'triangle', 0.08);

        // Subtle rarity overtone tells in the opening second!
        if (rarity === 4) {
          // 4★ tell: faint perfect fifth (E4 = 329.6Hz) overtone shimmer
          this._tone(329.63, 0.06, 0.72, 'sine', 0.055);
        } else if (rarity === 5) {
          // 5★ tell: crystalline high glass-harp octave + major 9th (A5 880Hz + B5 987.8Hz)
          this._tone(880, 0.04, 0.95, 'sine', 0.045);
          this._tone(987.77, 0.12, 1.05, 'sine', 0.038);
          this._tone(659.25, 0.08, 0.85, 'sine', 0.035);
        }

        this._startTensionDrone(rarity);
      }

      _startTensionDrone(rarity) {
        this.stopTension();
        const ctx = this._ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(rarity === 5 ? 440 : rarity === 4 ? 330 : 220, now);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.12);

        osc.connect(filter);
        overtone.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        overtone.start(now);

        this.tensionNodes = { osc, overtone, filter, gain, rarity };
      }

      updateTension(progress) {
        if (!this.tensionNodes || !this.ctx) return;
        const now = this.ctx.currentTime;
        const p = Math.max(0, Math.min(1, progress));
        this.tensionNodes.osc.frequency.setTargetAtTime(110 + p * 75, now, 0.03);
        this.tensionNodes.filter.frequency.setTargetAtTime(340 + p * 980, now, 0.03);
        this.tensionNodes.gain.gain.setTargetAtTime(0.035 + p * 0.065, now, 0.03);
      }

      stopTension() {
        if (!this.tensionNodes) return;
        const { osc, overtone, gain } = this.tensionNodes;
        this.tensionNodes = null;
        try {
          if (this.ctx) {
            const now = this.ctx.currentTime;
            gain.gain.setTargetAtTime(0.0001, now, 0.03);
            osc.stop(now + 0.08);
            overtone.stop(now + 0.08);
          } else {
            osc.stop();
            overtone.stop();
          }
        } catch (_e) {}
      }

      // --- Astral Bell Impact (Authentic Inharmonic Temple Bell Partials) ---

      playBellStrike(rarity) {
        this.stopTension();
        const ctx = this._ensureContext();
        if (!ctx) return;

        const baseFreq = rarity === 5 ? 196.0 : rarity === 4 ? 220.0 : 261.63;
        // Authentic bronze bell partial ratios
        const partials = [
          { ratio: 0.5, gain: 0.14, dur: 2.3 },
          { ratio: 1.0, gain: 0.22, dur: 2.5 },
          { ratio: 2.0, gain: 0.12, dur: 1.8 },
          { ratio: 2.756, gain: 0.085, dur: 1.3 },
          { ratio: 4.07, gain: 0.055, dur: 0.9 },
          { ratio: 5.404, gain: 0.03, dur: 0.65 }
        ];

        // Heavy mechanical strike transient
        this._noiseBurst(0, 0.11, 1400, 1.0, 0.18, 'lowpass');
        this._tone(95, 0, 0.35, 'sine', 0.22, 42);

        for (const p of partials) {
          this._tone(baseFreq * p.ratio, 0, p.dur, 'sine', p.gain);
        }

        // Mid-stage rarity harmonic blooms
        if (rarity === 4) {
          [440, 523.25, 659.25, 783.99].forEach((f, i) => {
            this._tone(f, 0.18 + i * 0.09, 1.15, 'triangle', 0.055);
          });
        } else if (rarity === 5) {
          [293.66, 392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
            this._tone(f, 0.12 + i * 0.07, 1.85, 'sine', 0.06);
          });
        }
      }

      playCleaveShatter(rarity) {
        this._noiseBurst(0, 0.26, 3200, 1.2, 0.16, 'highpass');
        this._tone(160, 0, 0.28, 'sine', 0.16, 52);
        const sparkleNotes = rarity === 5
          ? [1046.5, 1318.5, 1568, 2093, 2349.3]
          : rarity === 4
          ? [783.99, 987.77, 1174.66, 1568]
          : [659.25, 783.99, 1046.5];
        sparkleNotes.forEach((f, idx) => {
          this._tone(f, 0.03 + idx * 0.045, 0.48, 'sine', 0.05);
        });
      }

      // --- Fakeout Silence & Golden Reversal ---

      playFakeoutSilence() {
        this.stopAllVoices();
        // Tiny crystalline fracture tick right into dead silence
        this._noiseBurst(0, 0.035, 5200, 4.0, 0.08);
      }

      playFakeoutReversal() {
        this._noiseBurst(0, 0.35, 2400, 0.9, 0.22, 'bandpass');
        this._tone(110, 0, 0.8, 'sawtooth', 0.14, 55);
        // Soaring golden major-9th cathedral bloom
        [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => {
          this._tone(f, 0.04 + i * 0.04, 1.9, i < 3 ? 'triangle' : 'sine', 0.068);
        });
      }

      // --- 10-Pull Carillon Cascade & 10th-Slot Finale ---

      playTenChime(slotIndex, rarity) {
        const scale3 = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        if (rarity === 3) {
          const f = scale3[slotIndex % scale3.length];
          this._tone(f, 0, 0.32, 'sine', 0.09);
          this._tone(f * 2.756, 0, 0.16, 'sine', 0.035);
        } else if (rarity === 4) {
          // Richer amethyst hesitation chord
          this._tone(293.66, 0, 0.95, 'triangle', 0.1);
          this._tone(440, 0.06, 0.95, 'sine', 0.085);
          this._tone(659.25, 0.14, 1.05, 'sine', 0.075);
          this._tone(880, 0.22, 0.9, 'sine', 0.05);
        } else {
          this.playFakeoutReversal();
        }
      }

      playTenFinalConvergence() {
        this.stopAllVoices();
        // Hushed heartbeat + rising celestial gathering harmonics
        this._tone(65.4, 0, 0.45, 'sine', 0.18, 48);
        this._tone(65.4, 0.52, 0.45, 'sine', 0.2, 48);
        const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
          this._tone(f, 0.25 + i * 0.16, 1.2, 'sine', 0.042 + i * 0.004);
        });
      }

      playTenFinalShatter() {
        this.playFakeoutReversal();
      }

      // --- Distinct 5★ Character Cutscene Musical Cues ---

      playCinematicCue(characterId, beat) {
        if (characterId === 'solaris') {
          if (beat === 'open') {
            // Monumental deep solar organ fifths
            this._tone(130.81, 0, 2.6, 'sawtooth', 0.07);
            this._tone(196.0, 0.15, 2.5, 'triangle', 0.08);
            this._tone(523.25, 0.4, 2.0, 'sine', 0.045);
          } else if (beat === 'pillar') {
            this._noiseBurst(0, 0.5, 900, 0.8, 0.14, 'lowpass');
            this._tone(98.0, 0, 2.2, 'triangle', 0.14);
            this._tone(392.0, 0.05, 2.2, 'sine', 0.09);
            this._tone(587.33, 0.12, 2.0, 'sine', 0.07);
          } else if (beat.startsWith('ray_')) {
            const idx = Number(beat.split('_')[1]) || 0;
            const bellNotes = [523.25, 587.33, 659.25, 783.99, 987.77, 1046.5];
            const f = bellNotes[idx % bellNotes.length];
            this._tone(f, 0, 0.9, 'sine', 0.08);
            this._tone(f * 2.75, 0, 0.45, 'sine', 0.03);
          } else if (beat === 'reveal') {
            [130.81, 261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
              this._tone(f, i * 0.035, 2.4, i < 2 ? 'triangle' : 'sine', 0.065);
            });
          }
        } else if (characterId === 'nereid') {
          if (beat === 'open') {
            // Underwater submerge woosh + whale-like harmonic swell
            this._noiseBurst(0, 0.75, 420, 1.5, 0.14, 'lowpass');
            this._tone(146.83, 0.1, 2.4, 'sine', 0.1, 123.47);
            this._tone(293.66, 0.3, 2.1, 'sine', 0.06, 329.63);
          } else if (beat === 'surge') {
            // Flowing aquatic pentatonic harp glissando
            const harp = [329.63, 392.0, 440.0, 523.25, 659.25, 783.99, 987.77, 1174.66];
            harp.forEach((f, i) => {
              this._tone(f, i * 0.11, 1.35, 'sine', 0.055);
            });
          } else if (beat === 'harp') {
            [659.25, 880.0, 1046.5, 1318.5, 1568.0].forEach((f, i) => {
              this._tone(f, i * 0.18, 1.2, 'triangle', 0.05);
            });
          } else if (beat === 'reveal') {
            [196.0, 293.66, 392.0, 493.88, 659.25, 987.77].forEach((f, i) => {
              this._tone(f, i * 0.05, 2.3, 'sine', 0.065);
            });
          }
        } else if (characterId === 'vesper') {
          if (beat.startsWith('tick_')) {
            // Sharp mechanical clockwork tick-tock!
            const idx = Number(beat.split('_')[1]) || 0;
            const high = idx % 2 === 0;
            this._noiseBurst(0, 0.035, high ? 4200 : 2800, 5.0, 0.15);
            this._tone(high ? 1150 : 820, 0, 0.06, 'square', 0.06);
          } else if (beat === 'snap') {
            // Sudden midnight snap & time-freeze drop!
            this._noiseBurst(0, 0.18, 3000, 1.5, 0.2, 'highpass');
            this._tone(180, 0, 0.65, 'sawtooth', 0.15, 42);
          } else if (beat.startsWith('slash_')) {
            // Ferocious metallic blade cleave!
            this._noiseBurst(0, 0.22, 4800, 0.8, 0.22, 'bandpass');
            this._tone(960, 0, 0.26, 'sawtooth', 0.08, 220);
            this._tone(120, 0, 0.22, 'sine', 0.18, 45);
          } else if (beat === 'reveal') {
            // Heavy crimson power chord + steel ring
            this._tone(73.42, 0, 2.3, 'sawtooth', 0.1);
            this._tone(110.0, 0.02, 2.2, 'sawtooth', 0.085);
            this._tone(146.83, 0.04, 2.2, 'triangle', 0.09);
            this._tone(880, 0.05, 1.4, 'sine', 0.05);
          }
        }
      }

      playResultChime(rarity) {
        if (rarity === 5) {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, i * 0.05, 1.0, 'sine', 0.055));
        } else if (rarity === 4) {
          [440, 554.37, 659.25].forEach((f, i) => this._tone(f, i * 0.05, 0.75, 'sine', 0.055));
        } else {
          this._tone(523.25, 0, 0.45, 'sine', 0.055);
          this._tone(659.25, 0.06, 0.45, 'sine', 0.045);
        }
      }
    }

    return {
    SoundEngine
    };
  })();

  // --- Module: illustrations.js ---
  __mods["illustrations.js"] = (function () {
    // Procedural high-craft code illustrations for all 12 Nocturne Carillon characters.
    // Zero image files: every character is rendered on a 440x580 canonical artboard with
    // unmistakable silhouettes, layered gradients, rim highlights, filigree, and offscreen caching.

    const { CHARACTERS_BY_ID } = __mods["characters.js"];

    const ART_W = 440;
    const ART_H = 580;

    const spriteCache = new Map();

    function createOffscreen(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }

    function linearGrad(ctx, x0, y0, x1, y1, stops) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      for (let i = 0; i < stops.length; i += 2) {
        g.addColorStop(stops[i], stops[i + 1]);
      }
      return g;
    }

    function radialGrad(ctx, x0, y0, r0, x1, y1, r1, stops) {
      const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
      for (let i = 0; i < stops.length; i += 2) {
        g.addColorStop(stops[i], stops[i + 1]);
      }
      return g;
    }

    function drawPolygon(ctx, pts, fill, stroke = null, lineWidth = 2) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }

    function drawStar4(ctx, cx, cy, rOuter, rInner, fill) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? rOuter : rInner;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function drawFace(ctx, cx, cy, r, skinTone, eyeColor, opts = {}) {
      // Subtle jaw & chin silhouette
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.85, cy - r * 0.25);
      ctx.quadraticCurveTo(cx - r * 0.9, cy + r * 0.55, cx, cy + r * 1.05);
      ctx.quadraticCurveTo(cx + r * 0.9, cy + r * 0.55, cx + r * 0.85, cy - r * 0.25);
      ctx.arc(cx, cy - r * 0.2, r * 0.86, 0, Math.PI, true);
      ctx.closePath();
      ctx.fillStyle = skinTone;
      ctx.fill();

      // Cheekbone shadow
      ctx.fillStyle = 'rgba(15, 10, 28, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.12, cy + r * 0.96);
      ctx.quadraticCurveTo(cx + r * 0.82, cy + r * 0.52, cx + r * 0.82, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.45, cy - r * 0.1);
      ctx.quadraticCurveTo(cx + r * 0.48, cy + r * 0.52, cx + r * 0.12, cy + r * 0.96);
      ctx.fill();

      if (!opts.noEyes) {
        const eyeY = cy + r * 0.16;
        const dx = r * 0.36;
        for (const dir of [-1, 1]) {
          const ex = cx + dir * dx;
          // Lash arc
          ctx.strokeStyle = '#120d1a';
          ctx.lineWidth = Math.max(1.8, r * 0.12);
          ctx.beginPath();
          ctx.moveTo(ex - dir * r * 0.2, eyeY - r * 0.04);
          ctx.quadraticCurveTo(ex, eyeY - r * 0.16, ex + dir * r * 0.18, eyeY);
          ctx.stroke();
          // Luminous iris
          ctx.fillStyle = eyeColor;
          ctx.beginPath();
          ctx.ellipse(ex, eyeY + r * 0.04, r * 0.12, r * 0.1, 0, 0, Math.PI * 2);
          ctx.fill();
          // Catchlight
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - r * 0.04, eyeY + r * 0.01, r * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // ============================================================================
    // 1. SOLARIS (5★) — Sovereign of the Shattered Sun
    // Silhouette: Giant spiked broken solar halo + 6 wide fan-spears + raised arms holding sun + flaring cathedral gown
    // ============================================================================
    function drawSolaris(ctx, forSilhouette = false) {
      const cx = 220;

      // Backlayer: 6 dramatic radiating golden lance-rays fanning wide symmetrically
      const rayAngles = [-2.42, -2.04, -1.72, -1.42, -1.10, -0.72];
      for (let i = 0; i < rayAngles.length; i++) {
        const a = rayAngles[i];
        const len = i === 1 || i === 4 ? 215 : 182;
        ctx.save();
        ctx.translate(cx, 235);
        ctx.rotate(a + Math.PI / 2);
        const spearGrad = linearGrad(ctx, 0, 0, 0, -len, [
          0, '#92400e',
          0.45, '#f59e0b',
          0.85, '#fef3c7',
          1, '#ffffff'
        ]);
        drawPolygon(ctx, [
          [0, -len],
          [9, -len + 46],
          [4, -36],
          [0, -18],
          [-4, -36],
          [-9, -len + 46]
        ], spearGrad, '#fffbeb', 1);
        // Crossbar filigree on each lance
        drawPolygon(ctx, [[-14, -len + 62], [0, -len + 54], [14, -len + 62], [0, -len + 70]], '#fbbf24');
        ctx.restore();
      }

      // Colossal spiked broken eclipse halo behind head
      ctx.save();
      ctx.translate(cx, 168);
      const haloGrad = linearGrad(ctx, -110, -110, 110, 110, [
        0, '#fffbeb',
        0.35, '#fbbf24',
        0.75, '#b45309',
        1, '#fde68a'
      ]);
      // Outer notched eclipse ring
      ctx.strokeStyle = haloGrad;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 88, 0.25, Math.PI * 1.85);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 72, -0.4, Math.PI * 1.55);
      ctx.stroke();

      // Sharp radial solar spikes around halo (unmistakable crown silhouette!)
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 - Math.PI / 2;
        const spikeLen = i % 2 === 0 ? 34 : 18;
        ctx.save();
        ctx.rotate(ang);
        drawPolygon(ctx, [
          [0, -88 - spikeLen],
          [5.5, -86],
          [-5.5, -86]
        ], i % 2 === 0 ? '#fef3c7' : '#d97706');
        ctx.restore();
      }
      ctx.restore();

      // Sweeping obsidian-and-gold outer cathedral mantle (wide inverted-V levitating silhouette)
      const mantleGrad = linearGrad(ctx, cx, 195, cx, 555, [
        0, '#1c120d',
        0.55, '#2b1810',
        0.85, '#78350f',
        1, '#fbbf24'
      ]);
      ctx.beginPath();
      ctx.moveTo(cx - 28, 206);
      ctx.bezierCurveTo(cx - 88, 250, cx - 122, 390, cx - 134, 536);
      ctx.lineTo(cx - 64, 504);
      ctx.lineTo(cx - 32, 548);
      ctx.lineTo(cx, 514);
      ctx.lineTo(cx + 32, 548);
      ctx.lineTo(cx + 64, 504);
      ctx.lineTo(cx + 134, 536);
      ctx.bezierCurveTo(cx + 122, 390, cx + 88, 250, cx + 28, 206);
      ctx.closePath();
      ctx.fillStyle = mantleGrad;
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner luminous ivory liturgical gown
      const gownGrad = linearGrad(ctx, cx, 212, cx, 530, [
        0, '#fffbeb',
        0.5, '#fde68a',
        0.88, '#d97706',
        1, '#78350f'
      ]);
      ctx.beginPath();
      ctx.moveTo(cx - 24, 214);
      ctx.lineTo(cx - 58, 494);
      ctx.lineTo(cx, 526);
      ctx.lineTo(cx + 58, 494);
      ctx.lineTo(cx + 24, 214);
      ctx.closePath();
      ctx.fillStyle = gownGrad;
      ctx.fill();

      // Central obsidian stole with gold sacred geometry
      drawPolygon(ctx, [
        [cx - 14, 224],
        [cx + 14, 224],
        [cx + 20, 488],
        [cx, 512],
        [cx - 20, 488]
      ], '#160d0a', '#fbbf24', 1.8);
      for (let y = 264; y <= 454; y += 46) {
        drawStar4(ctx, cx, y, 10, 3.5, '#fbbf24');
      }

      // Long billowing white-gold hair flowing behind shoulders
      ctx.beginPath();
      ctx.moveTo(cx - 26, 154);
      ctx.bezierCurveTo(cx - 64, 200, cx - 72, 286, cx - 54, 354);
      ctx.quadraticCurveTo(cx - 34, 326, cx - 22, 270);
      ctx.lineTo(cx + 22, 270);
      ctx.quadraticCurveTo(cx + 34, 326, cx + 54, 354);
      ctx.bezierCurveTo(cx + 72, 286, cx + 64, 200, cx + 26, 154);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, cx, 140, cx, 350, [0, '#fffbeb', 0.6, '#fde68a', 1, '#d97706']);
      ctx.fill();

      // Raised priestly arms holding the miniature eclipsed sun overhead!
      for (const dir of [-1, 1]) {
        // Winged gold shoulder pauldron
        drawPolygon(ctx, [
          [cx + dir * 20, 212],
          [cx + dir * 64, 194],
          [cx + dir * 56, 226],
          [cx + dir * 26, 234]
        ], linearGrad(ctx, cx, 190, cx + dir * 64, 234, [0, '#fef3c7', 1, '#b45309']), '#fffbeb', 1.5);

        // Raised sleeve & graceful forearm reaching up toward the miniature eclipse
        ctx.beginPath();
        ctx.moveTo(cx + dir * 32, 214);
        ctx.quadraticCurveTo(cx + dir * 74, 166, cx + dir * 36, 98);
        ctx.lineTo(cx + dir * 24, 104);
        ctx.quadraticCurveTo(cx + dir * 52, 162, cx + dir * 20, 224);
        ctx.closePath();
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Draped golden sleeve ribbon hanging from elbows
        ctx.beginPath();
        ctx.moveTo(cx + dir * 54, 166);
        ctx.quadraticCurveTo(cx + dir * 92, 238, cx + dir * 78, 316);
        ctx.lineTo(cx + dir * 62, 294);
        ctx.quadraticCurveTo(cx + dir * 66, 228, cx + dir * 42, 178);
        ctx.closePath();
        ctx.fillStyle = linearGrad(ctx, cx, 166, cx, 316, [0, '#fef3c7', 1, '#ea580c']);
        ctx.fill();
      }

      // Miniature blazing eclipsed sun held between her hands at top!
      ctx.save();
      ctx.translate(cx, 84);
      if (!forSilhouette) {
        const sunCorona = radialGrad(ctx, 0, 0, 8, 0, 0, 38, [
          0, '#ffffff',
          0.45, '#fbbf24',
          0.78, 'rgba(234, 88, 12, 0.55)',
          1, 'rgba(234, 88, 12, 0)'
        ]);
        ctx.fillStyle = sunCorona;
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#09070a';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();

      // Neck, face, crown & luminous golden eyes
      ctx.fillStyle = '#f8e6d5';
      ctx.fillRect(cx - 7, 188, 14, 24);
      drawFace(ctx, cx, 168, 22, '#fcecdf', '#fbbf24');

      // Front framing hair bangs
      ctx.beginPath();
      ctx.moveTo(cx - 24, 156);
      ctx.quadraticCurveTo(cx - 10, 134, cx, 138);
      ctx.quadraticCurveTo(cx + 10, 134, cx + 24, 156);
      ctx.lineTo(cx + 22, 184);
      ctx.lineTo(cx + 14, 158);
      ctx.lineTo(cx, 166);
      ctx.lineTo(cx - 14, 158);
      ctx.lineTo(cx - 22, 184);
      ctx.closePath();
      ctx.fillStyle = '#fffbeb';
      ctx.fill();

      // High cathedral tiara crown
      drawPolygon(ctx, [
        [cx - 20, 146],
        [cx - 12, 122],
        [cx - 5, 138],
        [cx, 112],
        [cx + 5, 138],
        [cx + 12, 122],
        [cx + 20, 146]
      ], '#fbbf24', '#fffbeb', 1.4);

      // Ornamental gold breastplate ring
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, 232, 16, 0, Math.PI * 2);
      ctx.stroke();
      drawStar4(ctx, cx, 232, 12, 4, '#fffbeb');
    }

    // ============================================================================
    // 2. NEREID (5★) — Weaver of the Abyssal Tide
    // Silhouette: Graceful S-curved reclining float + massive looping figure-8 veil + oversized crescent whale-bone harp + trailing jellyfish tail
    // ============================================================================
    function drawNereid(ctx) {
      // Huge figure-8 sweeping silk tidal ribbon behind her (distinct wide flowing silhouette)
      ctx.save();
      const veilGrad = linearGrad(ctx, 30, 80, 410, 520, [
        0, '#0c4a6e',
        0.35, '#06b6d4',
        0.65, '#67e8f9',
        1, '#2dd4bf'
      ]);
      ctx.beginPath();
      ctx.moveTo(46, 210);
      ctx.bezierCurveTo(22, 92, 178, 56, 238, 152);
      ctx.bezierCurveTo(298, 248, 396, 178, 404, 294);
      ctx.bezierCurveTo(410, 392, 314, 434, 270, 384);
      ctx.bezierCurveTo(324, 388, 368, 336, 356, 282);
      ctx.bezierCurveTo(342, 224, 256, 274, 206, 184);
      ctx.bezierCurveTo(160, 102, 74, 134, 86, 220);
      ctx.closePath();
      ctx.fillStyle = veilGrad;
      ctx.fill();
      ctx.strokeStyle = '#cffafe';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Flowing bioluminescent jellyfish tail / mermaid train sweeping down-left
      const tailGrad = linearGrad(ctx, 210, 320, 60, 555, [
        0, '#082f49',
        0.45, '#0e7490',
        0.82, '#22d3ee',
        1, '#a5f3fc'
      ]);
      ctx.beginPath();
      ctx.moveTo(192, 320);
      ctx.bezierCurveTo(154, 392, 92, 436, 48, 536);
      ctx.quadraticCurveTo(96, 514, 128, 488);
      ctx.lineTo(106, 554);
      ctx.quadraticCurveTo(164, 504, 182, 464);
      ctx.lineTo(186, 536);
      ctx.bezierCurveTo(234, 466, 256, 396, 244, 326);
      ctx.closePath();
      ctx.fillStyle = tailGrad;
      ctx.fill();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Long luminous flowing underwater hair fanning left
      ctx.beginPath();
      ctx.moveTo(176, 152);
      ctx.bezierCurveTo(108, 148, 54, 212, 44, 306);
      ctx.quadraticCurveTo(88, 280, 110, 246);
      ctx.quadraticCurveTo(92, 306, 86, 358);
      ctx.bezierCurveTo(140, 314, 168, 254, 198, 204);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, 50, 150, 200, 350, [0, '#e0f2fe', 0.45, '#22d3ee', 1, '#155e75']);
      ctx.fill();

      // Reclining S-curved torso & abyssal gown
      const dressGrad = linearGrad(ctx, 160, 200, 260, 380, [
        0, '#0f172a',
        0.5, '#0e7490',
        1, '#2dd4bf'
      ]);
      ctx.beginPath();
      ctx.moveTo(178, 204);
      ctx.quadraticCurveTo(152, 264, 184, 336);
      ctx.lineTo(256, 334);
      ctx.quadraticCurveTo(246, 264, 214, 206);
      ctx.closePath();
      ctx.fillStyle = dressGrad;
      ctx.fill();
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Graceful extended arms plucking the oversized crescent harp on the right
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(212, 222);
      ctx.quadraticCurveTo(254, 232, 294, 226);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(180, 226);
      ctx.quadraticCurveTo(222, 268, 272, 266);
      ctx.stroke();

      // Oversized Curved Whale-Bone Celestial Harp sweeping prominently on the right side!
      ctx.save();
      const harpGrad = linearGrad(ctx, 250, 108, 396, 444, [
        0, '#f0f9ff',
        0.45, '#67e8f9',
        0.85, '#0284c7',
        1, '#082f49'
      ]);
      ctx.beginPath();
      ctx.moveTo(278, 106);
      ctx.bezierCurveTo(382, 134, 412, 296, 334, 424);
      ctx.lineTo(270, 388);
      ctx.bezierCurveTo(340, 304, 336, 188, 256, 134);
      ctx.closePath();
      ctx.fillStyle = harpGrad;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Harp pillar + luminous cyan strings
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(272, 114);
      ctx.lineTo(274, 394);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const t = (i + 1) / 7;
        const xTop = 276 + t * 72;
        const yTop = 132 + t * 54;
        const xBot = 276 + t * 52;
        const yBot = 384 - t * 28;
        ctx.beginPath();
        ctx.moveTo(xTop, yTop);
        ctx.lineTo(xBot, yBot);
        ctx.stroke();
      }
      ctx.restore();

      // Head tilted serenely with twin coral-horn hairpins (distinct head silhouette!)
      ctx.save();
      ctx.translate(194, 174);
      ctx.rotate(-0.14);
      drawFace(ctx, 0, 0, 21, '#eff6ff', '#06b6d4');
      // Hair crown + twin sweeping sea-antler hairpins
      ctx.fillStyle = '#cffafe';
      ctx.beginPath();
      ctx.arc(0, -6, 22, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(dir * 14, -18);
        ctx.quadraticCurveTo(dir * 38, -42, dir * 48, -68);
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(dir * 34, -44);
        ctx.lineTo(dir * 54, -48);
        ctx.stroke();
      }
      ctx.restore();

      // Bioluminescent pearl stars floating near her harp
      drawStar4(ctx, 308, 248, 12, 4, '#ffffff');
      drawStar4(ctx, 134, 380, 9, 3, '#67e8f9');
      drawStar4(ctx, 360, 174, 8, 2.5, '#2dd4bf');
    }

    // ============================================================================
    // 3. VESPER (5★) — Crimson Blade of the Frozen Hour
    // Silhouette: Low aggressive battle lunge + enormous diagonal notched clock-hand greatsword + jagged whipping cloak + single cracked crescent horn
    // ============================================================================
    function drawVesper(ctx) {
      // Orbiting shattered clockwork gears behind upper blade
      ctx.save();
      ctx.translate(330, 140);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0.3, Math.PI * 1.65);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 1.5 + 0.3;
        ctx.fillStyle = '#dc2626';
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(-5, -54, 10, 12);
        ctx.restore();
      }
      ctx.restore();

      // Jagged whipping crimson-black tattered cloak flying aggressively left!
      const cloakGrad = linearGrad(ctx, 20, 220, 260, 480, [
        0, '#dc2626',
        0.4, '#7f1d1d',
        0.85, '#18181b',
        1, '#09090b'
      ]);
      ctx.beginPath();
      ctx.moveTo(222, 212);
      ctx.lineTo(94, 196);
      ctx.lineTo(126, 238);
      ctx.lineTo(24, 266);
      ctx.lineTo(98, 294);
      ctx.lineTo(36, 354);
      ctx.lineTo(128, 352);
      ctx.lineTo(74, 424);
      ctx.lineTo(192, 376);
      ctx.lineTo(234, 290);
      ctx.closePath();
      ctx.fillStyle = cloakGrad;
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Low lunging armored knight legs (wide aggressive asymmetrical battle stance)
      // Back left braced leg
      drawPolygon(ctx, [
        [200, 352],
        [146, 446],
        [98, 534],
        [138, 538],
        [184, 456],
        [232, 372]
      ], '#18181b', '#52525b', 2);
      // Front right lunging knee-bent leg
      drawPolygon(ctx, [
        [232, 352],
        [306, 422],
        [340, 536],
        [296, 540],
        [268, 442],
        [212, 384]
      ], '#27272a', '#ef4444', 2);

      // Armored waist plates & crimson sash
      drawPolygon(ctx, [
        [186, 296],
        [266, 292],
        [282, 380],
        [176, 386]
      ], '#18181b', '#dc2626', 2);

      // Forward-leaning armored torso with sharp gothic ribs
      drawPolygon(ctx, [
        [194, 210],
        [276, 224],
        [260, 312],
        [188, 304]
      ], linearGrad(ctx, 190, 210, 276, 312, [0, '#3f3f46', 0.5, '#18181b', 1, '#7f1d1d']), '#fafafa', 1.6);

      // Spiked gothic shoulder pauldrons
      drawPolygon(ctx, [
        [178, 218],
        [218, 186],
        [232, 232],
        [182, 248]
      ], '#27272a', '#ef4444', 2);
      drawPolygon(ctx, [
        [256, 214],
        [308, 200],
        [298, 246],
        [254, 244]
      ], '#27272a', '#fafafa', 1.8);

      // ENORMOUS Diagonal Notched Clock-Hand Greatsword slashing from bottom-left to top-right!
      ctx.save();
      ctx.translate(228, 308);
      ctx.rotate(-0.78);
      const bladeGrad = linearGrad(ctx, -20, 0, 340, 0, [
        0, '#18181b',
        0.35, '#7f1d1d',
        0.72, '#ef4444',
        0.92, '#fafafa',
        1, '#ffffff'
      ]);
      // Giant clock-hand blade with distinctive ornate hollow circle & jagged notch
      drawPolygon(ctx, [
        [-124, -6],
        [0, -9],
        [0, 9],
        [-124, 6]
      ], '#27272a', '#ef4444', 1.5); // long hilt & counterweight
      drawPolygon(ctx, [
        [-142, 0],
        [-120, -16],
        [-108, 0],
        [-120, 16]
      ], '#ef4444'); // pommel diamond
      // Crossguard clock-gear arc
      drawPolygon(ctx, [
        [-12, -40],
        [18, -32],
        [18, 32],
        [-12, 40],
        [0, 0]
      ], '#18181b', '#fafafa', 2);
      // Colossal tapered blade with clock-hand ring cutout and fierce notch
      drawPolygon(ctx, [
        [16, -24],
        [195, -30],
        [215, -14],
        [244, -28],
        [328, 0],
        [232, 26],
        [16, 18]
      ], bladeGrad, '#fafafa', 2);
      // Iconic clock-hand ring aperture near blade center
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(138, -2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fafafa';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Armored Knight Visor Head tilted down + SINGLE dramatic cracked crescent horn!
      ctx.save();
      ctx.translate(248, 184);
      ctx.rotate(0.18);
      drawPolygon(ctx, [
        [-22, -26],
        [18, -28],
        [30, 0],
        [16, 26],
        [-18, 22],
        [-26, -4]
      ], '#18181b', '#e4e4e7', 2);
      // Single huge crimson-edged crescent horn sweeping back-upward
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.quadraticCurveTo(36, -68, -24, -84);
      ctx.quadraticCurveTo(14, -52, -10, -24);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, -20, -84, 24, -22, [0, '#fafafa', 0.45, '#ef4444', 1, '#18181b']);
      ctx.fill();
      // Razor-sharp glowing crimson visor eye-slit + light streak
      drawPolygon(ctx, [[4, -4], [26, -1], [22, 6], [2, 3]], '#ff1e42');
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(44, -8);
      ctx.stroke();
      ctx.restore();
    }

    // ============================================================================
    // 4. MYRRH (4★) — Amethyst Hourglass Astrologer
    // Silhouette: Giant tilted pointed witch-astrologer hat + large floating crystal hourglass + billowy sleeves
    // ============================================================================
    function drawMyrrh(ctx) {
      const cx = 236;

      // Floating Giant Crystalline Hourglass hovering on the left side!
      ctx.save();
      ctx.translate(92, 294);
      ctx.rotate(-0.1);
      // Brass frame pillars & caps
      drawPolygon(ctx, [[-44, -84], [44, -84], [38, -70], [-38, -70]], '#d4a574', '#fef3c7', 1.5);
      drawPolygon(ctx, [[-44, 84], [44, 84], [38, 70], [-38, 70]], '#d4a574', '#fef3c7', 1.5);
      ctx.strokeStyle = '#d4a574';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-36, -72); ctx.lineTo(-36, 72);
      ctx.moveTo(36, -72); ctx.lineTo(36, 72);
      ctx.stroke();
      // Amethyst glass bulbs
      const glassGrad = linearGrad(ctx, -30, -70, 30, 70, [0, '#f3e8ff', 0.5, '#a855f7', 1, '#581c87']);
      drawPolygon(ctx, [[-30, -70], [30, -70], [4, 0], [30, 70], [-30, 70], [-4, 0]], glassGrad, '#e9d5ff', 1.8);
      // Glowing golden stardust sand inside
      drawPolygon(ctx, [[-18, -32], [18, -32], [0, -2]], '#fde047');
      drawPolygon(ctx, [[0, 26], [24, 68], [-24, 68]], '#facc15');
      drawStar4(ctx, 0, 0, 9, 3, '#ffffff');
      ctx.restore();

      // Flowing dark-amethyst astrologer skirt & star-lined cloak
      ctx.beginPath();
      ctx.moveTo(cx - 26, 250);
      ctx.bezierCurveTo(cx - 72, 340, cx - 86, 444, cx - 92, 520);
      ctx.quadraticCurveTo(cx, 548, cx + 96, 514);
      ctx.bezierCurveTo(cx + 84, 424, cx + 64, 326, cx + 28, 250);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, cx, 250, cx, 540, [0, '#2e1065', 0.65, '#581c87', 1, '#a855f7']);
      ctx.fill();
      ctx.strokeStyle = '#e2b874';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Wide bell-shaped lantern sleeves
      ctx.beginPath();
      ctx.moveTo(cx - 24, 248);
      ctx.quadraticCurveTo(cx - 86, 286, cx - 96, 340);
      ctx.lineTo(cx - 48, 356);
      ctx.quadraticCurveTo(cx - 44, 306, cx - 18, 278);
      ctx.closePath();
      ctx.fillStyle = '#4c1d95';
      ctx.fill();
      ctx.strokeStyle = '#e9d5ff';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 24, 248);
      ctx.quadraticCurveTo(cx + 88, 290, cx + 94, 358);
      ctx.lineTo(cx + 46, 366);
      ctx.quadraticCurveTo(cx + 44, 310, cx + 18, 278);
      ctx.closePath();
      ctx.fillStyle = '#4c1d95';
      ctx.fill();
      ctx.stroke();

      // Long lilac twin braids + face
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.ellipse(cx, 212, 30, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      drawFace(ctx, cx, 206, 21, '#fdf2f8', '#9333ea');

      // GIANT Oversized Tilted Pointed Witch-Astrologer Hat (Signature Silhouette!)
      ctx.save();
      ctx.translate(cx, 184);
      ctx.rotate(0.12);
      // Wide curved brim
      ctx.beginPath();
      ctx.ellipse(0, 6, 114, 24, 0, 0, Math.PI * 2);
      ctx.fillStyle = linearGrad(ctx, -114, 0, 114, 0, [0, '#1e1b4b', 0.5, '#4c1d95', 1, '#2e1065']);
      ctx.fill();
      ctx.strokeStyle = '#e2b874';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Tall crooked steeple crown
      ctx.beginPath();
      ctx.moveTo(-48, 2);
      ctx.quadraticCurveTo(-28, -86, 32, -138);
      ctx.quadraticCurveTo(8, -68, 48, 2);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, -40, -130, 48, 4, [0, '#a855f7', 0.45, '#3b0764', 1, '#1e1b4b']);
      ctx.fill();
      ctx.strokeStyle = '#e2b874';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Crescent moon brooch on hat band
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-8, -16, 10, 0.3, Math.PI * 1.7);
      ctx.fill();
      ctx.restore();
    }

    // ============================================================================
    // 5. CHIRON (4★) — Bastion of the Starwall
    // Silhouette: Towering broad heavy armor + colossal hexagonal cathedral tower shield + upright spear
    // ============================================================================
    function drawChiron(ctx) {
      // Tall upright halberd/spear on right
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(356, 62);
      ctx.lineTo(356, 540);
      ctx.stroke();
      drawPolygon(ctx, [[356, 40], [374, 104], [356, 134], [338, 104]], '#e2e8f0', '#818cf8', 2);

      // Broad armored legs & cape
      drawPolygon(ctx, [[168, 360], [312, 360], [336, 536], [148, 536]], '#1e1b4b', '#6366f1', 2);
      drawPolygon(ctx, [[192, 370], [238, 370], [230, 542], [180, 542]], '#334155', '#cbd5e1', 2);
      drawPolygon(ctx, [[262, 370], [308, 370], [318, 542], [268, 542]], '#334155', '#cbd5e1', 2);

      // Massive broad torso & towering spiked paladin pauldrons
      drawPolygon(ctx, [[174, 198], [326, 198], [306, 372], [194, 372]],
        linearGrad(ctx, 174, 198, 326, 372, [0, '#475569', 0.5, '#1e293b', 1, '#312e81']), '#cbd5e1', 2);
      // Left & Right giant spiked shoulders
      drawPolygon(ctx, [[122, 184], [192, 162], [202, 246], [134, 248]], '#334155', '#e2e8f0', 2);
      drawPolygon(ctx, [[304, 162], [378, 184], [366, 248], [298, 246]], '#334155', '#e2e8f0', 2);

      // Crested Closed Knight Helm
      drawPolygon(ctx, [[222, 126], [278, 126], [286, 176], [250, 202], [214, 176]], '#475569', '#e2e8f0', 2);
      drawPolygon(ctx, [[250, 82], [262, 128], [238, 128]], '#818cf8', '#e2e8f0', 1.5);
      // Glowing T-visor
      drawPolygon(ctx, [[228, 154], [272, 154], [272, 162], [254, 162], [254, 184], [246, 184], [246, 162], [228, 162]], '#a5b4fc');

      // COLOSSAL Hexagonal Cathedral Tower Shield dominating the left side!
      const shieldGrad = linearGrad(ctx, 56, 190, 224, 520, [
        0, '#e2e8f0',
        0.35, '#4f46e5',
        0.75, '#1e1b4b',
        1, '#312e81'
      ]);
      drawPolygon(ctx, [
        [140, 178],
        [226, 220],
        [218, 444],
        [140, 526],
        [62, 444],
        [54, 220]
      ], shieldGrad, '#e2e8f0', 4);
      // Inner glowing amethyst-indigo bastion emblem
      drawPolygon(ctx, [
        [140, 220],
        [194, 248],
        [188, 424],
        [140, 480],
        [92, 424],
        [86, 248]
      ], '#0f172a', '#818cf8', 2.5);
      drawStar4(ctx, 140, 338, 34, 11, '#c7d2fe');
    }

    // ============================================================================
    // 6. SYLVIA (4★) — Nocturne Owl Ranger
    // Silhouette: Nimble archer + tall drawn crescent recurve longbow + perched horned owl with spread wings on shoulder + fluttering scarf
    // ============================================================================
    function drawSylvia(ctx) {
      // Fluttering twin moonlight scarf ribbons streaming right
      ctx.beginPath();
      ctx.moveTo(212, 210);
      ctx.bezierCurveTo(286, 196, 346, 232, 404, 198);
      ctx.lineTo(382, 236);
      ctx.bezierCurveTo(324, 260, 268, 228, 214, 238);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, 212, 210, 404, 220, [0, '#581c87', 1, '#10b981']);
      ctx.fill();

      // Nimble archer stance (side-turned lean)
      drawPolygon(ctx, [[192, 342], [224, 342], [182, 536], [150, 534]], '#1e1b4b', '#a855f7', 1.6);
      drawPolygon(ctx, [[224, 342], [256, 342], [294, 534], [262, 536]], '#1e1b4b', '#a855f7', 1.6);
      // Ranger tunic & asymmetrical hood-cloak
      drawPolygon(ctx, [[184, 210], [254, 216], [272, 368], [174, 376]],
        linearGrad(ctx, 180, 210, 272, 376, [0, '#3b0764', 0.65, '#1e1b4b', 1, '#065f46']), '#c084fc', 1.8);

      // PERCHED HORNED OWL with half-spread wings on her raised right shoulder! (Unmistakable Silhouette!)
      ctx.save();
      ctx.translate(292, 168);
      // Spread owl wings
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(46, -54, 108, -44);
      ctx.quadraticCurveTo(86, 8, 22, 26);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, 0, -40, 108, 26, [0, '#e2e8f0', 0.6, '#64748b', 1, '#3b0764']);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.quadraticCurveTo(-36, -42, -62, -26);
      ctx.quadraticCurveTo(-44, 10, -12, 24);
      ctx.closePath();
      ctx.fillStyle = '#475569';
      ctx.fill();
      // Owl body & horned head
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, 14, 18, 26, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -14, 15, 0, Math.PI * 2);
      ctx.fill();
      // Owl ear tufts
      drawPolygon(ctx, [[-12, -22], [-18, -38], [-4, -26]], '#cbd5e1');
      drawPolygon(ctx, [[12, -22], [18, -38], [4, -26]], '#cbd5e1');
      // Glowing emerald owl eyes
      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.arc(-6, -15, 3.5, 0, Math.PI * 2); ctx.arc(6, -15, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Head & ranger hood
      drawFace(ctx, 214, 178, 20, '#f8fafc', '#10b981');
      ctx.beginPath();
      ctx.moveTo(186, 174);
      ctx.quadraticCurveTo(214, 134, 246, 166);
      ctx.lineTo(240, 198);
      ctx.lineTo(226, 166);
      ctx.lineTo(192, 186);
      ctx.closePath();
      ctx.fillStyle = '#581c87';
      ctx.fill();

      // TALL Curved Crescent Recurve Longbow held prominently to the left!
      ctx.save();
      ctx.strokeStyle = linearGrad(ctx, 64, 72, 132, 470, [0, '#ecfdf5', 0.5, '#c084fc', 1, '#581c87']);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(154, 76);
      ctx.bezierCurveTo(64, 136, 56, 214, 96, 266);
      ctx.bezierCurveTo(56, 326, 68, 412, 162, 468);
      ctx.stroke();
      // Taut glowing bowstring pulled back + luminous emerald moon-arrow!
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(154, 76);
      ctx.lineTo(192, 266);
      ctx.lineTo(162, 468);
      ctx.stroke();
      // Glowing arrow
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(194, 266);
      ctx.lineTo(44, 266);
      ctx.stroke();
      drawPolygon(ctx, [[28, 266], [56, 256], [50, 266], [56, 276]], '#ecfdf5');
      ctx.restore();
    }

    // ============================================================================
    // 7. ORPHEO (4★) — Clockwork Puppeteer
    // Silhouette: Tall slender gentleman with HIGH TOP-HAT + GIANT HORIZONTAL WINDING KEY protruding from back + raised marionette crossbar
    // ============================================================================
    function drawOrpheo(ctx) {
      const cx = 224;

      // GIANT Brass Wind-Up Key protruding dramatically to the left from his back!
      ctx.save();
      ctx.translate(cx - 28, 268);
      ctx.fillStyle = linearGrad(ctx, -165, -50, 0, 50, [0, '#fef3c7', 0.5, '#f59e0b', 1, '#92400e']);
      ctx.fillRect(-108, -11, 108, 22);
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(-136, -34, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-136, 34, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Tall slender legs & swallowtail coat
      drawPolygon(ctx, [[cx - 22, 344], [cx - 4, 344], [cx - 12, 540], [cx - 28, 540]], '#18181b');
      drawPolygon(ctx, [[cx + 4, 344], [cx + 22, 344], [cx + 30, 540], [cx + 12, 540]], '#18181b');

      // Flared swallowtail coattails
      ctx.beginPath();
      ctx.moveTo(cx - 26, 304);
      ctx.lineTo(cx - 88, 494);
      ctx.lineTo(cx - 32, 466);
      ctx.lineTo(cx - 6, 356);
      ctx.lineTo(cx + 6, 356);
      ctx.lineTo(cx + 38, 472);
      ctx.lineTo(cx + 84, 502);
      ctx.lineTo(cx + 26, 304);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, cx, 210, cx, 500, [0, '#4a044e', 0.55, '#1e1b4b', 1, '#86198f']);
      ctx.fill();
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tailored waistcoat torso
      drawPolygon(ctx, [[cx - 26, 210], [cx + 26, 210], [cx + 20, 326], [cx - 20, 326]], '#3b0764', '#f59e0b', 2);

      // Raised right arm holding Marionette Crossbar with glowing strings!
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 22, 224);
      ctx.lineTo(cx + 76, 198);
      ctx.lineTo(cx + 114, 152);
      ctx.stroke();

      // Wooden/gold marionette crossbar & hanging luminous strings
      ctx.save();
      ctx.translate(cx + 124, 154);
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-42, -14); ctx.lineTo(42, 14);
      ctx.moveTo(-14, 34); ctx.lineTo(14, -34);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 171, 252, 0.9)';
      ctx.lineWidth = 1.6;
      for (const sx of [-36, -12, 12, 36]) {
        ctx.beginPath();
        ctx.moveTo(sx, sx * 0.3);
        ctx.lineTo(sx * 0.8, 224);
        ctx.stroke();
      }
      // Tiny luminous silhouette doll charm at string bottom
      drawStar4(ctx, 0, 232, 16, 6, '#e879f9');
      ctx.restore();

      // Face with monocle
      drawFace(ctx, cx, 180, 19, '#faf5ff', '#e879f9');
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + 7, 182, 7, 0, Math.PI * 2);
      ctx.stroke();

      // TALL Iconic Top-Hat (Unmistakable vertical silhouette!)
      ctx.save();
      ctx.translate(cx, 156);
      ctx.rotate(-0.06);
      drawPolygon(ctx, [[-44, 0], [44, 0], [40, 10], [-40, 10]], '#1e1b4b', '#fcd34d', 2);
      drawPolygon(ctx, [[-26, 0], [-34, -84], [34, -84], [26, 0]],
        linearGrad(ctx, 0, -84, 0, 0, [0, '#4a044e', 1, '#0f172a']), '#fcd34d', 2);
      // Magenta ribbon band
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(-27, -14, 54, 12);
      ctx.restore();
    }

    // ============================================================================
    // 8. ROWAN (3★) — Belfry Lantern Keeper
    // Silhouette: Slightly hunched hooded watcher in wide bell-shaped rain poncho + tall hooked crook with hanging lantern far right
    // ============================================================================
    function drawRowan(ctx, forSilhouette = false) {
      // Boots beneath bell poncho
      drawPolygon(ctx, [[146, 446], [174, 446], [166, 534], [136, 534]], '#1e293b');
      drawPolygon(ctx, [[202, 446], [232, 446], [244, 534], [214, 534]], '#1e293b');

      // Wide bell-shaped hooded rain poncho (unmistakable bell silhouette!)
      ctx.beginPath();
      ctx.moveTo(156, 190);
      ctx.bezierCurveTo(106, 250, 82, 366, 68, 456);
      ctx.quadraticCurveTo(186, 488, 286, 448);
      ctx.bezierCurveTo(268, 356, 244, 246, 212, 190);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, 180, 190, 180, 470, [0, '#1e293b', 0.55, '#334155', 1, '#0f766e']);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Deep pointed watcher hood leaning slightly forward
      ctx.beginPath();
      ctx.moveTo(148, 206);
      ctx.quadraticCurveTo(136, 126, 196, 122);
      ctx.quadraticCurveTo(240, 132, 232, 196);
      ctx.lineTo(192, 216);
      ctx.closePath();
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Warm amber eyes gleaming under dark hood shadow
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(198, 174, 3.2, 0, Math.PI * 2);
      ctx.arc(214, 174, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Tall Hooked Iron Shepherd's Crook reaching high and forward!
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(278, 536);
      ctx.lineTo(304, 152);
      ctx.arc(338, 152, 34, Math.PI, 0.25);
      ctx.stroke();

      // Hanging Glowing Brass Lantern suspended from hook!
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(370, 166);
      ctx.lineTo(370, 214);
      ctx.stroke();

      if (!forSilhouette) {
        const glow = radialGrad(ctx, 370, 248, 4, 370, 248, 56, [
          0, '#fffbeb',
          0.35, 'rgba(251, 191, 36, 0.85)',
          1, 'rgba(251, 191, 36, 0)'
        ]);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(370, 248, 56, 0, Math.PI * 2);
        ctx.fill();
      }

      drawPolygon(ctx, [[348, 224], [392, 224], [384, 274], [356, 274]], '#fef3c7', '#475569', 3);
      drawPolygon(ctx, [[344, 224], [370, 206], [396, 224]], '#475569');
      drawPolygon(ctx, [[352, 274], [388, 274], [370, 290]], '#475569');
    }

    // ============================================================================
    // 9. TESSA (3★) — Rooftop Twin-Blade Acrobat
    // Silhouette: Compact airborne crouching leap + spiky twin high ponytails + dual wide-spread curved reverse daggers (X silhouette!)
    // ============================================================================
    function drawTessa(ctx) {
      // High spiky twin ponytails flying upward-outward!
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(220 + dir * 18, 148);
        ctx.quadraticCurveTo(220 + dir * 72, 92, 220 + dir * 116, 126);
        ctx.quadraticCurveTo(220 + dir * 76, 148, 220 + dir * 92, 184);
        ctx.quadraticCurveTo(220 + dir * 50, 166, 220 + dir * 22, 174);
        ctx.closePath();
        ctx.fillStyle = linearGrad(ctx, 220, 100, 220 + dir * 116, 184, [0, '#e0f2fe', 0.5, '#38bdf8', 1, '#1d4ed8']);
        ctx.fill();
      }

      // Dynamic crouched airborne legs tucked mid-leap!
      drawPolygon(ctx, [[192, 306], [126, 360], [166, 444], [198, 434], [168, 366], [220, 326]], '#1e293b', '#38bdf8', 2);
      drawPolygon(ctx, [[236, 306], [312, 344], [280, 442], [248, 432], [272, 358], [218, 326]], '#0f172a', '#38bdf8', 2);

      // Compact acrobat vest & short scarf
      drawPolygon(ctx, [[188, 210], [252, 210], [242, 316], [198, 316]], '#1e3a8a', '#7dd3fc', 2);

      // Outstretched arms holding TWO large curved reverse-grip daggers forming an unmistakable X!
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(220 + dir * 24, 226);
        ctx.lineTo(220 + dir * 94, 250);
        ctx.stroke();

        // Sweeping curved crescent dagger blade
        ctx.save();
        ctx.translate(220 + dir * 96, 250);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-12, -8);
        ctx.quadraticCurveTo(54, -44, 106, -92);
        ctx.quadraticCurveTo(84, -18, 12, 16);
        ctx.closePath();
        ctx.fillStyle = linearGrad(ctx, 0, 0, 106, -92, [0, '#0284c7', 0.65, '#bae6fd', 1, '#ffffff']);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // Head & playful scarf
      drawFace(ctx, 220, 176, 20, '#fef2f2', '#38bdf8');
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(220, 166, 22, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // ============================================================================
    // 10. BRAM (3★) — Bronze Bellsmith
    // Silhouette: Wide stocky stance + HUGE cylindrical forge hammer slung horizontally across shoulders + thick square beard + heavy flared apron
    // ============================================================================
    function drawBram(ctx) {
      const cx = 220;

      // HUGE Horizontal Cylindrical Forge Hammer slung across his shoulders! (Unmistakable T-bar Silhouette!)
      ctx.save();
      ctx.translate(cx, 204);
      ctx.rotate(-0.14);
      // Thick oak handle
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-178, -9, 340, 18);
      // Massive riveted bronze-iron cylindrical hammerhead on right
      const headGrad = linearGrad(ctx, 74, -56, 174, 56, [0, '#fed7aa', 0.35, '#b45309', 0.8, '#451a03', 1, '#78350f']);
      drawPolygon(ctx, [
        [76, -54],
        [172, -54],
        [182, -38],
        [182, 38],
        [172, 54],
        [76, 54],
        [66, 38],
        [66, -38]
      ], headGrad, '#fb923c', 2.4);
      // Glowing forge rune seam on hammer
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(124, -46); ctx.lineTo(124, 46);
      ctx.stroke();
      ctx.restore();

      // Wide sturdy planted boots
      drawPolygon(ctx, [[132, 434], [186, 434], [174, 538], [116, 538]], '#1e293b', '#64748b', 2);
      drawPolygon(ctx, [[254, 434], [308, 434], [324, 538], [266, 538]], '#1e293b', '#64748b', 2);

      // Stocky broad smith torso & flaring heavy leather apron
      drawPolygon(ctx, [[146, 208], [294, 208], [326, 456], [114, 456]],
        linearGrad(ctx, cx, 208, cx, 456, [0, '#475569', 0.45, '#334155', 1, '#7c2d12']), '#fb923c', 2.2);
      // Muscular folded arms gripping hammer handle
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(148, 240); ctx.lineTo(110, 224);
      ctx.moveTo(292, 240); ctx.lineTo(318, 198);
      ctx.stroke();

      // Head + Welder Goggles + Thick Square Beard!
      drawFace(ctx, cx, 166, 24, '#f5d0b5', '#fb923c');
      // Thick unmistakable square beard
      drawPolygon(ctx, [
        [cx - 26, 172],
        [cx + 26, 172],
        [cx + 32, 232],
        [cx, 246],
        [cx - 32, 232]
      ], '#475569', '#94a3b8', 2);
      // Brass smith goggles resting on forehead
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 26, 134, 52, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx - 12, 142, 8, 0, Math.PI * 2);
      ctx.arc(cx + 12, 142, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // ============================================================================
    // 11. IRIS (3★) — Floating Archive Scribe
    // Silhouette: Slim upright robed scholar + open grimoire at chest + TWO FLAPPING OPEN BOOKS like wings above shoulders!
    // ============================================================================
    function drawIris(ctx) {
      const cx = 220;

      // TWO Floating Open Books flapping like butterfly/angel wings above her shoulders! (Signature Silhouette!)
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + dir * 108, 168);
        ctx.rotate(dir * 0.24);
        // Open book cover & fanning pages
        drawPolygon(ctx, [[-48, -32], [0, -14], [48, -32], [44, 28], [0, 38], [-44, 28]], '#0f766e', '#5eead4', 2);
        drawPolygon(ctx, [[-42, -26], [0, -10], [42, -26], [38, 22], [0, 30], [-38, 22]], '#fef3c7', '#94a3b8', 1.4);
        ctx.strokeStyle = '#0d9488';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -10); ctx.lineTo(0, 30);
        ctx.stroke();
        ctx.restore();
      }

      // Slim vertical scholar robe with teal stole
      drawPolygon(ctx, [
        [cx - 24, 206],
        [cx + 24, 206],
        [cx + 58, 534],
        [cx - 58, 534]
      ], linearGrad(ctx, cx, 206, cx, 534, [0, '#134e4a', 0.6, '#0f172a', 1, '#0d9488']), '#5eead4', 2);
      drawPolygon(ctx, [[cx - 10, 214], [cx + 10, 214], [cx + 14, 524], [cx - 14, 524]], '#fef3c7');

      // Giant Open Grimoire held open at chest
      drawPolygon(ctx, [[cx - 64, 258], [cx, 276], [cx + 64, 258], [cx + 56, 336], [cx, 348], [cx - 56, 336]], '#0f766e', '#5eead4', 2);
      drawPolygon(ctx, [[cx - 56, 264], [cx, 280], [cx + 56, 264], [cx + 50, 328], [cx, 340], [cx - 50, 328]], '#fef3c7');
      drawStar4(ctx, cx, 250, 12, 4, '#5eead4');

      // Neat braided bun hair + round scholar spectacles
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.arc(cx, 134, 15, 0, Math.PI * 2); // high top bun!
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, 168, 24, 0, Math.PI * 2);
      ctx.fill();
      drawFace(ctx, cx, 174, 20, '#fefce8', '#0d9488');
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx - 8, 176, 6.5, 0, Math.PI * 2);
      ctx.arc(cx + 8, 176, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ============================================================================
    // 12. GAREN (3★) — Watchtower Pikeman
    // Silhouette: Disciplined upright vertical soldier + VERY TALL VERTICAL LANCE WITH TRIANGULAR PENNANT BANNER + plumed helmet crest + triangular half-cape
    // ============================================================================
    function drawGaren(ctx) {
      const cx = 188;

      // VERY TALL Vertical Lance + Large Fluttering Triangular Pennant Banner on the right!
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(304, 34);
      ctx.lineTo(304, 544);
      ctx.stroke();
      // Lance spearhead
      drawPolygon(ctx, [[304, 18], [316, 78], [304, 96], [292, 78]], '#f8fafc', '#60a5fa', 1.8);
      // Iconic large triangular fluttering pennant flag
      ctx.beginPath();
      ctx.moveTo(307, 94);
      ctx.quadraticCurveTo(366, 108, 412, 134);
      ctx.quadraticCurveTo(364, 162, 307, 178);
      ctx.closePath();
      ctx.fillStyle = linearGrad(ctx, 307, 94, 412, 140, [0, '#1e3a8a', 0.65, '#3b82f6', 1, '#93c5fd']);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Triangular half-cape sweeping cleanly to the left
      drawPolygon(ctx, [
        [cx - 26, 204],
        [cx - 102, 412],
        [cx - 18, 390],
        [cx + 12, 224]
      ], '#1e3a8a', '#93c5fd', 2);

      // Upright disciplined armored soldier stance
      drawPolygon(ctx, [[cx - 26, 356], [cx - 4, 356], [cx - 8, 540], [cx - 32, 540]], '#334155', '#94a3b8', 1.8);
      drawPolygon(ctx, [[cx + 4, 356], [cx + 26, 356], [cx + 34, 540], [cx + 8, 540]], '#334155', '#94a3b8', 1.8);
      drawPolygon(ctx, [[cx - 32, 204], [cx + 32, 204], [cx + 26, 362], [cx - 26, 362]],
        linearGrad(ctx, cx - 32, 204, cx + 32, 362, [0, '#94a3b8', 0.5, '#334155', 1, '#1e3a8a']), '#f1f5f9', 2);

      // Extended arm holding the vertical lance
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 28, 226);
      ctx.lineTo(298, 252);
      ctx.stroke();

      // Plumed Watchtower Helmet
      drawFace(ctx, cx, 174, 19, '#f1f5f9', '#60a5fa');
      ctx.beginPath();
      ctx.arc(cx, 166, 23, Math.PI * 0.92, Math.PI * 2.08);
      ctx.closePath();
      ctx.fillStyle = '#94a3b8';
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Flowing helmet plume sweeping back
      ctx.beginPath();
      ctx.moveTo(cx, 144);
      ctx.quadraticCurveTo(cx - 12, 92, cx - 64, 118);
      ctx.quadraticCurveTo(cx - 22, 128, cx - 6, 152);
      ctx.closePath();
      ctx.fillStyle = '#60a5fa';
      ctx.fill();
    }

    const DRAWERS = {
      solaris: drawSolaris,
      nereid: drawNereid,
      vesper: drawVesper,
      myrrh: drawMyrrh,
      chiron: drawChiron,
      sylvia: drawSylvia,
      orpheo: drawOrpheo,
      rowan: drawRowan,
      tessa: drawTessa,
      bram: drawBram,
      iris: drawIris,
      garen: drawGaren
    };

    /**
     * Returns a cached offscreen canvas of the character illustration (440x580).
     * mode: 'full' | 'silhouette' | 'glow-silhouette'
     */
    function getCharacterSprite(characterId, mode = 'full', tintColor = null) {
      const key = `${characterId}__${mode}__${tintColor || ''}`;
      const cached = spriteCache.get(key);
      if (cached) return cached;

      const isSil = mode !== 'full';
      const baseKey = `${characterId}__${isSil ? 'silbase' : 'full'}__`;
      let baseCanvas = spriteCache.get(baseKey);
      if (!baseCanvas) {
        baseCanvas = createOffscreen(ART_W, ART_H);
        const bctx = baseCanvas.getContext('2d');
        const drawer = DRAWERS[characterId] || drawSolaris;
        bctx.save();
        drawer(bctx, isSil);
        bctx.restore();
        spriteCache.set(baseKey, baseCanvas);
      }

      if (mode === 'full') {
        return baseCanvas;
      }

      const out = createOffscreen(ART_W, ART_H);
      const ctx = out.getContext('2d');
      ctx.drawImage(baseCanvas, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      if (mode === 'silhouette') {
        ctx.fillStyle = tintColor || '#07090f';
      } else {
        const ch = CHARACTERS_BY_ID[characterId];
        ctx.fillStyle = tintColor || (ch ? ch.palette.primary : '#ffffff');
      }
      ctx.fillRect(0, 0, ART_W, ART_H);
      ctx.globalCompositeOperation = 'source-over';

      spriteCache.set(key, out);
      return out;
    }

    /**
     * Draws a character sprite cleanly centered and fitted into a target rect (with optional subtle breathing).
     */
    function drawCharacterFitted(ctx, characterId, cx, cy, targetHeight, opts = {}) {
      const mode = opts.mode || 'full';
      const tint = opts.tint || null;
      const sprite = getCharacterSprite(characterId, mode, tint);
      const scale = targetHeight / ART_H;
      const drawW = ART_W * scale;
      const drawH = ART_H * scale;
      const breatheY = opts.breathePhase ? Math.sin(opts.breathePhase) * (targetHeight * 0.012) : 0;

      ctx.save();
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      ctx.translate(cx + (opts.offsetX || 0), cy + (opts.offsetY || 0) + breatheY);
      if (opts.rotation) ctx.rotate(opts.rotation);
      if (opts.scaleX || opts.scaleY) ctx.scale(opts.scaleX || 1, opts.scaleY || 1);
      if (opts.shadowColor) {
        ctx.shadowColor = opts.shadowColor;
        ctx.shadowBlur = opts.shadowBlur || 24;
      }
      ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    return {
    getCharacterSprite,
    drawCharacterFitted,
    ART_W,
    ART_H
    };
  })();

  // --- Module: cinematics.js ---
  __mods["cinematics.js"] = (function () {
    // Exclusive 8.6s–8.8s 5-Star Character Entrance Cinematics.
    // All three (Solaris, Nereid, Vesper) have COMPLETELY different:
    // - Composition (Monumental Vertical Symmetry vs Diagonal S-Curve Underwater Flow vs Kinetic Fractured Slash Cut-ins)
    // - Color Palette (Obsidian/Gold/Ivory vs Abyssal Blue/Cyan/Jade vs Charcoal/Crimson/Razor White)
    // - Motion Language (Slow Gravity Eclipse Collapse vs Fluid Caustic Sine Waves vs Staccato Clockwork + Blade Splits)

    const { drawCharacterFitted } = __mods["illustrations.js"];
    const { getCharacterById } = __mods["characters.js"];

    function clamp01(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }

    function easeOutCubic(t) {
      const x = clamp01(t);
      return 1 - Math.pow(1 - x, 3);
    }

    function easeInOutQuad(t) {
      const x = clamp01(t);
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    }

    function easeOutBack(t) {
      const x = clamp01(t);
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }

    // Deterministic pseudo-random helper so cinematics are 100% reproducible frame-for-frame!
    function hash(i) {
      const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    }

    function fireBeat(firedSet, beatKey, onBeat, characterId) {
      if (!firedSet || firedSet.has(beatKey)) return;
      firedSet.add(beatKey);
      if (onBeat) onBeat(characterId, beatKey);
    }

    // ============================================================================
    // 1. SOLARIS (8600ms) — SOLAR CORONA DESCENT
    // Composition: Symmetrical Vertical Monumental Axis
    // Palette: Obsidian Black / Molten Gold / Incandescent White / Vermilion Ember
    // Motion: Slow Gravity Reversal -> Vertical Sun-Pillar -> Staggered 6-Ray Ignition -> Levitation
    // ============================================================================
    function renderSolarisCinematic(ctx, W, H, tMs, durMs, firedBeats, onBeat) {
      const cx = W * 0.5;
      const s = tMs / 1000; // seconds

      fireBeat(firedBeats, 'open', onBeat, 'solaris');
      if (s >= 2.2) fireBeat(firedBeats, 'pillar', onBeat, 'solaris');
      for (let i = 0; i < 6; i++) {
        if (s >= 4.65 + i * 0.24) fireBeat(firedBeats, `ray_${i}`, onBeat, 'solaris');
      }
      if (s >= 6.45) fireBeat(firedBeats, 'reveal', onBeat, 'solaris');

      // Deep obsidian-amber cathedral void backdrop
      const bg = ctx.createRadialGradient(cx, H * 0.34, 10, cx, H * 0.45, H * 0.85);
      const glowIntensity = s < 2.2 ? easeOutCubic(s / 2.2) * 0.45 : s < 6.5 ? 0.65 : 0.92;
      bg.addColorStop(0, `rgba(120, 53, 15, ${glowIntensity})`);
      bg.addColorStop(0.45, '#140b07');
      bg.addColorStop(1, '#050406');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle vertical cathedral architectural shafts
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
      ctx.lineWidth = 1;
      for (const offset of [-0.36, -0.22, 0.22, 0.36]) {
        ctx.beginPath();
        ctx.moveTo(cx + W * offset, 0);
        ctx.lineTo(cx + W * offset, H);
        ctx.stroke();
      }
      ctx.restore();

      // Reverse-gravity golden ash motes drifting solemnly UPWARD
      ctx.save();
      for (let i = 0; i < 58; i++) {
        const px = hash(i * 3 + 1) * W;
        const speedY = 26 + hash(i * 3 + 2) * 58;
        const py = (H + hash(i * 3 + 3) * H - s * speedY) % (H + 40) - 20;
        const r = 1.2 + hash(i * 7) * 2.4;
        const alpha = 0.25 + 0.65 * Math.sin(s * 3 + i) * 0.5 + 0.3;
        ctx.fillStyle = i % 3 === 0 ? `rgba(255, 251, 235, ${alpha})` : `rgba(251, 191, 36, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px + Math.sin(s * 1.4 + i) * 6, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Act 1 & 2 (0.0s - 6.5s): Blazing Eclipse Disk + Interlocking Monumental Sun-Rings
      const eclipseY = H * (0.28 + easeInOutQuad((s - 2.0) / 2.2) * 0.11);
      const eclipseR = W * (0.14 + easeOutCubic(s / 2.1) * 0.14);

      // Solar corona behind eclipse
      const corona = ctx.createRadialGradient(cx, eclipseY, eclipseR * 0.7, cx, eclipseY, eclipseR * 2.9);
      corona.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
      corona.addColorStop(0.28, 'rgba(251, 191, 36, 0.75)');
      corona.addColorStop(0.62, 'rgba(234, 88, 12, 0.25)');
      corona.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, eclipseY, eclipseR * 2.9, 0, Math.PI * 2);
      ctx.fill();

      // Three monumental concentric geometric astrolabe sun-rings interlocking
      if (s >= 1.1) {
        const ringAlpha = easeOutCubic((s - 1.1) / 1.2);
        ctx.save();
        ctx.translate(cx, eclipseY);
        ctx.globalAlpha = ringAlpha;
        const radii = [eclipseR * 1.35, eclipseR * 1.72, eclipseR * 2.05];
        const speeds = [0.22, -0.16, 0.11];
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          ctx.save();
          ctx.rotate(s * speeds[rIdx] + rIdx);
          ctx.strokeStyle = rIdx === 1 ? '#fffbeb' : '#fbbf24';
          ctx.lineWidth = rIdx === 0 ? 2.4 : 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, radii[rIdx], 0.2, Math.PI * 1.85);
          ctx.stroke();
          // Engraved cardinal solar notches
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            const inner = radii[rIdx] - 5;
            const outer = radii[rIdx] + (k % 3 === 0 ? 11 : 5);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
            ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // Act 2 (2.2s - 6.6s): Towering Vertical Sun-Beam Pillar splitting the entire viewport!
      if (s >= 2.2) {
        const pillarT = easeOutCubic((s - 2.2) / 0.85);
        const fadeOut = s > 6.5 ? 1 - easeOutCubic((s - 6.5) / 1.2) * 0.55 : 1;
        const beamHalfW = W * (0.04 + 0.15 * Math.sin(clamp01((s - 2.2) / 4.2) * Math.PI * 0.7)) * fadeOut;
        const beamH = H * pillarT;
        const beamGrad = ctx.createLinearGradient(cx - beamHalfW * 2.2, 0, cx + beamHalfW * 2.2, 0);
        beamGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
        beamGrad.addColorStop(0.32, `rgba(251, 191, 36, ${0.42 * fadeOut})`);
        beamGrad.addColorStop(0.5, `rgba(255, 251, 235, ${0.9 * fadeOut})`);
        beamGrad.addColorStop(0.68, `rgba(251, 191, 36, ${0.42 * fadeOut})`);
        beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(cx - beamHalfW * 2.2, 0, beamHalfW * 4.4, beamH);
      }

      // Dark eclipse core disk
      ctx.fillStyle = '#09070a';
      ctx.beginPath();
      ctx.arc(cx, eclipseY, eclipseR * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Act 3 (4.2s - 6.45s): Iconic Silhouette Reveal + 6 Symmetrical Golden Lance-Rays Igniting!
      if (s >= 4.2) {
        const rayAngles = [-2.42, -2.04, -1.72, -1.42, -1.10, -0.72];
        for (let i = 0; i < 6; i++) {
          const startRay = 4.65 + i * 0.24;
          if (s < startRay) continue;
          const rt = easeOutCubic((s - startRay) / 0.35);
          const a = rayAngles[i];
          ctx.save();
          ctx.translate(cx, eclipseY + H * 0.08);
          ctx.rotate(a + Math.PI / 2);
          const rayGrad = ctx.createLinearGradient(0, 0, 0, -H * 0.56 * rt);
          rayGrad.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
          rayGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.65)');
          rayGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-10 * rt, -H * 0.56 * rt);
          ctx.lineTo(10 * rt, -H * 0.56 * rt);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Expanding halo shockwave per ray
          const waveT = clamp01((s - startRay) / 0.7);
          if (waveT < 1) {
            ctx.strokeStyle = `rgba(255, 251, 235, ${(1 - waveT) * 0.55})`;
            ctx.lineWidth = 2.5 * (1 - waveT);
            ctx.beginPath();
            ctx.arc(cx, eclipseY, eclipseR * (0.9 + waveT * 2.2), 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Silhouette rising cleanly inside the solar core (4.2s -> 6.45s), then FULL character!
        const revealPhase = s >= 6.45;
        const appearT = easeOutCubic((s - 4.2) / 0.85);
        const charH = Math.min(H * 0.62, W * 1.12);
        const charY = H * 0.49 - (1 - appearT) * 28;

        if (!revealPhase) {
          drawCharacterFitted(ctx, 'solaris', cx, charY, charH, {
            mode: 'silhouette',
            tint: '#09070a',
            alpha: appearT,
            shadowColor: '#fbbf24',
            shadowBlur: 28
          });
        } else {
          const revT = easeOutCubic((s - 6.45) / 0.55);
          drawCharacterFitted(ctx, 'solaris', cx, charY, charH * (1.06 - revT * 0.06), {
            mode: 'full',
            alpha: 1,
            breathePhase: s * 2.1,
            shadowColor: 'rgba(251, 191, 36, 0.75)',
            shadowBlur: 32
          });
        }
      }

      // Incandescent white-gold unveil flash at 6.45s
      if (s >= 6.38 && s <= 7.25) {
        const flash = s < 6.52 ? clamp01((s - 6.38) / 0.14) : 1 - easeOutCubic((s - 6.52) / 0.73);
        ctx.fillStyle = `rgba(255, 251, 235, ${flash * 0.92})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Act 4 (6.75s - 8.6s): Symmetrical Golden Cathedral Title Plaque
      if (s >= 6.75) {
        const ch = getCharacterById('solaris');
        const tt = easeOutCubic((s - 6.75) / 0.65);
        ctx.save();
        ctx.globalAlpha = tt;
        const bottomY = H * 0.85;
        // Filigree divider line
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 110 * tt, bottomY - 38);
        ctx.lineTo(cx + 110 * tt, bottomY - 38);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = '600 12px Georgia, serif';
        ctx.fillText('★★★★★   S O L A R I S', cx, bottomY - 48);
        ctx.fillStyle = '#fffbeb';
        ctx.font = '700 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.name, cx, bottomY - 6);
        ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
        ctx.font = '500 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.title, cx, bottomY + 18);
        ctx.restore();
      }
    }

    // ============================================================================
    // 2. NEREID (8600ms) — ABYSSAL CURRENT & BIOLUMINESCENT SURGE
    // Composition: Diagonal Flowing S-Curve Underwater Pan (Lower-Left -> Upper-Right)
    // Palette: Deep Prussian Blue / Electric Cyan / Seafoam Jade / Pearl Iridescence
    // Motion: Undulating Caustic Light Shafts -> Sweeping Silk Wave Ribbons -> Harp Sonic Ripples
    // ============================================================================
    function renderNereidCinematic(ctx, W, H, tMs, durMs, firedBeats, onBeat) {
      const s = tMs / 1000;

      fireBeat(firedBeats, 'open', onBeat, 'nereid');
      if (s >= 2.15) fireBeat(firedBeats, 'surge', onBeat, 'nereid');
      if (s >= 4.55) fireBeat(firedBeats, 'harp', onBeat, 'nereid');
      if (s >= 6.55) fireBeat(firedBeats, 'reveal', onBeat, 'nereid');

      // Deep abyssal oceanic gradient (angled diagonally!)
      const bg = ctx.createLinearGradient(0, H, W, 0);
      bg.addColorStop(0, '#020814');
      bg.addColorStop(0.5, '#041c32');
      bg.addColorStop(1, '#083344');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Swaying diagonal underwater caustic sunlight shafts piercing from upper-right!
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const baseX = W * (0.15 + i * 0.16) + Math.sin(s * 0.9 + i * 1.3) * 26;
        const beamW = 28 + (i % 3) * 22;
        const alpha = (0.06 + 0.05 * Math.sin(s * 1.8 + i)) * easeOutCubic(s / 1.4);
        const grad = ctx.createLinearGradient(baseX + 120, 0, baseX - 180, H);
        grad.addColorStop(0, `rgba(165, 243, 252, ${alpha * 2.2})`);
        grad.addColorStop(0.6, `rgba(34, 211, 238, ${alpha})`);
        grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX + 80, -20);
        ctx.lineTo(baseX + 80 + beamW, -20);
        ctx.lineTo(baseX - 160 + beamW * 2.1, H + 20);
        ctx.lineTo(baseX - 160, H + 20);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Rising glowing bubbles & bioluminescent plankton drifting diagonally lower-left -> upper-right
      ctx.save();
      for (let i = 0; i < 64; i++) {
        const drift = s * (32 + hash(i * 5) * 44);
        const bx = (hash(i * 5 + 1) * W + drift * 0.45 + Math.sin(s * 2 + i) * 14) % (W + 40) - 20;
        const by = (H + hash(i * 5 + 2) * H - drift) % (H + 40) - 20;
        const r = 1.4 + hash(i * 5 + 3) * 3.8;
        ctx.strokeStyle = `rgba(165, 243, 252, ${0.25 + hash(i) * 0.5})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();
        if (i % 4 === 0) {
          ctx.fillStyle = 'rgba(45, 212, 191, 0.55)';
          ctx.fill();
        }
      }
      ctx.restore();

      // Act 2 (1.8s - 8.6s): Flowing S-Curve Silk Tidal Ribbons sweeping across the frame
      if (s >= 1.5) {
        const ribbonIn = easeOutCubic((s - 1.5) / 1.4);
        ctx.save();
        for (let r = 0; r < 4; r++) {
          const yBase = H * (0.26 + r * 0.17);
          ctx.beginPath();
          for (let x = -20; x <= W + 20; x += 14) {
            const nx = x / W;
            const wave = Math.sin(nx * 5.2 - s * (2.2 + r * 0.35) + r * 1.4) * (28 + r * 8) * ribbonIn;
            const diagOffset = (0.5 - nx) * H * 0.26;
            const y = yBase + diagOffset + wave;
            if (x === -20) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = r % 2 === 0
            ? `rgba(34, 211, 238, ${0.42 * ribbonIn})`
            : `rgba(45, 212, 191, ${0.32 * ribbonIn})`;
          ctx.lineWidth = 10 - r * 1.8;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Luminous translucent star-jellyfish silhouettes pulsing diagonally upward (2.1s - 6.6s)
      if (s >= 2.1 && s <= 7.2) {
        const jfAlpha = s < 5.8 ? easeOutCubic((s - 2.1) / 0.8) : 1 - easeOutCubic((s - 5.8) / 1.4);
        ctx.save();
        ctx.globalAlpha = jfAlpha * 0.65;
        for (let j = 0; j < 5; j++) {
          const jt = s - 2.1 - j * 0.32;
          if (jt < 0) continue;
          const jx = W * (0.14 + j * 0.18) + jt * 28;
          const jy = H * 0.92 - jt * (65 + j * 12);
          const pulse = 1 + Math.sin(s * 5 + j) * 0.12;
          ctx.strokeStyle = '#67e8f9';
          ctx.fillStyle = 'rgba(34, 211, 238, 0.26)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(jx, jy, 16 * pulse, Math.PI, Math.PI * 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          for (let t = -2; t <= 2; t++) {
            ctx.beginPath();
            ctx.moveTo(jx + t * 5, jy);
            ctx.quadraticCurveTo(jx + t * 5 + Math.sin(s * 6 + t) * 8, jy + 18, jx + t * 4, jy + 34);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Act 3 (4.3s - 6.55s): Backlit Crescent Wave Parts -> Nereid Silhouette & Harp Sonic Ripples
      if (s >= 4.3) {
        const glideT = easeOutCubic((s - 4.3) / 1.15);
        const charH = Math.min(H * 0.61, W * 1.1);
        const startX = W * 0.28;
        const endX = W * 0.51;
        const startY = H * 0.62;
        const endY = H * 0.48;
        const nx = startX + (endX - startX) * glideT;
        const ny = startY + (endY - startY) * glideT + Math.sin(s * 2.4) * 7;

        // Backlit cyan tidal crescent behind her
        const tideGlow = ctx.createRadialGradient(nx, ny, 14, nx, ny, W * 0.56);
        tideGlow.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
        tideGlow.addColorStop(0.35, 'rgba(34, 211, 238, 0.45)');
        tideGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
        ctx.fillStyle = tideGlow;
        ctx.beginPath();
        ctx.arc(nx, ny, W * 0.56, 0, Math.PI * 2);
        ctx.fill();

        // Harp sonic ripple rings emanating from her crescent harp (4.55s+)
        for (let k = 0; k < 4; k++) {
          const startR = 4.6 + k * 0.36;
          if (s < startR) continue;
          const wt = clamp01((s - startR) / 1.1);
          ctx.strokeStyle = `rgba(165, 243, 252, ${(1 - wt) * 0.8})`;
          ctx.lineWidth = 2.4 * (1 - wt);
          ctx.beginPath();
          ctx.ellipse(nx + W * 0.14, ny - H * 0.02, 24 + wt * W * 0.55, 16 + wt * W * 0.34, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (s < 6.55) {
          drawCharacterFitted(ctx, 'nereid', nx, ny, charH, {
            mode: 'silhouette',
            tint: '#031224',
            alpha: glideT,
            shadowColor: '#22d3ee',
            shadowBlur: 30
          });
        } else {
          drawCharacterFitted(ctx, 'nereid', nx, ny, charH, {
            mode: 'full',
            alpha: 1,
            breathePhase: s * 1.9,
            shadowColor: 'rgba(34, 211, 238, 0.72)',
            shadowBlur: 34
          });
        }
      }

      // Pearl-cyan bioluminescent wave bloom at 6.55s
      if (s >= 6.45 && s <= 7.35) {
        const flash = s < 6.62 ? clamp01((s - 6.45) / 0.17) : 1 - easeOutCubic((s - 6.62) / 0.73);
        ctx.fillStyle = `rgba(224, 242, 254, ${flash * 0.88})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Act 4 (6.85s - 8.6s): Flowing Wave-Crest Calligraphy Title (Asymmetric Lower-Left Anchor)
      if (s >= 6.85) {
        const ch = getCharacterById('nereid');
        const tt = easeOutCubic((s - 6.85) / 0.7);
        ctx.save();
        ctx.globalAlpha = tt;
        const tx = W * 0.1 + (1 - tt) * 24;
        const ty = H * 0.84;

        // Gentle sinusoidal wave underline
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let x = 0; x <= W * 0.76 * tt; x += 8) {
          const y = ty + 28 + Math.sin(x * 0.05 - s * 3) * 3;
          if (x === 0) ctx.moveTo(tx + x, y);
          else ctx.lineTo(tx + x, y);
        }
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#67e8f9';
        ctx.font = '600 12px Georgia, serif';
        ctx.fillText('★★★★★   N E R E I D', tx, ty - 34);
        ctx.fillStyle = '#f0f9ff';
        ctx.font = '700 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.name, tx, ty - 2);
        ctx.fillStyle = 'rgba(165, 243, 252, 0.9)';
        ctx.font = '500 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.title, tx, ty + 20);
        ctx.restore();
      }
    }

    // ============================================================================
    // 3. VESPER (8800ms) — SHATTERED CLOCKWORK & BLADE SLASH
    // Composition: High-Contrast Kinetic Diagonal Cut-Ins & Split-Screen Slashes
    // Palette: Gunmetal Charcoal / Volcanic Crimson / Razor Ink-White
    // Motion: Staccato Clockwork Ticks -> Monochrome Time-Freeze -> 3 Violent Blade Slashes -> Impact Recoil
    // ============================================================================
    function renderVesperCinematic(ctx, W, H, tMs, durMs, firedBeats, onBeat) {
      const cx = W * 0.5;
      const cy = H * 0.45;
      const s = tMs / 1000;

      // Staccato ticks at 0.15, 0.58, 1.01, 1.44, 1.87s
      for (let k = 0; k < 5; k++) {
        if (s >= 0.15 + k * 0.43) fireBeat(firedBeats, `tick_${k}`, onBeat, 'vesper');
      }
      if (s >= 2.2) fireBeat(firedBeats, 'snap', onBeat, 'vesper');
      if (s >= 4.45) fireBeat(firedBeats, 'slash_0', onBeat, 'vesper');
      if (s >= 5.05) fireBeat(firedBeats, 'slash_1', onBeat, 'vesper');
      if (s >= 5.65) fireBeat(firedBeats, 'slash_2', onBeat, 'vesper');
      if (s >= 6.6) fireBeat(firedBeats, 'reveal', onBeat, 'vesper');

      // Kinetic impact micro-shake on ticks, snap, slashes, and landing!
      let shakeAmp = 0;
      for (const impactTime of [0.58, 1.01, 1.44, 1.87, 2.2, 4.45, 5.05, 5.65, 6.6]) {
        const dt = s - impactTime;
        if (dt >= 0 && dt < 0.24) {
          const strength = impactTime >= 4.4 ? 11 : impactTime === 2.2 ? 9 : 3.5;
          shakeAmp = Math.max(shakeAmp, (1 - dt / 0.24) * strength);
        }
      }
      const shakeX = shakeAmp ? Math.sin(s * 145) * shakeAmp : 0;
      const shakeY = shakeAmp ? Math.cos(s * 173) * shakeAmp : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // Monochrome Time-Freeze inversion window (2.2s -> 2.48s)
      const isInvertedFreeze = s >= 2.2 && s < 2.46;
      ctx.fillStyle = isInvertedFreeze ? '#fafafa' : '#09070a';
      ctx.fillRect(-20, -20, W + 40, H + 40);

      // Subtle crimson vignette pulse
      if (!isInvertedFreeze) {
        const vig = ctx.createRadialGradient(cx, cy, 20, cx, cy, H * 0.78);
        vig.addColorStop(0, s >= 6.5 ? 'rgba(185, 28, 28, 0.52)' : 'rgba(127, 29, 29, 0.34)');
        vig.addColorStop(0.65, 'rgba(24, 24, 27, 0.2)');
        vig.addColorStop(1, 'rgba(9, 7, 10, 0.98)');
        ctx.fillStyle = vig;
        ctx.fillRect(-20, -20, W + 40, H + 40);
      }

      // Act 1 & 2 (0.0s - 5.65s): Colossal Shattering Clockface!
      if (s < 6.65) {
        const splitAmount = s >= 5.65 ? easeOutCubic((s - 5.65) / 0.7) * 84 : s >= 5.05 ? 24 : s >= 4.45 ? 10 : 0;
        const tickCount = Math.min(5, Math.floor(Math.max(0, s - 0.15) / 0.43) + 1);
        const clockScale = 1 + tickCount * 0.045;
        const clockR = W * 0.43 * clockScale;

        for (const half of [-1, 1]) {
          ctx.save();
          // Split clock diagonally along the 3rd slash plane!
          ctx.beginPath();
          if (half === -1) {
            ctx.moveTo(-40, -40); ctx.lineTo(W + 40, -40); ctx.lineTo(W + 40, H * 0.22); ctx.lineTo(-40, H * 0.78);
          } else {
            ctx.moveTo(-40, H * 0.78); ctx.lineTo(W + 40, H * 0.22); ctx.lineTo(W + 40, H + 40); ctx.lineTo(-40, H + 40);
          }
          ctx.closePath();
          ctx.clip();
          ctx.translate(cx + half * splitAmount * 0.75, cy - half * splitAmount * 0.55);

          const fg = isInvertedFreeze ? '#09090b' : '#ef4444';
          const subFg = isInvertedFreeze ? '#3f3f46' : 'rgba(250, 250, 250, 0.28)';

          ctx.strokeStyle = fg;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, clockR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = subFg;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, clockR * 0.82, 0, Math.PI * 2);
          ctx.stroke();

          // 12 stark clock hour markers
          for (let h = 0; h < 12; h++) {
            const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
            ctx.strokeStyle = h === 0 ? '#fafafa' : fg;
            ctx.lineWidth = h % 3 === 0 ? 4 : 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * clockR * 0.78, Math.sin(a) * clockR * 0.78);
            ctx.lineTo(Math.cos(a) * clockR * 0.96, Math.sin(a) * clockR * 0.96);
            ctx.stroke();
          }

          // Staccato jerking clock hands snapping to XII (midnight!)
          const handAngle = s >= 2.2
            ? -Math.PI / 2
            : -Math.PI / 2 - (5 - tickCount) * 0.22;
          ctx.strokeStyle = isInvertedFreeze ? '#09090b' : '#fafafa';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(handAngle) * clockR * 0.78, Math.sin(handAngle) * clockR * 0.78);
          ctx.stroke();

          // Glowing crimson eye-slit flickering behind clock center on ticks 3-5
          if (tickCount >= 3 && s < 2.2 && (s * 12) % 2 > 0.6) {
            ctx.strokeStyle = '#ff1e42';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-26, -6);
            ctx.lineTo(42, -16);
            ctx.stroke();
          }

          // Racing jagged crimson fracture cracks across glass (2.3s+)
          if (s >= 2.3) {
            const crackT = easeOutCubic((s - 2.3) / 1.4);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.6;
            for (let c = 0; c < 7; c++) {
              const ang = (c / 7) * Math.PI * 2 + 0.35;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              const midR = clockR * 0.55 * crackT;
              const endR = clockR * 1.15 * crackT;
              ctx.lineTo(Math.cos(ang + 0.14) * midR, Math.sin(ang + 0.14) * midR);
              ctx.lineTo(Math.cos(ang - 0.08) * endR, Math.sin(ang - 0.08) * endR);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }

      // Act 3 (4.45s - 6.6s): THREE VIOLENT KINETIC DIAGONAL BLADE SLASHES!
      const slashSpecs = [
        { t: 4.45, x1: -20, y1: H * 0.18, x2: W + 20, y2: H * 0.68, color: '#ef4444' },
        { t: 5.05, x1: W + 20, y1: H * 0.16, x2: -20, y2: H * 0.62, color: '#fafafa' },
        { t: 5.65, x1: -20, y1: H * 0.78, x2: W + 20, y2: H * 0.22, color: '#ff1e42' }
      ];
      for (let i = 0; i < slashSpecs.length; i++) {
        const sp = slashSpecs[i];
        if (s < sp.t) continue;
        const dt = s - sp.t;
        if (dt > 0.9) continue;
        const drawT = easeOutCubic(dt / 0.12);
        const fadeT = 1 - clamp01((dt - 0.12) / 0.78);
        const ex = sp.x1 + (sp.x2 - sp.x1) * drawT;
        const ey = sp.y1 + (sp.y2 - sp.y1) * drawT;

        ctx.save();
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = (i === 2 ? 36 : 22) * fadeT;
        ctx.globalAlpha = fadeT;
        ctx.beginPath();
        ctx.moveTo(sp.x1, sp.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (i === 2 ? 10 : 6) * fadeT;
        ctx.beginPath();
        ctx.moveTo(sp.x1, sp.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      // Vesper's Jagged Silhouetted Lunge locks in behind the 3rd slash (5.68s -> 6.6s), then FULL Illustration!
      if (s >= 5.68) {
        const charH = Math.min(H * 0.62, W * 1.12);

        // Exploding razor-sharp crimson glass shards & clock gears flying outward in slow motion!
        ctx.save();
        const burstS = s - 5.68;
        for (let i = 0; i < 42; i++) {
          const ang = hash(i * 4 + 1) * Math.PI * 2;
          const spd = 48 + hash(i * 4 + 2) * 140;
          const dist = Math.pow(burstS, 0.75) * spd;
          const sx = cx + Math.cos(ang) * dist;
          const sy = cy + Math.sin(ang) * dist;
          const sz = 4 + hash(i * 4 + 3) * 14;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang + burstS * (2 + hash(i) * 4));
          ctx.fillStyle = i % 3 === 0 ? '#fafafa' : i % 2 === 0 ? '#ef4444' : '#27272a';
          ctx.globalAlpha = clamp01(1 - burstS / 3.4);
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz * 0.6, sz * 0.4);
          ctx.lineTo(-sz * 0.5, sz * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        if (s < 6.6) {
          const silT = easeOutBack((s - 5.68) / 0.45);
          // Dramatic crimson diagonal backdrop band behind silhouette
          ctx.save();
          ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
          ctx.beginPath();
          ctx.moveTo(0, H * 0.64);
          ctx.lineTo(W, H * 0.22);
          ctx.lineTo(W, H * 0.42);
          ctx.lineTo(0, H * 0.84);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          drawCharacterFitted(ctx, 'vesper', cx, H * 0.49, charH * (0.9 + silT * 0.1), {
            mode: 'silhouette',
            tint: '#09090b',
            shadowColor: '#ef4444',
            shadowBlur: 34
          });
        } else {
          const landT = easeOutCubic((s - 6.6) / 0.35);
          // Bold diagonal crimson kinetic speed-band
          ctx.save();
          ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
          ctx.beginPath();
          ctx.moveTo(0, H * 0.66);
          ctx.lineTo(W, H * 0.20);
          ctx.lineTo(W, H * 0.44);
          ctx.lineTo(0, H * 0.90);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          drawCharacterFitted(ctx, 'vesper', cx + (1 - landT) * 34, H * 0.49, charH * (1.12 - landT * 0.12), {
            mode: 'full',
            breathePhase: s * 3.1,
            shadowColor: 'rgba(239, 68, 68, 0.82)',
            shadowBlur: 32
          });
        }
      }

      // Stark razor crimson-white impact flash at 6.6s
      if (s >= 6.55 && s <= 7.2) {
        const flash = s < 6.66 ? clamp01((s - 6.55) / 0.11) : 1 - easeOutCubic((s - 6.66) / 0.54);
        ctx.fillStyle = `rgba(255, 241, 242, ${flash * 0.9})`;
        ctx.fillRect(-20, -20, W + 40, H + 40);
      }

      // Act 4 (6.95s - 8.8s): Sharp Angular Diagonal Crimson Title Stamp (Lower-Right Anchor)
      if (s >= 6.95) {
        const ch = getCharacterById('vesper');
        const tt = easeOutCubic((s - 6.95) / 0.45);
        ctx.save();
        ctx.globalAlpha = tt;
        const tx = W * 0.9 - (1 - tt) * 36;
        const ty = H * 0.85;

        // Skewed crimson stamp ribbon
        ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
        ctx.beginPath();
        ctx.moveTo(tx - 210 * tt, ty - 28);
        ctx.lineTo(tx + 8, ty - 34);
        ctx.lineTo(tx - 4, ty + 6);
        ctx.lineTo(tx - 222 * tt, ty + 12);
        ctx.closePath();
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = '#fca5a5';
        ctx.font = '700 12px Georgia, serif';
        ctx.fillText('V E S P E R   ★★★★★', tx, ty - 42);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.name, tx - 8, ty - 3);
        ctx.fillStyle = '#e4e4e7';
        ctx.font = '600 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.title, tx, ty + 28);
        ctx.restore();
      }

      ctx.restore();
    }

    function renderFiveStarCinematic(ctx, W, H, characterId, elapsedMs, durationMs, firedBeats, onBeat) {
      if (characterId === 'nereid') {
        renderNereidCinematic(ctx, W, H, elapsedMs, durationMs, firedBeats, onBeat);
      } else if (characterId === 'vesper') {
        renderVesperCinematic(ctx, W, H, elapsedMs, durationMs, firedBeats, onBeat);
      } else {
        renderSolarisCinematic(ctx, W, H, elapsedMs, durationMs, firedBeats, onBeat);
      }
    }

    return {
    renderFiveStarCinematic
    };
  })();

  // --- Module: renderer.js ---
  __mods["renderer.js"] = (function () {
    // High-craft 60fps Canvas renderer for the Nocturne Carillon Astral Bell Summon Ritual.
    // Renders: Belfry Sanctuary, first 1-second subtle tells, analog pendulum striker physics,
    // mid-stage Chladni resonance waves, glowing fracture cleave, fakeout silence reversal,
    // 10-chime carillon arc cascade, 10th-slot 5★ convergence finale, 5★ exclusive cinematics,
    // interactive parallax single-character reveal, and demo ghost-hand cursor.

    const { PHASE, TIMINGS } = __mods["ritualStateMachine.js"];
    const { getCharacterById } = __mods["characters.js"];
    const { drawCharacterFitted } = __mods["illustrations.js"];
    const { renderFiveStarCinematic } = __mods["cinematics.js"];

    function clamp01(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }

    function easeOutCubic(t) {
      const x = clamp01(t);
      return 1 - Math.pow(1 - x, 3);
    }

    function easeInOutQuad(t) {
      const x = clamp01(t);
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    }

    function hash(i) {
      const x = Math.sin(i * 91.3 + 47.9) * 43758.5453123;
      return x - Math.floor(x);
    }

    const RARITY_COLORS = {
      3: { main: '#60a5fa', light: '#e2e8f0', deep: '#1e3a8a', glow: 'rgba(96, 165, 250, 0.55)' },
      4: { main: '#a855f7', light: '#f3e8ff', deep: '#4c1d95', glow: 'rgba(168, 85, 247, 0.72)' },
      5: { main: '#fbbf24', light: '#fffbeb', deep: '#92400e', glow: 'rgba(251, 191, 36, 0.85)' }
    };

    class RitualRenderer {
      constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.width = 390;
        this.height = 844;
        this.dpr = 1;

        this.ambientTimeMs = 0;
        this.parallaxX = 0; // -1..1
        this.parallaxY = 0; // -1..1
        this.swipeTrail = []; // recent cleave pointer points { x, y, life }
        this.cutsceneBeatsFired = new Set();
        this.lastCutsceneKey = null;
      }

      resize(cssWidth, cssHeight) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = Math.max(280, Math.round(cssWidth));
        this.height = Math.max(480, Math.round(cssHeight));
        this.dpr = dpr;
        this.canvas.width = Math.round(this.width * dpr);
        this.canvas.height = Math.round(this.height * dpr);
      }

      setParallax(nx, ny) {
        this.parallaxX = Math.max(-1, Math.min(1, nx));
        this.parallaxY = Math.max(-1, Math.min(1, ny));
      }

      addSwipePoint(x, y) {
        this.swipeTrail.push({ x, y, life: 1.0 });
        if (this.swipeTrail.length > 26) this.swipeTrail.shift();
      }

      clearSwipeTrail() {
        this.swipeTrail.length = 0;
      }

      /**
       * Returns normalized interactive hit regions so pointer handlers match drawn geometry precisely.
       */
      getInteractiveZones() {
        const W = this.width;
        const H = this.height;
        return {
          strikerRestX: W * 0.5,
          strikerRestY: H * 0.71,
          strikerMaxDragY: H * 0.16,
          strikerHitRadius: Math.max(44, W * 0.14),
          bellCenterX: W * 0.5,
          bellCenterY: H * 0.40,
          bellHitRadius: Math.max(82, W * 0.27)
        };
      }

      render(machine, dtMs, onCinematicBeat) {
        this.ambientTimeMs += dtMs;
        for (let i = this.swipeTrail.length - 1; i >= 0; i--) {
          this.swipeTrail[i].life -= dtMs / 340;
          if (this.swipeTrail[i].life <= 0) this.swipeTrail.splice(i, 1);
        }

        const ctx = this.ctx;
        const W = this.width;
        const H = this.height;

        ctx.save();
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        if (machine.phase === PHASE.CINEMATIC_5STAR && machine.activeCutsceneItem) {
          const cutKey = `${machine.outcome.id}_${machine.activeCutsceneItem.slotIndex}_${machine.activeCutsceneItem.characterId}`;
          if (this.lastCutsceneKey !== cutKey) {
            this.lastCutsceneKey = cutKey;
            this.cutsceneBeatsFired.clear();
          }
          renderFiveStarCinematic(
            ctx,
            W,
            H,
            machine.activeCutsceneItem.characterId,
            machine.cutsceneElapsedMs,
            machine.cutsceneDurationMs,
            this.cutsceneBeatsFired,
            onCinematicBeat
          );
          ctx.restore();
          return;
        }

        this.lastCutsceneKey = null;

        if (machine.phase === PHASE.RESULT && machine.outcome) {
          if (machine.outcome.count === 1) {
            this._renderSingleReveal(ctx, W, H, machine.outcome.items[0]);
          } else {
            this._renderTenResultBackdrop(ctx, W, H, machine.outcome.highestRarity);
          }
          ctx.restore();
          return;
        }

        if (machine.phase === PHASE.TEN_CASCADE || machine.phase === PHASE.TEN_FINAL_CONVERGENCE) {
          this._renderTenCascade(ctx, W, H, machine);
          if (machine.demoHand.active) {
            this._renderDemoHand(ctx, W, H, machine.demoHand);
          }
          ctx.restore();
          return;
        }

        // Main Belfry Sanctuary + Interactive Astral Bell Ritual (IDLE, AWAIT_PULL, STRIKE_SWING, RESONANCE_BUILD, AWAIT_CLEAVE, FAKEOUT_TWIST, SHATTER_BURST)
        this._renderBelfryRitual(ctx, W, H, machine);

        // Glowing slash trail when user swipes to cleave
        if (this.swipeTrail.length > 1) {
          this._renderSwipeTrail(ctx, machine.outcome ? machine.outcome.bellPreviewRarity : 3);
        }

        // Demo ghost-hand indicator
        if (machine.demoHand.active) {
          this._renderDemoHand(ctx, W, H, machine.demoHand);
        }

        ctx.restore();
      }

      // ============================================================================
      // BELFRY SANCTUARY & ASTRAL BELL RITUAL
      // ============================================================================
      _renderBelfryRitual(ctx, W, H, machine) {
        const cx = W * 0.5;
        const bellY = H * 0.40;
        const s = this.ambientTimeMs / 1000;
        const outcome = machine.outcome;
        const previewRarity = outcome ? outcome.bellPreviewRarity : 3;
        const isFakeout = outcome ? outcome.bellIsFakeout : false;
        const phase = machine.phase;
        const pMs = machine.phaseElapsedMs;
        const rMs = machine.ritualElapsedMs;

        // Determine active visual rarity color (flips to gold during FAKEOUT_TWIST climax!)
        let activeRarity = previewRarity;
        let fakeoutFreeze = false;
        let fakeoutFlipProgress = 0;
        if (phase === PHASE.FAKEOUT_TWIST) {
          if (pMs >= TIMINGS.FAKEOUT_FREEZE_START_MS && pMs < TIMINGS.FAKEOUT_SHATTER_MS) {
            fakeoutFreeze = true;
          } else if (pMs >= TIMINGS.FAKEOUT_SHATTER_MS) {
            activeRarity = 5;
            fakeoutFlipProgress = clamp01((pMs - TIMINGS.FAKEOUT_SHATTER_MS) / (TIMINGS.FAKEOUT_TWIST_MS - TIMINGS.FAKEOUT_SHATTER_MS));
          }
        }
        const col = RARITY_COLORS[activeRarity] || RARITY_COLORS[3];

        // Impact shake during strike & shatter
        let shakeX = 0;
        let shakeY = 0;
        if (phase === PHASE.STRIKE_SWING && pMs >= TIMINGS.STRIKE_IMPACT_MS) {
          const k = 1 - clamp01((pMs - TIMINGS.STRIKE_IMPACT_MS) / 180);
          shakeX = Math.sin(pMs * 0.25) * 9 * k;
          shakeY = Math.cos(pMs * 0.31) * 7 * k;
        } else if (phase === PHASE.SHATTER_BURST) {
          const k = 1 - clamp01(pMs / 300);
          shakeX = Math.sin(pMs * 0.22) * 10 * k;
          shakeY = Math.cos(pMs * 0.27) * 8 * k;
        } else if (phase === PHASE.FAKEOUT_TWIST && fakeoutFlipProgress > 0 && fakeoutFlipProgress < 0.45) {
          const k = 1 - fakeoutFlipProgress / 0.45;
          shakeX = Math.sin(pMs * 0.28) * 14 * k;
          shakeY = Math.cos(pMs * 0.33) * 11 * k;
        }

        ctx.save();
        ctx.translate(shakeX, shakeY);

        // 1. Nocturnal Observatory Dome Sky
        const bgGrad = ctx.createRadialGradient(cx, bellY * 0.85, 16, cx, H * 0.5, H * 0.85);
        if (fakeoutFreeze) {
          bgGrad.addColorStop(0, '#140c1f');
          bgGrad.addColorStop(1, '#040307');
        } else if ((phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.SHATTER_BURST) && activeRarity === 5) {
          bgGrad.addColorStop(0, '#451a03');
          bgGrad.addColorStop(0.45, '#17111c');
          bgGrad.addColorStop(1, '#05070e');
        } else if ((phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE) && activeRarity === 4) {
          bgGrad.addColorStop(0, '#2e1065');
          bgGrad.addColorStop(0.5, '#100c22');
          bgGrad.addColorStop(1, '#05070e');
        } else {
          bgGrad.addColorStop(0, '#152038');
          bgGrad.addColorStop(0.52, '#0a0f1d');
          bgGrad.addColorStop(1, '#04060b');
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-20, -20, W + 40, H + 40);

        // 2. Mid-stage 5★ Observatory Dome Shutters Opening to Reveal Solar Eclipse!
        if (
          activeRarity === 5 &&
          (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.SHATTER_BURST || fakeoutFlipProgress > 0)
        ) {
          const openT = fakeoutFlipProgress > 0
            ? easeOutCubic(fakeoutFlipProgress * 1.4)
            : phase === PHASE.RESONANCE_BUILD
            ? easeOutCubic(pMs / 850)
            : 1;
          const eclipseGlow = ctx.createRadialGradient(cx, bellY - 36, 12, cx, bellY - 36, W * 0.68);
          eclipseGlow.addColorStop(0, `rgba(255, 251, 235, ${0.85 * openT})`);
          eclipseGlow.addColorStop(0.32, `rgba(251, 191, 36, ${0.52 * openT})`);
          eclipseGlow.addColorStop(0.7, `rgba(234, 88, 12, ${0.18 * openT})`);
          eclipseGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = eclipseGlow;
          ctx.beginPath();
          ctx.arc(cx, bellY - 36, W * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. Architectural Gothic Observatory Arches & Degree Arc
        ctx.save();
        ctx.strokeStyle = 'rgba(214, 178, 110, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, H * 0.42, W * 0.46, Math.PI * 0.9, Math.PI * 2.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, H * 0.42, W * 0.39, Math.PI * 0.95, Math.PI * 2.05);
        ctx.stroke();
        // Subtle vertical dome ribs
        for (const rx of [-0.42, -0.25, 0.25, 0.42]) {
          ctx.beginPath();
          ctx.moveTo(cx + W * rx, 0);
          ctx.quadraticCurveTo(cx + W * rx * 0.85, H * 0.45, cx + W * rx * 1.15, H);
          ctx.stroke();
        }
        ctx.restore();

        // 4. FIRST 1-SECOND SUBTLE TELLS (Dust gravity, upward embers, faint golden comet!)
        const inFirstSecondRitual = phase === PHASE.AWAIT_PULL;
        if (inFirstSecondRitual && previewRarity === 5 && rMs >= 160 && rMs <= 1250) {
          // Subtle Tell (5★): Slender golden comet arcs softly across upper observatory vault!
          const ct = clamp01((rMs - 160) / 860);
          const cometX = W * (0.14 + ct * 0.72);
          const cometY = H * (0.14 - Math.sin(ct * Math.PI) * 0.055);
          const tailX = cometX - 44;
          const tailY = cometY + 10;
          const cometGrad = ctx.createLinearGradient(cometX, cometY, tailX, tailY);
          cometGrad.addColorStop(0, `rgba(255, 251, 235, ${Math.sin(ct * Math.PI) * 0.75})`);
          cometGrad.addColorStop(0.4, `rgba(251, 191, 36, ${Math.sin(ct * Math.PI) * 0.45})`);
          cometGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.strokeStyle = cometGrad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cometX, cometY);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
        }

        // Starlight Dust Motes with Rarity-Specific 1st-Second Physics!
        ctx.save();
        for (let i = 0; i < 42; i++) {
          const baseX = hash(i * 3 + 1) * W;
          const baseY = hash(i * 3 + 2) * H;
          const spd = 14 + hash(i * 3 + 3) * 24;
          let y;
          let fillStyle = 'rgba(214, 198, 170, 0.36)';

          if (inFirstSecondRitual && previewRarity === 5 && rMs >= 220) {
            // 5★ Subtle Tell: Gravity reverses after 0.22s — ALL dust pauses then lifts upward!
            const liftSec = Math.max(0, (rMs - 320) / 1000);
            y = ((baseY - liftSec * spd * 1.45) % H + H) % H;
            fillStyle = i % 4 === 0 ? 'rgba(253, 230, 138, 0.62)' : 'rgba(226, 232, 240, 0.42)';
          } else if (inFirstSecondRitual && previewRarity === 4 && i % 6 === 0) {
            // 4★ (and 5★ Fakeout) Subtle Tell: ~16% of motes are lavender-gold embers drifting UPWARD!
            y = ((baseY - s * spd * 1.15) % H + H) % H;
            fillStyle = 'rgba(216, 180, 254, 0.62)';
          } else {
            // Default / 3★: serene downward snowfall drift
            y = (baseY + s * spd) % H;
          }

          // Pull tension subtly draws dust inward toward the bell!
          const pullBias = machine.pullProgress * 0.22;
          const x = baseX + (cx - baseX) * pullBias + Math.sin(s * 1.1 + i) * 7;
          const r = 1 + hash(i * 5) * 1.8;
          ctx.fillStyle = fillStyle;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 5. Rotating Brass Armillary Celestial Rings surrounding the Bell
        const armillarySpeed = 0.22 + machine.pullProgress * 2.4 + (phase === PHASE.RESONANCE_BUILD ? 1.4 : 0);
        // 4★ 1st-second subtle tell: brief counter-rotation stutter on outer ring at 0.35s–0.65s
        const stutter = inFirstSecondRitual && previewRarity === 4 && rMs > 340 && rMs < 640
          ? -Math.sin(((rMs - 340) / 300) * Math.PI) * 0.22
          : 0;

        ctx.save();
        ctx.translate(cx, bellY);
        const ringScale = phase === PHASE.SHATTER_BURST ? 1 + easeOutCubic(pMs / TIMINGS.SHATTER_BURST_MS) * 0.45 : 1;
        const ringAlpha = phase === PHASE.SHATTER_BURST ? 1 - easeOutCubic(pMs / TIMINGS.SHATTER_BURST_MS) : 1;
        ctx.scale(ringScale, ringScale);
        ctx.globalAlpha = ringAlpha;

        const r1 = Math.min(W * 0.34, 140);
        const r2 = r1 * 0.82;
        const ringTint = (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || fakeoutFlipProgress > 0)
          ? col.main
          : '#c9a66b';

        // Outer engraved brass armillary ring
        ctx.save();
        ctx.rotate(s * armillarySpeed + stutter);
        ctx.strokeStyle = ringTint;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r1, 0, Math.PI * 2);
        ctx.stroke();
        for (let t = 0; t < 24; t++) {
          const a = (t / 24) * Math.PI * 2;
          const tickLen = t % 6 === 0 ? 10 : 5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (r1 - tickLen), Math.sin(a) * (r1 - tickLen));
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.restore();

        // Inner counter-rotating elliptical orbital ring
        ctx.save();
        ctx.rotate(-s * armillarySpeed * 0.72 + 0.5);
        ctx.strokeStyle = 'rgba(235, 210, 162, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, r2, r2 * 0.42, 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, r2, r2 * 0.42, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Mid-Stage Strong Signal: Standing Chladni Resonance Geometry Waves!
        if (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || (phase === PHASE.FAKEOUT_TWIST && !fakeoutFreeze)) {
          const bloomT = phase === PHASE.RESONANCE_BUILD ? easeOutCubic(pMs / 750) : 1;
          const wavePulse = 1 + Math.sin(s * 6) * 0.04;
          const waves = activeRarity === 5 ? 3 : activeRarity === 4 ? 2 : 1;
          for (let w = 0; w < waves; w++) {
            ctx.save();
            ctx.rotate(s * (w % 2 === 0 ? 0.35 : -0.28) + w * 0.5);
            ctx.strokeStyle = w === 0 ? col.light : col.main;
            ctx.globalAlpha = (0.65 - w * 0.16) * bloomT;
            ctx.lineWidth = 2.2 - w * 0.4;
            const rad = r1 * (1.06 + w * 0.22) * bloomT * wavePulse;
            const sides = activeRarity === 5 ? 8 : activeRarity === 4 ? 6 : 3;
            ctx.beginPath();
            for (let k = 0; k <= sides; k++) {
              const ang = (k / sides) * Math.PI * 2;
              const px = Math.cos(ang) * rad;
              const py = Math.sin(ang) * rad;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
          // Expanding sonic ring shockwaves from impact
          if (phase === PHASE.RESONANCE_BUILD) {
            const ringT = clamp01(pMs / 950);
            ctx.strokeStyle = col.light;
            ctx.globalAlpha = (1 - ringT) * 0.78;
            ctx.lineWidth = 4 * (1 - ringT);
            ctx.beginPath();
            ctx.arc(0, 0, r1 * (0.4 + ringT * 1.9), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();

        // 6. Twin Vertical Brass Suspension Chains from Vault Ceiling
        let bellSwingAngle = Math.sin(s * 0.9) * 0.015;
        if (phase === PHASE.STRIKE_SWING && pMs >= TIMINGS.STRIKE_IMPACT_MS) {
          const impS = (pMs - TIMINGS.STRIKE_IMPACT_MS) / 1000;
          bellSwingAngle = Math.sin(impS * 22) * 0.18 * Math.exp(-impS * 3.5);
        } else if (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE) {
          const dampS = (pMs + 160) / 1000;
          bellSwingAngle = Math.sin(dampS * 14) * 0.1 * Math.exp(-dampS * 1.8);
        }

        if (phase !== PHASE.SHATTER_BURST && fakeoutFlipProgress < 0.35) {
          ctx.save();
          ctx.strokeStyle = '#9c7e4c';
          ctx.lineWidth = 2.5;
          const chainShift = bellSwingAngle * 38;
          ctx.beginPath();
          ctx.moveTo(cx - 18, 0); ctx.lineTo(cx - 14 + chainShift, bellY - 72);
          ctx.moveTo(cx + 18, 0); ctx.lineTo(cx + 14 + chainShift, bellY - 72);
          ctx.stroke();

          // 5★ 1st-second subtle tell: tiny warm amber tension sparks on chain links when pulling!
          if (inFirstSecondRitual && previewRarity === 5 && machine.pullProgress > 0.08) {
            ctx.fillStyle = '#fde68a';
            for (let k = 0; k < 4; k++) {
              const sy = bellY - 82 - ((s * 90 + k * 42) % 130);
              ctx.beginPath();
              ctx.arc(cx + (k % 2 === 0 ? -15 : 15), sy, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 7. THE SEALED ASTRAL BELL (Obsidian Glass + Engraved Antique Brass)
          ctx.translate(cx, bellY - 72);
          ctx.rotate(bellSwingAngle);
          this._drawAstralBell(ctx, 0, 72, {
            phase,
            pMs,
            rMs,
            activeRarity,
            previewRarity,
            isFakeout,
            pullProgress: machine.pullProgress,
            cleaveProgress: machine.cleaveProgress,
            fakeoutFreeze
          });
          ctx.restore();
        }

        // 8. SHATTER BURST OR FAKEOUT REVERSAL SHARDS!
        if (phase === PHASE.SHATTER_BURST || phase === PHASE.FAKEOUT_TWIST) {
          this._renderShatterEffects(ctx, cx, bellY, W, H, phase, pMs, activeRarity, fakeoutFreeze, fakeoutFlipProgress);
        }

        // 9. ANALOG PENDULUM STRIKER (Visible in IDLE, AWAIT_PULL, STRIKE_SWING)
        if (phase === PHASE.IDLE || phase === PHASE.AWAIT_PULL || phase === PHASE.STRIKE_SWING) {
          this._renderPendulumStriker(ctx, W, H, machine, previewRarity);
        }

        // 10. Diegetic Minimal Prompt Cue inside Canvas (Zero clutter!)
        if (phase === PHASE.AWAIT_PULL) {
          const pulse = 0.72 + 0.28 * Math.sin(s * 4.2);
          ctx.save();
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(4, 6, 11, 0.9)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = `rgba(255, 251, 235, ${pulse})`;
          ctx.font = '600 13.5px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          const label = machine.pullProgress > 0.42
            ? '손을 놓아 성명종을 타종하세요'
            : '공명추를 아래로 당겨 타종 (또는 탭)';
          ctx.fillText(label, cx, H * 0.915);
          ctx.restore();
        } else if (phase === PHASE.AWAIT_CLEAVE || (phase === PHASE.RESONANCE_BUILD && pMs >= 550)) {
          const pulse = 0.76 + 0.24 * Math.sin(s * 6);
          ctx.save();
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(4, 6, 11, 0.95)';
          ctx.shadowBlur = 12;
          ctx.fillStyle = col.light;
          ctx.globalAlpha = pulse;
          ctx.font = '700 14.5px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          ctx.fillText('균열선을 그어 봉인 파쇄 (또는 종을 탭)', cx, H * 0.67);
          ctx.restore();
        }

        ctx.restore();
      }

      _drawAstralBell(ctx, x, y, st) {
        const { phase, pMs, rMs, activeRarity, previewRarity, isFakeout, pullProgress, cleaveProgress, fakeoutFreeze } = st;
        const col = RARITY_COLORS[activeRarity] || RARITY_COLORS[3];
        const inResonance = phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.FAKEOUT_TWIST;
        const glowRatio = inResonance
          ? (phase === PHASE.RESONANCE_BUILD ? easeOutCubic(pMs / 750) : 1)
          : pullProgress * 0.35;

        ctx.save();
        ctx.translate(x, y);

        // Subtle interior radiance halo behind bell
        if (glowRatio > 0.04 && !fakeoutFreeze) {
          const aura = ctx.createRadialGradient(0, 6, 12, 0, 6, 118);
          aura.addColorStop(0, col.glow);
          aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 6, 118, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bell silhouette path (classic flared astronomical cathedral bell!)
        ctx.beginPath();
        ctx.moveTo(-24, -68);
        ctx.quadraticCurveTo(0, -84, 24, -68);
        ctx.bezierCurveTo(42, -52, 46, 14, 72, 52);
        ctx.quadraticCurveTo(78, 60, 68, 66);
        ctx.quadraticCurveTo(0, 76, -68, 66);
        ctx.quadraticCurveTo(-78, 60, -72, 52);
        ctx.bezierCurveTo(-46, 14, -42, -52, -24, -68);
        ctx.closePath();

        // Bell surface gradient (obsidian glass transitioning to luminous rarity crystal during mid-stage!)
        const bellGrad = ctx.createLinearGradient(-72, -70, 72, 68);
        if (fakeoutFreeze) {
          bellGrad.addColorStop(0, '#1e132b');
          bellGrad.addColorStop(0.5, '#0d0914');
          bellGrad.addColorStop(1, '#261438');
        } else if (inResonance) {
          bellGrad.addColorStop(0, col.deep);
          bellGrad.addColorStop(0.45, '#111626');
          bellGrad.addColorStop(0.78, col.main);
          bellGrad.addColorStop(1, col.light);
        } else {
          bellGrad.addColorStop(0, '#1e273d');
          bellGrad.addColorStop(0.42, '#0b0f1b');
          bellGrad.addColorStop(0.76, '#1c2438');
          bellGrad.addColorStop(1, '#3b3228');
        }
        ctx.fillStyle = bellGrad;
        ctx.fill();

        // Engraved brass rim & crown
        ctx.strokeStyle = inResonance ? col.light : '#d6b26e';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Crown loop at top of bell
        ctx.strokeStyle = '#d6b26e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -78, 12, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Decorative equatorial engraved astrolabe bands on bell body
        ctx.strokeStyle = inResonance ? col.light : 'rgba(214, 178, 110, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-40, -14); ctx.quadraticCurveTo(0, -6, 40, -14);
        ctx.moveTo(-54, 28); ctx.quadraticCurveTo(0, 38, 54, 28);
        ctx.stroke();

        // Central celestial sigil etched on bell chest
        ctx.beginPath();
        ctx.arc(0, 8, 15, 0, Math.PI * 2);
        ctx.stroke();

        // --- FIRST 1-SECOND SUBTLE VISUAL TELLS ON BELL SURFACE ---
        if (phase === PHASE.AWAIT_PULL) {
          if (previewRarity === 4 && rMs >= 260 && rMs <= 820) {
            // 4★ (and 5★ Fakeout) Subtle Tell: faint double-glint eclipse spark on the bell crown rivet!
            const gt = Math.sin(((rMs - 260) / 560) * Math.PI);
            ctx.save();
            ctx.translate(0, -64);
            ctx.strokeStyle = `rgba(232, 121, 249, ${gt * 0.85})`;
            ctx.lineWidth = 1.8;
            const r = 9 * gt;
            ctx.beginPath();
            ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0);
            ctx.moveTo(0, -r * 1.6); ctx.lineTo(0, r * 1.6);
            ctx.stroke();
            ctx.restore();
          } else if (previewRarity === 5 && rMs >= 180 && rMs <= 1050) {
            // 5★ True Subtle Tell: Prismatic gold-teal double meniscus sheen along bell lip!
            const pt = Math.sin(clamp01((rMs - 180) / 870) * Math.PI);
            ctx.save();
            ctx.strokeStyle = `rgba(251, 191, 36, ${pt * 0.78})`;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(-64, 58); ctx.quadraticCurveTo(0, 68, 64, 58);
            ctx.stroke();
            ctx.strokeStyle = `rgba(103, 232, 249, ${pt * 0.55})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-58, 63); ctx.quadraticCurveTo(0, 73, 58, 63);
            ctx.stroke();
            ctx.restore();
          }
        }

        // --- LUMINOUS FRACTURE CLEAVE LINE (RESONANCE_BUILD -> AWAIT_CLEAVE -> FAKEOUT) ---
        if (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.FAKEOUT_TWIST) {
          const crackT = phase === PHASE.RESONANCE_BUILD ? clamp01((pMs - 300) / 650) : 1;
          if (crackT > 0) {
            // Connoisseur Micro-Tell for Fakeout: hairline gold glint inside violet fracture at 720–860ms!
            const isConnoisseurGoldGlint = isFakeout && phase === PHASE.RESONANCE_BUILD && pMs >= 720 && pMs <= 860;
            const crackColor = fakeoutFreeze || isConnoisseurGoldGlint ? '#fbbf24' : col.light;
            const crackGlow = fakeoutFreeze || isConnoisseurGoldGlint ? '#fbbf24' : col.main;

            ctx.save();
            ctx.strokeStyle = crackColor;
            ctx.shadowColor = crackGlow;
            ctx.shadowBlur = fakeoutFreeze ? 24 : 14;
            ctx.lineWidth = fakeoutFreeze ? 3.8 : 2.6 + cleaveProgress * 3;
            ctx.beginPath();
            ctx.moveTo(-58 * crackT, 28 * crackT);
            ctx.lineTo(-18 * crackT, 8 * crackT);
            ctx.lineTo(14 * crackT, -12 * crackT);
            ctx.lineTo(54 * crackT, -26 * crackT);
            ctx.stroke();

            // Extra spiderweb golden fissures during Fakeout Silence Freeze!
            if (fakeoutFreeze) {
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(-18, 8); ctx.lineTo(-42, -32);
              ctx.moveTo(14, -12); ctx.lineTo(38, 38);
              ctx.moveTo(0, 0); ctx.lineTo(-10, 56);
              ctx.stroke();
            }
            ctx.restore();

            // Animated glowing swipe cue dot gliding along the crack during AWAIT_CLEAVE
            if (phase === PHASE.AWAIT_CLEAVE) {
              const guideT = (this.ambientTimeMs % 1300) / 1300;
              const gx = -56 + guideT * 110;
              const gy = 28 - guideT * 54;
              ctx.save();
              ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + Math.sin(guideT * Math.PI) * 0.6})`;
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 6]);
              ctx.beginPath();
              ctx.moveTo(-74, 36);
              ctx.lineTo(74, -34);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = col.light;
              ctx.beginPath();
              ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }

        ctx.restore();
      }

      _renderPendulumStriker(ctx, W, H, machine, previewRarity) {
        const zones = this.getInteractiveZones();
        const cx = zones.strikerRestX;
        const restY = zones.strikerRestY;
        const pull = machine.pullProgress;
        const phase = machine.phase;

        let strikerX = cx;
        let strikerY = restY + pull * zones.strikerMaxDragY;

        if (phase === PHASE.STRIKE_SWING) {
          const t = clamp01(machine.phaseElapsedMs / TIMINGS.STRIKE_IMPACT_MS);
          const easeIn = t * t * t;
          const startY = restY + Math.max(0.45, pull) * zones.strikerMaxDragY;
          const targetY = zones.bellCenterY + 54;
          strikerY = startY + (targetY - startY) * easeIn;
          // After impact, recoil downward smoothly
          if (machine.phaseElapsedMs > TIMINGS.STRIKE_IMPACT_MS) {
            const recT = easeOutCubic((machine.phaseElapsedMs - TIMINGS.STRIKE_IMPACT_MS) / (TIMINGS.STRIKE_SWING_MS - TIMINGS.STRIKE_IMPACT_MS));
            strikerY = targetY + recT * 90;
          }
        }

        ctx.save();
        // Vertical brass guide track & tension arc
        ctx.strokeStyle = 'rgba(214, 178, 110, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, zones.bellCenterY + 72);
        ctx.lineTo(cx, restY + zones.strikerMaxDragY + 12);
        ctx.stroke();

        // Taut pendulum cord from bell core to striker
        ctx.strokeStyle = pull > 0.42 ? '#fde68a' : '#c9a66b';
        ctx.lineWidth = 2 + pull * 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, zones.bellCenterY + 62);
        ctx.lineTo(strikerX, strikerY - 22);
        ctx.stroke();

        // Glowing tension gauge ring around striker handle
        const handleR = 26;
        if (phase === PHASE.AWAIT_PULL) {
          const pulse = 1 + Math.sin(this.ambientTimeMs * 0.005) * 0.08;
          ctx.strokeStyle = pull >= 0.42 ? 'rgba(253, 230, 138, 0.72)' : 'rgba(214, 178, 110, 0.35)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(strikerX, strikerY, (handleR + 12) * pulse, 0, Math.PI * 2);
          ctx.stroke();

          // Downward chevron cues when idle waiting for pull
          if (pull < 0.15) {
            for (let k = 0; k < 2; k++) {
              const cy = strikerY + 46 + k * 12 + ((this.ambientTimeMs * 0.025) % 10);
              const alpha = 0.6 - k * 0.22;
              ctx.strokeStyle = `rgba(214, 178, 110, ${alpha})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(cx - 8, cy);
              ctx.lineTo(cx, cy + 7);
              ctx.lineTo(cx + 8, cy);
              ctx.stroke();
            }
          }

          // Active pull tension progress arc
          if (pull > 0.01) {
            const arcColor = pull >= 0.42 ? '#fef3c7' : '#d6b26e';
            ctx.strokeStyle = arcColor;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(strikerX, strikerY, handleR + 6, -Math.PI / 2, -Math.PI / 2 + pull * Math.PI * 2);
            ctx.stroke();
          }
        }

        // Ornate Brass-and-Obsidian Striker Weight
        const knobGrad = ctx.createRadialGradient(strikerX - 6, strikerY - 6, 3, strikerX, strikerY, handleR);
        knobGrad.addColorStop(0, '#fef3c7');
        knobGrad.addColorStop(0.45, '#c9a66b');
        knobGrad.addColorStop(1, '#453219');
        ctx.fillStyle = knobGrad;
        ctx.beginPath();
        ctx.arc(strikerX, strikerY, handleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner obsidian jewel core
        ctx.fillStyle = '#0d1324';
        ctx.beginPath();
        ctx.arc(strikerX, strikerY, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pull >= 0.42 ? '#fbbf24' : '#d6b26e';
        ctx.beginPath();
        ctx.arc(strikerX, strikerY, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // First-second 3★/4★/5★ subtle grab ripple ring when touching striker
        if (phase === PHASE.AWAIT_PULL && machine.isDraggingPull && machine.ritualElapsedMs < 1300) {
          const rippleCount = previewRarity === 5 ? 3 : 2;
          for (let r = 0; r < rippleCount; r++) {
            const rt = ((this.ambientTimeMs * 0.0016 + r / rippleCount) % 1);
            ctx.strokeStyle = previewRarity === 5
              ? `rgba(253, 230, 138, ${(1 - rt) * 0.45})`
              : `rgba(214, 178, 110, ${(1 - rt) * 0.35})`;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(strikerX, strikerY, handleR + rt * 52, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        ctx.restore();
      }

      _renderShatterEffects(ctx, cx, cy, W, H, phase, pMs, activeRarity, fakeoutFreeze, fakeoutFlipProgress) {
        const col = RARITY_COLORS[activeRarity] || RARITY_COLORS[3];
        const isFakeout = phase === PHASE.FAKEOUT_TWIST;
        const t = isFakeout
          ? (fakeoutFlipProgress > 0 ? fakeoutFlipProgress : clamp01(pMs / TIMINGS.FAKEOUT_FREEZE_START_MS) * 0.45)
          : clamp01(pMs / TIMINGS.SHATTER_BURST_MS);

        // Expanding shockwave ring
        ctx.save();
        if (!fakeoutFreeze) {
          ctx.strokeStyle = col.light;
          ctx.lineWidth = (1 - t) * 7 + 1;
          ctx.globalAlpha = (1 - t) * 0.9;
          ctx.beginPath();
          ctx.arc(cx, cy, 30 + easeOutCubic(t) * W * 0.95, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Exploding obsidian & colored glass bell shards
        const shardCount = activeRarity === 5 ? 46 : 32;
        for (let i = 0; i < shardCount; i++) {
          const ang = hash(i * 4 + 1) * Math.PI * 2;
          const dist = (40 + hash(i * 4 + 2) * W * 0.65) * easeOutCubic(t);
          const sx = cx + Math.cos(ang) * dist;
          const sy = cy + Math.sin(ang) * dist;
          const sz = 5 + hash(i * 4 + 3) * 14;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang + t * (2 + hash(i) * 5));
          ctx.globalAlpha = fakeoutFreeze ? 0.85 : clamp01(1.15 - t);
          ctx.fillStyle = fakeoutFreeze
            ? (i % 4 === 0 ? '#fbbf24' : '#3b0764')
            : (i % 3 === 0 ? col.light : i % 2 === 0 ? col.main : '#1e293b');
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz * 0.65, sz * 0.35);
          ctx.lineTo(-sz * 0.55, sz * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Screen-wide luminous transition flash into reveal / cutscene
        if (!isFakeout && t > 0.45) {
          const f = clamp01((t - 0.45) / 0.55);
          ctx.fillStyle = activeRarity === 5
            ? `rgba(255, 251, 235, ${f * 0.92})`
            : activeRarity === 4
            ? `rgba(243, 232, 255, ${f * 0.85})`
            : `rgba(226, 232, 240, ${f * 0.78})`;
          ctx.fillRect(-20, -20, W + 40, H + 40);
        } else if (isFakeout && fakeoutFlipProgress > 0.35) {
          const f = clamp01((fakeoutFlipProgress - 0.35) / 0.65);
          ctx.fillStyle = `rgba(255, 251, 235, ${f * 0.96})`;
          ctx.fillRect(-20, -20, W + 40, H + 40);
        }
        ctx.restore();
      }

      _renderSwipeTrail(ctx, rarity) {
        const col = RARITY_COLORS[rarity] || RARITY_COLORS[3];
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < this.swipeTrail.length; i++) {
          const p0 = this.swipeTrail[i - 1];
          const p1 = this.swipeTrail[i];
          ctx.strokeStyle = col.light;
          ctx.shadowColor = col.main;
          ctx.shadowBlur = 14;
          ctx.globalAlpha = p1.life;
          ctx.lineWidth = p1.life * 8;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // ============================================================================
      // 10-PULL CARILLON CASCADE & SPECIAL 10TH-SLOT 5★ FINALE
      // ============================================================================
      _renderTenCascade(ctx, W, H, machine) {
        const cx = W * 0.5;
        const s = this.ambientTimeMs / 1000;
        const outcome = machine.outcome;
        const isFinalConverge = machine.phase === PHASE.TEN_FINAL_CONVERGENCE;
        const activeIdx = machine.cascadeIndex;
        const activeItem = outcome.items[activeIdx];

        // Deep cathedral nocturnal stage
        const bg = ctx.createRadialGradient(cx, H * 0.45, 20, cx, H * 0.48, H * 0.78);
        if (isFinalConverge) {
          bg.addColorStop(0, '#2e1608');
          bg.addColorStop(0.55, '#090910');
          bg.addColorStop(1, '#030408');
        } else if (activeItem && activeItem.rarity === 4) {
          bg.addColorStop(0, '#2b1055');
          bg.addColorStop(0.58, '#0b0c1c');
          bg.addColorStop(1, '#04060c');
        } else {
          bg.addColorStop(0, '#13203b');
          bg.addColorStop(0.58, '#080d1a');
          bg.addColorStop(1, '#04060c');
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // 10 Hanging Carillon Chime Slots arranged in a Grand Upper Crescent Arc!
        const arcCenterY = H * 0.28;
        const arcRx = W * 0.41;
        const arcRy = H * 0.135;
        const slotPositions = [];
        for (let i = 0; i < 10; i++) {
          // Slots 0..8 span left-to-right arc; slot 9 crowns the zenith keystone when in finale or right-end in normal arc
          const frac = i / 9;
          const ang = Math.PI * (1.06 - frac * 1.12);
          const sx = cx + Math.cos(ang) * arcRx;
          const sy = arcCenterY - Math.sin(ang) * arcRy;
          slotPositions.push({ x: sx, y: sy });
        }

        // Draw the 10-chime carillon arc
        ctx.save();
        ctx.strokeStyle = 'rgba(214, 178, 110, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          if (i === 0) ctx.moveTo(slotPositions[i].x, slotPositions[i].y);
          else ctx.lineTo(slotPositions[i].x, slotPositions[i].y);
        }
        ctx.stroke();

        for (let i = 0; i < 10; i++) {
          const it = outcome.items[i];
          const pos = slotPositions[i];
          const isRevealed = machine.revealedSlots.includes(i);
          const isCurrent = i === activeIdx;
          const rCol = RARITY_COLORS[it.rarity];

          // During 10th-slot finale, slots 0..8 dim slightly and channel golden beams into the 10th zenith keystone!
          const nodeR = isCurrent ? 13 : isRevealed ? 9.5 : 7.5;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, nodeR, 0, Math.PI * 2);
          if (isRevealed) {
            ctx.fillStyle = isFinalConverge ? 'rgba(251, 191, 36, 0.45)' : rCol.main;
            ctx.fill();
            ctx.strokeStyle = rCol.light;
            ctx.lineWidth = 1.8;
            ctx.stroke();
          } else if (isCurrent) {
            ctx.fillStyle = isFinalConverge ? '#fbbf24' : rCol.light;
            ctx.fill();
          } else {
            ctx.fillStyle = '#0e1526';
            ctx.fill();
            ctx.strokeStyle = 'rgba(214, 178, 110, 0.35)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
        ctx.restore();

        // --- SPECIAL 10TH-SLOT 5★ FINALE: 제10종 — 종막의 집속 ---
        if (isFinalConverge) {
          const t = clamp01(machine.phaseElapsedMs / TIMINGS.TEN_FINAL_CONVERGE_MS);
          const keystoneY = H * 0.47;

          // 9 starlight convergence beams firing from chimes 1..9 into the 10th keystone bell!
          ctx.save();
          for (let i = 0; i < 9; i++) {
            const beamStart = i * 0.08;
            const bt = clamp01((t - beamStart) / 0.42);
            if (bt <= 0) continue;
            const src = slotPositions[i];
            const ex = src.x + (cx - src.x) * easeOutCubic(bt);
            const ey = src.y + (keystoneY - src.y) * easeOutCubic(bt);

            const bGrad = ctx.createLinearGradient(src.x, src.y, cx, keystoneY);
            bGrad.addColorStop(0, 'rgba(251, 191, 36, 0.15)');
            bGrad.addColorStop(1, 'rgba(255, 251, 235, 0.92)');
            ctx.strokeStyle = bGrad;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(src.x, src.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }

          // Blazing 10th Keystone Bell swelling with eclipse fire!
          const swell = 0.72 + easeOutCubic(t) * 0.42;
          const corona = ctx.createRadialGradient(cx, keystoneY, 10, cx, keystoneY, W * 0.48 * swell);
          corona.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
          corona.addColorStop(0.35, 'rgba(251, 191, 36, 0.65)');
          corona.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = corona;
          ctx.beginPath();
          ctx.arc(cx, keystoneY, W * 0.48 * swell, 0, Math.PI * 2);
          ctx.fill();

          // Rotating sacred 10-pointed star astrolabe behind keystone
          ctx.translate(cx, keystoneY);
          ctx.rotate(s * (0.8 + t * 2.4));
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 74 * swell, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          for (let k = 0; k <= 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const r = k % 2 === 0 ? 96 * swell : 48 * swell;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();

          // Dramatic Korean title overlay for the 10th-slot finale
          ctx.save();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde68a';
          ctx.font = '700 12px Georgia, serif';
          ctx.fillText('FINAL CHIME · 10 / 10', cx, H * 0.73);
          ctx.fillStyle = '#fffbeb';
          ctx.font = '700 22px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          ctx.fillText('제10성각 집속 · 종막의 역전', cx, H * 0.77);
          if (t >= 0.45) {
            ctx.fillStyle = `rgba(254, 243, 199, ${0.65 + 0.35 * Math.sin(s * 7)})`;
            ctx.font = '600 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
            ctx.fillText('화면을 탭하여 최후의 성명을 개방하세요', cx, H * 0.83);
          }
          ctx.restore();
          return;
        }

        // --- SEQUENTIAL SLOT SHOWCASE (3★ BRISK PASS vs 4★ HESITATION SPOTLIGHT vs 5★ PRE-BURST) ---
        if (!activeItem) return;
        const ch = getCharacterById(activeItem.characterId);
        const slotMs = machine.cascadeSlotElapsedMs;

        // Counter tag
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(214, 178, 110, 0.75)';
        ctx.font = '600 12px Georgia, serif';
        ctx.fillText(`CHIME  ${activeIdx + 1} / 10`, cx, H * 0.34);
        ctx.restore();

        if (activeItem.rarity === 3) {
          // BRISK 3★ TEMPO (430ms): snappy crisp glass-flash + clear character silhouette-to-portrait!
          const t = clamp01(slotMs / TIMINGS.TEN_SLOT_3_MS);
          const enterT = easeOutCubic(t * 2.8);
          const exitFade = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
          const rCol = RARITY_COLORS[3];

          ctx.save();
          ctx.globalAlpha = exitFade;
          const aura = ctx.createRadialGradient(cx, H * 0.56, 10, cx, H * 0.56, W * 0.42);
          aura.addColorStop(0, rCol.glow);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, H * 0.56, W * 0.42, 0, Math.PI * 2);
          ctx.fill();

          drawCharacterFitted(ctx, ch.id, cx + (1 - enterT) * 28, H * 0.56, Math.min(H * 0.38, 310), {
            mode: 'full',
            alpha: enterT
          });

          ctx.textAlign = 'center';
          ctx.fillStyle = '#93c5fd';
          ctx.font = '600 12px Georgia, serif';
          ctx.fillText('★★★', cx, H * 0.79);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 22px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          ctx.fillText(ch.name, cx, H * 0.83);
          ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
          ctx.font = '500 12px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
          ctx.fillText(ch.title, cx, H * 0.86);
          ctx.restore();
        } else if (activeItem.rarity === 4) {
          // 4★ HESITATION SPOTLIGHT (1380ms): noticeable 180ms suspense pause -> violet bloom -> proud spotlight!
          const rCol = RARITY_COLORS[4];
          const suspenseMs = 210;
          if (slotMs < suspenseMs) {
            // Suspense contraction ring (the unmistakable "hitch" in 10-pull tempo!)
            const st = slotMs / suspenseMs;
            ctx.save();
            ctx.strokeStyle = rCol.light;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, H * 0.55, 110 * (1 - st * 0.58), 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = rCol.glow;
            ctx.beginPath();
            ctx.arc(cx, H * 0.55, 34 * (0.6 + st * 0.6), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            const bt = clamp01((slotMs - suspenseMs) / 340);
            const rev = easeOutCubic(bt);
            const aura = ctx.createRadialGradient(cx, H * 0.54, 15, cx, H * 0.54, W * 0.56);
            aura.addColorStop(0, 'rgba(233, 213, 255, 0.85)');
            aura.addColorStop(0.4, rCol.glow);
            aura.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, H * 0.54, W * 0.56, 0, Math.PI * 2);
            ctx.fill();

            // Geometric amethyst diamond halo behind 4★ portrait
            ctx.save();
            ctx.translate(cx, H * 0.54);
            ctx.rotate(s * 0.4);
            ctx.strokeStyle = 'rgba(233, 213, 255, 0.55)';
            ctx.lineWidth = 1.6;
            const d = 112 * rev;
            ctx.strokeRect(-d / 2, -d / 2, d, d);
            ctx.restore();

            drawCharacterFitted(ctx, ch.id, cx, H * 0.54, Math.min(H * 0.45, 360) * (0.92 + rev * 0.08), {
              mode: 'full',
              shadowColor: rCol.main,
              shadowBlur: 24
            });

            ctx.save();
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e9d5ff';
            ctx.font = '700 13px Georgia, serif';
            ctx.fillText(`★★★★   ${ch.nameEn}`, cx, H * 0.79);
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 25px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
            ctx.fillText(ch.name, cx, H * 0.835);
            ctx.fillStyle = '#d8b4fe';
            ctx.font = '500 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
            ctx.fillText(ch.title, cx, H * 0.868);
            ctx.restore();
          }
        } else if (activeItem.rarity === 5) {
          // Pre-cutscene burst for 5★ inside slots 0..8 (with amethyst->gold flip if fakeout!)
          const isFakePre = machine.cascadeSubPhase === 'FAKE_PRE';
          const dur = isFakePre ? TIMINGS.TEN_SLOT_5_FAKE_PRE_MS : TIMINGS.TEN_SLOT_5_PRE_MS;
          const t = clamp01(slotMs / dur);
          const flipped = !isFakePre || t >= 0.58;
          const rCol = flipped ? RARITY_COLORS[5] : RARITY_COLORS[4];

          const rad = 40 + easeOutCubic(t) * W * 0.85;
          const g = ctx.createRadialGradient(cx, H * 0.52, 8, cx, H * 0.52, rad);
          g.addColorStop(0, rCol.light);
          g.addColorStop(0.45, rCol.glow);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, H * 0.52, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ============================================================================
      // INTERACTIVE PARALLAX SINGLE-CHARACTER REVEAL & 10-PULL RESULT BACKDROP
      // ============================================================================
      _renderSingleReveal(ctx, W, H, item) {
        const ch = getCharacterById(item.characterId);
        const col = RARITY_COLORS[item.rarity];
        const cx = W * 0.5;
        const cy = H * 0.44;
        const s = this.ambientTimeMs / 1000;
        const px = this.parallaxX * 14;
        const py = this.parallaxY * 10;

        // Rarity-tinted nocturnal sanctuary backdrop
        const bg = ctx.createRadialGradient(cx + px * 0.6, cy + py * 0.6, 16, cx, cy, H * 0.82);
        bg.addColorStop(0, ch.palette.dark);
        bg.addColorStop(0.55, '#090d1a');
        bg.addColorStop(1, '#04060b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Character-specific radiant halo behind portrait
        const aura = ctx.createRadialGradient(cx - px * 0.5, cy - py * 0.5, 14, cx, cy, W * 0.62);
        aura.addColorStop(0, ch.palette.glow);
        aura.addColorStop(0.55, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx - px * 0.5, cy - py * 0.5, W * 0.62, 0, Math.PI * 2);
        ctx.fill();

        // Rotating astrolabe frame behind character
        ctx.save();
        ctx.translate(cx - px * 0.4, cy - py * 0.4);
        ctx.rotate(s * (item.rarity === 5 ? 0.25 : 0.14));
        ctx.strokeStyle = col.main;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.6;
        const r = Math.min(W * 0.39, 165);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0.3, Math.PI * 1.7);
        ctx.stroke();
        ctx.restore();

        // Floating rarity embers/motes
        ctx.save();
        for (let i = 0; i < 32; i++) {
          const mx = (hash(i * 3 + 1) * W + px * 0.8) % W;
          const my = ((hash(i * 3 + 2) * H - s * (16 + hash(i) * 26)) % H + H) % H;
          ctx.fillStyle = i % 2 === 0 ? col.light : ch.palette.primary;
          ctx.globalAlpha = 0.28 + 0.45 * Math.abs(Math.sin(s * 2 + i));
          ctx.beginPath();
          ctx.arc(mx, my, 1.3 + hash(i * 7) * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Full Layered Procedural Character Illustration with Live Parallax & Breathing!
        const charH = Math.min(H * 0.56, W * 1.05);
        drawCharacterFitted(ctx, ch.id, cx + px, cy + py, charH, {
          mode: 'full',
          breathePhase: s * 2.0,
          shadowColor: ch.palette.glow,
          shadowBlur: item.rarity === 5 ? 34 : 20
        });
      }

      _renderTenResultBackdrop(ctx, W, H, highestRarity) {
        const col = RARITY_COLORS[highestRarity] || RARITY_COLORS[3];
        const cx = W * 0.5;
        const bg = ctx.createRadialGradient(cx, H * 0.24, 20, cx, H * 0.45, H * 0.85);
        bg.addColorStop(0, highestRarity === 5 ? '#2c1707' : highestRarity === 4 ? '#1e0e38' : '#0f1b33');
        bg.addColorStop(1, '#04060b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Subtle astrolabe halo lines
        ctx.save();
        ctx.strokeStyle = col.main;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, H * 0.44, W * 0.44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      _renderDemoHand(ctx, W, H, hand) {
        const x = hand.x * W;
        const y = hand.y * H;
        ctx.save();
        ctx.strokeStyle = hand.pressing ? '#fffbeb' : 'rgba(253, 230, 138, 0.85)';
        ctx.fillStyle = hand.pressing ? 'rgba(251, 191, 36, 0.38)' : 'rgba(251, 191, 36, 0.15)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, hand.pressing ? 17 : 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    return {
    RitualRenderer
    };
  })();

  // --- Module: verify.js ---
  __mods["verify.js"] = (function () {
    // Verification mode (?verify=1):
    // 1. Runs 1,000,000 real draws using drawSingle() and measures empirical 5★ & 4★ rates.
    // 2. Compares 5★ empirical rate against exact 90-state Markov chain theoretical value
    //    (and 4★ empirical rate against exact 900-state joint Markov chain theoretical value).
    // 3. Runs 500 random-time-skip consistency checks on the real RitualStateMachine vs full playback.
    // 4. Verifies speed-change (1x/2x) & background-tab dt-jump invariance across 100 trials.
    // 5. Renders an on-screen verification table AND publishes window.__verify = { done: true, checks }.

    const { createRng, createSeed } = __mods["rng.js"];
    const { createInitialGachaState, drawSingle, commitSummonBatch, computeMarkovTheoretical } = __mods["gacha.js"];
    const { RitualStateMachine, PHASE } = __mods["ritualStateMachine.js"];

    function yieldFrame() {
      return new Promise((resolve) => setTimeout(resolve, 0));
    }

    function pct(v) {
      return `${(v * 100).toFixed(4)}%`;
    }

    /**
     * Steps a RitualStateMachine cleanly to completion (simulating tactile pull/cleave triggers).
     */
    function runMachineToCompletion(machine, simulateBackgroundJumps = false) {
      let guard = 0;
      while (machine.phase !== PHASE.RESULT && guard < 8000) {
        guard++;
        if (machine.phase === PHASE.AWAIT_PULL) {
          machine.beginPull();
          machine.updatePull(0.85);
          machine.releasePull();
        } else if (machine.phase === PHASE.AWAIT_CLEAVE) {
          machine.triggerCleave();
        } else if (machine.phase === PHASE.TEN_FINAL_CONVERGENCE && machine.phaseElapsedMs >= 1000) {
          machine.triggerCleave();
        }

        if (simulateBackgroundJumps && guard % 19 === 0) {
          // Simulate switching tab away for 4.5s and returning + toggling speed!
          machine.setSpeed(machine.speed === 1 ? 2 : 1);
          machine.advance(4500);
        } else {
          machine.advance(33.333);
        }
      }
      return machine.getCanonicalOutcomeSnapshot();
    }

    async function runVerificationSuite(containerEl) {
      const seed = createSeed();
      const rng = createRng(seed);

      window.__verify = { done: false, checks: [] };

      containerEl.innerHTML = `
        <div class="verify-card">
          <div class="verify-eyebrow">NOCTURNE CARILLON · VERIFICATION SUITE</div>
          <h1 class="verify-title">확률 · 마르코프 연쇄 · 결정론 검증</h1>
          <p class="verify-sub" id="verify-progress">1,000,000회 실제 추첨 시뮬레이션 준비 중...</p>
          <div class="verify-bar"><div class="verify-bar-fill" id="verify-bar-fill" style="width:4%"></div></div>
          <div id="verify-table-wrap"></div>
        </div>
      `;

      const progressEl = containerEl.querySelector('#verify-progress');
      const barEl = containerEl.querySelector('#verify-bar-fill');
      const tableWrap = containerEl.querySelector('#verify-table-wrap');

      const markov = computeMarkovTheoretical();

      // --- 1. 1,000,000 Real Pull Simulation (chunked to keep UI responsive) ---
      const TOTAL_DRAWS = 1_000_000;
      const CHUNK_SIZE = 100_000;
      let state = createInitialGachaState();
      let count5 = 0;
      let count4 = 0;
      let count3 = 0;
      let fakeoutCount5 = 0;
      let maxPity5Observed = 0;
      let maxPity4Observed = 0;
      let hardPity5Violations = 0;
      let hardPity4Violations = 0;

      const t0 = performance.now();
      for (let done = 0; done < TOTAL_DRAWS; done += CHUNK_SIZE) {
        for (let i = 0; i < CHUNK_SIZE; i++) {
          const { nextState, item } = drawSingle(state, rng);
          if (item.pity5AtPull > maxPity5Observed) maxPity5Observed = item.pity5AtPull;
          if (item.pity4AtPull > maxPity4Observed) maxPity4Observed = item.pity4AtPull;
          if (item.pity5AtPull === 90 && item.rarity !== 5) hardPity5Violations++;
          if (item.pity4AtPull === 10 && item.rarity < 4) hardPity4Violations++;

          if (item.rarity === 5) {
            count5++;
            if (item.isFakeout) fakeoutCount5++;
          } else if (item.rarity === 4) {
            count4++;
          } else {
            count3++;
          }
          state = nextState;
        }
        const pctDone = Math.round(((done + CHUNK_SIZE) / TOTAL_DRAWS) * 70);
        barEl.style.width = `${pctDone}%`;
        progressEl.textContent = `실제 추첨 함수 시뮬레이션 중... ${(done + CHUNK_SIZE).toLocaleString()} / ${TOTAL_DRAWS.toLocaleString()}회`;
        await yieldFrame();
      }

      const empirical5 = count5 / TOTAL_DRAWS;
      const empirical4 = count4 / TOTAL_DRAWS;
      const empiricalFakeShare = count5 > 0 ? fakeoutCount5 / count5 : 0;

      // --- 2. 500 Random-Time Skip Determinism Checks ---
      progressEl.textContent = '임의 시점 건너뛰기 일관성 검사 중... (0 / 500회)';
      barEl.style.width = '78%';
      await yieldFrame();

      const SKIP_TRIALS = 500;
      let skipMatches = 0;
      const skipRng = createRng(seed ^ 0x51a7f319);
      let simState = createInitialGachaState();
      let simOwned = new Set();

      for (let trial = 0; trial < SKIP_TRIALS; trial++) {
        const isTen = trial % 3 === 0;
        let forceMode = null;
        if (trial % 15 === 1) forceMode = { type: 'single', rarity: 5, isFakeout: true };
        else if (trial % 15 === 2) forceMode = { type: 'single', rarity: 5, isFakeout: false };
        else if (trial % 15 === 3) forceMode = { type: 'ten_final_5', isFakeout: trial % 2 === 0 };

        const outcome = commitSummonBatch(
          simState,
          isTen ? 10 : 1,
          skipRng,
          simOwned,
          forceMode
        );
        simState = outcome.stateAfter;
        simOwned = new Set(outcome.ownedAfter);

        // Path A: Full playback to RESULT
        const fullMachine = new RitualStateMachine();
        fullMachine.setSpeed(trial % 2 === 0 ? 1 : 2);
        fullMachine.startRitual(outcome, { autoGuide: false });
        const fullSnap = runMachineToCompletion(fullMachine, false);

        // Path B: Advance to random timestamp (covering EVERY possible ritual moment), then skip()!
        const skipMachine = new RitualStateMachine();
        skipMachine.setSpeed(trial % 2 === 0 ? 1 : 2);
        skipMachine.startRitual(outcome, { autoGuide: false });
        const targetMs = Math.floor(skipRng() * (isTen ? 16000 : 11000));
        let elapsed = 0;
        let guard = 0;
        while (elapsed < targetMs && skipMachine.phase !== PHASE.RESULT && guard < 1200) {
          guard++;
          if (skipMachine.phase === PHASE.AWAIT_PULL && elapsed >= 120) {
            skipMachine.beginPull();
            skipMachine.updatePull(0.9);
            skipMachine.releasePull();
          } else if (skipMachine.phase === PHASE.AWAIT_CLEAVE && skipMachine.phaseElapsedMs >= 80) {
            skipMachine.triggerCleave();
          } else if (skipMachine.phase === PHASE.TEN_FINAL_CONVERGENCE && skipMachine.phaseElapsedMs >= 1000) {
            skipMachine.triggerCleave();
          }
          const step = 40;
          skipMachine.advance(step);
          elapsed += step;
        }
        skipMachine.skip();
        const skipSnap = skipMachine.getCanonicalOutcomeSnapshot();

        if (
          fullSnap.phase === PHASE.RESULT &&
          skipSnap.phase === PHASE.RESULT &&
          JSON.stringify(fullSnap) === JSON.stringify(skipSnap)
        ) {
          skipMatches++;
        }

        if ((trial + 1) % 100 === 0) {
          barEl.style.width = `${78 + Math.round(((trial + 1) / SKIP_TRIALS) * 14)}%`;
          progressEl.textContent = `임의 시점 건너뛰기 일관성 검사 중... (${trial + 1} / ${SKIP_TRIALS}회)`;
          await yieldFrame();
        }
      }

      // --- 3. 100 Speed Toggle (1x/2x) & Background-Tab dt-Spike Invariance Checks ---
      const BG_TRIALS = 100;
      let bgMatches = 0;
      for (let trial = 0; trial < BG_TRIALS; trial++) {
        const isTen = trial % 2 === 0;
        const outcome = commitSummonBatch(
          createInitialGachaState(),
          isTen ? 10 : 1,
          skipRng,
          new Set(),
          trial % 4 === 0 ? { type: 'ten_final_5', isFakeout: false } : null
        );

        const mNormal = new RitualStateMachine();
        mNormal.startRitual(outcome);
        const snapNormal = runMachineToCompletion(mNormal, false);

        const mStress = new RitualStateMachine();
        mStress.startRitual(outcome);
        const snapStress = runMachineToCompletion(mStress, true);

        if (
          snapNormal.phase === PHASE.RESULT &&
          snapStress.phase === PHASE.RESULT &&
          JSON.stringify(snapNormal) === JSON.stringify(snapStress)
        ) {
          bgMatches++;
        }
      }

      const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);

      // Tolerance: 1,000,000 draws -> 5★ std error ~0.0085%p; ±0.05%p tolerance is >5.5 sigma!
      // 4★ std error ~0.032%p; ±0.15%p tolerance is >4.5 sigma!
      const diff5 = Math.abs(empirical5 - markov.rate5);
      const diff4 = Math.abs(empirical4 - markov.rate4);

      const checks = [
        {
          name: '5★ 실측 비율 vs 90상태 마르코프 연쇄 이론값 (100만 회)',
          pass: diff5 <= 0.0005,
          measured: `${pct(empirical5)} (${count5.toLocaleString()}회)`,
          expected: `${pct(markov.rate5)} (±0.0500%p, E[L]=${markov.expectedPulls5.toFixed(2)}회)`
        },
        {
          name: '4★ 실측 비율 vs 900상태 결합 마르코프 연쇄 이론값 (100만 회)',
          pass: diff4 <= 0.0015,
          measured: `${pct(empirical4)} (${count4.toLocaleString()}회)`,
          expected: `${pct(markov.rate4)} (±0.1500%p)`
        },
        {
          name: '마르코프 연쇄 해석해 vs 전이행렬 거듭제곱 수렴 일치',
          pass: markov.matrixDelta < 1e-12,
          measured: `오차 ${markov.matrixDelta.toExponential(2)}`,
          expected: '< 1.00e-12'
        },
        {
          name: '천장 확정 불변성 (5★ 90회 / 4★+ 10회 위반 0건)',
          pass: hardPity5Violations === 0 && hardPity4Violations === 0 && maxPity5Observed <= 90 && maxPity4Observed <= 10,
          measured: `최대 간격 5★=${maxPity5Observed}회, 4★+=${maxPity4Observed}회 (위반 ${hardPity5Violations + hardPity4Violations}건)`,
          expected: '5★ ≤ 90회, 4★+ ≤ 10회 (위반 0건)'
        },
        {
          name: '5★ 중 페이크 연출(4★→5★ 역전) 부분 비율',
          pass: empiricalFakeShare >= 0.30 && empiricalFakeShare <= 0.40,
          measured: `${pct(empiricalFakeShare)} (${fakeoutCount5.toLocaleString()} / ${count5.toLocaleString()})`,
          expected: '35.0000% (±5.0%p)'
        },
        {
          name: '임의 시점 건너뛰기 vs 끝까지 재생 결과 일치 (500회)',
          pass: skipMatches === SKIP_TRIALS,
          measured: `${skipMatches} / ${SKIP_TRIALS}`,
          expected: `${SKIP_TRIALS} / ${SKIP_TRIALS}`
        },
        {
          name: '배속(1×↔2×) 및 백그라운드 탭 복귀(dt 점프) 불변성 (100회)',
          pass: bgMatches === BG_TRIALS,
          measured: `${bgMatches} / ${BG_TRIALS}`,
          expected: `${BG_TRIALS} / ${BG_TRIALS}`
        }
      ];

      const allPass = checks.every((c) => c.pass);
      barEl.style.width = '100%';
      barEl.classList.toggle('pass', allPass);
      barEl.classList.toggle('fail', !allPass);
      progressEl.textContent = allPass
        ? `모든 검증 항목 통과 (${checks.length}/${checks.length}) · 소요 시간 ${elapsedSec}s · Seed 0x${seed.toString(16)}`
        : `일부 항목 실패 — 표를 확인해 주세요 · Seed 0x${seed.toString(16)}`;

      const rowsHtml = checks
        .map(
          (c) => `
          <tr>
            <td class="v-name">${c.name}</td>
            <td class="v-val">${c.measured}</td>
            <td class="v-val">${c.expected}</td>
            <td class="v-status"><span class="v-badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
          </tr>
        `
        )
        .join('');

      tableWrap.innerHTML = `
        <div class="verify-table-scroll">
          <table class="verify-table">
            <thead>
              <tr>
                <th>검증 항목</th>
                <th>실측값 (Measured)</th>
                <th>기대값 / 이론값 (Expected)</th>
                <th>판정</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="verify-foot">
          <span>3★ 실측: ${pct(count3 / TOTAL_DRAWS)} (${count3.toLocaleString()}회) · 이론: ${pct(markov.rate3)}</span>
          <button class="btn-ghost" id="btn-verify-exit">소환 제단으로 돌아가기</button>
        </div>
      `;

      const exitBtn = tableWrap.querySelector('#btn-verify-exit');
      if (exitBtn) {
        exitBtn.addEventListener('click', () => {
          const cleanUrl = window.location.href.split('?')[0];
          window.location.href = cleanUrl;
        });
      }

      window.__verify = {
        done: true,
        checks
      };

      return window.__verify;
    }

    return {
    runVerificationSuite
    };
  })();

  // --- Module: main.js ---
  __mods["main.js"] = (function () {
    // Main application orchestrator for NOCTURNE CARILLON (천문 종루: 성명 공명).
    // Handles URL review modes (?force=, ?demo=1, ?verify=1), tactile pointer gestures,
    // 60fps loop with visibilitychange resilience, 10-pull tapestry UI, and 12-character Codex / Silhouette viewer.

    const { createRng, createSeed } = __mods["rng.js"];
    const { CHARACTERS, POOL_BY_RARITY, getCharacterById } = __mods["characters.js"];
    const { createInitialGachaState, commitSummonBatch } = __mods["gacha.js"];
    const { RitualStateMachine, PHASE } = __mods["ritualStateMachine.js"];
    const { RitualRenderer } = __mods["renderer.js"];
    const { SoundEngine } = __mods["audio.js"];
    const { getCharacterSprite } = __mods["illustrations.js"];
    const { runVerificationSuite } = __mods["verify.js"];

    function parseQueryParams() {
      const params = new URLSearchParams(window.location.search);
      const forceRaw = (params.get('force') || '').trim().toLowerCase();
      const charRaw = (params.get('char') || '').trim().toLowerCase();
      return {
        force: ['3', '4', '5', '5fake', 'ten'].includes(forceRaw) ? forceRaw : null,
        char: ['solaris', 'nereid', 'vesper'].includes(charRaw) ? charRaw : null,
        demo: params.get('demo') === '1',
        verify: params.get('verify') === '1'
      };
    }

    function renderSpriteToCanvas(targetCanvas, characterId, silhouetteMode = false) {
      const ctx = targetCanvas.getContext('2d');
      const w = targetCanvas.width;
      const h = targetCanvas.height;
      ctx.clearRect(0, 0, w, h);
      const sprite = getCharacterSprite(characterId, silhouetteMode ? 'silhouette' : 'full', silhouetteMode ? '#090d16' : null);
      const scale = Math.min((w * 0.92) / sprite.width, (h * 0.94) / sprite.height);
      const dw = sprite.width * scale;
      const dh = sprite.height * scale;
      ctx.drawImage(sprite, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    function bootApp() {
      const query = parseQueryParams();
      const appEl = document.getElementById('app');
      const verifyRoot = document.getElementById('verify-root');

      // --- VERIFY MODE (?verify=1) ---
      if (query.verify) {
        appEl.hidden = true;
        verifyRoot.hidden = false;
        runVerificationSuite(verifyRoot);
        return;
      }

      verifyRoot.hidden = true;
      appEl.hidden = false;

      // Core instances
      const canvas = document.getElementById('ritual-canvas');
      const stageEl = document.getElementById('stage');
      const machine = new RitualStateMachine();
      const renderer = new RitualRenderer(canvas);
      const sound = new SoundEngine();
      const rng = createRng(createSeed());

      // Persistent canonical session state (NEVER mutated by playback/skip)
      let gachaState = createInitialGachaState();
      const ownedIds = new Set();
      let forceFiveStarCycle = 0;

      // Demo controller state
      const demoState = {
        active: query.demo,
        stepIndex: 0,
        resultHoldMs: 0,
        completed: false,
        steps: [
          {
            label: 'DEMO 1/3 · 1회 소환 (페이크 5★ · 솔라리스)',
            count: 1,
            forceMode: { type: 'single', rarity: 5, isFakeout: true, characterId: 'solaris' },
            holdResultMs: 2400
          },
          {
            label: 'DEMO 2/3 · 10회 소환 (마지막 장 5★ · 네레이드)',
            count: 10,
            forceMode: { type: 'ten_final_5', isFakeout: false, characterId: 'nereid' },
            holdResultMs: 3200
          },
          {
            label: 'DEMO 3/3 · 5★ 진정 전조 & 전용 연출 (베스퍼)',
            count: 1,
            forceMode: { type: 'single', rarity: 5, isFakeout: false, characterId: 'vesper' },
            holdResultMs: 2800
          }
        ]
      };

      if (demoState.active) {
        window.__demo = { done: false, currentAct: 0, totalActs: demoState.steps.length };
      }

      // DOM Elements
      const uiTopPity5 = document.getElementById('pity5-val');
      const uiTopPity4 = document.getElementById('pity4-val');
      const uiCodexCount = document.getElementById('codex-count');
      const pityCluster = document.querySelector('.pity-cluster');
      const btnSpeed = document.getElementById('btn-speed');
      const btnMute = document.getElementById('btn-mute');
      const btnSkip = document.getElementById('btn-skip');
      const btnCodex = document.getElementById('btn-codex');

      const idleHud = document.getElementById('idle-hud');
      const btnSummon1 = document.getElementById('btn-summon-1');
      const btnSummon10 = document.getElementById('btn-summon-10');

      const bannerBar = document.getElementById('mode-banner');
      const bannerText = document.getElementById('mode-banner-text');
      const bannerAction = document.getElementById('mode-banner-action');

      const singleResultOverlay = document.getElementById('single-result-overlay');
      const singleStars = document.getElementById('single-stars');
      const singleNewBadge = document.getElementById('single-new-badge');
      const singleNameEn = document.getElementById('single-name-en');
      const singleNameKo = document.getElementById('single-name-ko');
      const singleTitle = document.getElementById('single-title');
      const singleQuote = document.getElementById('single-quote');
      const btnSingleReplayCut = document.getElementById('btn-single-replay-cut');
      const btnSingleAgain = document.getElementById('btn-single-again');
      const btnSingleHome = document.getElementById('btn-single-home');

      const tenResultOverlay = document.getElementById('ten-result-overlay');
      const tenGrid = document.getElementById('ten-grid');
      const tenSummaryLine = document.getElementById('ten-summary-line');
      const btnTenAgain = document.getElementById('btn-ten-again');
      const btnTenHome = document.getElementById('btn-ten-home');

      const codexModal = document.getElementById('codex-modal');
      const codexGrid = document.getElementById('codex-grid');
      const btnCodexClose = document.getElementById('btn-codex-close');
      const btnSilhouetteToggle = document.getElementById('btn-silhouette-toggle');

      const inspectModal = document.getElementById('inspect-modal');
      const inspectCanvas = document.getElementById('inspect-canvas');
      const inspectStars = document.getElementById('inspect-stars');
      const inspectName = document.getElementById('inspect-name');
      const inspectTitle = document.getElementById('inspect-title');
      const inspectQuote = document.getElementById('inspect-quote');
      const inspectSilhouetteTag = document.getElementById('inspect-silhouette-tag');
      const btnInspectCutscene = document.getElementById('btn-inspect-cutscene');
      const btnInspectClose = document.getElementById('btn-inspect-close');

      let activeForce = query.force;
      let lastCount = 1;
      let codexSilhouetteMode = false;
      let inspectingCharId = null;

      // --- Helpers ---

      function pickNextFiveStarId() {
        if (query.char) return query.char;
        const pool = POOL_BY_RARITY[5];
        const id = pool[forceFiveStarCycle % pool.length].id;
        forceFiveStarCycle++;
        return id;
      }

      function buildForceModeFromKey(forceKey) {
        if (!forceKey) return { count: 1, forceMode: null };
        if (forceKey === '3') return { count: 1, forceMode: { type: 'single', rarity: 3 } };
        if (forceKey === '4') return { count: 1, forceMode: { type: 'single', rarity: 4 } };
        if (forceKey === '5') {
          return { count: 1, forceMode: { type: 'single', rarity: 5, isFakeout: false, characterId: pickNextFiveStarId() } };
        }
        if (forceKey === '5fake') {
          return { count: 1, forceMode: { type: 'single', rarity: 5, isFakeout: true, characterId: pickNextFiveStarId() } };
        }
        if (forceKey === 'ten') {
          return { count: 10, forceMode: { type: 'ten_final_5', isFakeout: false, characterId: pickNextFiveStarId() } };
        }
        return { count: 1, forceMode: null };
      }

      function updatePityHud() {
        uiTopPity5.textContent = `${gachaState.pity5}/90`;
        uiTopPity4.textContent = `${gachaState.pity4}/10`;
        uiCodexCount.textContent = `${ownedIds.size}/12`;
      }

      function updateModeBanner() {
        if (demoState.active) {
          bannerBar.hidden = false;
          if (demoState.completed) {
            bannerText.textContent = 'DEMO 완료 · 1회 · 10회 · 5★ 3인 전용 연출 재생 완료';
            bannerAction.textContent = '다시 재생';
          } else {
            const st = demoState.steps[demoState.stepIndex];
            bannerText.textContent = st ? st.label : 'DEMO 진행 중';
            bannerAction.textContent = '자유 모드';
          }
        } else if (activeForce) {
          bannerBar.hidden = false;
          const labels = {
            '3': '심사 모드 · ?force=3 (3★ 확정)',
            '4': '심사 모드 · ?force=4 (4★ 확정)',
            '5': '심사 모드 · ?force=5 (5★ 확정)',
            '5fake': '심사 모드 · ?force=5fake (4★→5★ 페이크 확정)',
            'ten': '심사 모드 · ?force=ten (10번째 5★ 확정 10회)'
          };
          bannerText.textContent = labels[activeForce] || `심사 모드 · ${activeForce}`;
          bannerAction.textContent = '자유 전환';
        } else {
          bannerBar.hidden = true;
        }
        stageEl.classList.toggle('has-banner', !bannerBar.hidden);
      }

      function syncOverlaysToPhase() {
        const phase = machine.phase;
        const isIdle = phase === PHASE.IDLE;
        const isResult = phase === PHASE.RESULT;
        const isCinematic = phase === PHASE.CINEMATIC_5STAR;
        const isSingleResult = isResult && machine.outcome && machine.outcome.count === 1;
        const isTenResult = isResult && machine.outcome && machine.outcome.count === 10;

        idleHud.hidden = !isIdle;
        btnSkip.hidden = isIdle || isResult;
        // Keep top bar spacious on 390px: hide Codex button during active rituals, and hide pity counter during 5★ cinematics!
        btnCodex.hidden = !(isIdle || isResult);
        if (pityCluster) pityCluster.hidden = isCinematic;
        singleResultOverlay.hidden = !isSingleResult;
        tenResultOverlay.hidden = !isTenResult;

        if (isSingleResult) {
          populateSingleResult(machine.outcome.items[0]);
          updatePityHud();
        } else if (isTenResult) {
          populateTenResult(machine.outcome);
          updatePityHud();
        }
      }

      function populateSingleResult(item) {
        const ch = getCharacterById(item.characterId);
        singleStars.textContent = '★'.repeat(item.rarity);
        singleStars.className = `result-stars rarity-${item.rarity}`;
        singleNewBadge.hidden = !item.isNew;
        singleNameEn.textContent = ch.nameEn;
        singleNameKo.textContent = ch.name;
        singleTitle.textContent = `${ch.title} · ${ch.aspect}`;
        singleQuote.textContent = ch.quote;
        btnSingleReplayCut.hidden = item.rarity !== 5;
        btnSingleAgain.textContent = activeForce ? '같은 조건 다시 소환' : '1회 다시 공명';
      }

      function populateTenResult(outcome) {
        const count5 = outcome.items.filter((i) => i.rarity === 5).length;
        const count4 = outcome.items.filter((i) => i.rarity === 4).length;
        const count3 = outcome.items.filter((i) => i.rarity === 3).length;
        tenSummaryLine.textContent = `5★ ${count5}  ·  4★ ${count4}  ·  3★ ${count3}`;

        tenGrid.innerHTML = '';
        outcome.items.forEach((item, idx) => {
          const ch = getCharacterById(item.characterId);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `ten-card rarity-${item.rarity}${idx === 9 && item.rarity === 5 ? ' finale-card' : ''}`;
          card.innerHTML = `
            <canvas class="ten-thumb" width="128" height="160"></canvas>
            <div class="ten-card-info">
              <div class="ten-card-top">
                <span class="ten-slot-num">#${idx + 1}</span>
                ${item.isNew ? '<span class="ten-new">NEW</span>' : ''}
              </div>
              <div class="ten-card-stars">${'★'.repeat(item.rarity)}</div>
              <div class="ten-card-name">${ch.name}</div>
              <div class="ten-card-sub">${ch.title}</div>
            </div>
          `;
          const thumb = card.querySelector('.ten-thumb');
          renderSpriteToCanvas(thumb, ch.id, false);
          card.addEventListener('click', () => openInspectModal(ch.id));
          tenGrid.appendChild(card);
        });
      }

      /**
       * Commits a summon outcome atomically BEFORE starting playback.
       * From this moment on, outcome + stateAfter + ownedAfter are 100% locked.
       */
      function startSummon(count, forceMode = null, options = {}) {
        sound.unlock();
        sound.stopAllVoices();
        lastCount = count;

        const outcome = commitSummonBatch(gachaState, count, rng, ownedIds, forceMode);
        // Commit canonical state immediately so skipping/backgrounding can never desync!
        gachaState = outcome.stateAfter;
        for (const id of outcome.ownedAfter) ownedIds.add(id);

        renderer.clearSwipeTrail();
        machine.startRitual(outcome, {
          autoGuide: Boolean(options.autoGuide),
          startDirectlyInCutscene: Boolean(options.startDirectlyInCutscene)
        });
        syncOverlaysToPhase();
      }

      function replayFiveStarCutscene(characterId) {
        sound.unlock();
        sound.stopAllVoices();
        const outcome = commitSummonBatch(
          gachaState,
          1,
          rng,
          ownedIds,
          { type: 'single', rarity: 5, isFakeout: false, characterId }
        );
        // Keep pity counters untouched during pure Codex/Result cutscene replay!
        machine.startRitual(outcome, { startDirectlyInCutscene: true });
        syncOverlaysToPhase();
      }

      // --- Demo Sequence Director (?demo=1) ---

      function startDemoAct(idx) {
        if (idx >= demoState.steps.length) {
          demoState.completed = true;
          window.__demo = { done: true, currentAct: demoState.steps.length, totalActs: demoState.steps.length };
          updateModeBanner();
          return;
        }
        demoState.stepIndex = idx;
        demoState.resultHoldMs = 0;
        demoState.completed = false;
        window.__demo = { done: false, currentAct: idx + 1, totalActs: demoState.steps.length };
        updateModeBanner();

        const step = demoState.steps[idx];
        startSummon(step.count, step.forceMode, { autoGuide: true });
      }

      // --- Codex & Inspect Modals ---

      function renderCodexGrid() {
        codexGrid.innerHTML = '';
        for (const ch of CHARACTERS) {
          const unlocked = ownedIds.has(ch.id);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `codex-card rarity-${ch.rarity}${unlocked ? ' unlocked' : ''}`;
          card.innerHTML = `
            <div class="codex-thumb-wrap${codexSilhouetteMode ? ' silhouette-bg' : ''}">
              <canvas class="codex-thumb" width="160" height="200"></canvas>
            </div>
            <div class="codex-meta">
              <span class="codex-stars">${'★'.repeat(ch.rarity)}</span>
              <span class="codex-name">${ch.name}</span>
              <span class="codex-sub">${ch.title}</span>
            </div>
          `;
          const c = card.querySelector('.codex-thumb');
          renderSpriteToCanvas(c, ch.id, codexSilhouetteMode);
          card.addEventListener('click', () => openInspectModal(ch.id));
          codexGrid.appendChild(card);
        }
      }

      function openInspectModal(characterId) {
        inspectingCharId = characterId;
        const ch = getCharacterById(characterId);
        inspectStars.textContent = '★'.repeat(ch.rarity);
        inspectStars.className = `result-stars rarity-${ch.rarity}`;
        inspectName.textContent = `${ch.name} · ${ch.nameEn}`;
        inspectTitle.textContent = `${ch.title} (${ch.aspect})`;
        inspectQuote.textContent = ch.quote;
        inspectSilhouetteTag.textContent = `실루엣 특징: ${ch.silhouetteTag}`;
        btnInspectCutscene.hidden = ch.rarity !== 5;
        renderSpriteToCanvas(inspectCanvas, ch.id, false);
        inspectModal.hidden = false;
      }

      // --- Tactile Pointer Interaction (Unified Mouse + Touch via Pointer Events) ---

      const pointer = {
        active: false,
        id: null,
        mode: null, // 'PULL' | 'CLEAVE' | 'PARALLAX'
        startX: 0,
        startY: 0,
        startTs: 0,
        maxDist: 0
      };

      function getCanvasLocalPos(ev) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ev.clientX - rect.left,
          y: ev.clientY - rect.top
        };
      }

      canvas.addEventListener('pointerdown', (ev) => {
        sound.unlock();
        const pos = getCanvasLocalPos(ev);
        const zones = renderer.getInteractiveZones();

        // Direct pull on the altar striker even from IDLE!
        if (machine.phase === PHASE.IDLE) {
          const distStriker = Math.hypot(pos.x - zones.strikerRestX, pos.y - zones.strikerRestY);
          if (distStriker <= zones.strikerHitRadius * 1.45) {
            const spec = activeForce ? buildForceModeFromKey(activeForce) : { count: 1, forceMode: null };
            startSummon(spec.count, spec.forceMode, { autoGuide: false });
            machine.beginPull();
            pointer.active = true;
            pointer.id = ev.pointerId;
            pointer.mode = 'PULL';
            pointer.startX = pos.x;
            pointer.startY = pos.y;
            pointer.startTs = performance.now();
            pointer.maxDist = 0;
            try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
          }
          return;
        }

        if (machine.phase === PHASE.AWAIT_PULL) {
          // Allow grabbing striker (or anywhere in lower half to pull!)
          pointer.active = true;
          pointer.id = ev.pointerId;
          pointer.mode = 'PULL';
          pointer.startX = pos.x;
          pointer.startY = pos.y;
          pointer.startTs = performance.now();
          pointer.maxDist = 0;
          machine.beginPull();
          try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
          return;
        }

        if (machine.phase === PHASE.AWAIT_CLEAVE || (machine.phase === PHASE.RESONANCE_BUILD && machine.phaseElapsedMs >= 550)) {
          pointer.active = true;
          pointer.id = ev.pointerId;
          pointer.mode = 'CLEAVE';
          pointer.startX = pos.x;
          pointer.startY = pos.y;
          pointer.startTs = performance.now();
          pointer.maxDist = 0;
          renderer.addSwipePoint(pos.x, pos.y);
          try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
          return;
        }

        if (machine.phase === PHASE.TEN_FINAL_CONVERGENCE || machine.phase === PHASE.TEN_CASCADE) {
          machine.triggerCleave();
          return;
        }

        if (machine.phase === PHASE.RESULT && machine.outcome && machine.outcome.count === 1) {
          pointer.active = true;
          pointer.id = ev.pointerId;
          pointer.mode = 'PARALLAX';
          try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
        }
      });

      canvas.addEventListener('pointermove', (ev) => {
        const pos = getCanvasLocalPos(ev);

        // Subtle live parallax on hover or drag during Single Result!
        if (machine.phase === PHASE.RESULT && machine.outcome && machine.outcome.count === 1) {
          const nx = (pos.x / renderer.width - 0.5) * 2;
          const ny = (pos.y / renderer.height - 0.5) * 2;
          renderer.setParallax(nx, ny);
        }

        if (!pointer.active || ev.pointerId !== pointer.id) return;

        const dx = pos.x - pointer.startX;
        const dy = pos.y - pointer.startY;
        const dist = Math.hypot(dx, dy);
        if (dist > pointer.maxDist) pointer.maxDist = dist;

        if (pointer.mode === 'PULL' && machine.phase === PHASE.AWAIT_PULL) {
          const zones = renderer.getInteractiveZones();
          const progress = Math.max(0, dy / zones.strikerMaxDragY);
          machine.updatePull(progress);
        } else if (pointer.mode === 'CLEAVE') {
          renderer.addSwipePoint(pos.x, pos.y);
          const swipeProgress = dist / Math.max(70, renderer.width * 0.28);
          machine.updateCleave(swipeProgress);
        }
      });

      function finishPointer(ev) {
        if (!pointer.active || ev.pointerId !== pointer.id) return;
        const elapsed = performance.now() - pointer.startTs;
        const wasQuickTap = elapsed < 260 && pointer.maxDist < 16;

        if (pointer.mode === 'PULL' && machine.phase === PHASE.AWAIT_PULL) {
          if (wasQuickTap) {
            machine.triggerQuickPull();
          } else {
            machine.releasePull();
          }
        } else if (pointer.mode === 'CLEAVE') {
          if (wasQuickTap || pointer.maxDist >= 42) {
            machine.triggerCleave();
          }
        }

        pointer.active = false;
        pointer.id = null;
        pointer.mode = null;
      }

      canvas.addEventListener('pointerup', finishPointer);
      canvas.addEventListener('pointercancel', finishPointer);

      // --- UI Button Bindings ---

      btnSummon1.addEventListener('click', () => {
        demoState.active = false;
        updateModeBanner();
        const spec = activeForce ? buildForceModeFromKey(activeForce) : { count: 1, forceMode: null };
        startSummon(spec.count, spec.forceMode);
      });

      btnSummon10.addEventListener('click', () => {
        demoState.active = false;
        updateModeBanner();
        const spec = activeForce === 'ten'
          ? buildForceModeFromKey('ten')
          : { count: 10, forceMode: null };
        startSummon(spec.count, spec.forceMode);
      });

      btnSpeed.addEventListener('click', () => {
        sound.unlock();
        const next = machine.speed === 1 ? 2 : 1;
        machine.setSpeed(next);
        btnSpeed.textContent = `${next}×`;
        btnSpeed.classList.toggle('active', next === 2);
      });

      btnMute.addEventListener('click', () => {
        sound.setMuted(!sound.muted);
        btnMute.textContent = sound.muted ? '음소거' : '소리';
        btnMute.classList.toggle('active', sound.muted);
      });

      btnSkip.addEventListener('click', () => {
        sound.unlock();
        sound.stopAllVoices();
        machine.skip();
        syncOverlaysToPhase();
      });

      btnSingleAgain.addEventListener('click', () => {
        demoState.active = false;
        updateModeBanner();
        if (activeForce) {
          const spec = buildForceModeFromKey(activeForce);
          startSummon(spec.count, spec.forceMode);
        } else {
          startSummon(1, null);
        }
      });

      btnSingleHome.addEventListener('click', () => {
        demoState.active = false;
        sound.stopAllVoices();
        machine.resetToIdle();
        updateModeBanner();
        syncOverlaysToPhase();
      });

      btnSingleReplayCut.addEventListener('click', () => {
        if (machine.outcome && machine.outcome.items[0] && machine.outcome.items[0].rarity === 5) {
          replayFiveStarCutscene(machine.outcome.items[0].characterId);
        }
      });

      btnTenAgain.addEventListener('click', () => {
        demoState.active = false;
        updateModeBanner();
        if (activeForce === 'ten') {
          const spec = buildForceModeFromKey('ten');
          startSummon(spec.count, spec.forceMode);
        } else {
          startSummon(10, null);
        }
      });

      btnTenHome.addEventListener('click', () => {
        demoState.active = false;
        sound.stopAllVoices();
        machine.resetToIdle();
        updateModeBanner();
        syncOverlaysToPhase();
      });

      bannerAction.addEventListener('click', () => {
        if (demoState.active && demoState.completed) {
          startDemoAct(0);
        } else {
          demoState.active = false;
          activeForce = null;
          sound.stopAllVoices();
          machine.resetToIdle();
          updateModeBanner();
          syncOverlaysToPhase();
        }
      });

      btnCodex.addEventListener('click', () => {
        sound.unlock();
        renderCodexGrid();
        codexModal.hidden = false;
      });

      btnCodexClose.addEventListener('click', () => {
        codexModal.hidden = true;
      });

      btnSilhouetteToggle.addEventListener('click', () => {
        codexSilhouetteMode = !codexSilhouetteMode;
        btnSilhouetteToggle.textContent = codexSilhouetteMode ? '일러스트 보기' : '실루엣 확인';
        btnSilhouetteToggle.classList.toggle('active', codexSilhouetteMode);
        renderCodexGrid();
      });

      btnInspectClose.addEventListener('click', () => {
        inspectModal.hidden = true;
      });

      btnInspectCutscene.addEventListener('click', () => {
        if (!inspectingCharId) return;
        inspectModal.hidden = true;
        codexModal.hidden = true;
        replayFiveStarCutscene(inspectingCharId);
      });

      // --- Event Dispatch from Pure State Machine -> Procedural Sound Engine ---

      function processMachineEvents() {
        const events = machine.drainEvents();
        let phaseChanged = false;
        for (const ev of events) {
          switch (ev.type) {
            case 'PULL_GRAB':
              sound.playGrabTell(ev.rarity);
              break;
            case 'PULL_TENSION':
              sound.updateTension(ev.progress);
              break;
            case 'PULL_CANCEL':
              sound.stopTension();
              break;
            case 'BELL_IMPACT':
              sound.playBellStrike(ev.rarity);
              break;
            case 'BELL_CLEAVE':
              sound.playCleaveShatter(ev.rarity);
              break;
            case 'FAKEOUT_SILENCE_FREEZE':
              sound.playFakeoutSilence();
              break;
            case 'FAKEOUT_GOLD_REVERSAL':
              sound.playFakeoutReversal();
              break;
            case 'TEN_SLOT_CHIME':
              sound.playTenChime(ev.slotIndex, ev.rarity);
              break;
            case 'TEN_FINAL_CONVERGENCE_START':
              sound.playTenFinalConvergence();
              break;
            case 'TEN_FINAL_SHATTER':
              sound.playTenFinalShatter();
              break;
            case 'RESULT_READY':
            case 'SKIP_TO_RESULT':
              sound.playResultChime(ev.highestRarity);
              phaseChanged = true;
              break;
            case 'RITUAL_START':
            case 'RETURN_IDLE':
            case 'CINEMATIC_START':
              phaseChanged = true;
              break;
            default:
              break;
          }
        }
        if (phaseChanged) {
          syncOverlaysToPhase();
        }
      }

      // --- Resize & Visibility Resilience ---

      function handleResize() {
        const rect = stageEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          renderer.resize(rect.width, rect.height);
        }
      }

      handleResize();
      window.addEventListener('resize', handleResize);

      let isHidden = Boolean(document.hidden);
      let lastFrameTs = performance.now();

      document.addEventListener('visibilitychange', () => {
        isHidden = Boolean(document.hidden);
        sound.handleVisibilityChange(isHidden);
        if (!isHidden) {
          // Reset frame timestamp cleanly so returning from background never spikes dt or corrupts physics!
          lastFrameTs = performance.now();
        }
      });

      // Expose lightweight diagnostic handle for automated tests (read-only view)
      window.__appDebug = {
        getPhase: () => machine.phase,
        getOutcome: () => machine.outcome,
        getGachaState: () => gachaState,
        skip: () => {
          machine.skip();
          processMachineEvents();
          syncOverlaysToPhase();
        },
        quickTrigger: () => {
          if (machine.phase === PHASE.AWAIT_PULL) machine.triggerQuickPull();
          else if (machine.phase === PHASE.AWAIT_CLEAVE || machine.phase === PHASE.RESONANCE_BUILD || machine.phase === PHASE.TEN_FINAL_CONVERGENCE) {
            machine.triggerCleave();
          }
        }
      };

      // --- Main 60fps Animation Loop ---

      let lastKnownPhase = machine.phase;

      function frame(now) {
        const rawDt = Math.max(0, now - lastFrameTs);
        lastFrameTs = now;

        if (!isHidden) {
          // Bound visual dt to 50ms for silky animations; deterministic state machine still handles arbitrary dt safely.
          const dt = Math.min(rawDt, 50);
          machine.advance(dt);
          processMachineEvents();

          if (machine.phase !== lastKnownPhase) {
            lastKnownPhase = machine.phase;
            syncOverlaysToPhase();
          }

          // Demo director advances smoothly between acts when settled on RESULT!
          if (demoState.active && !demoState.completed && machine.phase === PHASE.RESULT) {
            demoState.resultHoldMs += dt * machine.speed;
            const step = demoState.steps[demoState.stepIndex];
            if (step && demoState.resultHoldMs >= step.holdResultMs) {
              startDemoAct(demoState.stepIndex + 1);
            }
          }

          renderer.render(machine, dt, (charId, beat) => {
            sound.playCinematicCue(charId, beat);
          });
        }

        requestAnimationFrame(frame);
      }

      // --- Initial Boot State ---
      updatePityHud();
      updateModeBanner();

      if (demoState.active) {
        startDemoAct(0);
      } else if (activeForce) {
        const spec = buildForceModeFromKey(activeForce);
        startSummon(spec.count, spec.forceMode, { autoGuide: false });
      } else {
        syncOverlaysToPhase();
      }

      requestAnimationFrame(frame);
    }

    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootApp);
      } else {
        bootApp();
      }
    }

    return {
    bootApp
    };
  })();

})();
