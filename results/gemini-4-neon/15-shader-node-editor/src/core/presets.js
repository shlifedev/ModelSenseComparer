// 6 Showcase Art-Quality Shader Presets (Water, Lava, Hologram, Dissolve, Toon, Aurora),
// Empty starter, 500-node Stress Graph generator, and Seeded Random Valid Graph generator.

import { createEmptyDoc, allocId, validateConnection, resolveScopeTypes } from './graph.js';
import { NODE_DEF_MAP, CREATABLE_NODE_DEFS, getDefaultParams, getNodePorts } from './nodes.js';
import { defaultForType } from './types.js';

class GraphBuilder {
  constructor(name) {
    this.doc = createEmptyDoc(name, false);
  }
  node(type, x, y, opts = {}) {
    const n = {
      id: allocId(this.doc, 'n'),
      type,
      x: Math.round(x),
      y: Math.round(y),
      params: { ...getDefaultParams(type), ...(opts.params || {}) },
      inputs: { ...(opts.inputs || {}) },
    };
    if (opts.label) n.label = opts.label;
    this.doc.nodes.push(n);
    return n.id;
  }
  edge(fromNode, fromPort, toNode, toPort) {
    this.doc.edges.push({
      id: allocId(this.doc, 'e'),
      fromNode,
      fromPort,
      toNode,
      toPort,
    });
  }
  comment(x, y, w, h, title, color) {
    this.doc.comments.push({
      id: allocId(this.doc, 'c'),
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      h: Math.round(h),
      title,
      color,
    });
  }
  build() {
    return this.doc;
  }
}

// ============================================================================
// 1. WATER — Ocean Waves, Bump Ripples, Voronoi Caustics & Fresnel Sheen
// ============================================================================
export function createWaterPreset() {
  const g = new GraphBuilder('물 (Ocean Water)');

  g.comment(-40, -330, 880, 420, '파도 변위 & 노멀 리플', '#06b6d4');
  g.comment(-40, 120, 880, 290, '보로노이 수면 커스틱스', '#3b82f6');
  g.comment(880, -330, 620, 740, '수심 그라데이션 & 프레넬 반사', '#14b8a6');

  const uv = g.node('UV', 0, -140);
  const time = g.node('Time', 0, 20);

  // Two counter-scrolling wave layers
  const spdA = g.node('Vec2', 190, -250, { params: { x: 0.14, y: 0.09 }, label: 'Wave Speed A' });
  const offA = g.node('Multiply', 390, -230);
  g.edge(spdA, 'out', offA, 'a');
  g.edge(time, 'time', offA, 'b');

  const tilA = g.node('TilingOffset', 570, -240, { inputs: { tiling: [2.2, 2.2] } });
  g.edge(uv, 'uv', tilA, 'uv');
  g.edge(offA, 'out', tilA, 'offset');

  const fbmA = g.node('FBM', 760, -240, { params: { octaves: 4 }, inputs: { scale: 3.4 } });
  g.edge(tilA, 'out', fbmA, 'uv');

  const spdB = g.node('Vec2', 190, -60, { params: { x: -0.11, y: 0.16 }, label: 'Wave Speed B' });
  const offB = g.node('Multiply', 390, -50);
  g.edge(spdB, 'out', offB, 'a');
  g.edge(time, 'time', offB, 'b');

  const tilB = g.node('TilingOffset', 570, -60, { inputs: { tiling: [3.6, 3.6] } });
  g.edge(uv, 'uv', tilB, 'uv');
  g.edge(offB, 'out', tilB, 'offset');

  const fbmB = g.node('FBM', 760, -60, { params: { octaves: 4 }, inputs: { scale: 4.8 } });
  g.edge(tilB, 'out', fbmB, 'uv');

  // Combined wave height
  const waveAvg = g.node('Lerp', 960, -160, { inputs: { t: 0.45 }, label: 'Wave Height' });
  g.edge(fbmA, 'out', waveAvg, 'a');
  g.edge(fbmB, 'out', waveAvg, 'b');

  // Bump Normal
  const bump = g.node('NormalPerturb', 1190, -60, { inputs: { strength: 0.72 } });
  g.edge(waveAvg, 'out', bump, 'height');

  // Vertex Displacement along Normal
  const nrm = g.node('NormalVector', 960, -310);
  const waveCenter = g.node('Subtract', 1160, -290, { inputs: { b: 0.5 } });
  g.edge(waveAvg, 'out', waveCenter, 'a');
  const waveAmp = g.node('Multiply', 1340, -290, { inputs: { b: 0.11 }, label: 'Wave Displace' });
  g.edge(waveCenter, 'out', waveAmp, 'a');
  const vtxOff = g.node('Multiply', 1520, -300);
  g.edge(nrm, 'normal', vtxOff, 'a');
  g.edge(waveAmp, 'out', vtxOff, 'b');

  // Voronoi Caustics (sharp delicate underwater caustic web)
  const caustAngle = g.node('Multiply', 230, 210, { inputs: { b: 1.35 } });
  g.edge(time, 'time', caustAngle, 'a');
  const vor = g.node('Voronoi', 460, 190, { inputs: { scale: 6.5 } });
  g.edge(tilA, 'out', vor, 'uv');
  g.edge(caustAngle, 'out', vor, 'angle');

  const invEdge = g.node('OneMinus', 690, 210);
  g.edge(vor, 'edge', invEdge, 'a');
  const caustSharp = g.node('Power', 910, 210, { inputs: { b: 7.5 }, label: 'Caustic Filaments' });
  g.edge(invEdge, 'out', caustSharp, 'a');

  // Deep Ocean Sapphire -> Turquoise Depth Gradient
  const waterGrad = g.node('Gradient', 1190, -190, {
    label: 'Water Depth Ramp',
    params: {
      stops: [
        { pos: 0.0, color: '#010d1f' },
        { pos: 0.35, color: '#032b52' },
        { pos: 0.68, color: '#07688a' },
        { pos: 0.9, color: '#14b8a6' },
        { pos: 1.0, color: '#67e8f9' },
      ],
    },
  });
  g.edge(waveAvg, 'out', waterGrad, 't');

  // Blend caustics gently into baseColor
  const caustCol = g.node('Color', 980, 340, { params: { color: '#38bdf8' }, label: 'Caustic Tint' });
  const caustGlow = g.node('Multiply', 1200, 240);
  g.edge(caustCol, 'rgb', caustGlow, 'a');
  g.edge(caustSharp, 'out', caustGlow, 'b');

  const baseMix = g.node('Add', 1440, -140, { label: 'Base + Caustics' });
  g.edge(waterGrad, 'rgb', baseMix, 'a');
  const caustSoft = g.node('Multiply', 1380, 120, { inputs: { b: 0.28 } });
  g.edge(caustGlow, 'out', caustSoft, 'a');
  g.edge(caustSoft, 'out', baseMix, 'b');

  // Subtle Fresnel Sky Reflection & Crisp Caustic Sparkle
  const fres = g.node('Fresnel', 1420, -10, { inputs: { power: 3.4 } });
  g.edge(bump, 'normal', fres, 'normal');
  const skyTint = g.node('Color', 1420, 260, { params: { color: '#7dd3fc' }, label: 'Sky Glint' });
  const fresGlow = g.node('Multiply', 1650, 70);
  g.edge(skyTint, 'rgb', fresGlow, 'a');
  g.edge(fres, 'out', fresGlow, 'b');

  const emiSum = g.node('Add', 1840, 80, { label: 'Water Sheen' });
  const fresScaled = g.node('Multiply', 1650, -70, { inputs: { b: 0.34 } });
  g.edge(fresGlow, 'out', fresScaled, 'a');
  g.edge(fresScaled, 'out', emiSum, 'a');
  const caustEmi = g.node('Multiply', 1650, 220, { inputs: { b: 0.42 } });
  g.edge(caustGlow, 'out', caustEmi, 'a');
  g.edge(caustEmi, 'out', emiSum, 'b');

  const out = g.node('Output', 2080, -80, {
    params: { surfaceMode: 'lit', doubleSided: false, alphaClip: 0 },
    inputs: { roughness: 0.06, metallic: 0.1, alpha: 0.96 },
  });
  g.edge(baseMix, 'out', out, 'baseColor');
  g.edge(emiSum, 'out', out, 'emission');
  g.edge(bump, 'normal', out, 'normal');
  g.edge(vtxOff, 'out', out, 'vertexOffset');

  return g.build();
}

