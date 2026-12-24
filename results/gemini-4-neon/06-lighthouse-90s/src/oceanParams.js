// Shared deterministic ocean Gerstner wave spectrum & headland distance model
// Evaluated identically on CPU (ship buoyancy, surf spray, camera safety) and GPU (ocean shaders).
const OceanModel = (() => {
  // 8 directional Gerstner waves: [dirX, dirZ, amplitude, wavelength, steepness, speedMult, phase]
  // Storm swells travel roughly from (+X, +Z) toward the headland (-X, -Z) with realistic directional spread
  const WAVES = [
    [-0.82, -0.57, 1.15, 58.0, 0.44, 1.05, 0.3],
    [-0.64, -0.77, 0.82, 37.0, 0.42, 1.12, 1.7],
    [-0.93, -0.36, 0.56, 24.5, 0.40, 1.18, 2.9],
    [-0.38, -0.92, 0.42, 17.0, 0.38, 1.24, 4.1],
    [-0.97,  0.24, 0.28, 11.8, 0.35, 1.32, 0.8],
    [-0.55, -0.83, 0.19,  7.9, 0.32, 1.40, 5.2],
    [-0.22, -0.97, 0.12,  5.1, 0.28, 1.48, 3.6],
    [-0.88, -0.47, 0.08,  3.3, 0.25, 1.55, 2.1],
  ];

  // Precompute normalized wave vectors and dispersion angular frequencies
  const COMPILED = WAVES.map(([dx, dz, amp, wl, steep, sp, phase]) => {
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    const k = (2 * Math.PI) / wl;
    const omega = Math.sqrt(9.81 * k) * sp;
    return { nx, nz, amp, wl, k, omega, steep, phase };
  });

  // Headland and reef rock centers: [x, z, radius, height]
  const ROCK_FEATURES = [
    [  0.0,   0.0, 20.5, 10.2], // Main lighthouse headland
    [ -9.0,  -6.5, 13.5,  8.8], // Rear cottage spur
    [ 11.5,   8.5, 10.0,  5.4], // SE rocky cliff nose
    [-14.5,   9.5,  9.5,  4.8], // SW jagged bluff
    [-31.0,  26.0,  7.2,  4.2], // Outer West reef stack
    [ 27.0,  38.0,  6.5,  3.6], // Outer East reef stack
    [-16.0,  49.0,  5.8,  2.8], // Submerged/breaking tooth rock
    [ 12.0,  56.0,  5.0,  2.2], // Outer breaker rock
  ];

  function evalStormScale(t) {
    // High ferocious storm through t=0..72, easing gently ~25% in final resolution 72..90
    return 1.0 - 0.24 * Math3D.smoothstep(70.0, 89.0, t);
  }

  // Exact Gerstner displacement at world (x, z) and time t
  function sampleOcean(x, z, t) {
    const scale = evalStormScale(t);
    let dx = 0, dy = 0, dz = 0;
    for (let i = 0; i < COMPILED.length; i++) {
      const w = COMPILED[i];
      const amp = w.amp * scale;
      const theta = w.k * (w.nx * x + w.nz * z) - w.omega * t + w.phase;
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      const q = w.steep / (w.k * amp * COMPILED.length + 1e-4);
      const qa = q * amp;
      dx += qa * w.nx * c;
      dz += qa * w.nz * c;
      dy += amp * s;
    }
    return { x: x + dx, y: dy, z: z + dz };
  }

  // Approximate ocean surface height at world (x, z) (1 fixed-point iteration for horizontal Gerstner shift)
  function sampleHeight(x, z, t) {
    const s0 = sampleOcean(x, z, t);
    const s1 = sampleOcean(x - (s0.x - x), z - (s0.z - z), t);
    return s1.y;
  }

  // Headland terrain heightfield (deterministic, shared by terrain mesh builder and shaders)
  function sampleHeadlandHeight(x, z) {
    let h = -9.0;
    for (let i = 0; i < ROCK_FEATURES.length; i++) {
      const [rx, rz, rad, peak] = ROCK_FEATURES[i];
      const dx = x - rx;
      const dz = z - rz;
      const d = Math.hypot(dx, dz);
      // Angular jagged crag modulation
      const ang = Math.atan2(dz, dx);
      const crag = 1.0
        + 0.16 * Math.sin(ang * 3.0 + i * 1.9)
        + 0.09 * Math.cos(ang * 5.0 - i * 2.7)
        + 0.06 * Math.sin(ang * 9.0 + i * 0.8);
      const effR = rad * crag;
      const u = Math3D.clamp(1.0 - d / effR, 0, 1);
      if (u > 0) {
        // Steep coastal cliffs with flatter plateau near lighthouse center
        let profile = Math.pow(u, i === 0 ? 0.62 : 0.78);
        if (i === 0) {
          // Flat stone crown at radius < 6.5 around (0,0) for the lighthouse base
          const plat = Math3D.smoothstep(9.5, 4.5, d);
          profile = Math3D.lerp(profile, 1.0, plat * 0.92);
        }
        // Basalt strata terraces
        const strata = Math.sin(profile * 14.0 + Math.sin(x * 0.35) * 0.8) * 0.22 * (1.0 - Math3D.smoothstep(7.5, 4.5, d));
        const fh = -8.0 + (peak + 8.0) * profile + strata;
        if (fh > h) h = fh;
      }
    }
    // Fine rocky roughness outside exact tower footprint
    const rCenter = Math.hypot(x, z);
    const roughMask = Math3D.smoothstep(4.2, 7.5, rCenter);
    const micro = (Math.sin(x * 0.55 + z * 0.31) * Math.cos(z * 0.61 - x * 0.27)) * 0.45
      + Math.sin(x * 1.4 - z * 1.1) * 0.18;
    return h + micro * roughMask;
  }

  // Generate GLSL uniform/constant snippet for waves & rocks so shader matches CPU bit-for-bit
  function glslWaveChunk() {
    const lines = [];
    lines.push('const int NUM_WAVES = 8;');
    lines.push('const vec4 WAVE_DIR_AMP_K[8] = vec4[8](');
    COMPILED.forEach((w, idx) => {
      const comma = idx < COMPILED.length - 1 ? ',' : '';
      lines.push(`  vec4(${w.nx.toFixed(6)}, ${w.nz.toFixed(6)}, ${w.amp.toFixed(6)}, ${w.k.toFixed(6)})${comma}`);
    });
    lines.push(');');
    lines.push('const vec4 WAVE_OM_ST_PH[8] = vec4[8](');
    COMPILED.forEach((w, idx) => {
      const comma = idx < COMPILED.length - 1 ? ',' : '';
      lines.push(`  vec4(${w.omega.toFixed(6)}, ${w.steep.toFixed(6)}, ${w.phase.toFixed(6)}, 0.0)${comma}`);
    });
    lines.push(');');
    lines.push('const int NUM_ROCKS = 8;');
    lines.push('const vec4 ROCK_CIRCLES[8] = vec4[8](');
    ROCK_FEATURES.forEach((r, idx) => {
      const comma = idx < ROCK_FEATURES.length - 1 ? ',' : '';
      lines.push(`  vec4(${r[0].toFixed(2)}, ${r[1].toFixed(2)}, ${r[2].toFixed(2)}, ${r[3].toFixed(2)})${comma}`);
    });
    lines.push(');');
    return lines.join('\n');
  }

  return {
    WAVES: COMPILED,
    ROCK_FEATURES,
    evalStormScale,
    sampleOcean,
    sampleHeight,
    sampleHeadlandHeight,
    glslWaveChunk,
  };
})();
