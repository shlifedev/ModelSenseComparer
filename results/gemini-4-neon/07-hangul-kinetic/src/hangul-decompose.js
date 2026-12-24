// Modern Hangul (11,172 syllables) & Compatibility Jamo decomposer + 6-Beol structural classifier

export const CHOSEONG = [
  'ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'
];

export const JUNGSEONG = [
  'ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'
];

export const JONGSEONG = [
  '','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'
];

// Double-width choseong (쌍자음)
export const TWIN_CHOSEONG = new Set(['ㄲ','ㄸ','ㅃ','ㅆ','ㅉ']);

// Decomposition of double jongseong (겹받침 + 쌍받침) into [left, right] base consonants
export const DOUBLE_JONGSEONG = {
  'ㄲ': ['ㄱ','ㄱ'],
  'ㄳ': ['ㄱ','ㅅ'],
  'ㄵ': ['ㄴ','ㅈ'],
  'ㄶ': ['ㄴ','ㅎ'],
  'ㄺ': ['ㄹ','ㄱ'],
  'ㄻ': ['ㄹ','ㅁ'],
  'ㄼ': ['ㄹ','ㅂ'],
  'ㄽ': ['ㄹ','ㅅ'],
  'ㄾ': ['ㄹ','ㅌ'],
  'ㄿ': ['ㄹ','ㅍ'],
  'ㅀ': ['ㄹ','ㅎ'],
  'ㅄ': ['ㅂ','ㅅ'],
  'ㅆ': ['ㅅ','ㅅ'],
};

// Vowel structural orientation
export const VOWEL_VERTICAL = new Set(['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅣ']);
export const VOWEL_HORIZONTAL = new Set(['ㅗ','ㅛ','ㅜ','ㅠ','ㅡ']);
export const VOWEL_COMBINED = new Set(['ㅘ','ㅙ','ㅚ','ㅝ','ㅞ','ㅟ','ㅢ']);

// Vowels with two vertical stems (need extra right-side width)
export const VOWEL_WIDE_VERTICAL = new Set(['ㅐ','ㅒ','ㅔ','ㅖ','ㅙ','ㅞ']);

// Vowels with inward-pointing left tick(s) on their vertical stem
export const VOWEL_INWARD_TICK = new Set(['ㅓ','ㅔ','ㅕ','ㅖ','ㅝ','ㅞ']);

// Vertical vowels that carry double ticks
export const VOWEL_DOUBLE_TICK = new Set(['ㅑ','ㅒ','ㅕ','ㅖ','ㅛ','ㅠ']);

// Compatibility jamo sets
export const COMPAT_CONSONANTS = new Set(CHOSEONG);
export const COMPAT_VOWELS = new Set(JUNGSEONG);

/**
 * Decomposes a single character into structured Hangul or non-Hangul info.
 */
export function decomposeChar(ch) {
  if (!ch || ch.length === 0) return { kind: 'empty', ch: '' };
  const code = ch.charCodeAt(0);

  // Modern Hangul Syllable (가 0xAC00 ~ 힣 0xD7A3)
  if (code >= 0xAC00 && code <= 0xD7A3) {
    const idx = code - 0xAC00;
    const choIdx = Math.floor(idx / 588);
    const jungIdx = Math.floor((idx % 588) / 28);
    const jongIdx = idx % 28;

    const cho = CHOSEONG[choIdx];
    const jung = JUNGSEONG[jungIdx];
    const jong = JONGSEONG[jongIdx];
    const hasJong = jongIdx !== 0;

    let vowelType = 'V';
    if (VOWEL_HORIZONTAL.has(jung)) vowelType = 'H';
    else if (VOWEL_COMBINED.has(jung)) vowelType = 'C';

    // 6-Beol class: V0, H0, C0, V1, H1, C1
    const beol = `${vowelType}${hasJong ? '1' : '0'}`;
    const isWideVowel = VOWEL_WIDE_VERTICAL.has(jung);
    const isTwinCho = TWIN_CHOSEONG.has(cho);
    const isDoubleJong = hasJong && Boolean(DOUBLE_JONGSEONG[jong]);

    return {
      kind: 'syllable',
      ch,
      code,
      cho,
      jung,
      jong,
      choIdx,
      jungIdx,
      jongIdx,
      hasJong,
      vowelType,
      beol,
      isWideVowel,
      isTwinCho,
      isDoubleJong,
    };
  }

  // Standalone compatibility jamo (consonant or vowel or complex jongseong)
  if (COMPAT_CONSONANTS.has(ch)) {
    return { kind: 'jamo', jamoRole: 'consonant', ch, code };
  }
  if (COMPAT_VOWELS.has(ch)) {
    return { kind: 'jamo', jamoRole: 'vowel', ch, code };
  }
  if (DOUBLE_JONGSEONG[ch]) {
    return { kind: 'jamo', jamoRole: 'doubleConsonant', ch, code };
  }

  if (ch === ' ') return { kind: 'space', ch, code };
  return { kind: 'symbol', ch, code };
}

