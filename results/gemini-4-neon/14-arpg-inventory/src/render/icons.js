// Procedural SVG Icon Renderer for Saltwork ARPG Inventory
// Every weapon, armor piece, accessory, and gem family has a bespoke, immediately recognizable silhouette
// with procedural metallic patina, ceramic glaze tints, brass rivets, and colorblind-safe rarity marks.

import { RARITIES, GEM_FAMILIES } from '../data/world.js';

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

  // Material base tones tuned to the Saltwork kiln-ceramic & oxidized brass aesthetic
  const steelSets = [
    { main: '#8A959E', light: '#CFD8DF', dark: '#3E4852' }, // Salt steel
    { main: '#9C8D78', light: '#DED2BF', dark: '#4B4033' }, // Kiln bronze
    { main: '#6E8589', light: '#B9D0D4', dark: '#2E4347' }, // Patina iron
    { main: '#7E8296', light: '#C4C8DB', dark: '#363A4D' }, // Cobalt tempered
  ];
  const steel = steelSets[Math.floor(r() * steelSets.length)];

  const leatherSets = [
    { main: '#8F5B3C', light: '#C48E68', dark: '#4A2B18' },
    { main: '#6B5846', light: '#A8937E', dark: '#362B20' },
    { main: '#7E4738', light: '#B87C6A', dark: '#452117' },
  ];
  const leather = leatherSets[Math.floor(r() * leatherSets.length)];

  const brass = { main: '#C48A2D', light: '#F0CA78', dark: '#6E480E' };

  return {
    steel,
    leather,
    brass,
    accent: rar.accent,
    enamel: item.setId ? '#1B7B5E' : rar.border,
    ink: '#1F2429',
    r,
  };
}

function drawGemSvg(item) {
  const fam = GEM_FAMILIES[item.gemFamily] || GEM_FAMILIES.cinnabar;
  const tier = item.gemTier || 0;
  const glow = tier === 2 ? `<circle cx="50" cy="50" r="41" fill="${fam.light}" opacity="0.35"/>` : '';
  const ring = tier >= 1 ? `<circle cx="50" cy="50" r="43" fill="none" stroke="#B68029" stroke-width="${tier === 2 ? 3 : 2}" stroke-dasharray="${tier === 2 ? 'none' : '5 4'}"/>` : '';

  let shape = '';
  if (fam.cut === 'hex') {
    shape = `
      <polygon points="50,12 82,30 82,70 50,88 18,70 18,30" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="50,12 82,30 50,50 18,30" fill="${fam.light}" opacity="0.55"/>
      <polygon points="50,50 82,30 82,70 50,88" fill="${fam.dark}" opacity="0.45"/>
      <polygon points="50,26 68,36 68,64 50,74 32,64 32,36" fill="${fam.light}" opacity="0.28" stroke="#FFF8EE" stroke-width="1.5"/>
    `;
  } else if (fam.cut === 'drop') {
    shape = `
      <path d="M50,10 C68,36 82,50 82,64 C82,80 68,90 50,90 C32,90 18,80 18,64 C18,50 32,36 50,10 Z" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M50,14 C40,36 28,50 28,64 C28,74 37,82 50,82 L50,14 Z" fill="${fam.light}" opacity="0.48"/>
      <path d="M50,28 C58,44 66,54 66,64 C66,73 59,78 50,78 C41,78 34,73 34,64 C34,54 42,44 50,28 Z" fill="none" stroke="#FFF8EE" stroke-width="1.8" opacity="0.7"/>
    `;
  } else if (fam.cut === 'lozenge') {
    shape = `
      <polygon points="50,9 84,50 50,91 16,50" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="50,9 84,50 50,50" fill="${fam.light}" opacity="0.58"/>
      <polygon points="50,50 84,50 50,91" fill="${fam.dark}" opacity="0.45"/>
      <polygon points="50,25 68,50 50,75 32,50" fill="${fam.light}" opacity="0.32" stroke="#FFF8EE" stroke-width="1.6"/>
    `;
  } else if (fam.cut === 'octagon') {
    shape = `
      <polygon points="32,14 68,14 86,32 86,68 68,86 32,86 14,68 14,32" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="32,14 68,14 74,30 26,30" fill="${fam.light}" opacity="0.55"/>
      <polygon points="68,14 86,32 86,68 68,86 64,66 64,34" fill="${fam.dark}" opacity="0.42"/>
      <rect x="30" y="30" width="40" height="40" rx="3" fill="${fam.light}" opacity="0.25" stroke="#FFF8EE" stroke-width="1.8"/>
    `;
  } else {
    // Tall brine quartz crystal prism
    shape = `
      <polygon points="50,8 73,26 68,86 50,93 32,86 27,26" fill="${fam.color}" stroke="#1F2429" stroke-width="3.2" stroke-linejoin="round"/>
      <polygon points="50,8 27,26 32,86 50,93" fill="${fam.light}" opacity="0.6"/>
      <polygon points="50,8 73,26 68,86 50,93" fill="${fam.dark}" opacity="0.32"/>
      <line x1="50" y1="8" x2="50" y2="93" stroke="#FFF8EE" stroke-width="2" opacity="0.8"/>
      <polyline points="29,34 50,25 71,34" fill="none" stroke="#FFF8EE" stroke-width="1.5" opacity="0.7"/>
    `;
  }

  // Tier pips at bottom
  const pips = Array.from({ length: tier + 1 }, (_, i) => {
    const cx = 50 + (i - tier / 2) * 11;
    return `<circle cx="${cx}" cy="92" r="3.4" fill="#FFF8EE" stroke="#1F2429" stroke-width="1.6"/>`;
  }).join('');

  return `<svg viewBox="0 0 100 100" class="item-svg" aria-hidden="true">${glow}${ring}${shape}${pips}</svg>`;
}