// ============================================================================
// 2. LAVA — Domain-Warped Basalt Crust, Incandescent Magma Cracks & Pulse
// ============================================================================
export function createLavaPreset() {
  const g = new GraphBuilder('용암 (Molten Lava)');

  g.comment(-40, -260, 780, 440, '도메인 워프 & 용암 균열', '#f97316');
  g.comment(780, -260, 560, 440, '화산암 지각 & 요철 노멀', '#64748b');
  g.comment(780, 210, 860, 280, 'HDR 발광 마그마 & 맥동', '#ef4444');

  const uv = g.node('UV', 0, -180);
  const time = g.node('Time', 0, 50);

  // Slow flowing warp
  const flowVec = g.node('Vec2', 230, 70, { params: { x: 0.05, y: -0.07 }, label: 'Magma Drift' });
  const flowOff = g.node('Multiply', 460, 50);
  g.edge(flowVec, 'out', flowOff, 'a');
  g.edge(time, 'time', flowOff, 'b');

  const scrollUv = g.node('TilingOffset', 690, -170, { inputs: { tiling: [1.6, 1.6] } });
  g.edge(uv, 'uv', scrollUv, 'uv');
  g.edge(flowOff, 'out', scrollUv, 'offset');

  // Domain warp using FBM
  const warpNoise = g.node('FBM', 690, 40, { params: { octaves: 4 }, inputs: { scale: 2.5 } });
  g.edge(scrollUv, 'out', warpNoise, 'uv');
  const warpAmt = g.node('Multiply', 920, 40, { inputs: { b: 0.22 } });
  g.edge(warpNoise, 'out', warpAmt, 'a');
  const warpedUv = g.node('Add', 960, -170, { label: 'Warped UV' });
  g.edge(scrollUv, 'out', warpedUv, 'a');
  g.edge(warpAmt, 'out', warpedUv, 'b');

  // Tight incandescent Voronoi cracks between dark obsidian basalt plates
  const vorAng = g.node('Multiply', 920, 270, { inputs: { b: 0.35 } });
  g.edge(time, 'time', vorAng, 'a');
  const vor = g.node('Voronoi', 1150, 240, { inputs: { scale: 4.4 }, label: 'Tectonic Plates' });
  g.edge(warpedUv, 'out', vor, 'uv');
  g.edge(vorAng, 'out', vor, 'angle');

  const crackInv = g.node('OneMinus', 1380, 250);
  g.edge(vor, 'edge', crackInv, 'a');
  const crackMask = g.node('Smoothstep', 1600, 240, { inputs: { edge0: 0.80, edge1: 0.985 }, label: 'Crack Mask' });
  g.edge(crackInv, 'out', crackMask, 'x');

  // Basalt rock surface detail
  const rockFbm = g.node('FBM', 1200, -170, { params: { octaves: 5 }, inputs: { scale: 8.5 }, label: 'Basalt Detail' });
  g.edge(warpedUv, 'out', rockFbm, 'uv');

  const rockMask = g.node('OneMinus', 1420, -40);
  g.edge(crackMask, 'out', rockMask, 'a');
  const bumpH = g.node('Multiply', 1440, -190);
  g.edge(rockFbm, 'out', bumpH, 'a');
  g.edge(rockMask, 'out', bumpH, 'b');

  const bump = g.node('NormalPerturb', 1680, -180, { inputs: { strength: 1.05 } });
  g.edge(bumpH, 'out', bump, 'height');

  // Deep charred volcanic obsidian basalt albedo
  const basaltGrad = g.node('Gradient', 1680, -340, {
    label: 'Basalt Rock',
    params: {
      stops: [
        { pos: 0.0, color: '#050406' },
        { pos: 0.55, color: '#141115' },
        { pos: 1.0, color: '#2b2224' },
      ],
    },
  });
  g.edge(rockFbm, 'out', basaltGrad, 't');

  // HDR Breathing Magma Emission (only cracks glow intensely!)
  const pulse = g.node('SinTime', 1380, 400, { inputs: { speed: 1.6, min: 0.78, max: 1.18 }, label: 'Heat Pulse' });
  const heat = g.node('Multiply', 1820, 260);
  g.edge(crackMask, 'out', heat, 'a');
  g.edge(pulse, 'out', heat, 'b');

  const lavaGrad = g.node('Gradient', 2040, 240, {
    label: 'Magma Ramp',
    params: {
      stops: [
        { pos: 0.0, color: '#000000' },
        { pos: 0.14, color: '#450a0a' },
        { pos: 0.42, color: '#dc2626' },
        { pos: 0.72, color: '#f97316' },
        { pos: 0.92, color: '#fde047' },
        { pos: 1.0, color: '#ffffff' },
      ],
    },
  });
  g.edge(heat, 'out', lavaGrad, 't');

  const hdrEmi = g.node('Multiply', 2260, 240, { inputs: { b: 2.35 }, label: 'HDR Boost' });
  g.edge(lavaGrad, 'rgb', hdrEmi, 'a');

  // Roughness: matte volcanic crust (0.92) vs glossy liquid magma (0.16)
  const rough = g.node('Lerp', 2040, 30, { inputs: { a: 0.92, b: 0.16 } });
  g.edge(crackMask, 'out', rough, 't');

  // Subtle convective displacement
  const nrm = g.node('NormalVector', 1680, 40);
  const heave = g.node('Multiply', 1820, -40, { inputs: { b: 0.045 } });
  g.edge(bumpH, 'out', heave, 'a');
  const vtxOff = g.node('Multiply', 2040, -90);
  g.edge(nrm, 'normal', vtxOff, 'a');
  g.edge(heave, 'out', vtxOff, 'b');

  const out = g.node('Output', 2490, -40, {
    params: { surfaceMode: 'lit', doubleSided: false, alphaClip: 0 },
    inputs: { metallic: 0.05 },
  });
  g.edge(basaltGrad, 'rgb', out, 'baseColor');
  g.edge(hdrEmi, 'out', out, 'emission');
  g.edge(rough, 'out', out, 'roughness');
  g.edge(bump, 'normal', out, 'normal');
  g.edge(vtxOff, 'out', out, 'vertexOffset');

  return g.build();
}