/**
 * Computes contextual bounding boxes (in normalized [0..1, 0..1] em-square)
 * and optical weight compensation for a Hangul syllable.
 *
 * Notice how choseong, jungseong, and jongseong geometries vary strongly by:
 * - Vowel orientation (V / H / C)
 * - Presence of jongseong (0 vs 1)
 * - Wide double-stem vowels (ㅐ, ㅒ, ㅔ, ㅖ, ㅙ, ㅞ)
 * - Twin initial consonants (ㄲ, ㄸ, ㅃ, ㅆ, ㅉ)
 * - Double final consonants (겹받침: ㄺ, ㄻ, ㄼ, ㄿ, ㅀ, ㅄ, etc.)
 * - Inward-pointing vowel ticks (ㅓ, ㅕ, ㅔ, ㅖ, ㅝ, ㅞ)
 */
export function computeSyllableLayout(info) {
  const { beol, cho, jung, jong, hasJong, isWideVowel, isTwinCho, isDoubleJong } = info;
  const hasInward = VOWEL_INWARD_TICK.has(jung);

  // Subtle vertical adjustment for tall/flat consonants
  const isTallCho = cho === 'ㅎ' || cho === 'ㅊ' || cho === 'ㄹ' || cho === 'ㅂ' || cho === 'ㅌ';
  const isRoundCho = cho === 'ㅇ';

  let choBox, jungBox, jongBox = null;
  let choWeight = 1.0;
  let jungWeight = 1.0;
  let jongWeight = 1.0;

  if (beol === 'V0') {
    // Vertical vowel, no jongseong (e.g., 가, 내, 자, 지, 에, 깨, 서, 이)
    const choRight = isWideVowel
      ? (hasInward ? 0.44 : 0.47)
      : (hasInward ? 0.50 : 0.55);
    const choLeft = isTwinCho ? 0.05 : 0.08;
    const choTop = isTallCho ? 0.14 : (isRoundCho ? 0.19 : 0.17);
    const choBot = isTallCho ? 0.80 : (isRoundCho ? 0.77 : 0.78);

    choBox = { x: choLeft, y: choTop, w: choRight - choLeft, h: choBot - choTop };
    const jungLeft = isWideVowel ? 0.49 : 0.56;
    jungBox = { x: jungLeft, y: 0.06, w: 0.94 - jungLeft, h: 0.88 };

    choWeight = isTwinCho ? 0.84 : (isWideVowel ? 0.92 : 0.98);
    jungWeight = isWideVowel ? 0.90 : 1.0;
  } else if (beol === 'H0') {
    // Horizontal vowel, no jongseong (e.g., 로, 부, 르, 고, 보)
    // Choseong is wide, open, and grounded above the horizontal vowel!
    const isU = jung === 'ㅜ' || jung === 'ㅠ';
    const isEu = jung === 'ㅡ';
    const choW = isTwinCho ? 0.72 : (isRoundCho ? 0.52 : 0.64);
    const choX = 0.5 - choW / 2;
    const choTop = isEu ? 0.14 : (isU ? 0.09 : 0.08);
    const choBot = isEu ? 0.60 : (isU ? 0.52 : 0.51);

    choBox = { x: choX, y: choTop, w: choW, h: choBot - choTop };
    const jungTop = isEu ? 0.65 : (isU ? 0.57 : 0.56);
    const jungBot = isEu ? 0.84 : 0.92;
    jungBox = { x: 0.06, y: jungTop, w: 0.88, h: jungBot - jungTop };

    choWeight = isTwinCho ? 0.86 : 0.98;
    jungWeight = 1.0;
  } else if (beol === 'C0') {
    // Combined vowel, no jongseong (e.g., 되, 와, 워, 웨, 왜, 의, 위)
    const isEuI = jung === 'ㅢ';
    const isUGroup = jung === 'ㅝ' || jung === 'ㅞ' || jung === 'ㅟ';
    const choLeft = isTwinCho ? 0.05 : 0.08;
    const choRight = isWideVowel ? 0.46 : (isEuI ? 0.61 : 0.55);
    const choTop = isEuI ? 0.11 : 0.08;
    const choBot = isEuI ? 0.54 : (isUGroup ? 0.45 : 0.47);

    choBox = { x: choLeft, y: choTop, w: choRight - choLeft, h: choBot - choTop };
    // Combined vowel uses full canvas frame so its H-part & V-part coordinate cleanly
    jungBox = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };

    choWeight = isTwinCho ? 0.78 : (isWideVowel ? 0.84 : 0.88);
    jungWeight = isWideVowel ? 0.86 : 0.94;
  } else if (beol === 'V1') {
    // Vertical vowel + jongseong (e.g., 밤, 낱, 린, 창, 진, 것, 말, 면, 침, 삶)
    // Notice '밤' ㅂ sits compact upper-left, much taller/tighter than '부' ㅂ!
    const choLeft = isTwinCho ? 0.06 : 0.10;
    const choRight = isWideVowel
      ? (hasInward ? 0.44 : 0.47)
      : (hasInward ? 0.49 : 0.54);
    const choTop = isTallCho ? 0.07 : 0.09;
    const choBot = isTallCho ? 0.56 : 0.54;

    choBox = { x: choLeft, y: choTop, w: choRight - choLeft, h: choBot - choTop };
    const jungLeft = isWideVowel ? 0.49 : 0.56;
    jungBox = { x: jungLeft, y: 0.06, w: 0.93 - jungLeft, h: 0.55 };

    const jongTop = 0.65;
    const jongBot = 0.94;
    if (isDoubleJong) {
      jongBox = { x: 0.08, y: jongTop, w: 0.84, h: jongBot - jongTop };
    } else {
      const jw = jong === 'ㅇ' ? 0.50 : 0.64;
      jongBox = { x: 0.5 - jw / 2, y: jongTop, w: jw, h: jongBot - jongTop };
    }

    choWeight = isTwinCho ? 0.78 : (isWideVowel ? 0.84 : 0.90);
    jungWeight = isWideVowel ? 0.84 : 0.92;
    jongWeight = isDoubleJong ? 0.76 : 0.88;
  } else if (beol === 'H1') {
    // Horizontal vowel + jongseong (e.g., 은, 붕, 틀, 흩, 들, 를, 흙, 읊)
    // Careful 3-tier vertical balance with guaranteed air gaps!
    const isEu = jung === 'ㅡ';
    const isU = jung === 'ㅜ' || jung === 'ㅠ';
    const choW = isTwinCho ? 0.68 : (isRoundCho ? 0.46 : 0.60);
    const choX = 0.5 - choW / 2;
    const choTop = 0.06;
    const choBot = isEu ? 0.42 : 0.39;

    choBox = { x: choX, y: choTop, w: choW, h: choBot - choTop };
    const jungTop = isEu ? 0.48 : (isU ? 0.44 : 0.43);
    const jungBot = isEu ? 0.58 : (isU ? 0.61 : 0.60);
    jungBox = { x: 0.07, y: jungTop, w: 0.86, h: jungBot - jungTop };

    const jongTop = 0.65;
    const jongBot = 0.94;
    if (isDoubleJong) {
      jongBox = { x: 0.08, y: jongTop, w: 0.84, h: jongBot - jongTop };
    } else {
      const jw = jong === 'ㅇ' ? 0.48 : 0.62;
      jongBox = { x: 0.5 - jw / 2, y: jongTop, w: jw, h: jongBot - jongTop };
    }

    choWeight = isTwinCho ? 0.76 : (cho === 'ㅎ' || cho === 'ㄹ' ? 0.82 : 0.88);
    jungWeight = 0.90;
    jongWeight = isDoubleJong ? 0.74 : 0.86;
  } else {
    // C1: Combined vowel + jongseong (e.g., 된, 관, 원, 뷁, 쮏, 휄, 읿, 뢕)
    // Highest density class — surgical spacing so ㅞ/ㅙ/ㅢ + 겹받침 never smear!
    const isEuI = jung === 'ㅢ';
    const choLeft = isTwinCho ? 0.05 : 0.07;
    const choRight = isWideVowel ? 0.44 : (isEuI ? 0.58 : 0.51);
    const choTop = 0.06;
    const choBot = isEuI ? 0.42 : 0.38;

    choBox = { x: choLeft, y: choTop, w: choRight - choLeft, h: choBot - choTop };
    jungBox = { x: 0.06, y: 0.06, w: 0.88, h: 0.56 };

    const jongTop = 0.66;
    const jongBot = 0.94;
    if (isDoubleJong) {
      jongBox = { x: 0.07, y: jongTop, w: 0.86, h: jongBot - jongTop };
    } else {
      const jw = jong === 'ㅇ' ? 0.48 : 0.64;
      jongBox = { x: 0.5 - jw / 2, y: jongTop, w: jw, h: jongBot - jongTop };
    }

    choWeight = isTwinCho ? 0.72 : (isWideVowel ? 0.78 : 0.82);
    jungWeight = isWideVowel ? 0.78 : 0.84;
    jongWeight = isDoubleJong ? 0.72 : 0.84;
  }

  // Extra optical thinning when a single dense consonant (ㄹ, ㅎ, ㅍ, ㅌ, ㅃ, ㅉ) sits in a tight vertical slot
  const denseSet = new Set(['ㄹ','ㅎ','ㅍ','ㅌ','ㅃ','ㅉ','ㅂ']);
  if (denseSet.has(cho) && (beol === 'H1' || beol === 'C1')) {
    choWeight *= 0.92;
  }
  if (hasJong && (jong === 'ㄹ' || jong === 'ㅎ' || jong === 'ㅌ' || jong === 'ㅍ')) {
    jongWeight *= 0.92;
  }

  return {
    beol,
    choBox,
    jungBox,
    jongBox,
    choWeight,
    jungWeight,
    jongWeight,
  };
}

export const POEM_LINES = [
  '밤은 낱자로 내린다',
  '지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ',
  '흩어진 것들은 서로를 부르고',
  '부르다 보면 말이 된다',
  '말이 되면, 아침',
];

/**
 * Extracts all unique complete Hangul syllables appearing in the poem, in order of appearance.
 */
export function getPoemUniqueSyllables() {
  const seen = new Set();
  const list = [];
  for (const line of POEM_LINES) {
    for (const ch of line) {
      const d = decomposeChar(ch);
      if (d.kind === 'syllable' && !seen.has(ch)) {
        seen.add(ch);
        list.push(ch);
      }
    }
  }
  return list;
}
