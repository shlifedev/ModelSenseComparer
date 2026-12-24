// Procedural SVG art library: 17 distinct enemies/elites/bosses, player tuner,
// card/relic/status glyphs, and the interactive harmonic pendulum dial.

export function getIconSvg(name, color = 'currentColor') {
  const paths = {
    slash: `<path d="M19 5L5 19M15 5h4v4M8 15l-3 4 4-3" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    greatsword: `<path d="M19 3l-9 9m-2 2l-4 4m6-6l3 3m-5-1l-3-3m9-4l5 5" stroke="${color}" stroke-width="2.1" stroke-linecap="round" fill="none"/>`,
    shield: `<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" stroke="${color}" stroke-width="1.9" fill="${color}" fill-opacity="0.16"/>`,
    plate: `<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.15"/><path d="M8 9h8M8 13h8" stroke="${color}" stroke-width="1.6"/>`,
    wall: `<rect x="4" y="6" width="16" height="12" rx="1.5" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.14"/><path d="M4 12h16M10 6v6M15 12v6" stroke="${color}" stroke-width="1.6"/>`,
    treble: `<path d="M12 19V5m0 0l-5 5m5-5l5 5" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="12" cy="19" r="2.2" fill="${color}"/>`,
    bass: `<path d="M12 5v14m0 0l-5-5m5 5l5-5" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="12" cy="5" r="2.2" fill="${color}"/>`,
    pendulum: `<path d="M5 4h14M12 4l4 11" stroke="${color}" stroke-width="1.8" stroke-linecap="round" fill="none"/><circle cx="16.5" cy="16.5" r="3.4" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.28"/><path d="M7 15a6 6 0 006 4" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 2" fill="none"/>`,
    chime: `<circle cx="12" cy="12" r="4" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.2"/><circle cx="12" cy="12" r="8" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>`,
    bell: `<path d="M18 15c-1-1-1.5-3-1.5-5.5a4.5 4.5 0 10-9 0C7.5 12 7 14 6 15h12zM10 18a2 2 0 004 0" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="${color}" fill-opacity="0.18"/>`,
    drum: `<ellipse cx="12" cy="8" rx="7" ry="3.2" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.16"/><path d="M5 8v8c0 1.8 3.1 3.2 7 3.2s7-1.4 7-3.2V8" stroke="${color}" stroke-width="1.8" fill="none"/>`,
    needle: `<path d="M4 20L19 5M14 5h5v5" stroke="${color}" stroke-width="1.9" stroke-linecap="round" fill="none"/><circle cx="7" cy="17" r="2" fill="${color}"/>`,
    double: `<path d="M5 17L15 7M10 19L20 9" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`,
    arc: `<path d="M4 17C8 7 16 7 20 17" stroke="${color}" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M6 12C9 6 15 6 18 12" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 2" fill="none"/>`,
    mute: `<circle cx="12" cy="12" r="7" stroke="${color}" stroke-width="1.8" fill="none"/><path d="M7 17L17 7" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`,
    crack: `<path d="M13 3L6 13h6l-1 8 7-10h-6l1-8z" stroke="${color}" stroke-width="1.7" stroke-linejoin="round" fill="${color}" fill-opacity="0.22"/>`,
    flip: `<path d="M4 10h13l-3-3M20 14H7l3 3" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    mirror: `<path d="M12 3v18M4 12l5-5v10l-5-5zm16 0l-5-5v10l5-5z" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.18"/>`,
    cards: `<rect x="5" y="7" width="10" height="13" rx="1.6" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.12"/><rect x="9" y="4" width="10" height="13" rx="1.6" stroke="${color}" stroke-width="1.7" fill="rgba(18,24,36,0.9)"/>`,
    zero: `<circle cx="12" cy="12" r="6.5" stroke="${color}" stroke-width="2" fill="${color}" fill-opacity="0.12"/><circle cx="12" cy="12" r="2" fill="${color}"/>`,
    wave: `<path d="M3 12c2.5-5 4.5-5 6.5 0s4 5 6.5 0 4-5 5-1" stroke="${color}" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    chord: `<circle cx="9.5" cy="12" r="5" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.15"/><circle cx="14.5" cy="12" r="5" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.15"/>`,
    spark: `<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" stroke="${color}" stroke-width="1.6" fill="${color}" fill-opacity="0.25"/>`,
    anchor: `<path d="M12 4v15m-5-5a5 5 0 0010 0M9 7h6" stroke="${color}" stroke-width="1.9" stroke-linecap="round" fill="none"/><circle cx="12" cy="4" r="1.5" fill="${color}"/>`,
    crescent: `<path d="M16 4a8 8 0 100 16 6.5 6.5 0 010-16z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.2"/>`,
    fork: `<path d="M9 4v7a3 3 0 006 0V4M12 14v7" stroke="${color}" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    hammer: `<path d="M14 4l6 6-4 4-6-6 4-4zM11 11L4 18l2 2 7-7" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="${color}" fill-opacity="0.2"/>`,
    burst: `<path d="M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2l2.8 2.8m0-12.8l-2.8 2.8m-7.2 7.2l-2.8 2.8" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="${color}"/>`,
    nova: `<circle cx="12" cy="12" r="4" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="1.7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`,
    metronome: `<path d="M7 20L10.5 5h3L17 20H7z" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="${color}" fill-opacity="0.14"/><path d="M12 18l4-10" stroke="${color}" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="10.5" r="1.4" fill="${color}"/>`,
    step: `<path d="M5 16h5v-4h5V8h4" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    thorn: `<path d="M4 18L9 7l3 5 4-8 4 14H4z" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="${color}" fill-opacity="0.22"/>`,
    shieldPulse: `<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.12"/><circle cx="12" cy="11" r="2.2" fill="${color}"/>`,
    absorb: `<circle cx="12" cy="12" r="8" stroke="${color}" stroke-width="1.6" stroke-dasharray="3 2" fill="none"/><path d="M12 7v10M7 12h10" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>`,
    cushion: `<rect x="4" y="8" width="16" height="8" rx="4" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.22"/><path d="M8 12h8" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`,
    quake: `<path d="M3 16l4-5 3 4 4-8 3 6 4-3" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    lance: `<path d="M4 20L19 5l1-1m-7 1l6 6-6-2-2-4z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.25"/>`,
    ghost: `<path d="M12 4a6 6 0 00-6 6v9l3-2 3 2 3-2 3 2v-9a6 6 0 00-6-6z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.18"/><circle cx="10" cy="11" r="1" fill="${color}"/><circle cx="14" cy="11" r="1" fill="${color}"/>`,
    bolt: `<path d="M13 3L5 13h6l-1 8 9-11h-6l1-7z" stroke="${color}" stroke-width="1.7" stroke-linejoin="round" fill="${color}" fill-opacity="0.28"/>`,
    drain: `<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    crown: `<path d="M3 18l2-10 5 4 2-6 2 6 5-4 2 10H3z" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" fill="${color}" fill-opacity="0.25"/>`,
    gear: `<circle cx="12" cy="12" r="4" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.18"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1m-8.6 8.6l-2.1 2.1" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`,
    sword: `<path d="M18 4L8 14m-2 2l-2 2m3-5l4 4" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`,
    feather: `<path d="M20 4c-6 0-11 5-13 12l-3 4 4-3c7-2 12-7 12-13z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.18"/>`,
    down: `<path d="M12 5v14m0 0l-5-5m5 5l5-5" stroke="${color}" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    brokenShield: `<path d="M12 3l7 3v5c0 4-2.5 7.5-7 9.5C7.5 18.5 5 15 5 11V6l7-3zm1 4l-3 5h4l-2 5" stroke="${color}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`,
    flame: `<path d="M12 3c2 4 6 6 6 11a6 6 0 11-12 0c0-3 2-5 3-7 0 2 1.5 3 2 3 0-3 1-5 1-7z" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.25"/>`,
    ward: `<circle cx="12" cy="12" r="7" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.15"/><path d="M12 8l3 4-3 4-3-4 3-4z" fill="${color}"/>`,
    lock: `<rect x="6" y="11" width="12" height="9" rx="2" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.2"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3" stroke="${color}" stroke-width="1.8" fill="none"/>`,
    rage: `<path d="M12 3l3 5h5l-4 4 2 7-6-4-6 4 2-7-4-4h5l3-5z" stroke="${color}" stroke-width="1.6" fill="${color}" fill-opacity="0.28"/>`,
    pin: `<path d="M15 4l5 5-3 3-2-1-6 6-4 3 3-4 6-6-1-2 2-4z" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.2"/>`,
    coil: `<path d="M6 16c0-4 12-4 12-8s-12-4-12-4m0 12c0 2 3 3 6 3s6-1 6-3" stroke="${color}" stroke-width="1.9" stroke-linecap="round" fill="none"/>`,
    amber: `<path d="M12 3l6 6-6 12L6 9l6-6z" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.28"/>`,
    flask: `<path d="M9 3h6m-4 0v6l-5 9a2 2 0 001.8 3h8.4a2 2 0 001.8-3l-5-9V3" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.18"/>`,
    scale: `<path d="M12 4v16M6 7h12M6 7l-3 7h6l-3-7zm12 0l-3 7h6l-3-7zM8 20h8" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" fill="none"/>`,
    scroll: `<path d="M6 4h11a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2zm3 5h7M9 13h5" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.14"/>`,
    gem: `<path d="M7 4h10l4 5-9 11L3 9l4-5z" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.26"/>`,
    lens: `<circle cx="11" cy="11" r="6" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.16"/><path d="M16 16l4 4M8 9l5 4" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`,
    prism: `<path d="M12 3l9 16H3L12 3z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.22"/><path d="M12 3v16" stroke="${color}" stroke-width="1.2" opacity="0.6"/>`,
    pick: `<path d="M12 3c4 0 7 4 7 8 0 5-7 10-7 10S5 16 5 11c0-4 3-8 7-8z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.24"/>`,
    heart: `<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" stroke="${color}" stroke-width="1.8" fill="${color}" fill-opacity="0.28"/>`,
    vial: `<path d="M9 3h6m-4 0v5l-4 7a3 3 0 002.6 4.5h4.8A3 3 0 0017 15l-4-7V3" stroke="${color}" stroke-width="1.7" fill="${color}" fill-opacity="0.24"/>`,
    ring: `<circle cx="12" cy="13" r="6" stroke="${color}" stroke-width="2" fill="none"/><path d="M9 6l3-3 3 3-3 2-3-2z" fill="${color}"/>`,
    anvil: `<path d="M4 10h16l-3 4h-4v3h4v2H7v-2h4v-3H7l-3-4z" stroke="${color}" stroke-width="1.7" stroke-linejoin="round" fill="${color}" fill-opacity="0.26"/>`,
  };
  const body = paths[name] || paths.pendulum;
  return `<svg viewBox="0 0 24 24" class="glyph" aria-hidden="true">${body}</svg>`;
}

