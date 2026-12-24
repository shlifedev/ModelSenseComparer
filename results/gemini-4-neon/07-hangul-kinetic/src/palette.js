// Strict 3-color palette for "낱자로 내리는 밤"
// Every visual element (canvas, transitions, HUD, specimen) derives solely from these 3 colors.

export const PALETTE = {
  NIGHT: '#0D1118',  // Color 1: Deep midnight ink (dark background / morning text)
  PAPER: '#F2ECE1',  // Color 2: Warm moonlight hanji paper (night text / morning background)
  DAWN:  '#D9823B',  // Color 3: Dawn ochre-persimmon (focal jamo ㅂㅏㅁ, morph accents, horizon)
};

export const PALETTE_RGB = {
  NIGHT: [13, 17, 24],
  PAPER: [242, 236, 225],
  DAWN:  [217, 130, 59],
};

export function rgba(colorKey, alpha) {
  const [r, g, b] = PALETTE_RGB[colorKey];
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r},${g},${b},${a.toFixed(4)})`;
}