// ============================================================================
// 3. HOLOGRAM — Cyber Scanlines, Fresnel Glow, Glitch Offset & Translucency
// ============================================================================
export function createHologramPreset() {
  const g = new GraphBuilder('홀로그램 (Sci-Fi Hologram)');

  g.comment(-40, -320, 860, 320, '스캔라인 & 에너지 스윕', '#06b6d4');
  g.comment(-40, 30, 860, 310, '글리치 정점 왜곡', '#ec4899');
  g.comment(860, -320, 740, 660, '프레넬 발광 & 반투명 합성', '#8b5cf6');

  const wPos = g.node('WorldPosition', 0, -250);
  const splitPos = g.node('Split', 190, -250);
  g.edge(wPos, 'pos', splitPos, 'in');

  const time = g.node('Time', 0, -40);
  const uv = g.node('UV', 0, -150);

  // High-frequency upward scrolling scanlines
  const yFreq = g.node('Multiply', 430, -270, { inputs: { b: 48.0 } });
  g.edge(splitPos, 'g', yFreq, 'a');
  const scrollSpd = g.node('Multiply', 430, -130, { inputs: { b: -6.5 } });
  g.edge(time, 'time', scrollSpd, 'a');
  const scanPhase = g.node('Add', 660, -250);
  g.edge(yFreq, 'out', scanPhase, 'a');
  g.edge(scrollSpd, 'out', scanPhase, 'b');
  const scanSin = g.node('Sin', 880, -250);
  g.edge(scanPhase, 'out', scanSin, 'a');
  const scanLine = g.node('Remap', 1100, -250, { inputs: { inMin: -1, inMax: 1, outMin: 0.18, outMax: 1.0 }, label: 'Scanlines' });
  g.edge(scanSin, 'out', scanLine, 'x');

  // Slow traveling scan sweep bar
  const sweepPhase = g.node('Multiply', 230, -70, { inputs: { b: -2.0 } });
  g.edge(time, 'time', sweepPhase, 'a');
  const wave = g.node('WavePattern', 660, -90, { inputs: { freq: 1.2, distort: 0.04 } });
  g.edge(uv, 'uv', wave, 'uv');
  g.edge(sweepPhase, 'out', wave, 'phase');
  const sweep = g.node('Power', 880, -90, { inputs: { b: 8.0 }, label: 'Energy Sweep' });
  g.edge(wave, 'out', sweep, 'a');

  // Intermittent horizontal glitch vertex jitter
  const tTick = g.node('Multiply', 230, 110, { inputs: { b: 5.0 } });
  g.edge(time, 'time', tTick, 'a');
  const tFloor = g.node('Floor', 440, 110);
  g.edge(tTick, 'out', tFloor, 'a');
  const glitchNoise = g.node('SimplexNoise', 660, 100, { inputs: { scale: 12.0 } });
  g.edge(tFloor, 'out', glitchNoise, 'uv');
  const glitchGate = g.node('Step', 880, 110, { inputs: { edge: 0.85 }, label: 'Glitch Trigger' });
  g.edge(glitchNoise, 'out', glitchGate, 'x');

  const slicePhase = g.node('Multiply', 440, 260, { inputs: { b: 22.0 } });
  g.edge(splitPos, 'g', slicePhase, 'a');
  const sliceSin = g.node('Sin', 660, 260);
  g.edge(slicePhase, 'out', sliceSin, 'a');
  const glitchMag = g.node('Multiply', 880, 250);
  g.edge(sliceSin, 'out', glitchMag, 'a');
  g.edge(glitchGate, 'out', glitchMag, 'b');

  const glitchAxis = g.node('Vec3', 880, 390, { params: { x: 0.045, y: 0, z: 0.015 } });
  const glitchVec = g.node('Multiply', 1120, 270, { label: 'Glitch Offset' });
  g.edge(glitchAxis, 'out', glitchVec, 'a');
  g.edge(glitchMag, 'out', glitchVec, 'b');

  // Fresnel Rim + Hologram Color Palette
  const fres = g.node('Fresnel', 1120, -60, { inputs: { power: 2.3 } });
  const holoGrad = g.node('Gradient', 1350, -140, {
    label: 'Cyber Spectrum',
    params: {
      stops: [
        { pos: 0.0, color: '#022c4c' },
        { pos: 0.4, color: '#0284c7' },
        { pos: 0.75, color: '#22d3ee' },
        { pos: 1.0, color: '#c084fc' },
      ],
    },
  });
  g.edge(fres, 'out', holoGrad, 't');

  // Combine intensity: fresnel + scanlines + sweep
  const scanFres = g.node('Multiply', 1350, 40);
  g.edge(fres, 'out', scanFres, 'a');
  g.edge(scanLine, 'out', scanFres, 'b');

  const totalEnergy = g.node('Add', 1580, 20, { label: 'Holo Energy' });
  g.edge(scanFres, 'out', totalEnergy, 'a');
  const sweepAdd = g.node('Multiply', 1350, 200, { inputs: { b: 0.45 } });
  g.edge(sweep, 'out', sweepAdd, 'a');
  g.edge(sweepAdd, 'out', totalEnergy, 'b');

  const emiCol = g.node('Multiply', 1800, -90);
  g.edge(holoGrad, 'rgb', emiCol, 'a');
  const energyBoost = g.node('Multiply', 1800, 60, { inputs: { b: 1.35 } });
  g.edge(totalEnergy, 'out', energyBoost, 'a');
  g.edge(energyBoost, 'out', emiCol, 'b');

  // Translucent alpha with crisp rim
  const alphaBase = g.node('Add', 1800, 210, { inputs: { b: 0.14 } });
  g.edge(totalEnergy, 'out', alphaBase, 'a');
  const alphaClamped = g.node('Saturate', 2020, 210);
  g.edge(alphaBase, 'out', alphaClamped, 'a');

  const out = g.node('Output', 2240, -20, {
    params: { surfaceMode: 'unlit', doubleSided: true, alphaClip: 0 },
    inputs: { baseColor: [0.01, 0.04, 0.08] },
  });
  g.edge(emiCol, 'out', out, 'emission');
  g.edge(alphaClamped, 'out', out, 'alpha');
  g.edge(glitchVec, 'out', out, 'vertexOffset');

  return g.build();
}