export function renderItemSvg(item) {
  if (item.kind === 'gem') return drawGemSvg(item);

  const p = getPalette(item);
  const k = item.templateKey;
  let vb = '0 0 100 100';
  let body = '';

  switch (k) {
    case 'sword1h': {
      vb = '0 0 80 200';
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

    case 'greatsword': {
      vb = '0 0 110 220';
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

    case 'axe1h': {
      vb = '0 0 120 180';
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

    case 'greataxe': {
      vb = '0 0 130 220';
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

    case 'dagger': {
      vb = '0 0 80 140';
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

    case 'mace': {
      vb = '0 0 90 190';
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

    case 'spear': {
      vb = '0 0 76 220';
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

    case 'bow': {
      vb = '0 0 110 220';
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

    case 'staff': {
      vb = '0 0 110 220';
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

    case 'wand': {
      vb = '0 0 76 190';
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

    case 'shield': {
      vb = '0 0 110 150';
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

    case 'focus': {
      vb = '0 0 100 100';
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

    case 'helm': {
      vb = '0 0 100 100';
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

    case 'shoulders': {
      vb = '0 0 100 100';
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

    case 'chest': {
      vb = '0 0 110 150';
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

    case 'cloak': {
      vb = '0 0 110 150';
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

    case 'gloves': {
      vb = '0 0 100 100';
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

    case 'belt': {
      vb = '0 0 150 76';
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

    case 'boots': {
      vb = '0 0 100 100';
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

    case 'amulet': {
      vb = '0 0 100 100';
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

    case 'ring': {
      vb = '0 0 100 100';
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

// Small decorative slot silhouette for empty equipment slots
export function renderSlotPlaceholderSvg(slotId) {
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
    ring2: '<circle cx="20" cy="23" r="9"/><polygon points="20,9 25,14 20,18 15,14"/>',
  };
  return `<svg viewBox="0 0 40 40" class="slot-placeholder-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[slotId] || ''}</svg>`;
}