export function getPlayerSvg() {
  return `
  <svg viewBox="0 0 180 210" class="actor-svg player-svg" aria-label="조율자">
    <defs>
      <radialGradient id="pAura" cx="50%" cy="46%" r="48%">
        <stop offset="0%" stop-color="#e8c77b" stop-opacity="0.3"/>
        <stop offset="70%" stop-color="#3fa9c4" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="#0e131e" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="pCloak" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2c445e"/>
        <stop offset="100%" stop-color="#141e30"/>
      </linearGradient>
    </defs>
    <circle cx="90" cy="105" r="78" fill="url(#pAura)"/>
    <circle cx="90" cy="105" r="64" fill="none" stroke="#d8b46a" stroke-width="1" stroke-dasharray="4 6" opacity="0.45" class="spin-slow"/>
    <!-- Floating scarf -->
    <path d="M72 92 Q42 104 28 134 Q54 128 74 118" fill="#3fa9c4" opacity="0.82"/>
    <path d="M72 92 Q42 104 28 134" fill="none" stroke="#d8b46a" stroke-width="1.4"/>
    <!-- Cloak body -->
    <path d="M66 176 L58 102 Q90 80 118 102 L126 176 Z" fill="url(#pCloak)" stroke="#d8b46a" stroke-width="2"/>
    <path d="M84 96 L92 174 M98 96 L104 174" stroke="#e8c77b" stroke-width="1" opacity="0.4"/>
    <!-- Hood -->
    <path d="M68 88 Q70 42 96 42 Q120 46 116 90 Q94 98 68 88 Z" fill="#1e2d42" stroke="#d8b46a" stroke-width="2"/>
    <ellipse cx="98" cy="70" rx="13" ry="11" fill="#0d1320"/>
    <circle cx="95" cy="69" r="2.2" fill="#f5d487"/>
    <circle cx="104" cy="69" r="2.2" fill="#f5d487"/>
    <!-- Brass tuning fork staff -->
    <path d="M132 176 L138 72" stroke="#d8b46a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M130 74 L128 42 M146 74 L148 42 M128 74 Q138 82 148 74" fill="none" stroke="#f5d487" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="138" cy="54" r="7" fill="#52d1a0" opacity="0.45" class="pulse-soft"/>
    <!-- Ground shadow -->
    <ellipse cx="94" cy="182" rx="46" ry="9" fill="#070a10" opacity="0.55"/>
  </svg>`;
}