// ============================================================================
// 4. DISSOLVE — Animated Burning Ember Disintegration & Double-Sided Interior
// ============================================================================
export function createDissolvePreset() {
  const g = new GraphBuilder('디졸브 (Ember Dissolve)');

  g.comment(-40, -270, 740, 320, '디졸브 노이즈 & 진행도', '#8b5cf6');
  g.comment(730, -270, 760, 340, '불타는 잉걸불 경계선 (HDR)', '#f97316');
  g.comment(-40, 100, 1180, 260, '금속 석재 표면 재질', '#64748b');

  const uv = g.node('UV', 0, -180);
  const fbm = g.node('FBM', 220, -200, { params: { octaves: 5 }, inputs: { scale: 3.8 }, label: 'Burn Noise' });
  g.edge(uv, 'uv', fbm, 'uv');

  const osc = g.node('SinTime', 220, -20, { inputs: { speed: 0.68, min: 0.22, max: 0.72, phase: -1.4 }, label: 'Dissolve Progress' });

  const delta = g.node('Subtract', 480, -140, { label: 'Noise - Threshold' });
  g.edge(fbm, 'out', delta, 'a');
  g.edge(osc, 'out', delta, 'b');

  // Crisp alpha mask
  const alphaMask = g.node('Smoothstep', 770, -20, { inputs: { edge0: 0.0, edge1: 0.02 }, label: 'Cutout Mask' });
  g.edge(delta, 'out', alphaMask, 'x');

  // Glowing narrow ember band right above the cutout edge
  const bandFalloff = g.node('Smoothstep', 770, -200, { inputs: { edge0: 0.0, edge1: 0.11 } });
  g.edge(delta, 'out', bandFalloff, 'x');
  const emberWidth = g.node('OneMinus', 980, -200);
  g.edge(bandFalloff, 'out', emberWidth, 'a');
  const emberMask = g.node('Multiply', 1160, -160, { label: 'Ember Rim' });
  g.edge(emberWidth, 'out', emberMask, 'a');
  g.edge(alphaMask, 'out', emberMask, 'b');

  const fireGrad = g.node('Gradient', 1340, -200, {
    label: 'Ember Gradient',
    params: {
      stops: [
        { pos: 0.0, color: '#000000' },
        { pos: 0.25, color: '#7f1d1d' },
        { pos: 0.58, color: '#ea580c' },
        { pos: 0.84, color: '#facc15' },
        { pos: 1.0, color: '#ffffff' },
      ],
    },
  });
  g.edge(emberMask, 'out', fireGrad, 't');

  const emiBoost = g.node('Multiply', 1550, -170, { inputs: { b: 3.2 }, label: 'HDR Ember Glow' });
  g.edge(fireGrad, 'rgb', emiBoost, 'a');

  // Sculpted dark obsidian-bronze base material + subtle charred singe near burn line
  const patinaFbm = g.node('FBM', 220, 170, { params: { octaves: 4 }, inputs: { scale: 7.0 }, label: 'Stone Patina' });
  g.edge(uv, 'uv', patinaFbm, 'uv');
  const stoneGrad = g.node('Gradient', 480, 160, {
    label: 'Obsidian Bronze',
    params: {
      stops: [
        { pos: 0.0, color: '#1e2430' },
        { pos: 0.5, color: '#3b4559' },
        { pos: 1.0, color: '#707d94' },
      ],
    },
  });
  g.edge(patinaFbm, 'out', stoneGrad, 't');

  // Charred edge darkening right next to flame
  const charBand = g.node('Smoothstep', 770, 190, { inputs: { edge0: 0.04, edge1: 0.22 } });
  g.edge(delta, 'out', charBand, 'x');
  const baseDark = g.node('Multiply', 1000, 170, { label: 'Charred Albedo' });
  g.edge(stoneGrad, 'rgb', baseDark, 'a');
  g.edge(charBand, 'out', baseDark, 'b');

  const bump = g.node('NormalPerturb', 770, 310, { inputs: { strength: 0.35 } });
  g.edge(patinaFbm, 'out', bump, 'height');

  const out = g.node('Output', 1780, -30, {
    params: { surfaceMode: 'lit', doubleSided: true, alphaClip: 0.45 },
    inputs: { roughness: 0.32, metallic: 0.38 },
  });
  g.edge(baseDark, 'out', out, 'baseColor');
  g.edge(emiBoost, 'out', out, 'emission');
  g.edge(alphaMask, 'out', out, 'alpha');
  g.edge(bump, 'normal', out, 'normal');

  return g.build();
}

