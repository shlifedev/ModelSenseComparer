// Code-generated SVG geometric glyphs for all 26 effects (18 Nodes + 8 Global Modules).
// Zero external image assets.

export const CATEGORY_COLORS = {
  base: { main: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)', bg: 'rgba(14, 165, 233, 0.14)', label: 'BASE' },
  chain: { main: '#34d399', glow: 'rgba(52, 211, 153, 0.45)', bg: 'rgba(16, 185, 129, 0.14)', label: 'CHAIN' },
  mult: { main: '#fbbf24', glow: 'rgba(251, 191, 36, 0.48)', bg: 'rgba(245, 158, 11, 0.15)', label: 'MULT' },
  exp: { main: '#e879f9', glow: 'rgba(232, 121, 249, 0.52)', bg: 'rgba(192, 38, 211, 0.16)', label: 'EXP' },
  module: { main: '#fb7185', glow: 'rgba(251, 113, 133, 0.48)', bg: 'rgba(244, 63, 94, 0.15)', label: 'MOD' },
  climax: { main: '#fef08a', glow: 'rgba(254, 240, 138, 0.65)', bg: 'rgba(250, 204, 21, 0.2)', label: 'CORE' },
};

const ICON_PATHS = {
  // Category A: Base
  spark_core:
    '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9" fill="currentColor" opacity="0.22"/><polygon points="12,3.5 14.5,9.5 20.5,12 14.5,14.5 12,20.5 9.5,14.5 3.5,12 9.5,9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  accumulator:
    '<rect x="5" y="4" width="14" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><line x1="8" y1="9" x2="16" y2="9" stroke="currentColor" stroke-width="2"/><line x1="8" y1="13" x2="16" y2="13" stroke="currentColor" stroke-width="2"/><line x1="8" y1="17" x2="13" y2="17" stroke="currentColor" stroke-width="2"/>',
  resonance_bell:
    '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>',
  mineral_vein:
    '<polygon points="12,2.5 19.5,8.5 16.5,20.5 7.5,20.5 4.5,8.5" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8"/><polyline points="12,2.5 12,20.5" stroke="currentColor" stroke-width="1.4"/><polyline points="4.5,8.5 12,12 19.5,8.5" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  siphon_drain:
    '<path d="M12 3 C17 3 21 7 21 12 C21 17 17 21 12 21 C7 21 3 17 3 12" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7 C14.8 7 17 9.2 17 12 C17 14.8 14.8 17 12 17" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',

  // Category B: Chain / Split
  prism_splitter:
    '<polygon points="12,3 21,19 3,19" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="12" y1="3" x2="12" y2="12" stroke="currentColor" stroke-width="1.4"/><line x1="12" y1="12" x2="5" y2="18.5" stroke="currentColor" stroke-width="1.4"/><line x1="12" y1="12" x2="19" y2="18.5" stroke="currentColor" stroke-width="1.4"/>',
  echo_relay:
    '<path d="M4 12 L10 6 L10 18 Z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1.6"/><path d="M11 12 L16 7.5 L16 16.5 Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M18.5 8.5 Q21.5 12 18.5 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  wormhole_gate:
    '<ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-30 12 12)" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(30 12 12)" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.75"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
  phase_mirror:
    '<line x1="5" y1="19" x2="19" y2="5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><polyline points="5,9 11,9 11,15" fill="none" stroke="currentColor" stroke-width="1.5"/><polyline points="19,15 13,15 13,9" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>',
  tesla_coil:
    '<polyline points="13,2 6,13 12,13 11,22 18,11 12,11 13,2" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',

  // Category C: Mult
  flux_lens:
    '<path d="M12 3 Q19 12 12 21 Q5 12 12 3 Z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/><line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  catalyst_forge:
    '<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="7" x2="12" y2="17" stroke="currentColor" stroke-width="2"/><line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" stroke-width="2"/>',
  pendulum_gear:
    '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2 L12 6 M12 18 L12 22 M2 12 L6 12 M18 12 L22 12 M5 5 L7.8 7.8 M16.2 16.2 L19 19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  harmonic_chord:
    '<path d="M3 12 Q6 5 9 12 T15 12 T21 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 16 Q7.5 10 12 16 T21 16" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-linecap="round"/><path d="M3 8 Q7.5 14 12 8 T21 8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-linecap="round"/>',
  collider_nexus:
    '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" stroke-width="1.8"/><line x1="20" y1="4" x2="4" y2="20" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',

  // Category D: Exp / Singularity
  aether_spire:
    '<polygon points="12,2 17,19 12,16 7,19" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="6,12 12,6 18,12" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  singularity_core:
    '<circle cx="12" cy="12" r="4" fill="currentColor"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 12 Q12 5 22 12 Q12 19 2 12 Z" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>',
  supernova_seed:
    '<circle cx="12" cy="12" r="4.5" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8"/><path d="M12 2 L12 6 M12 18 L12 22 M2 12 L6 12 M18 12 L22 12 M4.9 4.9 L7.8 7.8 M16.2 16.2 L19.1 19.1 M19.1 4.9 L16.2 7.8 M7.8 16.2 L4.9 19.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',

  // Category E: Global Modules
  overdrive_cap:
    '<rect x="4" y="6" width="16" height="12" rx="3" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><polyline points="12,8 9,12.5 13,12.5 11,16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  sympathetic_tuner:
    '<path d="M7 4 L7 13 Q7 17 12 17 Q17 17 17 13 L17 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="17" x2="12" y2="21" stroke="currentColor" stroke-width="2"/>',
  chain_momentum:
    '<polyline points="4,16 9,12 4,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="10,16 15,12 10,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="16,16 21,12 16,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  quantum_reverb:
    '<circle cx="8.5" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="15.5" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="2.5 2"/>',
  entropy_amp:
    '<path d="M12 2 C15 7 19 9 19 14 C19 18 16 21 12 21 C8 21 5 18 5 14 C5 10 8 8 10 5 C10 8 12 9 12 2 Z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  spectrum_crown:
    '<polygon points="3,17 5,7 9.5,12 12,5 14.5,12 19,7 21,17" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="4" y1="20" x2="20" y2="20" stroke="currentColor" stroke-width="2"/>',
  gravity_well:
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  zero_point_reactor:
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="12,5.5 17.6,15.5 6.4,15.5" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12.5" r="1.8" fill="currentColor"/>',
};

export function renderEffectIcon(effectId, size = 24) {
  const inner = ICON_PATHS[effectId] || '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}