export function getEnemySvg(art, palette = ['#d8b46a', '#263044']) {
  const [accent, base] = palette;
  const wrap = (inner, extra = '') => `
    <svg viewBox="0 0 200 210" class="actor-svg enemy-svg ${extra}" aria-hidden="true">
      <defs>
        <radialGradient id="eAura-${art}" cx="50%" cy="48%" r="48%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="${base}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="100" cy="108" r="82" fill="url(#eAura-${art})"/>
      ${inner}
      <ellipse cx="100" cy="186" rx="54" ry="10" fill="#070a10" opacity="0.55"/>
    </svg>`;

  switch (art) {
    case 'imp':
      return wrap(`
        <circle cx="100" cy="70" r="34" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="6 4" class="spin-slow"/>
        <path d="M58 96 L32 68 L62 114 Z M142 96 L168 68 L138 114 Z" fill="${base}" stroke="${accent}" stroke-width="2"/>
        <ellipse cx="100" cy="122" rx="34" ry="42" fill="${base}" stroke="${accent}" stroke-width="2.5"/>
        <path d="M74 88 L88 64 L96 86 M126 88 L112 64 L104 86" fill="${accent}"/>
        <circle cx="88" cy="108" r="5" fill="#fff0c4"/><circle cx="112" cy="108" r="5" fill="#fff0c4"/>
        <path d="M84 128 Q100 138 116 128" stroke="${accent}" stroke-width="2.5" fill="none"/>
      `);
    case 'hound':
      return wrap(`
        <path d="M52 150 L62 114 L92 100 L146 92 L156 120 L132 132 L138 176 L122 176 L112 140 L84 146 L78 176 L62 176 Z" fill="${base}" stroke="${accent}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M138 92 L148 70 L160 92 L176 106 L154 118" fill="${base}" stroke="${accent}" stroke-width="2.2"/>
        <circle cx="146" cy="100" r="4" fill="#ffb86b"/>
        <circle cx="88" cy="122" r="10" fill="none" stroke="${accent}" stroke-width="2" class="spin-slow"/>
      `);
    case 'moth':
      return wrap(`
        <path d="M100 100 Q48 42 26 98 Q46 138 100 120 Z" fill="${base}" stroke="${accent}" stroke-width="2.2"/>
        <path d="M100 100 Q152 42 174 98 Q154 138 100 120 Z" fill="${base}" stroke="${accent}" stroke-width="2.2"/>
        <circle cx="62" cy="96" r="14" fill="none" stroke="${accent}" stroke-width="2"/>
        <circle cx="138" cy="96" r="14" fill="none" stroke="${accent}" stroke-width="2"/>
        <circle cx="62" cy="96" r="5" fill="${accent}"/><circle cx="138" cy="96" r="5" fill="${accent}"/>
        <ellipse cx="100" cy="112" rx="14" ry="42" fill="#182130" stroke="${accent}" stroke-width="2"/>
        <path d="M94 72 Q84 48 72 48 M106 72 Q116 48 128 48" stroke="${accent}" stroke-width="2" fill="none"/>
      `);
    case 'slime':
      return wrap(`
        <path d="M44 166 Q44 74 100 68 Q156 74 156 166 Q100 180 44 166 Z" fill="${accent}" fill-opacity="0.34" stroke="${accent}" stroke-width="2.6"/>
        <path d="M58 148 Q68 96 100 90 Q132 96 142 148" fill="none" stroke="#c8f2ff" stroke-width="1.5" opacity="0.55"/>
        <circle cx="80" cy="126" r="6" fill="#0d1b28"/><circle cx="120" cy="126" r="6" fill="#0d1b28"/>
        <circle cx="82" cy="124" r="2" fill="#fff"/><circle cx="122" cy="124" r="2" fill="#fff"/>
        <ellipse cx="100" cy="100" rx="26" ry="8" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.6"/>
      `);
    case 'golem':
      return wrap(`
        <rect x="54" y="72" width="92" height="84" rx="12" fill="${base}" stroke="${accent}" stroke-width="2.8"/>
        <rect x="74" y="42" width="52" height="34" rx="8" fill="${base}" stroke="${accent}" stroke-width="2.5"/>
        <rect x="86" y="54" width="28" height="8" rx="4" fill="${accent}"/>
        <path d="M44 92 L54 92 L54 146 L34 158 L30 108 Z M156 92 L146 92 L146 146 L166 158 L170 108 Z" fill="${base}" stroke="${accent}" stroke-width="2.2"/>
        <path d="M90 92 V132 M110 92 V132 M90 120 Q100 130 110 120" stroke="${accent}" stroke-width="3" fill="none"/>
        <rect x="66" y="156" width="24" height="24" rx="4" fill="${base}" stroke="${accent}" stroke-width="2"/>
        <rect x="110" y="156" width="24" height="24" rx="4" fill="${base}" stroke="${accent}" stroke-width="2"/>
      `);
    case 'wisp':
      return wrap(`
        <circle cx="100" cy="106" r="46" fill="none" stroke="${accent}" stroke-width="1.4" stroke-dasharray="3 5" class="spin-slow"/>
        <path d="M100 44 L132 106 L100 162 L68 106 Z" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="2.4"/>
        <path d="M100 66 L118 106 L100 140 L82 106 Z" fill="#e6fcff" opacity="0.72"/>
        <circle cx="100" cy="104" r="8" fill="#102233"/>
      `);
    case 'zealot':
      return wrap(`
        <path d="M62 178 L72 86 L100 44 L128 86 L138 178 Z" fill="${base}" stroke="${accent}" stroke-width="2.4"/>
        <circle cx="100" cy="84" r="16" fill="#15101a" stroke="${accent}" stroke-width="2"/>
        <circle cx="94" cy="84" r="2.5" fill="#ffd9a0"/><circle cx="106" cy="84" r="2.5" fill="#ffd9a0"/>
        <path d="M44 128 L66 108 M156 128 L134 108" stroke="${accent}" stroke-width="2.4"/>
        <circle cx="42" cy="138" r="14" fill="${accent}" fill-opacity="0.3" stroke="${accent}" stroke-width="2"/>
        <circle cx="158" cy="138" r="14" fill="${accent}" fill-opacity="0.3" stroke="${accent}" stroke-width="2"/>
      `);
    case 'sentinel':
      return wrap(`
        <path d="M64 176 L64 76 Q100 50 136 76 L136 176 Z" fill="${base}" stroke="${accent}" stroke-width="2.6"/>
        <path d="M42 86 L74 86 L70 158 L46 150 Z" fill="#3a3f4d" stroke="${accent}" stroke-width="2.4"/>
        <rect x="82" y="84" width="36" height="10" rx="5" fill="#ffae6b"/>
        <path d="M136 96 L168 106 L162 124 L136 116" fill="${accent}" stroke="#201916" stroke-width="1.5"/>
        <circle cx="100" cy="130" r="16" fill="none" stroke="${accent}" stroke-width="2"/>
      `);
    case 'wraith':
      return wrap(`
        <path d="M100 38 Q138 62 134 118 Q132 162 122 178 L108 164 L98 180 L84 164 L70 176 Q64 134 66 110 Q66 56 100 38 Z" fill="${base}" stroke="${accent}" stroke-width="2.4"/>
        <ellipse cx="100" cy="116" rx="46" ry="14" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.65"/>
        <circle cx="88" cy="88" r="4.5" fill="#dce3ff"/><circle cx="112" cy="88" r="4.5" fill="#dce3ff"/>
        <path d="M84 118 Q100 132 116 118" stroke="${accent}" stroke-width="2" fill="none"/>
      `);
    case 'knight':
      return wrap(`
        <path d="M68 176 L74 86 L100 58 L126 86 L132 176 Z" fill="${base}" stroke="${accent}" stroke-width="2.6"/>
        <path d="M86 58 L100 30 L114 58" fill="${accent}"/>
        <rect x="84" y="78" width="32" height="8" rx="2" fill="#f5d487"/>
        <path d="M40 42 L48 176" stroke="${accent}" stroke-width="3.2"/>
        <path d="M22 68 Q44 96 66 68 Q44 106 22 68 Z" fill="${accent}" opacity="0.9"/>
        <circle cx="136" cy="118" r="24" fill="${base}" stroke="${accent}" stroke-width="2.6"/>
        <circle cx="136" cy="118" r="8" fill="${accent}"/>
      `);
    case 'weaver':
      return wrap(`
        <path d="M60 176 L100 48 L140 176 Z" fill="${base}" stroke="${accent}" stroke-width="2.4"/>
        <path d="M52 104 Q100 136 148 104 M44 128 Q100 156 156 128" stroke="${accent}" stroke-width="1.5" fill="none"/>
        <circle cx="100" cy="64" r="18" fill="#182b2b" stroke="${accent}" stroke-width="2.2"/>
        <circle cx="94" cy="62" r="2.5" fill="#9fffe0"/><circle cx="106" cy="62" r="2.5" fill="#9fffe0"/>
        <circle cx="100" cy="126" r="12" fill="${accent}" opacity="0.45"/>
      `);
    case 'beetle':
      return wrap(`
        <ellipse cx="100" cy="124" rx="50" ry="42" fill="${base}" stroke="${accent}" stroke-width="2.8"/>
        <path d="M84 86 Q100 32 100 32 Q100 32 116 86" fill="${accent}" opacity="0.9"/>
        <path d="M50 116 L28 104 M48 134 L24 134 M56 150 L34 162 M150 116 L172 104 M152 134 L176 134 M144 150 L166 162" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
        <path d="M100 84 V166" stroke="${accent}" stroke-width="2"/>
        <circle cx="84" cy="112" r="5" fill="#e6c4ff"/><circle cx="116" cy="112" r="5" fill="#e6c4ff"/>
      `);
    case 'conductor':
      return wrap(`
        <circle cx="100" cy="100" r="68" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="6 4" class="spin-slow"/>
        <path d="M70 180 L76 88 L124 88 L130 180 Z" fill="${base}" stroke="${accent}" stroke-width="2.6"/>
        <path d="M80 88 L88 52 L112 52 L120 88 Z" fill="#181f2c" stroke="${accent}" stroke-width="2.2"/>
        <circle cx="93" cy="70" r="3" fill="${accent}"/><circle cx="107" cy="70" r="3" fill="${accent}"/>
        <path d="M126 108 L174 52" stroke="#f5d487" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="176" cy="48" r="7" fill="${accent}" opacity="0.7"/>
        <path d="M74 108 L36 132" stroke="${accent}" stroke-width="2.8" stroke-linecap="round"/>
      `, 'is-elite');
    case 'organ':
      return wrap(`
        <rect x="46" y="44" width="16" height="122" rx="4" fill="${base}" stroke="${accent}" stroke-width="2"/>
        <rect x="68" y="30" width="18" height="136" rx="4" fill="${base}" stroke="${accent}" stroke-width="2"/>
        <rect x="91" y="20" width="18" height="146" rx="4" fill="${base}" stroke="${accent}" stroke-width="2.4"/>
        <rect x="114" y="30" width="18" height="136" rx="4" fill="${base}" stroke="${accent}" stroke-width="2"/>
        <rect x="138" y="44" width="16" height="122" rx="4" fill="${base}" stroke="${accent}" stroke-width="2"/>
        <rect x="38" y="138" width="124" height="36" rx="6" fill="#1a1f2c" stroke="${accent}" stroke-width="2.6"/>
        <path d="M52 152 H148 M52 162 H148" stroke="${accent}" stroke-width="2" stroke-dasharray="6 4"/>
        <path d="M88 64 L108 92 L92 108 L112 134" stroke="#8ff0ff" stroke-width="2.2" fill="none"/>
      `, 'is-elite');
    case 'automaton':
      return wrap(`
        <polygon points="100,28 148,100 100,178 52,100" fill="${base}" stroke="${accent}" stroke-width="2.4"/>
        <circle cx="100" cy="82" r="24" fill="#d9f2ee" fill-opacity="0.18" stroke="${accent}" stroke-width="2.4"/>
        <path d="M90 80 H110 M100 66 V98" stroke="${accent}" stroke-width="2"/>
        <path d="M36 62 L70 112 L52 126 Z M164 62 L130 112 L148 126 Z" fill="${accent}" fill-opacity="0.8"/>
        <circle cx="100" cy="128" r="14" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="3 3" class="spin-slow"/>
      `, 'is-elite');
    case 'carillon':
      return wrap(`
        <circle cx="100" cy="98" r="76" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="8 6" class="spin-slow"/>
        <path d="M54 146 Q56 64 100 42 Q144 64 146 146 Z" fill="${base}" stroke="${accent}" stroke-width="3.2"/>
        <path d="M44 148 Q100 164 156 148" stroke="${accent}" stroke-width="4" fill="none"/>
        <circle cx="100" cy="158" r="12" fill="${accent}"/>
        <circle cx="48" cy="80" r="12" fill="${base}" stroke="${accent}" stroke-width="2.2"/>
        <circle cx="152" cy="80" r="12" fill="${base}" stroke="${accent}" stroke-width="2.2"/>
        <path d="M84 96 L94 86 L104 96 L114 86" stroke="#ffd88a" stroke-width="3" fill="none"/>
      `, 'is-boss');
    case 'bossPendulum':
    default:
      return wrap(`
        <circle cx="100" cy="100" r="80" fill="none" stroke="${accent}" stroke-width="2" class="spin-slow" stroke-dasharray="10 5"/>
        <circle cx="100" cy="100" r="62" fill="none" stroke="#8fd8e8" stroke-width="1.4" opacity="0.6" stroke-dasharray="4 8"/>
        <ellipse cx="100" cy="100" rx="74" ry="24" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.65"/>
        <path d="M100 22 L100 132" stroke="${accent}" stroke-width="4"/>
        <polygon points="100,108 134,142 100,176 66,142" fill="${base}" stroke="${accent}" stroke-width="3.2"/>
        <circle cx="100" cy="142" r="14" fill="${accent}" fill-opacity="0.88"/>
        <circle cx="100" cy="70" r="24" fill="#181224" stroke="${accent}" stroke-width="2.6"/>
        <circle cx="92" cy="68" r="4" fill="#ffdf8a"/><circle cx="108" cy="68" r="4" fill="#ffdf8a"/>
      `, 'is-boss');
  }
}