// ============================================================================
// 5. TOON — 3-Band Cel Shading, Crisp Specular Pop, Warm Rim & Ink Outline
// ============================================================================
export function createToonPreset() {
  const g = new GraphBuilder('툰 (Stylized Toon)');

  g.comment(-40, -280, 740, 290, '셀 셰이딩 3단 램프 & 표면 질감', '#f59e0b');
  g.comment(-40, 40, 740, 260, '만화 하이라이트 & 백라이트 림', '#ec4899');
  g.comment(740, -280, 620, 580, '잉크 실루엣 윤곽선 합성', '#6366f1');

  const shadowCol = g.node('Color', 0, -230, { params: { color: '#272052' }, label: 'Cool Shadow' });
  const litCol = g.node('Color', 0, -80, { params: { color: '#ff8a5b' }, label: 'Warm Lit' });

  const toon = g.node('ToonRamp', 280, -180, {
    params: { bands: 3, smoothness: 0.035 },
    label: 'Cel 3-Band',
  });
  g.edge(shadowCol, 'rgb', toon, 'shadow');
  g.edge(litCol, 'rgb', toon, 'lit');

  // Subtle stylized painterly color variation
  const uv = g.node('UV', 0, 80);
  const grain = g.node('SimplexNoise', 220, 80, { inputs: { scale: 14.0 } });
  g.edge(uv, 'uv', grain, 'uv');
  const grainAmt = g.node('Remap', 420, 80, { inputs: { inMin: 0, inMax: 1, outMin: 0.94, outMax: 1.06 } });
  g.edge(grain, 'out', grainAmt, 'x');
  const celBase = g.node('Multiply', 560, -140);
  g.edge(toon, 'rgb', celBase, 'a');
  g.edge(grainAmt, 'out', celBase, 'b');

  // Hard cartoon specular highlight pop
  const spec = g.node('BlinnPhong', 220, 200, { inputs: { shininess: 68.0 } });
  const specPop = g.node('Step', 420, 200, { inputs: { edge: 0.34 }, label: 'Spec Pop' });
  g.edge(spec, 'out', specPop, 'x');
  const specTint = g.node('Color', 420, 310, { params: { color: '#fffbeb' }, label: 'Spec Tint' });
  const specCol = g.node('Multiply', 620, 220);
  g.edge(specTint, 'rgb', specCol, 'a');
  g.edge(specPop, 'out', specCol, 'b');

  // Warm stylized rim light on lit side
  const rimCol = g.node('Color', 560, 40, { params: { color: '#fde047' }, label: 'Rim Accent' });
  const rim = g.node('RimLight', 780, 60, { inputs: { power: 3.4, intensity: 0.85 } });
  g.edge(rimCol, 'rgb', rim, 'color');
  const lam = g.node('Lambert', 560, -20, { inputs: { ambient: 0.0 } });
  const litRim = g.node('Multiply', 980, 40);
  g.edge(rim, 'rgb', litRim, 'a');
  g.edge(lam, 'out', litRim, 'b');

  // Combine cel + specular + rim
  const celSpec = g.node('Add', 820, -140);
  g.edge(celBase, 'out', celSpec, 'a');
  const specScale = g.node('Multiply', 780, 220, { inputs: { b: 0.72 } });
  g.edge(specCol, 'out', specScale, 'a');
  g.edge(specScale, 'out', celSpec, 'b');

  const celFull = g.node('Add', 1080, -110, { label: 'Shaded Toon' });
  g.edge(celSpec, 'out', celFull, 'a');
  g.edge(litRim, 'out', celFull, 'b');

  // Crisp comic ink silhouette outline via Fresnel step
  const fres = g.node('Fresnel', 820, -250, { inputs: { power: 2.3 } });
  const inkEdge = g.node('Smoothstep', 1020, -250, { inputs: { edge0: 0.50, edge1: 0.56 }, label: 'Ink Outline' });
  g.edge(fres, 'out', inkEdge, 'x');
  const inkCol = g.node('Color', 1020, 200, { params: { color: '#110d24' }, label: 'Ink Color' });

  const finalToon = g.node('Lerp', 1280, -120, { label: 'Outline Blend' });
  g.edge(celFull, 'out', finalToon, 'a');
  g.edge(inkCol, 'rgb', finalToon, 'b');
  g.edge(inkEdge, 'out', finalToon, 't');

  const out = g.node('Output', 1500, -120, {
    params: { surfaceMode: 'unlit', doubleSided: false, alphaClip: 0 },
  });
  g.edge(finalToon, 'out', out, 'baseColor');

  return g.build();
}

