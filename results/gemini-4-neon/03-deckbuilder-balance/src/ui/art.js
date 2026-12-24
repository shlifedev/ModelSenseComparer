// Procedural SVG Art Generator for Cards, Relics, Enemies, Player, and Icons.
// 100% generated in code — ZERO external image files or network requests.

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function gearPath(cx, cy, rOuter, rInner, teeth) {
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

const TYPE_PALETTE = {
  attack: { bg1: '#3a141c', bg2: '#1b0a10', fg: '#ff7b6b', accent: '#ffd166', glow: '#ff4d4d' },
  skill: { bg1: '#122c3c', bg2: '#091520', fg: '#5dd9ff', accent: '#a8f0ff', glow: '#38bdf8' },
  power: { bg1: '#322510', bg2: '#191207', fg: '#ffd166', accent: '#fff0a6', glow: '#f59e0b' },
  status: { bg1: '#261b2e', bg2: '#120d17', fg: '#c084fc', accent: '#e9d5ff', glow: '#a855f7' },
};

export function renderCardArtSvg(spec) {
  const pal = TYPE_PALETTE[spec.type] || TYPE_PALETTE.skill;
  const h = hashStr(spec.id + (spec.motif || ''));
  const teeth = 6 + (h % 6);
  const rot = (h % 90) - 45;
  const m = spec.motif || spec.type;

  let emblem = '';
  if (m.includes('blade') || m.includes('saw') || m.includes('slash') || m.includes('cut') || m.includes('symphony') || m.includes('fury')) {
    emblem = `
      <g transform="rotate(${rot * 0.25} 60 36)">
        <path d="M 24 58 L 92 14 L 84 26 L 34 62 Z" fill="${pal.fg}" stroke="${pal.accent}" stroke-width="1.5"/>
        <path d="M 32 52 L 88 18" stroke="#fff" stroke-width="1.2" opacity="0.7"/>
        <circle cx="30" cy="56" r="6" fill="none" stroke="${pal.accent}" stroke-width="2"/>
        <path d="M 22 48 L 38 64" stroke="${pal.accent}" stroke-width="2.5" stroke-linecap="round"/>
      </g>`;
  } else if (m.includes('shield') || m.includes('plate') || m.includes('fortress') || m.includes('aegis') || m.includes('ward') || m.includes('barrier') || m.includes('reactive')) {
    emblem = `
      <path d="M 60 10 L 88 22 L 84 48 C 80 58 60 66 60 66 C 60 66 40 58 36 48 L 32 22 Z" fill="${pal.fg}" fill-opacity="0.28" stroke="${pal.fg}" stroke-width="2.2"/>
      <path d="M 60 17 L 80 26 L 77 45 C 74 52 60 58 60 58 C 60 58 46 52 43 45 L 40 26 Z" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity="0.8"/>
      <circle cx="60" cy="37" r="7" fill="${pal.accent}" opacity="0.9"/>`;
  } else if (m.includes('pendulum') || m.includes('metronome') || m.includes('chime') || m.includes('bell') || m.includes('eternal') || m.includes('time')) {
    emblem = `
      <circle cx="60" cy="14" r="4" fill="${pal.accent}"/>
      <line x1="60" y1="16" x2="76" y2="52" stroke="${pal.accent}" stroke-width="2.5"/>
      <circle cx="76" cy="52" r="10" fill="${pal.fg}" stroke="${pal.accent}" stroke-width="2"/>
      <path d="M 36 52 A 28 28 0 0 0 84 52" fill="none" stroke="${pal.accent}" stroke-width="1.4" stroke-dasharray="3 3"/>
      <circle cx="44" cy="52" r="5" fill="${pal.fg}" opacity="0.35"/>`;
  } else if (m.includes('flask') || m.includes('mist') || m.includes('needle') || m.includes('catalyst') || m.includes('plague')) {
    emblem = `
      <path d="M 52 14 L 68 14 L 66 26 L 80 54 C 82 59 78 63 72 63 L 48 63 C 42 63 38 59 40 54 L 54 26 Z" fill="#22c55e" fill-opacity="0.28" stroke="#4ade80" stroke-width="2"/>
      <path d="M 44 52 Q 60 45 76 52 L 74 60 L 46 60 Z" fill="#4ade80" opacity="0.8"/>
      <circle cx="56" cy="40" r="3" fill="#bbf7d0"/>
      <circle cx="66" cy="34" r="2.2" fill="#bbf7d0"/>`;
  } else if (m.includes('hammer') || m.includes('titan') || m.includes('shatter') || m.includes('bash')) {
    emblem = `
      <rect x="34" y="16" width="52" height="22" rx="4" fill="${pal.fg}" fill-opacity="0.4" stroke="${pal.accent}" stroke-width="2"/>
      <line x1="60" y1="38" x2="60" y2="64" stroke="${pal.accent}" stroke-width="5" stroke-linecap="round"/>
      <path d="M 22 28 L 32 22 M 98 28 L 88 22 M 26 42 L 36 38 M 94 42 L 84 38" stroke="${pal.glow}" stroke-width="2"/>`;
  } else if (m.includes('rewind') || m.includes('leap') || m.includes('cycle') || m.includes('surge') || m.includes('overclock') || m.includes('wind')) {
    emblem = `
      <path d="M 34 38 A 26 26 0 1 1 62 62" fill="none" stroke="${pal.fg}" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="34,26 26,42 42,40" fill="${pal.accent}"/>
      <polygon points="62,54 74,62 60,68" fill="${pal.accent}"/>
      <circle cx="60" cy="37" r="9" fill="none" stroke="${pal.accent}" stroke-width="1.8"/>`;
  } else if (m.includes('flame') || m.includes('star') || m.includes('shard') || m.includes('bolt') || m.includes('shock') || m.includes('engine') || m.includes('core')) {
    emblem = `
      <polygon points="60,8 69,28 90,28 73,41 80,62 60,49 40,62 47,41 30,28 51,28" fill="${pal.fg}" fill-opacity="0.4" stroke="${pal.accent}" stroke-width="1.8"/>
      <circle cx="60" cy="37" r="9" fill="${pal.accent}"/>`;
  } else {
    emblem = `
      <path d="${gearPath(60, 37, 24, 18, teeth)}" fill="${pal.fg}" fill-opacity="0.35" stroke="${pal.accent}" stroke-width="1.8"/>
      <circle cx="60" cy="37" r="9" fill="${pal.bg2}" stroke="${pal.fg}" stroke-width="2"/>
      <circle cx="60" cy="37" r="3" fill="${pal.accent}"/>`;
  }

  return `<svg viewBox="0 0 120 74" class="card-art-svg" aria-hidden="true">
    <defs>
      <radialGradient id="g_${spec.id}" cx="50%" cy="45%" r="65%">
        <stop offset="0%" stop-color="${pal.bg1}"/>
        <stop offset="100%" stop-color="${pal.bg2}"/>
      </radialGradient>
    </defs>
    <rect width="120" height="74" rx="6" fill="url(#g_${spec.id})"/>
    <path d="${gearPath(18, 14, 18, 14, 8)}" fill="none" stroke="${pal.accent}" stroke-width="0.9" opacity="0.16"/>
    <path d="${gearPath(106, 64, 22, 17, 10)}" fill="none" stroke="${pal.fg}" stroke-width="0.9" opacity="0.16"/>
    <circle cx="60" cy="37" r="30" fill="none" stroke="${pal.accent}" stroke-width="0.7" stroke-dasharray="2 4" opacity="0.25"/>
    ${emblem}
  </svg>`;
}

export function renderRelicIconSvg(relicDef) {
  const rarityColor =
    relicDef.rarity === 'boss'
      ? '#ff6b6b'
      : relicDef.rarity === 'rare'
      ? '#ffd166'
      : relicDef.rarity === 'uncommon'
      ? '#60a5fa'
      : relicDef.rarity === 'starter'
      ? '#e2b76b'
      : '#cbd5e1';
  const h = hashStr(relicDef.id);
  const teeth = 6 + (h % 5);
  return `<svg viewBox="0 0 36 36" class="relic-svg" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#131926" stroke="${rarityColor}" stroke-width="1.8"/>
    <path d="${gearPath(18, 18, 11, 8, teeth)}" fill="${rarityColor}" fill-opacity="0.25" stroke="${rarityColor}" stroke-width="1.3"/>
    <circle cx="18" cy="18" r="4.2" fill="${rarityColor}"/>
  </svg>`;
}

export function renderPlayerSvg() {
  return `<svg viewBox="0 0 130 150" class="actor-svg player-svg" aria-hidden="true">
    <defs>
      <radialGradient id="playerAura" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="#ffd166" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#ffd166" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="65" cy="70" r="56" fill="url(#playerAura)"/>
    <path d="${gearPath(65, 62, 46, 40, 12)}" fill="none" stroke="#d4a259" stroke-width="1.6" opacity="0.45" class="spin-slow"/>
    <ellipse cx="65" cy="138" rx="34" ry="7" fill="#000" opacity="0.45"/>
    <!-- Cloak -->
    <path d="M 38 134 L 46 66 Q 65 56 84 66 L 94 134 Q 65 142 38 134 Z" fill="#1e2d48" stroke="#7dd3fc" stroke-width="1.8"/>
    <path d="M 52 72 L 65 130 L 78 72" fill="#2c3e66" opacity="0.65"/>
    <!-- Brass Mantle & Clockwork Core -->
    <path d="M 41 72 Q 65 56 89 72 L 84 82 Q 65 72 46 82 Z" fill="#b4833e" stroke="#fde68a" stroke-width="1.4"/>
    <circle cx="65" cy="84" r="9" fill="#0c1526" stroke="#ffd166" stroke-width="2"/>
    <line x1="65" y1="84" x2="65" y2="78" stroke="#ffd166" stroke-width="1.8"/>
    <line x1="65" y1="84" x2="70" y2="86" stroke="#7dd3fc" stroke-width="1.6"/>
    <!-- Hood & Visor -->
    <path d="M 47 56 Q 65 26 83 56 Q 81 66 65 68 Q 49 66 47 56 Z" fill="#17243b" stroke="#93c5fd" stroke-width="1.6"/>
    <ellipse cx="65" cy="54" rx="11" ry="7" fill="#070d18"/>
    <circle cx="60" cy="53" r="2.2" fill="#7dd3fc"/>
    <circle cx="70" cy="53" r="2.2" fill="#ffd166"/>
    <!-- Staff / Chronometer Rod -->
    <line x1="97" y1="36" x2="105" y2="132" stroke="#d4a259" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="96" cy="32" r="11" fill="#0f172a" stroke="#ffd166" stroke-width="2.2"/>
    <path d="M 96 24 L 96 32 L 102 35" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function renderEnemySvg(enemy) {
  const isBoss = enemy.tier === 'boss';
  const isElite = enemy.tier === 'elite';
  const main = isBoss ? '#ff5c5c' : isElite ? '#f59e0b' : '#c084fc';
  const sec = isBoss ? '#ffd166' : isElite ? '#fde68a' : '#7dd3fc';
  const body = isBoss ? '#2c1118' : isElite ? '#2b1d0e' : '#1b1e32';
  const h = hashStr(enemy.enemyId);
  const teeth = isBoss ? 14 : isElite ? 10 : 7 + (h % 4);
  const horns = h % 3;

  return `<svg viewBox="0 0 140 150" class="actor-svg enemy-svg ${isBoss ? 'boss-svg' : ''}" aria-hidden="true">
    <defs>
      <radialGradient id="eg_${enemy.uid}" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="${main}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${main}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="70" cy="70" r="${isBoss ? 62 : 50}" fill="url(#eg_${enemy.uid})"/>
    <ellipse cx="70" cy="138" rx="${isBoss ? 44 : 32}" ry="7" fill="#000" opacity="0.45"/>
    <!-- Rotating Clockwork Halo -->
    <path d="${gearPath(70, 68, isBoss ? 52 : 38, isBoss ? 44 : 32, teeth)}" fill="none" stroke="${main}" stroke-width="${isBoss ? 2.4 : 1.5}" opacity="0.55" class="spin-rev"/>
    ${
      isBoss
        ? `<polygon points="70,12 108,42 100,116 70,132 40,116 32,42" fill="${body}" stroke="${sec}" stroke-width="2.5"/>
           <polygon points="70,26 95,48 90,104 70,116 50,104 45,48" fill="#180a10" stroke="${main}" stroke-width="1.8"/>
           <circle cx="70" cy="68" r="18" fill="${main}" fill-opacity="0.25" stroke="${sec}" stroke-width="2.2"/>
           <circle cx="70" cy="68" r="7" fill="${sec}"/>
           <path d="M 48 48 L 62 56 M 92 48 L 78 56" stroke="${main}" stroke-width="3" stroke-linecap="round"/>
           <circle cx="57" cy="58" r="3.5" fill="#fff"/>
           <circle cx="83" cy="58" r="3.5" fill="#fff"/>`
        : horns === 0
        ? `<path d="M 38 122 L 44 54 L 70 30 L 96 54 L 102 122 Q 70 132 38 122 Z" fill="${body}" stroke="${main}" stroke-width="2.2"/>
           <path d="M 46 48 L 32 24 L 54 38 M 94 48 L 108 24 L 86 38" fill="${body}" stroke="${sec}" stroke-width="2"/>
           <circle cx="58" cy="68" r="4.5" fill="${sec}"/>
           <circle cx="82" cy="68" r="4.5" fill="${sec}"/>
           <path d="M 54 90 L 62 84 L 70 92 L 78 84 L 86 90" fill="none" stroke="${main}" stroke-width="2.4"/>`
        : horns === 1
        ? `<circle cx="70" cy="76" r="34" fill="${body}" stroke="${main}" stroke-width="2.4"/>
           <path d="${gearPath(70, 76, 22, 16, 8)}" fill="${main}" fill-opacity="0.22" stroke="${sec}" stroke-width="1.6"/>
           <ellipse cx="70" cy="72" rx="14" ry="8" fill="#090d16" stroke="${sec}" stroke-width="1.4"/>
           <circle cx="70" cy="72" r="4.8" fill="${main}"/>
           <path d="M 34 76 L 18 62 M 106 76 L 122 62 M 38 96 L 22 108 M 102 96 L 118 108" stroke="${sec}" stroke-width="2.4" stroke-linecap="round"/>`
        : `<polygon points="70,28 104,64 92,122 48,122 36,64" fill="${body}" stroke="${main}" stroke-width="2.2"/>
           <path d="M 48 64 L 92 64" stroke="${sec}" stroke-width="1.6"/>
           <polygon points="56,56 66,64 56,72" fill="${sec}"/>
           <polygon points="84,56 74,64 84,72" fill="${sec}"/>
           <circle cx="70" cy="96" r="10" fill="none" stroke="${main}" stroke-width="2"/>
           <circle cx="70" cy="96" r="4" fill="${sec}"/>`
    }
  </svg>`;
}

export function renderNodeIconSvg(type) {
  switch (type) {
    case 'combat':
      return `<svg viewBox="0 0 24 24" class="node-svg"><path d="M5 19L19 5M14 5h5v5M5 5l6 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
    case 'elite':
      return `<svg viewBox="0 0 24 24" class="node-svg"><polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9" fill="currentColor"/></svg>`;
    case 'boss':
      return `<svg viewBox="0 0 24 24" class="node-svg"><path d="M4 17L6 7l6 4 6-4 2 10H4z" fill="currentColor"/><circle cx="12" cy="14" r="2" fill="#0c101b"/></svg>`;
    case 'shop':
      return `<svg viewBox="0 0 24 24" class="node-svg"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="16" text-anchor="middle" font-size="11" fill="currentColor" font-weight="bold">G</text></svg>`;
    case 'rest':
      return `<svg viewBox="0 0 24 24" class="node-svg"><path d="M12 3c2 4 5 6 5 10a5 5 0 1 1-10 0c0-3 2-5 3-7 0 2 1 3 2 3 0-2 0-4 0-6z" fill="currentColor"/></svg>`;
    case 'event':
      return `<svg viewBox="0 0 24 24" class="node-svg"><text x="12" y="18" text-anchor="middle" font-size="17" fill="currentColor" font-weight="bold">?</text></svg>`;
    default:
      return '';
  }
}
