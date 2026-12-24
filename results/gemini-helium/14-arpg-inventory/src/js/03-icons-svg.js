(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});

  function paletteFor(item) {
    const r = item.rarity;
    const metal = {
      common: ['#8e8980', '#635f57', '#c2bdb3'],
      magic: ['#587496', '#324c6b', '#a8c2df'],
      rare: ['#b58238', '#754e14', '#e6c37d'],
      relic: ['#b84a39', '#6e2318', '#ec9989'],
      set: ['#2c7d6e', '#174f45', '#8ad1c2'],
    }[r] || ['#8e8980', '#635f57', '#c2bdb3'];

    const ceramic = {
      common: ['#dad3c5', '#9e978b'],
      magic: ['#d0dce8', '#6883a3'],
      rare: ['#efe1c6', '#a8844c'],
      relic: ['#f0d3ca', '#9e473a'],
      set: ['#cde2dc', '#387568'],
    }[r] || ['#dad3c5', '#9e978b'];

    return { metal, ceramic, wood: ['#7a5c42', '#4a3524'], ink: '#23201b' };
  }

  function drawGemBody(cut, col, hi, ink) {
    switch (cut) {
      case 'emerald':
        return `
          <polygon points="32,16 68,16 80,28 80,72 68,84 32,84 20,72 20,28" fill="${col}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="38,26 62,26 68,32 68,68 62,74 38,74 32,68 32,32" fill="${hi}" opacity="0.55" stroke="${ink}" stroke-width="1.4"/>
          <line x1="38" y1="26" x2="32" y2="16" stroke="${ink}" stroke-width="1.3"/>
          <line x1="62" y1="26" x2="68" y2="16" stroke="${ink}" stroke-width="1.3"/>
          <polygon points="40,30 56,30 42,50" fill="#fff" opacity="0.52"/>`;
      case 'marquise':
        return `
          <path d="M50,10 Q82,36 50,90 Q18,36 50,10 Z" fill="${col}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="50,24 64,50 50,76 36,50" fill="${hi}" opacity="0.58"/>
          <line x1="50" y1="10" x2="50" y2="90" stroke="${ink}" stroke-width="1.3" opacity="0.6"/>
          <polygon points="47,26 50,14 40,40" fill="#fff" opacity="0.55"/>`;
      case 'triangle':
        return `
          <polygon points="50,12 86,80 14,80" fill="${col}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="50,30 70,70 30,70" fill="${hi}" opacity="0.55"/>
          <polygon points="50,16 32,58 46,42" fill="#fff" opacity="0.52"/>`;
      case 'cabochon':
        return `
          <ellipse cx="50" cy="52" rx="31" ry="34" fill="${col}" stroke="${ink}" stroke-width="2.8"/>
          <ellipse cx="46" cy="46" rx="18" ry="20" fill="${hi}" opacity="0.42"/>
          <ellipse cx="38" cy="34" rx="8" ry="12" transform="rotate(-24 38 34)" fill="#fff" opacity="0.62"/>`;
      case 'prism':
        return `
          <polygon points="50,10 82,38 72,84 28,84 18,38" fill="${col}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="50,10 68,42 50,62 32,42" fill="${hi}" opacity="0.68"/>
          <line x1="50" y1="62" x2="28" y2="84" stroke="${ink}" stroke-width="1.5"/>
          <line x1="50" y1="62" x2="72" y2="84" stroke="${ink}" stroke-width="1.5"/>
          <polygon points="48,14 34,38 50,38" fill="#fff" opacity="0.55"/>`;
      default:
        return `
          <circle cx="50" cy="50" r="34" fill="${col}" stroke="${ink}" stroke-width="2.8"/>
          <polygon points="50,24 72,38 72,62 50,76 28,62 28,38" fill="${hi}" opacity="0.52" stroke="${ink}" stroke-width="1.4"/>
          <polygon points="50,16 36,36 52,32" fill="#fff" opacity="0.62"/>`;
    }
  }

  function drawIconBody(icon, p, item) {
    const [m1, m2, mHi] = p.metal;
    const [c1, c2] = p.ceramic;
    const [w1, w2] = p.wood;
    const ink = p.ink;

    switch (icon) {
      case 'sword':
        return `
          <polygon points="50,6 57,20 55,66 45,66 43,20" fill="${m1}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <polygon points="50,8 55,21 53.5,65 50,65" fill="${mHi}" opacity="0.72"/>
          <line x1="50" y1="16" x2="50" y2="62" stroke="${m2}" stroke-width="1.8"/>
          <path d="M28,66 Q50,62 72,66 L69,72 Q50,69 31,72 Z" fill="${c2}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="46" y="71" width="8" height="17" rx="2" fill="${w1}" stroke="${ink}" stroke-width="2"/>
          <line x1="46" y1="76" x2="54" y2="76" stroke="${w2}" stroke-width="1.5"/>
          <line x1="46" y1="82" x2="54" y2="82" stroke="${w2}" stroke-width="1.5"/>
          <circle cx="50" cy="91" r="5" fill="${c1}" stroke="${ink}" stroke-width="2.1"/>`;
      case 'saber':
        return `
          <path d="M58,8 Q66,30 58,64 L47,64 Q54,32 49,14 Z" fill="${m1}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M57,10 Q63,31 56,63 L53,63 Q59,32 54,14 Z" fill="${mHi}" opacity="0.75"/>
          <ellipse cx="52" cy="66" rx="14" ry="4" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <path d="M48,69 L45,87 Q46,93 52,93 L54,88 L56,69 Z" fill="${w1}" stroke="${ink}" stroke-width="2.1"/>`;
      case 'dagger':
        return `
          <polygon points="50,12 59,36 55,60 45,60 41,36" fill="${m1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="50,14 57,36 53.5,59 50,59" fill="${mHi}" opacity="0.78"/>
          <rect x="33" y="60" width="34" height="7" rx="3" fill="${c2}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="45" y="67" width="10" height="17" rx="2.5" fill="${w1}" stroke="${ink}" stroke-width="2.2"/>
          <circle cx="50" cy="87" r="4.5" fill="${c1}" stroke="${ink}" stroke-width="2"/>`;
      case 'greatsword':
        return `
          <polygon points="50,3 61,16 58,68 42,68 39,16" fill="${m1}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <polygon points="50,5 58,17 55.5,67 50,67" fill="${mHi}" opacity="0.72"/>
          <path d="M46,24 L54,24 L52,58 L48,58 Z" fill="${c1}" opacity="0.82" stroke="${m2}" stroke-width="1.4"/>
          <path d="M20,68 L41,65 L50,69 L59,65 L80,68 L76,75 L58,72 L42,72 L24,75 Z" fill="${c2}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="45" y="72" width="10" height="20" rx="2" fill="${w1}" stroke="${ink}" stroke-width="2.2"/>
          <line x1="45" y1="78" x2="55" y2="78" stroke="${w2}" stroke-width="1.6"/>
          <line x1="45" y1="84" x2="55" y2="84" stroke="${w2}" stroke-width="1.6"/>
          <polygon points="50,90 56,95 50,99 44,95" fill="${c1}" stroke="${ink}" stroke-width="2"/>`;
      case 'axe':
        return `
          <rect x="46" y="12" width="9" height="80" rx="3" fill="${w1}" stroke="${ink}" stroke-width="2.4"/>
          <path d="M48,18 C72,14 82,24 81,38 C80,50 70,56 48,46 Z" fill="${m1}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M74,21 C80,28 80,44 72,50 C77,44 76,28 70,22 Z" fill="${mHi}" opacity="0.85"/>
          <rect x="42" y="20" width="14" height="22" rx="2" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <circle cx="49" cy="27" r="2.2" fill="${c1}"/>`;
      case 'greataxe':
        return `
          <rect x="45" y="6" width="10" height="90" rx="3" fill="${w1}" stroke="${ink}" stroke-width="2.4"/>
          <path d="M46,16 C22,8 10,20 12,38 C14,54 24,58 46,44 Z" fill="${m1}" stroke="${ink}" stroke-width="2.5"/>
          <path d="M54,16 C78,8 90,20 88,38 C86,54 76,58 54,44 Z" fill="${m1}" stroke="${ink}" stroke-width="2.5"/>
          <path d="M18,17 C13,28 13,44 20,51" fill="none" stroke="${mHi}" stroke-width="3.2" opacity="0.85"/>
          <path d="M82,17 C87,28 87,44 80,51" fill="none" stroke="${mHi}" stroke-width="3.2" opacity="0.85"/>
          <polygon points="50,2 56,12 44,12" fill="${m2}" stroke="${ink}" stroke-width="2"/>
          <rect x="41" y="18" width="18" height="24" rx="3" fill="${c2}" stroke="${ink}" stroke-width="2.2"/>
          <circle cx="50" cy="30" r="3.5" fill="${c1}" stroke="${ink}" stroke-width="1.5"/>`;
      case 'mace':
        return `
          <rect x="46" y="34" width="8" height="58" rx="3" fill="${w1}" stroke="${ink}" stroke-width="2.2"/>
          <ellipse cx="50" cy="26" rx="14" ry="15" fill="${m1}" stroke="${ink}" stroke-width="2.5"/>
          <path d="M36,26 L64,26 M50,11 L50,41" stroke="${mHi}" stroke-width="3" opacity="0.65"/>
          <polygon points="50,4 54,12 46,12" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <polygon points="29,26 37,22 37,30" fill="${c2}" stroke="${ink}" stroke-width="1.8"/>
          <polygon points="71,26 63,22 63,30" fill="${c2}" stroke="${ink}" stroke-width="1.8"/>
          <rect x="43" y="39" width="14" height="6" rx="2" fill="${c1}" stroke="${ink}" stroke-width="2"/>`;
      case 'warhammer':
        return `
          <rect x="45" y="28" width="10" height="67" rx="3" fill="${w1}" stroke="${ink}" stroke-width="2.4"/>
          <rect x="14" y="12" width="72" height="28" rx="5" fill="${m1}" stroke="${ink}" stroke-width="2.6"/>
          <rect x="14" y="12" width="12" height="28" rx="3" fill="${mHi}" opacity="0.72" stroke="${ink}" stroke-width="2"/>
          <rect x="74" y="12" width="12" height="28" rx="3" fill="${m2}" stroke="${ink}" stroke-width="2"/>
          <rect x="39" y="9" width="22" height="34" rx="3" fill="${c2}" stroke="${ink}" stroke-width="2.2"/>
          <circle cx="50" cy="26" r="5" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'spear':
        return `
          <rect x="47" y="30" width="6" height="66" rx="2" fill="${w1}" stroke="${ink}" stroke-width="2.1"/>
          <polygon points="50,4 59,28 50,34 41,28" fill="${m1}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <polygon points="50,6 57,27 50,32" fill="${mHi}" opacity="0.75"/>
          <path d="M44,32 C38,38 36,44 38,50 L46,38 Z" fill="#a32f22" stroke="${ink}" stroke-width="1.5"/>
          <rect x="44" y="31" width="12" height="5" rx="1.5" fill="${c2}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'halberd':
        return `
          <rect x="45" y="18" width="8" height="79" rx="2.5" fill="${w1}" stroke="${ink}" stroke-width="2.3"/>
          <polygon points="49,2 56,22 49,26 42,22" fill="${m1}" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round"/>
          <path d="M52,18 C72,14 82,25 78,42 C72,50 62,48 52,38 Z" fill="${m1}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M74,22 C79,30 77,38 72,44" fill="none" stroke="${mHi}" stroke-width="3" opacity="0.8"/>
          <polygon points="45,24 27,29 45,35" fill="${m2}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="41" y="20" width="15" height="19" rx="2" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <path d="M44,41 L35,54 L45,48 Z" fill="#a32f22" stroke="${ink}" stroke-width="1.5"/>`;
      case 'bow':
        return `
          <line x1="34" y1="8" x2="34" y2="92" stroke="${ink}" stroke-width="1.8" stroke-dasharray="3 1"/>
          <path d="M34,8 C72,14 78,36 74,50 C78,64 72,86 34,92 C48,80 62,64 62,50 C62,36 48,20 34,8 Z" fill="${w1}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M42,14 C64,22 68,38 66,50 C68,62 64,78 42,86" fill="none" stroke="${c1}" stroke-width="2.2" opacity="0.8"/>
          <rect x="59" y="42" width="13" height="16" rx="2" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <line x1="20" y1="50" x2="84" y2="50" stroke="${ink}" stroke-width="2.2"/>
          <polygon points="88,50 78,44 78,56" fill="${m1}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'crossbow':
        return `
          <path d="M12,34 Q50,10 88,34 L82,42 Q50,24 18,42 Z" fill="${w1}" stroke="${ink}" stroke-width="2.5"/>
          <line x1="16" y1="39" x2="50" y2="56" stroke="${ink}" stroke-width="1.8"/>
          <line x1="84" y1="39" x2="50" y2="56" stroke="${ink}" stroke-width="1.8"/>
          <rect x="44" y="16" width="12" height="72" rx="3" fill="${m1}" stroke="${ink}" stroke-width="2.4"/>
          <rect x="46" y="10" width="8" height="22" rx="2" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <polygon points="50,3 57,15 43,15" fill="${mHi}" stroke="${ink}" stroke-width="2"/>
          <path d="M36,78 L64,78 L58,92 L42,92 Z" fill="${w2}" stroke="${ink}" stroke-width="2.2"/>`;
      case 'staff':
        return `
          <rect x="46" y="28" width="8" height="68" rx="3" fill="${w1}" stroke="${ink}" stroke-width="2.3"/>
          <path d="M34,26 C32,12 42,5 50,5 C58,5 68,12 66,26 C64,34 56,36 50,32 C44,36 36,34 34,26 Z" fill="${c2}" stroke="${ink}" stroke-width="2.4"/>
          <circle cx="50" cy="18" r="8.5" fill="${c1}" stroke="${ink}" stroke-width="2.1"/>
          <circle cx="48" cy="15" r="3" fill="#fff" opacity="0.72"/>
          <rect x="42" y="32" width="16" height="5" rx="1.5" fill="${m1}" stroke="${ink}" stroke-width="1.8"/>
          <line x1="46" y1="54" x2="54" y2="54" stroke="${mHi}" stroke-width="2.2"/>
          <line x1="46" y1="68" x2="54" y2="68" stroke="${mHi}" stroke-width="2.2"/>`;
      case 'wand':
        return `
          <path d="M47,26 L53,26 L51,88 L49,88 Z" fill="${w1}" stroke="${ink}" stroke-width="2.2"/>
          <polygon points="50,6 60,20 50,31 40,20" fill="${c1}" stroke="${ink}" stroke-width="2.2"/>
          <polygon points="50,9 56,19 50,27" fill="${mHi}" opacity="0.7"/>
          <rect x="43" y="28" width="14" height="5" rx="2" fill="${m1}" stroke="${ink}" stroke-width="1.9"/>
          <circle cx="50" cy="90" r="3.5" fill="${c2}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'shield_round':
        return `
          <circle cx="50" cy="50" r="38" fill="${m1}" stroke="${ink}" stroke-width="2.8"/>
          <circle cx="50" cy="50" r="30" fill="${c1}" stroke="${ink}" stroke-width="2"/>
          <circle cx="50" cy="50" r="14" fill="${c2}" stroke="${ink}" stroke-width="2.4"/>
          <circle cx="47" cy="46" r="4" fill="${mHi}" opacity="0.8"/>
          <circle cx="50" cy="18" r="2.2" fill="${ink}"/><circle cx="50" cy="82" r="2.2" fill="${ink}"/>
          <circle cx="18" cy="50" r="2.2" fill="${ink}"/><circle cx="82" cy="50" r="2.2" fill="${ink}"/>`;
      case 'shield_kite':
        return `
          <path d="M18,14 Q50,6 82,14 L80,50 Q76,78 50,94 Q24,78 20,50 Z" fill="${m1}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M25,20 Q50,14 75,20 L73,49 Q70,71 50,86 Q30,71 27,49 Z" fill="${c1}" stroke="${ink}" stroke-width="2"/>
          <path d="M50,17 L50,86 M25,42 L75,42" stroke="${c2}" stroke-width="6" opacity="0.85"/>
          <polygon points="50,31 60,42 50,53 40,42" fill="${mHi}" stroke="${ink}" stroke-width="2"/>`;
      case 'shield_tower':
        return `
          <rect x="17" y="10" width="66" height="80" rx="8" fill="${m1}" stroke="${ink}" stroke-width="2.8"/>
          <rect x="24" y="17" width="52" height="66" rx="4" fill="${c1}" stroke="${ink}" stroke-width="2"/>
          <line x1="50" y1="17" x2="50" y2="83" stroke="${c2}" stroke-width="5"/>
          <rect x="38" y="34" width="24" height="32" rx="3" fill="${m2}" stroke="${ink}" stroke-width="2.2"/>
          <circle cx="50" cy="50" r="6" fill="${mHi}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'lantern':
        return `
          <path d="M38,16 Q50,4 62,16" fill="none" stroke="${ink}" stroke-width="2.5"/>
          <polygon points="34,24 66,24 72,34 28,34" fill="${m2}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="31" y="34" width="38" height="42" rx="4" fill="#e9b263" stroke="${ink}" stroke-width="2.5"/>
          <path d="M50,42 C58,52 58,64 50,69 C42,64 42,52 50,42 Z" fill="#fff0c9" stroke="#b84a39" stroke-width="1.8"/>
          <line x1="43" y1="34" x2="43" y2="76" stroke="${ink}" stroke-width="1.8"/>
          <line x1="57" y1="34" x2="57" y2="76" stroke="${ink}" stroke-width="1.8"/>
          <polygon points="28,76 72,76 66,88 34,88" fill="${m2}" stroke="${ink}" stroke-width="2.4"/>`;
      case 'catalyst':
        return `
          <line x1="36" y1="20" x2="64" y2="20" stroke="${ink}" stroke-width="2.4"/>
          <path d="M40,26 Q50,10 60,26" fill="none" stroke="${m2}" stroke-width="2.4"/>
          <path d="M22,38 Q50,30 78,38 L74,70 Q68,84 50,84 Q32,84 26,70 Z" fill="${c1}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M28,48 Q50,42 72,48" fill="none" stroke="${c2}" stroke-width="3"/>
          <circle cx="40" cy="62" r="4" fill="${c2}"/><circle cx="50" cy="62" r="4" fill="${c2}"/><circle cx="60" cy="62" r="4" fill="${c2}"/>
          <rect x="34" y="83" width="10" height="8" rx="2" fill="${m2}" stroke="${ink}" stroke-width="1.8"/>
          <rect x="56" y="83" width="10" height="8" rx="2" fill="${m2}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'helm_kettle':
        return `
          <path d="M24,52 C24,24 36,16 50,16 C64,16 76,24 76,52 Z" fill="${m1}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M32,46 C32,26 42,20 50,20" fill="none" stroke="${mHi}" stroke-width="4" opacity="0.7"/>
          <path d="M10,54 Q50,44 90,54 L84,64 Q50,56 16,64 Z" fill="${c2}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M38,60 L34,82 L44,86 L46,62 M62,60 L66,82 L56,86 L54,62" fill="${w1}" stroke="${ink}" stroke-width="2"/>`;
      case 'helm_crown':
        return `
          <path d="M18,62 L24,26 L38,40 L50,18 L62,40 L76,26 L82,62 Z" fill="${c1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <rect x="18" y="60" width="64" height="14" rx="4" fill="${c2}" stroke="${ink}" stroke-width="2.5"/>
          <circle cx="50" cy="67" r="4.5" fill="${mHi}" stroke="${ink}" stroke-width="1.8"/>
          <circle cx="32" cy="67" r="3" fill="${m1}"/><circle cx="68" cy="67" r="3" fill="${m1}"/>`;
      case 'helm_hood':
        return `
          <path d="M50,14 C26,16 18,40 20,76 L36,84 L50,74 L64,84 L80,76 C82,40 74,16 50,14 Z" fill="${c2}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M50,28 C37,30 34,46 36,64 C44,70 56,70 64,64 C66,46 63,30 50,28 Z" fill="#2e2a24" stroke="${ink}" stroke-width="2"/>
          <path d="M30,28 Q50,20 70,28" fill="none" stroke="${c1}" stroke-width="2.5" opacity="0.7"/>`;
      case 'shoulders':
        return `
          <path d="M12,48 C14,26 28,18 44,24 L42,66 L14,68 Z" fill="${m1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M88,48 C86,26 72,18 56,24 L58,66 L86,68 Z" fill="${m1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M16,38 Q30,32 42,40 M58,40 Q70,32 84,38" fill="none" stroke="${c1}" stroke-width="4"/>
          <path d="M16,52 Q30,46 42,54 M58,54 Q70,46 84,52" fill="none" stroke="${c2}" stroke-width="3.5"/>
          <path d="M40,34 L60,34" stroke="${ink}" stroke-width="3"/>`;
      case 'chest_brig':
        return `
          <path d="M22,12 L38,10 Q50,22 62,10 L78,12 L86,32 L72,38 L70,88 L30,88 L28,38 L14,32 Z" fill="${c2}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <rect x="33" y="28" width="34" height="12" rx="2" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>
          <rect x="33" y="44" width="34" height="12" rx="2" fill="${m1}" stroke="${ink}" stroke-width="1.8"/>
          <rect x="33" y="60" width="34" height="12" rx="2" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>
          <line x1="50" y1="28" x2="50" y2="86" stroke="${ink}" stroke-width="2"/>`;
      case 'chest_cuirass':
        return `
          <path d="M20,10 L36,8 Q50,22 64,8 L80,10 L88,30 L74,40 L68,88 L32,88 L26,40 L12,30 Z" fill="${m1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M28,22 Q50,36 72,22 L66,68 Q50,76 34,68 Z" fill="${c1}" stroke="${ink}" stroke-width="2"/>
          <line x1="50" y1="26" x2="50" y2="74" stroke="${mHi}" stroke-width="3.2" opacity="0.8"/>
          <path d="M32,68 L68,68 L66,80 L34,80 Z" fill="${c2}" stroke="${ink}" stroke-width="2"/>`;
      case 'chest_coat':
        return `
          <path d="M24,10 L40,10 L50,28 L60,10 L76,10 L88,42 L74,46 L76,90 L24,90 L26,46 L12,42 Z" fill="${c1}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M40,10 L62,48 L56,88" fill="none" stroke="${ink}" stroke-width="2.6"/>
          <path d="M26,56 L74,56" stroke="${c2}" stroke-width="7"/>
          <circle cx="52" cy="40" r="2.8" fill="${c2}"/>`;
      case 'gloves':
        return `
          <path d="M22,82 L20,44 C20,38 26,38 26,44 L26,28 C26,20 34,20 34,28 L34,22 C34,14 42,14 42,22 L42,26 C42,18 50,18 50,26 L50,52 L58,42 C63,36 70,42 64,50 L54,68 L54,82 Z" fill="${m1}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="20" y="66" width="35" height="16" rx="3" fill="${c2}" stroke="${ink}" stroke-width="2.3"/>
          <line x1="26" y1="74" x2="49" y2="74" stroke="${c1}" stroke-width="2.5"/>`;
      case 'belt':
        return `
          <path d="M8,36 Q50,28 92,36 L92,62 Q50,54 8,62 Z" fill="${w1}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="38" y="30" width="24" height="28" rx="4" fill="${c2}" stroke="${ink}" stroke-width="2.5"/>
          <rect x="44" y="36" width="12" height="16" rx="2" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>
          <circle cx="22" cy="48" r="2.5" fill="${c1}"/><circle cx="78" cy="48" r="2.5" fill="${c1}"/>`;
      case 'legs':
      case 'legs_light':
        return `
          <path d="M20,14 L80,14 L76,90 L55,90 L50,42 L45,90 L24,90 Z" fill="${m1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <rect x="20" y="14" width="60" height="12" rx="2" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <rect x="26" y="42" width="17" height="24" rx="3" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>
          <rect x="57" y="42" width="17" height="24" rx="3" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>`;
      case 'boots':
        return `
          <path d="M24,18 L54,18 L54,60 L82,70 Q88,74 86,84 L20,84 L20,62 Z" fill="${w1}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <rect x="22" y="18" width="34" height="14" rx="2" fill="${c2}" stroke="${ink}" stroke-width="2.2"/>
          <path d="M20,76 L86,76 L86,84 L20,84 Z" fill="${m2}" stroke="${ink}" stroke-width="2"/>
          <path d="M54,60 L80,70" stroke="${mHi}" stroke-width="3" opacity="0.7"/>`;
      case 'ring_signet':
        return `
          <ellipse cx="50" cy="58" rx="28" ry="26" fill="none" stroke="${m1}" stroke-width="13"/>
          <ellipse cx="50" cy="58" rx="28" ry="26" fill="none" stroke="${ink}" stroke-width="2.6"/>
          <ellipse cx="50" cy="58" rx="21.5" ry="19.5" fill="none" stroke="${ink}" stroke-width="2"/>
          <rect x="34" y="18" width="32" height="22" rx="5" fill="${c2}" stroke="${ink}" stroke-width="2.5"/>
          <rect x="40" y="23" width="20" height="12" rx="2" fill="${c1}"/>`;
      case 'ring_jade':
        return `
          <circle cx="50" cy="50" r="29" fill="none" stroke="${c2}" stroke-width="16"/>
          <circle cx="50" cy="50" r="29" fill="none" stroke="${c1}" stroke-width="7" opacity="0.65"/>
          <circle cx="50" cy="50" r="37" fill="none" stroke="${ink}" stroke-width="2.5"/>
          <circle cx="50" cy="50" r="21" fill="none" stroke="${ink}" stroke-width="2.2"/>
          <path d="M26,34 Q36,24 48,22" fill="none" stroke="#fff" stroke-width="3" opacity="0.7" stroke-linecap="round"/>`;
      case 'ring_band':
        return `
          <ellipse cx="50" cy="52" rx="31" ry="25" fill="none" stroke="${m1}" stroke-width="12"/>
          <ellipse cx="50" cy="52" rx="31" ry="25" fill="none" stroke="${ink}" stroke-width="2.5"/>
          <ellipse cx="50" cy="52" rx="25" ry="19" fill="none" stroke="${ink}" stroke-width="2"/>
          <circle cx="50" cy="27" r="7" fill="${mHi}" stroke="${ink}" stroke-width="2.2"/>`;
      case 'amulet_seal':
        return `
          <path d="M28,16 Q50,52 72,16" fill="none" stroke="${ink}" stroke-width="3.2"/>
          <path d="M28,16 Q50,52 72,16" fill="none" stroke="${c2}" stroke-width="1.6"/>
          <rect x="30" y="42" width="40" height="40" rx="6" fill="${c2}" stroke="${ink}" stroke-width="2.6"/>
          <rect x="38" y="50" width="24" height="24" rx="2" fill="${c1}" stroke="${ink}" stroke-width="1.8"/>
          <line x1="50" y1="50" x2="50" y2="74" stroke="${c2}" stroke-width="2.5"/>
          <line x1="38" y1="62" x2="62" y2="62" stroke="${c2}" stroke-width="2.5"/>`;
      case 'amulet_bead':
        return `
          <path d="M22,22 Q50,62 78,22" fill="none" stroke="${ink}" stroke-width="2.8"/>
          <circle cx="30" cy="36" r="6" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <circle cx="70" cy="36" r="6" fill="${c2}" stroke="${ink}" stroke-width="2"/>
          <circle cx="39" cy="48" r="7" fill="${c1}" stroke="${ink}" stroke-width="2"/>
          <circle cx="61" cy="48" r="7" fill="${c1}" stroke="${ink}" stroke-width="2"/>
          <circle cx="50" cy="66" r="16" fill="${m1}" stroke="${ink}" stroke-width="2.5"/>
          <circle cx="45" cy="60" r="4.5" fill="#fff" opacity="0.62"/>`;
      default:
        if (icon.startsWith('gem_')) {
          return drawGemBody(icon.replace('gem_', ''), item.color || m1, item.accent || mHi, ink);
        }
        return `<rect x="24" y="24" width="52" height="52" rx="8" fill="${c1}" stroke="${ink}" stroke-width="2.5"/>`;
    }
  }

  function renderItemSVG(item, extraClass = '') {
    const p = paletteFor(item);
    const body = drawIconBody(item.icon, p, item);
    return `<svg class="item-svg ${extraClass}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  function renderPaperDollSVG() {
    return `
      <svg class="paperdoll-bg" viewBox="0 0 240 330" aria-hidden="true" focusable="false">
        <g fill="none" stroke="#857d70" stroke-width="1.35" stroke-dasharray="4 4" opacity="0.42">
          <circle cx="120" cy="46" r="22"/>
          <path d="M90,82 Q120,72 150,82 L166,138 L152,145 L146,208 L94,208 L88,145 L74,138 Z"/>
          <path d="M96,208 L86,312 M144,208 L154,312"/>
          <path d="M78,94 L50,156 L44,212 M162,94 L190,156 L196,212"/>
        </g>
        <g stroke="#a8a194" stroke-width="0.9" opacity="0.34">
          <line x1="120" y1="8" x2="120" y2="322"/>
          <line x1="18" y1="118" x2="222" y2="118"/>
          <line x1="18" y1="216" x2="222" y2="216"/>
        </g>
      </svg>`;
  }

  KILN.icons = { renderItemSVG, renderPaperDollSVG };
})(window);