// ============================================================================
// 6. AURORA — Authentic Flowing Northern Lights Curtains & Vertical Plasma Rays
// ============================================================================
export function createAuroraPreset() {
  const g = new GraphBuilder('오로라 (Aurora Borealis)');

  g.comment(-40, -320, 920, 340, '수직 플라즈마 광선 & 커튼 파동', '#10b981');
  g.comment(-40, 60, 920, 270, '상하 페이드 & 유동 변위', '#06b6d4');
  g.comment(920, -320, 920, 650, '극광 스펙트럼 & 대기 발광', '#a855f7');

  const uv = g.node('UV', 0, -210);
  const time = g.node('Time', 0, -20);
  const splitUv = g.node('Split', 220, -250);
  g.edge(uv, 'uv', splitUv, 'in');

  // Horizontal sweeping curtain drift
  const driftVec = g.node('Vec2', 0, 140, { params: { x: 0.08, y: -0.02 } });
  const driftOff = g.node('Multiply', 220, 120);
  g.edge(driftVec, 'out', driftOff, 'a');
  g.edge(time, 'time', driftOff, 'b');

  // Large flowing curtain folds (stretched horizontally along X, smooth vertically!)
  const foldUv = g.node('TilingOffset', 450, -240, { inputs: { tiling: [1.6, 0.28] }, label: 'Curtain Fold UV' });
  g.edge(uv, 'uv', foldUv, 'uv');
  g.edge(driftOff, 'out', foldUv, 'offset');
  const foldNoise = g.node('SimplexNoise', 680, -240, { inputs: { scale: 2.6 }, label: 'Curtain Fold' });
  g.edge(foldUv, 'out', foldNoise, 'uv');

  // Fine shimmering vertical plasma pillars (very high X tiling, very low Y tiling!)
  const rayDrift = g.node('Vec2', 220, 250, { params: { x: -0.11, y: -0.04 } });
  const rayOff = g.node('Multiply', 450, 220);
  g.edge(rayDrift, 'out', rayOff, 'a');
  g.edge(time, 'time', rayOff, 'b');

  const rayUv = g.node('TilingOffset', 450, -50, { inputs: { tiling: [9.5, 0.22] }, label: 'Vertical Ray UV' });
  g.edge(uv, 'uv', rayUv, 'uv');
  g.edge(rayOff, 'out', rayUv, 'offset');
  const rays = g.node('FBM', 680, -50, { params: { octaves: 4 }, inputs: { scale: 1.9 }, label: 'Vertical Rays' });
  g.edge(rayUv, 'out', rays, 'uv');

  // Combine fold & vertical streaks
  const curtainRaw = g.node('Multiply', 940, -150);
  g.edge(foldNoise, 'out', curtainRaw, 'a');
  g.edge(rays, 'out', curtainRaw, 'b');
  const curtainBand = g.node('Smoothstep', 1160, -150, { inputs: { edge0: 0.14, edge1: 0.62 }, label: 'Aurora Curtain' });
  g.edge(curtainRaw, 'out', curtainBand, 'x');

  // Soft vertical envelope: sin(uv.y * PI)^1.3 so curtains rise softly from horizon & fade cleanly at top
  const yPi = g.node('Multiply', 450, 100, { inputs: { b: 3.1416 } });
  g.edge(splitUv, 'g', yPi, 'a');
  const ySin = g.node('Sin', 680, 100);
  g.edge(yPi, 'out', ySin, 'a');
  const envV = g.node('Power', 940, 100, { inputs: { b: 1.35 }, label: 'Vertical Fade' });
  g.edge(ySin, 'out', envV, 'a');

  const veilMask = g.node('Multiply', 1380, -80, { label: 'Veil Intensity' });
  g.edge(curtainBand, 'out', veilMask, 'a');
  g.edge(envV, 'out', veilMask, 'b');

  // Authentic vertical Aurora Borealis spectrum (bright emerald green base -> cyan -> violet -> crimson crown)
  const auroraGrad = g.node('Gradient', 1380, -260, {
    label: 'Polar Spectrum',
    params: {
      stops: [
        { pos: 0.0, color: '#041226' },
        { pos: 0.22, color: '#10b981' },
        { pos: 0.48, color: '#34d399' },
        { pos: 0.70, color: '#22d3ee' },
        { pos: 0.88, color: '#a855f7' },
        { pos: 1.0, color: '#ec4899' },
      ],
    },
  });
  g.edge(splitUv, 'g', auroraGrad, 't');

  const hueOsc = g.node('SinTime', 1380, 110, { inputs: { speed: 0.4, min: -0.04, max: 0.04 } });
  const shiftedCol = g.node('HueShift', 1600, -230);
  g.edge(auroraGrad, 'rgb', shiftedCol, 'color');
  g.edge(hueOsc, 'out', shiftedCol, 'shift');

  // Luminous emission modulated by veil intensity + subtle atmospheric boost
  const emiGain = g.node('Multiply', 1600, -50, { inputs: { b: 1.95 }, label: 'Aurora Glow' });
  g.edge(veilMask, 'out', emiGain, 'a');
  const auroraEmi = g.node('Multiply', 1820, -140);
  g.edge(shiftedCol, 'rgb', auroraEmi, 'a');
  g.edge(emiGain, 'out', auroraEmi, 'b');

  // Graceful billowing VertexOffset along normal
  const nrm = g.node('NormalVector', 940, 250);
  const billow = g.node('Subtract', 1160, 250, { inputs: { b: 0.5 } });
  g.edge(foldNoise, 'out', billow, 'a');
  const billowAmt = g.node('Multiply', 1380, 250, { inputs: { b: 0.22 } });
  g.edge(billow, 'out', billowAmt, 'a');
  const vtxOff = g.node('Multiply', 1600, 240, { label: 'Curtain Sway' });
  g.edge(nrm, 'normal', vtxOff, 'a');
  g.edge(billowAmt, 'out', vtxOff, 'b');

  // Ethereal translucent alpha (fades softly into starry void at edges)
  const alphaOut = g.node('Smoothstep', 1600, 90, { inputs: { edge0: 0.02, edge1: 0.55 } });
  g.edge(veilMask, 'out', alphaOut, 'x');

  const out = g.node('Output', 2040, -60, {
    params: { surfaceMode: 'unlit', doubleSided: true, alphaClip: 0 },
    inputs: { baseColor: [0.015, 0.03, 0.08] },
  });
  g.edge(auroraEmi, 'out', out, 'emission');
  g.edge(alphaOut, 'out', out, 'alpha');
  g.edge(vtxOff, 'out', out, 'vertexOffset');

  return g.build();
}

export const PRESET_LIST = [
  { id: 'water', name: '물 (Water)', desc: '파도 변위 · 보로노이 커스틱스 · 프레넬', defaultMesh: 'sphere', create: createWaterPreset },
  { id: 'lava', name: '용암 (Lava)', desc: '도메인 워프 균열 · 화산암 요철 · HDR 발광', defaultMesh: 'knot', create: createLavaPreset },
  { id: 'hologram', name: '홀로그램 (Hologram)', desc: '스캔라인 · 글리치 변위 · 프레넬 반투명', defaultMesh: 'torus', create: createHologramPreset },
  { id: 'dissolve', name: '디졸브 (Dissolve)', desc: '애니메이션 연소 · 잉걸불 HDR 엣지 · 양면', defaultMesh: 'sphere', create: createDissolvePreset },
  { id: 'toon', name: '툰 (Toon)', desc: '3단 셀 셰이딩 · 스페큘러 팝 · 잉크 윤곽선', defaultMesh: 'knot', create: createToonPreset },
  { id: 'aurora', name: '오로라 (Aurora)', desc: '유동 커튼 · 수직 플라즈마 · 극광 스펙트럼', defaultMesh: 'plane', create: createAuroraPreset },
  { id: 'empty', name: '빈 그래프 (Empty)', desc: '출력 노드만 있는 깨끗한 시작점', defaultMesh: 'sphere', create: () => createEmptyDoc('새 셰이더', true) },
];