export function renderPendulumDialSvg(phase = 0, preview = null) {
  // Arc from -60deg (phase -3) to +60deg (phase +3)
  const angleFor = (p) => Math.max(-3.35, Math.min(3.35, p)) * 20; // deg
  const curAngle = angleFor(phase);
  const ghostAngle = preview && preview.kind !== 'none' ? angleFor(preview.rawTo ?? preview.to) : null;

  const notches = [];
  for (let p = -3; p <= 3; p++) {
    const a = ((angleFor(p) - 90) * Math.PI) / 180;
    const x1 = 120 + Math.cos(a) * 68;
    const y1 = 14 + Math.sin(a) * 68;
    const x2 = 120 + Math.cos(a) * 80;
    const y2 = 14 + Math.sin(a) * 80;
    const tx = 120 + Math.cos(a) * 94;
    const ty = 14 + Math.sin(a) * 94;
    // Actually arc hangs DOWN: angle 0 = straight down (90deg)!
    const downA = ((90 - angleFor(p)) * Math.PI) / 180;
    const bx1 = 120 + Math.cos(downA) * 64;
    const by1 = 18 + Math.sin(downA) * 64;
    const bx2 = 120 + Math.cos(downA) * 76;
    const by2 = 18 + Math.sin(downA) * 76;
    const lx = 120 + Math.cos(downA) * 90;
    const ly = 18 + Math.sin(downA) * 90 + 4;
    const active = p === phase;
    const col = p <= -2 ? '#3fa9c4' : p >= 2 ? '#ee7a48' : p === 0 ? '#52d1a0' : '#d8b46a';
    notches.push(`
      <line x1="${bx1.toFixed(1)}" y1="${by1.toFixed(1)}" x2="${bx2.toFixed(1)}" y2="${by2.toFixed(1)}"
            stroke="${active ? '#fff2cc' : col}" stroke-width="${active ? 3 : 1.8}" opacity="${active ? 1 : 0.72}"/>
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle"
            class="dial-label ${active ? 'active' : ''}" fill="${active ? '#fff2cc' : col}">${p > 0 ? `+${p}` : p}</text>
    `);
    void x1; void y1; void x2; void y2; void tx; void ty;
  }

  const ghostLine =
    ghostAngle !== null
      ? (() => {
          const isChord = preview.kind === 'chord';
          const isShatter = preview.kind === 'shatter';
          const col = isChord ? '#52d1a0' : isShatter ? '#ff5f6d' : '#f5d487';
          return `
            <g class="dial-ghost" style="transform: rotate(${-ghostAngle}deg); transform-origin: 120px 18px;">
              <line x1="120" y1="18" x2="120" y2="78" stroke="${col}" stroke-width="2.5" stroke-dasharray="4 3"/>
              <circle cx="120" cy="80" r="8" fill="${col}" fill-opacity="0.35" stroke="${col}" stroke-width="2"/>
            </g>`;
        })()
      : '';

  const bobColor = phase <= -2 ? '#3fa9c4' : phase >= 2 ? '#ee7a48' : phase === 0 ? '#52d1a0' : '#e8c77b';

  return `
    <svg viewBox="0 0 240 124" class="pendulum-svg" aria-label="위상 진자 ${phase}">
      <defs>
        <linearGradient id="dialArc" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#3fa9c4"/>
          <stop offset="50%" stop-color="#52d1a0"/>
          <stop offset="100%" stop-color="#ee7a48"/>
        </linearGradient>
      </defs>
      <path d="M52 58 A78 78 0 0 0 188 58" fill="none" stroke="url(#dialArc)" stroke-width="4" opacity="0.52"/>
      <path d="M46 52 A86 86 0 0 0 194 52" fill="none" stroke="#d8b46a" stroke-width="1" stroke-dasharray="2 5" opacity="0.4"/>
      ${notches.join('')}
      ${ghostLine}
      <g class="dial-arm" style="transform: rotate(${-curAngle}deg); transform-origin: 120px 18px;">
        <line x1="120" y1="18" x2="120" y2="74" stroke="#e8c77b" stroke-width="3" stroke-linecap="round"/>
        <circle cx="120" cy="78" r="10" fill="${bobColor}" stroke="#fff1cf" stroke-width="2"/>
        <circle cx="120" cy="78" r="4" fill="#101826" opacity="0.45"/>
      </g>
      <circle cx="120" cy="18" r="7" fill="#d8b46a" stroke="#182030" stroke-width="2"/>
    </svg>`;
}
