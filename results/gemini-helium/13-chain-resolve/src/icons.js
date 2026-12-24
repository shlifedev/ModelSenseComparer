// Procedural inline SVG emblems for all 24 modules + compact UI glyphs.
// Zero external image assets or font dependencies.

const EFFECT_SVG_PATHS = {
  // IGNIS (6)
  ignis_spark: `<path d="M12 3c2.2 3.2 5 5.4 5 9a5 5 0 0 1-10 0c0-2.1 1.2-3.9 2.4-5.2-.1 1.7.8 2.6 1.6 2.9C11 7.2 11.1 5 12 3z" fill="currentColor" opacity="0.22"/><path d="M12 3c2.2 3.2 5 5.4 5 9a5 5 0 0 1-10 0c0-2.1 1.2-3.9 2.4-5.2-.1 1.7.8 2.6 1.6 2.9C11 7.2 11.1 5 12 3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="14" r="1.6" fill="currentColor"/>`,
  ignis_furnace: `<rect x="5" y="7" width="14" height="12" rx="2.5" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.6"/><path d="M9 19v-3a3 3 0 0 1 6 0v3M8 7l1.5-3h5L16 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 11c1 1.4 1.8 2.2 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-1 .8-1.8 1.8-3.2z" fill="currentColor"/>`,
  ignis_flare: `<circle cx="12" cy="12" r="3.4" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.5v3.8M12 17.7v3.8M2.5 12h3.8M17.7 12h3.8M5.3 5.3l2.2 2.2M16.5 16.5l2.2 2.2M18.7 5.3l-2.2 2.2M7.5 16.5l-2.2 2.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  ignis_anvil: `<path d="M4 9h16l-2 3.5h-4v3l3 2.5H7l3-2.5v-3H6L4 9z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 5l4 2.5L16 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  ignis_pyre: `<path d="M5 19h14M7 19l2.5-6h5L17 19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 4c2.8 3 4.2 5 4.2 7.2a4.2 4.2 0 0 1-8.4 0c0-2.2 1.4-4.2 4.2-7.2z" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.6"/>`,
  ignis_nova: `<polygon points="12,2.4 14.5,8.2 21,9 16.1,13.4 17.5,19.8 12,16.5 6.5,19.8 7.9,13.4 3,9 9.5,8.2" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>`,

  // VOLT (6)
  volt_coil: `<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/><path d="M13 4.5L7.8 12h4.2l-1 7.5 5.2-7.5H12l1-7.5z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
  volt_splitter: `<path d="M12 4v6M12 10L6 16M12 10l6 6M6 16v4M18 16v4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.2" fill="currentColor"/><circle cx="6" cy="19.5" r="1.4" fill="currentColor"/><circle cx="18" cy="19.5" r="1.4" fill="currentColor"/>`,
  volt_amp: `<polygon points="5,5 19,12 5,19" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 12h4M10.5 10v4M19 6v12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  volt_capacitor: `<path d="M4 12h5.5M14.5 12H20M9.5 5.5v13M14.5 5.5v13" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><rect x="10.2" y="7" width="3.6" height="10" fill="currentColor" opacity="0.24"/>`,
  volt_dynamo: `<circle cx="12" cy="12" r="6.8" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.6"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M12 7.8L9.6 12h2.4v4.2l2.4-4.2H12V7.8z" fill="currentColor" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>`,
  volt_overdrive: `<path d="M3 13l4-8h4l-2 6h5l-6 9 1.6-6H3z" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 4h5M16 8h5M14 19h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,

  // ECHO (6)
  echo_bell: `<path d="M12 4a5 5 0 0 0-5 5v4.5L5 16h14l-2-2.5V9a5 5 0 0 0-5-5z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 18.5a2 2 0 0 0 4 0M12 2.5V4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  echo_mirror: `<line x1="12" y1="3" x2="12" y2="21" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 2"/><polygon points="5,7 10,12 5,17" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><polygon points="19,7 14,12 19,17" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
  echo_pendulum: `<line x1="6" y1="4" x2="18" y2="4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><line x1="12" y1="4" x2="15" y2="15" stroke="currentColor" stroke-width="1.6"/><circle cx="15" cy="16.5" r="3" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 14.5a7 7 0 0 0 4.5 3.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 2"/>`,
  echo_twin: `<circle cx="9" cy="12" r="4.6" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.6"/><circle cx="15" cy="12" r="4.6" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>`,
  echo_chorus: `<circle cx="12" cy="12" r="2.6" fill="currentColor"/><circle cx="12" cy="12" r="5.8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.85"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 2.5" opacity="0.7"/>`,
  echo_timewell: `<path d="M6 4h12M6 20h12M7.5 4c0 4.5 9 5.5 9 8s-9 3.5-9 8M16.5 4c0 4.5-9 5.5-9 8s9 3.5 9 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,

  // PRISM (6)
  prism_lens: `<polygon points="12,3.5 20.5,18.5 3.5,18.5" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><line x1="2.5" y1="13" x2="9.5" y2="12" stroke="currentColor" stroke-width="1.4"/><line x1="14.5" y1="11.5" x2="21.5" y2="9.5" stroke="currentColor" stroke-width="1.4"/><line x1="15.2" y1="13" x2="21.5" y2="14.5" stroke="currentColor" stroke-width="1.4"/>`,
  prism_lattice: `<polygon points="12,3 20,8 20,16 12,21 4,16 4,8" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 3v18M4 8l16 8M20 8L4 16" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.75"/>`,
  prism_reactor: `<circle cx="12" cy="12" r="3" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.8" fill="none" stroke="currentColor" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" fill="none" stroke="currentColor" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-60 12 12)" fill="none" stroke="currentColor" stroke-width="1.4"/>`,
  prism_crown: `<path d="M3.5 17.5L5.5 7l4.5 4L12 5l2 6 4.5-4 2 10.5H3.5z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><line x1="4" y1="20" x2="20" y2="20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  prism_seed: `<path d="M12 20V11M12 13c0-4 3-7 7-7 0 4-3 7-7 7zM12 15c0-3.5-2.6-6-6-6 0 3.5 2.6 6 6 6z" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="20" r="1.4" fill="currentColor"/>`,
  prism_singularity: `<circle cx="12" cy="12" r="4.2" fill="currentColor"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.8"/><ellipse cx="12" cy="12" rx="10" ry="3.2" transform="rotate(-24 12 12)" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
};

export function getEffectIconSvg(effectId, className = 'node-icon-svg') {
  const body = EFFECT_SVG_PATHS[effectId] || EFFECT_SVG_PATHS.ignis_spark;
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

export const UI_ICONS = {
  rewind: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5a7 7 0 1 1 2 5"/><polyline points="3 4.5 3 9.5 8 9.5"/></svg>`,
  soundOn: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" opacity="0.2"/><path d="M13 7a4 4 0 0 1 0 6M15.5 4.8a7 7 0 0 1 0 10.4"/></svg>`,
  soundOff: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h3l4-3.5v11L6 12H3z"/><line x1="13.5" y1="7.5" x2="18" y2="12.5"/><line x1="18" y1="7.5" x2="13.5" y2="12.5"/></svg>`,
  bolt: `<svg viewBox="0 0 20 20" width="13" height="13" fill="currentColor"><path d="M11 2L4.5 11H10l-1 7 6.5-9H10l1-7z"/></svg>`,
  swap: `<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h12l-3-3M16 13H4l3 3"/></svg>`,
  reset: `<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a6 6 0 1 1-1.8-4.2L17 8"/><polyline points="17 3 17 8 12 8"/></svg>`,
};