export const SHOWCASE_PRESETS = PRESET_LIST.filter(p => p.id !== 'empty');

// ============================================================================
// 500-NODE STRESS GRAPH GENERATOR (?stress=1)
// ============================================================================
export function createStressGraph500() {
  const g = new GraphBuilder('스트레스 테스트 (500 Nodes)');

  // 1) Main live animated shader chain feeding Output (25 nodes)
  const uv = g.node('UV', -100, -140);
  const time = g.node('Time', -100, 40);
  const fbm = g.node('FBM', 160, -140, { params: { octaves: 3 }, inputs: { scale: 3.5 } });
  g.edge(uv, 'uv', fbm, 'uv');

  // Chain 18 lightweight math nodes feeding color + emission so graph genuinely runs real shaders
  let curF = fbm;
  const chainOps = ['Sin', 'Abs', 'OneMinus', 'Saturate', 'Cos', 'Fract'];
  for (let i = 0; i < 16; i++) {
    const col = 1 + (i % 8);
    const row = Math.floor(i / 8);
    const x = 160 + col * 230;
    const y = -140 + row * 190;
    const op = i % 2 === 0 ? 'Add' : chainOps[i % chainOps.length];
    const nid = g.node(op, x, y, op === 'Add' ? { inputs: { b: 0.08 } } : {});
    g.edge(curF, 'out', nid, 'a');
    curF = nid;
  }

  const grad = g.node('Gradient', 2220, -120, {
    params: {
      stops: [
        { pos: 0, color: '#0f172a' },
        { pos: 0.35, color: '#0ea5e9' },
        { pos: 0.7, color: '#a855f7' },
        { pos: 1, color: '#f472b6' },
      ],
    },
  });
  g.edge(curF, 'out', grad, 't');

  const fres = g.node('Fresnel', 2220, 80, { inputs: { power: 2.8 } });
  const rimCol = g.node('Color', 2220, 260, { params: { color: '#38bdf8' } });
  const rimMul = g.node('Multiply', 2460, 120);
  g.edge(rimCol, 'rgb', rimMul, 'a');
  g.edge(fres, 'out', rimMul, 'b');

  const osc = g.node('SinTime', 2220, -280, { inputs: { speed: 1.5, min: 0.1, max: 0.9 } });
  const out = g.node('Output', 2740, -60, { params: { surfaceMode: 'lit' } });
  g.edge(grad, 'rgb', out, 'baseColor');
  g.edge(rimMul, 'out', out, 'emission');
  g.edge(osc, 'out', out, 'roughness');

  g.comment(-140, -340, 3140, 740, '메인 셰이더 파이프라인 (활성 출력)', '#06b6d4');

  // 2) Add connected clusters to reach EXACTLY 500 nodes total
  const targetTotal = 500;
  const clusterTypes = [
    'Float', 'Add', 'Multiply', 'Sin', 'Cos', 'Abs', 'OneMinus', 'Saturate',
    'Vec2', 'Vec3', 'Color', 'Clamp', 'Lerp', 'Smoothstep', 'Power', 'Step',
    'TilingOffset', 'HueShift', 'Desaturate', 'BrightnessContrast',
  ];

  const colsPerRow = 20;
  const startY = 480;
  const cellW = 230;
  const cellH = 195;

  let prevInRow = null;
  let idx = 0;
  while (g.doc.nodes.length < targetTotal) {
    const col = idx % colsPerRow;
    const row = Math.floor(idx / colsPerRow);
    if (col === 0) prevInRow = null;

    const x = -120 + col * cellW;
    const y = startY + row * cellH;
    const t = col === 0
      ? (row % 3 === 0 ? 'Float' : row % 3 === 1 ? 'Color' : 'Vec2')
      : clusterTypes[(idx * 7 + row * 3) % clusterTypes.length];

    const nid = g.node(t, x, y);
    if (prevInRow) {
      // Connect cleanly if types match
      const srcN = g.doc.nodes.find(n => n.id === prevInRow);
      const dstN = g.doc.nodes.find(n => n.id === nid);
      const srcOut = getNodePorts(srcN, g.doc).outputs[0];
      const dstIn = getNodePorts(dstN, g.doc).inputs[0];
      if (srcOut && dstIn) {
        const chk = validateConnection(g.doc, null, prevInRow, srcOut.id, nid, dstIn.id);
        if (chk.ok) g.edge(prevInRow, srcOut.id, nid, dstIn.id);
      }
    }
    prevInRow = nid;

    // Group clusters with comment boxes every 5 rows
    if (col === 0 && row % 5 === 0) {
      const palette = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];
      g.comment(-155, y - 42, colsPerRow * cellW + 40, Math.min(5, Math.ceil((targetTotal - g.doc.nodes.length + 1) / colsPerRow)) * cellH + 30, `노드 클러스터 #${Math.floor(row / 5) + 1}`, palette[Math.floor(row / 5) % palette.length]);
    }
    idx++;
  }

  return g.build();
}

// ============================================================================
// SEEDED RANDOM VALID GRAPH GENERATOR (for ?verify=1 — 200 valid DAG graphs)
// ============================================================================
export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAFE_CUSTOM_EXPRS = {
  float: ['0.5 + 0.5 * sin(a * 3.14 + uTime)', 'clamp(a * b, 0.0, 1.0)', 'fract(uv.x + uv.y + a)'],
  vec2: ['uv * max(a, 0.2) + vec2(b * 0.1)', 'vec2(sin(a), cos(b)) * 0.5 + 0.5'],
  vec3: ['abs(v) * (0.5 + 0.5 * sin(uTime + a))', 'vec3(uv, clamp(a, 0.0, 1.0))'],
  vec4: ['vec4(clamp(v, 0.0, 1.0), clamp(a, 0.1, 1.0))'],
};

export function generateRandomValidGraph(seed = 1) {
  const rng = createRng(seed * 2654435761 + 17);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const g = new GraphBuilder(`Random Graph #${seed}`);

  // Pool of all creatable nodes (heavy noise capped per graph for fast WebGL compilation)
  const sourceTypes = ['UV', 'Time', 'SinTime', 'Pulse', 'Float', 'Vec2', 'Vec3', 'Vec4', 'Color', 'WorldPosition', 'ObjectPosition', 'NormalVector', 'ViewDirection', 'ScreenPosition'];
  const midPool = CREATABLE_NODE_DEFS.map(d => d.type).filter(t => !sourceTypes.includes(t));
  const heavyTypes = new Set(['FBM', 'Voronoi']);

  const nodeCount = 6 + Math.floor(rng() * 14); // 6..19 nodes per graph
  const sourceCount = 2 + Math.floor(rng() * 3);
  const createdIds = [];
  let heavyCount = 0;

  // 1) Spawn source nodes
  for (let i = 0; i < sourceCount; i++) {
    const t = pick(sourceTypes);
    const params = randomizeParams(t, rng);
    const id = g.node(t, 0, i * 160, { params });
    createdIds.push(id);
  }

  // 2) Spawn intermediate processing nodes and connect them to earlier nodes (strict DAG!)
  for (let i = sourceCount; i < nodeCount; i++) {
    let t = pick(midPool);
    if (heavyTypes.has(t) && heavyCount >= 2) {
      t = pick(['Add', 'Multiply', 'Lerp', 'Smoothstep', 'HueShift', 'Fresnel', 'Combine', 'Split', 'Sin', 'Gradient']);
    }
    if (heavyTypes.has(t)) heavyCount++;

    const params = randomizeParams(t, rng);
    const nid = g.node(t, 260 + Math.floor((i - sourceCount) / 3) * 240, ((i - sourceCount) % 3) * 180, { params });

    // Wire 1..all inputs from randomly chosen earlier nodes using validateConnection
    const newNode = g.doc.nodes.find(n => n.id === nid);
    const ports = getNodePorts(newNode, g.doc);
    const resolved = resolveScopeTypes(g.doc, null);

    for (const inp of ports.inputs) {
      if (rng() > 0.72 && ports.inputs.length > 1) continue; // leave some inputs at sensible defaults
      // Try up to 8 random earlier nodes/outputs
      for (let tries = 0; tries < 8; tries++) {
        const srcId = pick(createdIds);
        const srcNode = g.doc.nodes.find(n => n.id === srcId);
        const srcOuts = getNodePorts(srcNode, g.doc).outputs;
        if (!srcOuts.length) continue;
        const srcOut = pick(srcOuts);
        const chk = validateConnection(g.doc, null, srcId, srcOut.id, nid, inp.id, { resolved });
        if (chk.ok) {
          g.edge(srcId, srcOut.id, nid, inp.id);
          break;
        }
      }
    }
    createdIds.push(nid);
  }

  // 3) Add Output node and connect 2..5 surface inputs cleanly
  const outId = g.node('Output', 1240, 80, {
    params: {
      surfaceMode: rng() > 0.4 ? 'lit' : 'unlit',
      doubleSided: rng() > 0.6,
      alphaClip: rng() > 0.75 ? 0.35 : 0.0,
    },
  });

  // Identify nodes whose ancestor cone includes fragmentOnly nodes (must NOT feed vertexOffset)
  const fragOnlyReach = computeFragmentOnlyReach(g.doc);
  const resolvedFinal = resolveScopeTypes(g.doc, null);

  const outInputs = ['baseColor', 'emission', 'alpha', 'roughness', 'metallic', 'normal', 'vertexOffset'];
  const shuffledOut = [...outInputs].sort(() => rng() - 0.5);
  const connectCount = 2 + Math.floor(rng() * 4);

  for (let k = 0; k < Math.min(connectCount, shuffledOut.length); k++) {
    const portId = shuffledOut[k];
    // Prefer later nodes so graph is deep
    const candidates = [...createdIds].reverse();
    for (const srcId of candidates) {
      if (portId === 'vertexOffset' && fragOnlyReach.has(srcId)) continue;
      const srcNode = g.doc.nodes.find(n => n.id === srcId);
      const outs = getNodePorts(srcNode, g.doc).outputs;
      let wired = false;
      for (const o of outs) {
        const chk = validateConnection(g.doc, null, srcId, o.id, outId, portId, { resolved: resolvedFinal });
        if (chk.ok) {
          g.edge(srcId, o.id, outId, portId);
          wired = true;
          break;
        }
      }
      if (wired) break;
    }
  }

  // Also occasionally include a duplicate node (tests CSE) and an unconnected island (tests DCE)
  if (seed % 5 === 0) {
    g.node('SimplexNoise', 100, 620, { inputs: { scale: 9.0 } });
  }

  return g.build();
}

function randomizeParams(type, rng) {
  const base = getDefaultParams(type);
  const def = NODE_DEF_MAP[type];
  if (!def?.params) return base;
  for (const p of def.params) {
    if (p.kind === 'float') {
      const mn = p.min ?? 0;
      const mx = p.max ?? 1;
      const v = mn + rng() * Math.min(mx - mn, 4);
      base[p.id] = Math.round(v * 100) / 100;
    } else if (p.kind === 'int') {
      const mn = p.min ?? 1;
      const mx = Math.min(p.max ?? 5, 4); // keep FBM octaves fast during 200-graph batch compile
      base[p.id] = mn + Math.floor(rng() * (mx - mn + 1));
    } else if (p.kind === 'bool') {
      base[p.id] = rng() > 0.5;
    } else if (p.kind === 'select' && p.options?.length) {
      base[p.id] = p.options[Math.floor(rng() * p.options.length)].value;
    } else if (p.kind === 'text' && type === 'Swizzle') {
      const masks = ['x', 'xy', 'yx', 'xyz', 'zyx', 'rrg', 'xyzw'];
      base[p.id] = masks[Math.floor(rng() * masks.length)];
    } else if (p.kind === 'color') {
      const hex = '#' + Math.floor(rng() * 0xffffff).toString(16).padStart(6, '0');
      base[p.id] = hex;
    }
  }
  if (type === 'CustomGLSL') {
    const outT = base.outputType || 'float';
    const list = SAFE_CUSTOM_EXPRS[outT] || SAFE_CUSTOM_EXPRS.float;
    base.expression = list[Math.floor(rng() * list.length)];
  }
  return base;
}

function computeFragmentOnlyReach(doc) {
  const fragOnly = new Set();
  for (const n of doc.nodes) {
    if (NODE_DEF_MAP[n.type]?.fragmentOnly) fragOnly.add(n.id);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of doc.edges) {
      if (fragOnly.has(e.fromNode) && !fragOnly.has(e.toNode)) {
        fragOnly.add(e.toNode);
        changed = true;
      }
    }
  }
  return fragOnly;
}
