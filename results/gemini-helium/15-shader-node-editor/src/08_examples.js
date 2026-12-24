/* =====================================================================
 * 08_examples.js — 6 Showcase Shader Graphs, 500-node Stress Graph,
 *                  Demo Dissolve Timeline, and Random Valid Graph Generator
 * ===================================================================== */
(function (SGE) {
  'use strict';

  function makeBuilder(name, outputParams) {
    let ni = 1;
    let ei = 1;
    let ci = 1;
    const nodes = [];
    const edges = [];
    const comments = [];
    const subgraphs = {};

    const outNode = {
      id: 'out_1',
      type: 'Output',
      x: 1180,
      y: 180,
      showPreview: false,
      params: Object.assign({ blendMode: 'opaque', unlit: false, twoSided: false }, outputParams || {}),
    };
    nodes.push(outNode);

    const add = (type, x, y, params, label) => {
      const id = 'n_' + (ni++);
      const p = Object.assign(SGE.getDefaultParams(type), params || {});
      const nd = { id, type, x, y, params: p };
      if (label) nd.label = label;
      nodes.push(nd);
      return id;
    };

    const link = (fromNode, fromPort, toNode, toPort) => {
      const id = 'e_' + (ei++);
      edges.push({ id, fromNode, fromPort, toNode, toPort });
      return id;
    };

    const comment = (title, x, y, w, h, color) => {
      const id = 'c_' + (ci++);
      comments.push({ id, title, x, y, w, h, color });
      return id;
    };

    const build = (autoLay = true) => {
      const g = {
        version: 1,
        name,
        blendMode: outNode.params.blendMode,
        nodes,
        edges,
        comments,
        subgraphs,
      };
      if (autoLay) {
        SGE.autoLayoutScope(g, g);
        // Recompute comment boxes to snugly wrap tagged groups after auto-layout!
        for (const cm of comments) {
          if (cm._groupIds && cm._groupIds.length) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const gid of cm._groupIds) {
              const nd = nodes.find((n) => n.id === gid);
              if (!nd) continue;
              const ports = SGE.getNodePorts(nd, g);
              const rows = Math.max(ports.inputs.length, ports.outputs.length, 1);
              const h = 26 + rows * 20 + 10 + (nd.showPreview !== false && nd.type !== 'Output' ? 76 : 0);
              minX = Math.min(minX, nd.x);
              minY = Math.min(minY, nd.y);
              maxX = Math.max(maxX, nd.x + 192);
              maxY = Math.max(maxY, nd.y + h);
            }
            if (Number.isFinite(minX)) {
              cm.x = Math.round(minX - 24);
              cm.y = Math.round(minY - 40);
              cm.w = Math.round(maxX - minX + 48);
              cm.h = Math.round(maxY - minY + 62);
            }
            delete cm._groupIds;
          }
        }
      }
      SGE.resetIdCounterFromGraph(g);
      return g;
    };

    const group = (title, groupIds, color) => {
      const id = 'c_' + (ci++);
      comments.push({ id, title, x: 0, y: 0, w: 300, h: 200, color, _groupIds: groupIds });
      return id;
    };

    return { add, link, comment, group, out: outNode.id, build, nodes, edges, comments, subgraphs };
  }

  /* 1. 물 (Water) */
  function buildWaterExample() {
    const b = makeBuilder('물 (Water)', { blendMode: 'alpha', twoSided: true, unlit: false });

    const uv = b.add('UV', 0, 100);
    const time = b.add('Time', 0, 250, { speed: 0.22 });
    const timeRev = b.add('Time', 0, 380, { speed: -0.17 });
    const dir1 = b.add('Vec2', 180, 220, { value: [0.45, 0.28] });
    const dir2 = b.add('Vec2', 180, 360, { value: [0.32, -0.4] });
    const off1 = b.add('Multiply', 360, 220);
    const off2 = b.add('Multiply', 360, 360);
    b.link(time, 'out', off1, 'a');
    b.link(dir1, 'out', off1, 'b');
    b.link(timeRev, 'out', off2, 'a');
    b.link(dir2, 'out', off2, 'b');

    const tile1 = b.add('TilingAndOffset', 540, 60);
    const tile2 = b.add('TilingAndOffset', 540, 220);
    b.link(uv, 'out', tile1, 'uv');
    b.link(off1, 'out', tile1, 'offset');
    b.link(uv, 'out', tile2, 'uv');
    b.link(off2, 'out', tile2, 'offset');

    const wave1 = b.add('FBM', 730, 40, { octaves: 4, lacunarity: 2.0, gain: 0.52 }, 'Wave Layer 1');
    const s5 = b.add('Float', 540, -50, { value: 4.5 });
    const s8 = b.add('Float', 540, 370, { value: 8.2 });
    const wave2 = b.add('FBM', 730, 220, { octaves: 3, lacunarity: 2.1, gain: 0.48 }, 'Wave Layer 2');
    b.link(tile1, 'out', wave1, 'uv');
    b.link(s5, 'out', wave1, 'scale');
    b.link(tile2, 'out', wave2, 'uv');
    b.link(s8, 'out', wave2, 'scale');

    const waveMix = b.add('Lerp', 920, 120, {}, 'Wave Height');
    b.link(wave1, 'out', waveMix, 'a');
    b.link(wave2, 'out', waveMix, 'b');
    const half = b.add('Float', 730, 380, { value: 0.45 });
    b.link(half, 'out', waveMix, 't');

    // Caustics via animated Voronoi
    const vScale = b.add('Float', 540, 500, { value: 7.5 });
    const vTime = b.add('Time', 540, 610, { speed: 1.15 });
    const vor = b.add('Voronoi', 730, 490, {}, 'Caustics');
    b.link(tile1, 'out', vor, 'uv');
    b.link(vScale, 'out', vor, 'scale');
    b.link(vTime, 'out', vor, 'angle');
    const causticPow = b.add('Power', 920, 490);
    const cExp = b.add('Float', 730, 640, { value: 2.8 });
    b.link(vor, 'dist', causticPow, 'a');
    b.link(cExp, 'out', causticPow, 'b');

    // Bump Normal (smooth silky waves)
    const nStr = b.add('Float', 920, 280, { value: 1.15 });
    const bump = b.add('NormalFromHeight', 1090, 240, {}, 'Water Normal');
    b.link(waveMix, 'out', bump, 'height');
    b.link(nStr, 'out', bump, 'strength');

    // Deep sapphire ocean -> teal turquoise -> sunlit crest (linear values!)
    const waterRamp = b.add('ColorRamp', 1090, -20, {
      stops: [
        { pos: 0.28, color: [0.005, 0.032, 0.11] },
        { pos: 0.52, color: [0.012, 0.16, 0.34] },
        { pos: 0.72, color: [0.06, 0.46, 0.62] },
        { pos: 0.90, color: [0.68, 0.88, 0.98] },
      ],
    }, 'Depth Color');
    b.link(waveMix, 'out', waterRamp, 't');

    // Fresnel blend
    const fresPow = b.add('Float', 920, 380, { value: 2.5 });
    const fres = b.add('Fresnel', 1090, 380);
    b.link(bump, 'out', fres, 'normal');
    b.link(fresPow, 'out', fres, 'power');

    const foamMask = b.add('Smoothstep', 920, 610, {}, 'Foam Crest');
    const fe0 = b.add('Float', 730, 720, { value: 0.64 });
    const fe1 = b.add('Float', 730, 810, { value: 0.78 });
    b.link(fe0, 'out', foamMask, 'edge0');
    b.link(fe1, 'out', foamMask, 'edge1');
    b.link(waveMix, 'out', foamMask, 'x');

    const foamCol = b.add('Color', 1090, 520, { color: [0.75, 0.92, 1.0] }, 'Foam');
    const albedoMix = b.add('Lerp', 1270, 60, {}, 'Surface Albedo');
    b.link(waterRamp, 'out', albedoMix, 'a');
    b.link(foamCol, 'rgb', albedoMix, 'b');
    b.link(foamMask, 'out', albedoMix, 't');

    // Caustics Emission
    const caustCol = b.add('Color', 920, 740, { color: [0.04, 0.40, 0.68] }, 'Caustic Tint');
    const caustMul = b.add('Multiply', 1090, 660);
    b.link(causticPow, 'out', caustMul, 'a');
    b.link(caustCol, 'rgb', caustMul, 'b');
    const caustAmt = b.add('Float', 920, 860, { value: 0.36 });
    const caustOut = b.add('Multiply', 1270, 600);
    b.link(caustMul, 'out', caustOut, 'a');
    b.link(caustAmt, 'out', caustOut, 'b');

    // Alpha (translucent core, glossy opaque rim)
    const aMin = b.add('Float', 1090, 800, { value: 0.78 });
    const aMax = b.add('Float', 1090, 890, { value: 0.97 });
    const alpha = b.add('Lerp', 1270, 400, {}, 'Water Alpha');
    b.link(aMin, 'out', alpha, 'a');
    b.link(aMax, 'out', alpha, 'b');
    b.link(fres, 'out', alpha, 't');

    // Gentle vertex wave displacement
    const wNorm = b.add('WorldNormal', 1090, 990);
    const dispAmp = b.add('Float', 920, 970, { value: 0.025 });
    const dispSub = b.add('Subtract', 1090, 1090);
    const pHalf = b.add('Float', 920, 1090, { value: 0.5 });
    b.link(waveMix, 'out', dispSub, 'a');
    b.link(pHalf, 'out', dispSub, 'b');
    const dispScalar = b.add('Multiply', 1270, 970);
    b.link(dispSub, 'out', dispScalar, 'a');
    b.link(dispAmp, 'out', dispScalar, 'b');
    const vOff = b.add('Multiply', 1270, 800, {}, 'Wave Disp');
    b.link(wNorm, 'out', vOff, 'a');
    b.link(dispScalar, 'out', vOff, 'b');

    const rough = b.add('Float', 1270, 260, { value: 0.06 }, 'Glossy');
    const metal = b.add('Float', 1270, 170, { value: 0.16 });

    b.link(albedoMix, 'out', b.out, 'albedo');
    b.link(caustOut, 'out', b.out, 'emission');
    b.link(alpha, 'out', b.out, 'alpha');
    b.link(metal, 'out', b.out, 'metallic');
    b.link(rough, 'out', b.out, 'roughness');
    b.link(bump, 'out', b.out, 'normal');
    b.link(vOff, 'out', b.out, 'vertexOffset');

    b.group('이중 스크롤 파동 (Dual Scroll Waves)', [uv, time, timeRev, tile1, tile2, wave1, wave2], '#0ea5e9');
    b.group('카우스틱 & 거품 (Caustics & Foam)', [vor, causticPow, caustMul, foamMask], '#06b6d4');
    return b.build();
  }

  /* 2. 용암 (Lava) */
  function buildLavaExample() {
    const b = makeBuilder('용암 (Lava)', { blendMode: 'opaque', twoSided: false, unlit: false });

    const uv = b.add('UV', -40, 140);
    const time = b.add('Time', -40, 310, { speed: 0.09 });
    const flowDir = b.add('Vec2', 140, 310, { value: [0.35, -0.55] });
    const scroll = b.add('Multiply', 320, 310);
    b.link(time, 'out', scroll, 'a');
    b.link(flowDir, 'out', scroll, 'b');

    const tiled = b.add('TilingAndOffset', 320, 110);
    b.link(uv, 'out', tiled, 'uv');
    b.link(scroll, 'out', tiled, 'offset');

    // Domain warp
    const wScale = b.add('Float', 320, 440, { value: 3.1 });
    const warpN = b.add('FBM', 510, 340, { octaves: 4, lacunarity: 2.0, gain: 0.55 }, 'Domain Warp');
    b.link(tiled, 'out', warpN, 'uv');
    b.link(wScale, 'out', warpN, 'scale');
    const warpAmt = b.add('Float', 510, 510, { value: 0.34 });
    const warpVec = b.add('Multiply', 690, 380);
    b.link(warpN, 'out', warpVec, 'a');
    b.link(warpAmt, 'out', warpVec, 'b');
    const warpedUv = b.add('Add', 690, 150, {}, 'Warped UV');
    b.link(tiled, 'out', warpedUv, 'a');
    b.link(warpVec, 'out', warpedUv, 'b');

    // Cracks via WorleyEdge + FBM
    const worScale = b.add('Float', 690, 520, { value: 5.2 });
    const worAngle = b.add('Time', 690, 620, { speed: 0.45 });
    const cracks = b.add('WorleyEdge', 880, 430, {}, 'Magma Cracks');
    b.link(warpedUv, 'out', cracks, 'uv');
    b.link(worScale, 'out', cracks, 'scale');
    b.link(worAngle, 'out', cracks, 'angle');

    const fbmScale = b.add('Float', 690, 20, { value: 4.5 });
    const fbmLava = b.add('FBM', 880, 100, { octaves: 5, lacunarity: 2.15, gain: 0.52 }, 'Basalt Height');
    b.link(warpedUv, 'out', fbmLava, 'uv');
    b.link(fbmScale, 'out', fbmLava, 'scale');

    // Heat mask: inverted worley cracks blended with FBM
    const invCracks = b.add('OneMinus', 1060, 430);
    b.link(cracks, 'out', invCracks, 'x');
    const heatPow = b.add('Power', 1060, 270);
    const p3 = b.add('Float', 880, 280, { value: 2.6 });
    b.link(invCracks, 'out', heatPow, 'a');
    b.link(p3, 'out', heatPow, 'b');

    const heatMix = b.add('Lerp', 1240, 220, {}, 'Heat Mask');
    const hmT = b.add('Float', 1060, 130, { value: 0.62 });
    b.link(fbmLava, 'out', heatMix, 'a');
    b.link(heatPow, 'out', heatMix, 'b');
    b.link(hmT, 'out', heatMix, 't');

    const crustRamp = b.add('ColorRamp', 1420, 40, {
      stops: [
        { pos: 0.0, color: [0.006, 0.006, 0.009] },
        { pos: 0.56, color: [0.018, 0.013, 0.016] },
        { pos: 0.80, color: [0.08, 0.016, 0.006] },
        { pos: 1.0, color: [0.22, 0.032, 0.005] },
      ],
    }, 'Basalt Albedo');
    b.link(heatMix, 'out', crustRamp, 't');

    const magmaRamp = b.add('ColorRamp', 1420, 240, {
      stops: [
        { pos: 0.42, color: [0.0, 0.0, 0.0] },
        { pos: 0.54, color: [0.55, 0.015, 0.0] },
        { pos: 0.68, color: [1.55, 0.22, 0.006] },
        { pos: 0.84, color: [2.75, 1.08, 0.07] },
        { pos: 0.98, color: [3.6, 2.5, 0.62] },
      ],
    }, 'Molten Glow');
    b.link(heatMix, 'out', magmaRamp, 't');

    const pulse = b.add('SineTime', 1240, 420, { speed: 1.6, min: 0.85, max: 1.25 }, 'Heat Pulse');
    const emOut = b.add('Multiply', 1600, 280, {}, 'Emission');
    b.link(magmaRamp, 'out', emOut, 'a');
    b.link(pulse, 'out', emOut, 'b');

    const bumpStr = b.add('Float', 1240, 560, { value: 1.7 });
    const bump = b.add('NormalFromHeight', 1420, 520, {}, 'Rock Normal');
    b.link(heatMix, 'out', bump, 'height');
    b.link(bumpStr, 'out', bump, 'strength');

    const rough = b.add('Lerp', 1420, 680, {}, 'Roughness');
    const rRock = b.add('Float', 1240, 670, { value: 0.92 });
    const rLava = b.add('Float', 1240, 760, { value: 0.30 });
    b.link(rRock, 'out', rough, 'a');
    b.link(rLava, 'out', rough, 'b');
    b.link(heatMix, 'out', rough, 't');

    // Gentle bubbling vertex displacement
    const wNorm = b.add('WorldNormal', 1420, 860);
    const dAmp = b.add('Float', 1240, 880, { value: 0.024 });
    const dMag = b.add('Multiply', 1420, 960);
    b.link(fbmLava, 'out', dMag, 'a');
    b.link(dAmp, 'out', dMag, 'b');
    const vOff = b.add('Multiply', 1600, 840);
    b.link(wNorm, 'out', vOff, 'a');
    b.link(dMag, 'out', vOff, 'b');

    b.link(crustRamp, 'out', b.out, 'albedo');
    b.link(emOut, 'out', b.out, 'emission');
    b.link(rough, 'out', b.out, 'roughness');
    b.link(bump, 'out', b.out, 'normal');
    b.link(vOff, 'out', b.out, 'vertexOffset');

    b.group('도메인 워프 & 균열 패턴', [uv, tiled, warpN, warpedUv, cracks, fbmLava], '#f97316');
    b.group('마그마 발광 & 맥동', [crustRamp, magmaRamp, pulse, emOut], '#ef4444');
    return b.build();
  }

  /* 3. 홀로그램 (Hologram) */
  function buildHologramExample() {
    const b = makeBuilder('홀로그램 (Hologram)', { blendMode: 'alpha', twoSided: false, unlit: true });

    const wp = b.add('WorldPosition', 0, 80);
    const wpSplit = b.add('Split', 180, 80);
    b.link(wp, 'out', wpSplit, 'v');

    const time = b.add('Time', 0, 320, { speed: 1.0 });

    // Fine scanlines
    const scanFreq = b.add('Float', 180, 260, { value: 36.0 });
    const scanY = b.add('Multiply', 360, 80);
    b.link(wpSplit, 'y', scanY, 'a');
    b.link(scanFreq, 'out', scanY, 'b');
    const scanSpd = b.add('Float', 180, 360, { value: 5.5 });
    const scanT = b.add('Multiply', 360, 280);
    b.link(time, 'out', scanT, 'a');
    b.link(scanSpd, 'out', scanT, 'b');
    const scanPhase = b.add('Add', 540, 160);
    b.link(scanY, 'out', scanPhase, 'a');
    b.link(scanT, 'out', scanPhase, 'b');
    const scanSin = b.add('Sin', 710, 160);
    b.link(scanPhase, 'out', scanSin, 'x');
    const scanBand = b.add('Smoothstep', 880, 160, {}, 'Scanlines');
    const sb0 = b.add('Float', 710, 280, { value: -0.2 });
    const sb1 = b.add('Float', 710, 370, { value: 0.9 });
    b.link(sb0, 'out', scanBand, 'edge0');
    b.link(sb1, 'out', scanBand, 'edge1');
    b.link(scanSin, 'out', scanBand, 'x');

    // Wide sweeping pulse bar
    const swFreq = b.add('Float', 180, 480, { value: 0.55 });
    const swY = b.add('Multiply', 360, 460);
    b.link(wpSplit, 'y', swY, 'a');
    b.link(swFreq, 'out', swY, 'b');
    const swSpd = b.add('Float', 180, 580, { value: -0.45 });
    const swT = b.add('Multiply', 360, 570);
    b.link(time, 'out', swT, 'a');
    b.link(swSpd, 'out', swT, 'b');
    const swSum = b.add('Add', 540, 510);
    b.link(swY, 'out', swSum, 'a');
    b.link(swT, 'out', swSum, 'b');
    const swFrac = b.add('Fract', 710, 510);
    b.link(swSum, 'out', swFrac, 'x');
    const swEdge = b.add('Smoothstep', 880, 470, {}, 'Sweep Bar');
    const se0 = b.add('Float', 710, 620, { value: 0.8 });
    const se1 = b.add('Float', 710, 710, { value: 0.98 });
    b.link(se0, 'out', swEdge, 'edge0');
    b.link(se1, 'out', swEdge, 'edge1');
    b.link(swFrac, 'out', swEdge, 'x');

    // Fresnel Rim
    const fresPow = b.add('Float', 710, 0, { value: 2.1 });
    const fres = b.add('Fresnel', 880, -20, {}, 'Holo Rim');
    b.link(fresPow, 'out', fres, 'power');

    // Color ramp Deep Blue -> Electric Cyan -> Violet Rim
    const colMixVal = b.add('Add', 1060, 220);
    b.link(fres, 'out', colMixVal, 'a');
    b.link(swEdge, 'out', colMixVal, 'b');
    const holoRamp = b.add('ColorRamp', 1240, 120, {
      stops: [
        { pos: 0.0, color: [0.02, 0.24, 0.65] },
        { pos: 0.42, color: [0.05, 0.80, 1.0] },
        { pos: 0.78, color: [0.46, 0.34, 1.0] },
        { pos: 1.0, color: [0.85, 0.96, 1.0] },
      ],
    }, 'Holo Color');
    b.link(colMixVal, 'out', holoRamp, 't');

    // Emission intensity (balanced so layered geometry glows crisply without blowing out)
    const scanWeight = b.add('Float', 880, 340, { value: 0.32 });
    const sLit = b.add('Multiply', 1060, 340);
    b.link(scanBand, 'out', sLit, 'a');
    b.link(scanWeight, 'out', sLit, 'b');
    const baseGlow = b.add('Add', 1060, 40);
    b.link(fres, 'out', baseGlow, 'a');
    b.link(swEdge, 'out', baseGlow, 'b');
    const intensity = b.add('Add', 1240, 330, {}, 'Glow Factor');
    b.link(baseGlow, 'out', intensity, 'a');
    b.link(sLit, 'out', intensity, 'b');
    const boost = b.add('Float', 1240, 460, { value: 0.92 });
    const emScaled = b.add('Multiply', 1420, 260);
    b.link(intensity, 'out', emScaled, 'a');
    b.link(boost, 'out', emScaled, 'b');
    const emission = b.add('Multiply', 1420, 110, {}, 'Holo Emission');
    b.link(holoRamp, 'out', emission, 'a');
    b.link(emScaled, 'out', emission, 'b');

    // Subtle glitch VertexOffset
    const gUv = b.add('Combine', 540, 810);
    b.link(time, 'out', gUv, 'x');
    b.link(wpSplit, 'y', gUv, 'y');
    const gNoise = b.add('ValueNoise', 710, 810, {}, 'Glitch Noise');
    const gScale = b.add('Float', 540, 940, { value: 7.0 });
    b.link(gUv, 'xy', gNoise, 'uv');
    b.link(gScale, 'out', gNoise, 'scale');
    const gTrig = b.add('Step', 880, 810, {}, 'Glitch Gate');
    const gThr = b.add('Float', 710, 940, { value: 0.88 });
    b.link(gThr, 'out', gTrig, 'a');
    b.link(gNoise, 'out', gTrig, 'b');
    const gAmt = b.add('Float', 880, 940, { value: 0.032 });
    const gDisp = b.add('Multiply', 1060, 840);
    b.link(gTrig, 'out', gDisp, 'a');
    b.link(gAmt, 'out', gDisp, 'b');
    const gVec = b.add('Combine', 1240, 830, {}, 'Jitter X');
    b.link(gDisp, 'out', gVec, 'x');

    const zero = b.add('Color', 1420, -20, { color: [0.01, 0.04, 0.1] });
    const alphaRaw = b.add('Saturate', 1420, 400);
    b.link(intensity, 'out', alphaRaw, 'x');
    const aScale = b.add('Float', 1240, 560, { value: 0.88 });
    const alpha = b.add('Multiply', 1420, 520);
    b.link(alphaRaw, 'out', alpha, 'a');
    b.link(aScale, 'out', alpha, 'b');

    b.link(zero, 'rgb', b.out, 'albedo');
    b.link(emission, 'out', b.out, 'emission');
    b.link(alpha, 'out', b.out, 'alpha');
    b.link(gVec, 'xyz', b.out, 'vertexOffset');

    b.group('스캔라인 & 스윕 빔', [scanSin, scanBand, swFrac, swEdge], '#38bdf8');
    b.group('글리치 지터 (Vertex Glitch)', [gUv, gNoise, gTrig, gVec], '#a855f7');
    return b.build();
  }

  /* 4. 디졸브 (Dissolve) */
  function buildDissolveExample() {
    const b = makeBuilder('디졸브 (Dissolve)', { blendMode: 'cutout', twoSided: true, unlit: false });

    const uv = b.add('UV', 0, 120);
    const scale = b.add('Float', 0, 260, { value: 4.5 });
    const rawNoise = b.add('FBM', 210, 140, { octaves: 5, lacunarity: 2.05, gain: 0.5 }, 'Dissolve Noise');
    b.link(uv, 'out', rawNoise, 'uv');
    b.link(scale, 'out', rawNoise, 'scale');

    // Stretch FBM contrast (0.28..0.72 -> 0..1) so dissolve sweeps full surface dramatically!
    const noiseRemap = b.add('Remap', 380, 140, {}, 'Contrast Stretch');
    const ri0 = b.add('Float', 210, 40, { value: 0.28 });
    const ri1 = b.add('Float', 210, 120, { value: 0.72 });
    const ro0 = b.add('Float', 210, 200, { value: 0.0 });
    const ro1 = b.add('Float', 210, 280, { value: 1.0 });
    b.link(rawNoise, 'out', noiseRemap, 'x');
    b.link(ri0, 'out', noiseRemap, 'inMin');
    b.link(ri1, 'out', noiseRemap, 'inMax');
    b.link(ro0, 'out', noiseRemap, 'outMin');
    b.link(ro1, 'out', noiseRemap, 'outMax');
    const noise = b.add('Saturate', 540, 140, {}, 'Pattern');
    b.link(noiseRemap, 'out', noise, 'x');

    const threshold = b.add('SineTime', 210, 350, { speed: 0.72, min: 0.22, max: 0.74 }, 'Threshold');

    const diff = b.add('Subtract', 440, 260, {}, 'Edge Dist');
    b.link(noise, 'out', diff, 'a');
    b.link(threshold, 'out', diff, 'b');

    const eWidth = b.add('Float', 440, 410, { value: 0.14 }, 'Edge Width');
    const zero = b.add('Float', 440, 500, { value: 0.0 });
    const edgeMask = b.add('Smoothstep', 650, 290, {}, 'Edge Glow Mask');
    b.link(eWidth, 'out', edgeMask, 'edge0');
    b.link(zero, 'out', edgeMask, 'edge1');
    b.link(diff, 'out', edgeMask, 'x');

    const edgeRamp = b.add('ColorRamp', 860, 280, {
      stops: [
        { pos: 0.0, color: [0.0, 0.0, 0.0] },
        { pos: 0.22, color: [1.0, 0.08, 0.01] },
        { pos: 0.62, color: [2.6, 0.65, 0.03] },
        { pos: 1.0, color: [3.8, 2.8, 0.85] },
      ],
    }, 'Ember Edge');
    b.link(edgeMask, 'out', edgeRamp, 't');

    const surfaceRamp = b.add('ColorRamp', 440, -10, {
      stops: [
        { pos: 0.15, color: [0.025, 0.038, 0.062] },
        { pos: 0.55, color: [0.072, 0.105, 0.148] },
        { pos: 0.88, color: [0.18, 0.22, 0.27] },
      ],
    }, 'Armor Albedo');
    b.link(noise, 'out', surfaceRamp, 't');

    const charredCol = b.add('Color', 650, 80, { color: [0.008, 0.005, 0.005] }, 'Charred');
    const albedo = b.add('Lerp', 860, 40, {}, 'Final Albedo');
    b.link(surfaceRamp, 'out', albedo, 'a');
    b.link(charredCol, 'rgb', albedo, 'b');
    b.link(edgeMask, 'out', albedo, 't');

    const metal = b.add('Float', 860, 460, { value: 0.65 });
    const rough = b.add('Float', 860, 550, { value: 0.30 });

    b.link(albedo, 'out', b.out, 'albedo');
    b.link(edgeRamp, 'out', b.out, 'emission');
    b.link(noise, 'out', b.out, 'alpha');
    b.link(threshold, 'out', b.out, 'alphaClip');
    b.link(metal, 'out', b.out, 'metallic');
    b.link(rough, 'out', b.out, 'roughness');

    b.group('디졸브 패턴 & 임계값', [uv, rawNoise, noiseRemap, noise, threshold], '#f59e0b');
    b.group('불타는 가장자리 발광', [diff, edgeMask, edgeRamp], '#ef4444');
    return b.build();
  }

  /* 5. 툰 (Toon) */
  function buildToonExample() {
    const b = makeBuilder('툰 (Toon)', { blendMode: 'opaque', twoSided: false, unlit: true });

    const hl = b.add('HalfLambert', 0, 100, {}, 'N·L Wrap');

    // Razor-sharp 3-band anime cel shading ramp
    const celRamp = b.add('ColorRamp', 240, 80, {
      stops: [
        { pos: 0.0, color: [0.13, 0.14, 0.34] },
        { pos: 0.36, color: [0.16, 0.19, 0.42] },
        { pos: 0.39, color: [0.88, 0.32, 0.32] },
        { pos: 0.69, color: [0.94, 0.39, 0.35] },
        { pos: 0.72, color: [1.0, 0.72, 0.48] },
        { pos: 1.0, color: [1.0, 0.85, 0.62] },
      ],
    }, 'Cel Bands');
    b.link(hl, 'out', celRamp, 't');

    // Crisp specular highlight dot
    const shin = b.add('Float', 0, 280, { value: 64.0 });
    const spec = b.add('BlinnPhong', 200, 260, {}, 'Spec Raw');
    b.link(shin, 'out', spec, 'shininess');
    const spThr = b.add('Float', 200, 410, { value: 0.38 });
    const spStep = b.add('Step', 420, 290, {}, 'Cel Specular');
    b.link(spThr, 'out', spStep, 'a');
    b.link(spec, 'out', spStep, 'b');
    const spCol = b.add('Color', 420, 430, { color: [1.0, 0.96, 0.85] });
    const spMix = b.add('Lerp', 640, 160, {}, '+ Specular');
    b.link(celRamp, 'out', spMix, 'a');
    b.link(spCol, 'rgb', spMix, 'b');
    b.link(spStep, 'out', spMix, 't');

    // Stylized Rim backlight
    const rMin = b.add('Float', 200, 560, { value: 0.54 });
    const rMax = b.add('Float', 200, 650, { value: 0.59 });
    const rim = b.add('RimLight', 420, 550, {}, 'Anime Rim');
    b.link(rMin, 'out', rim, 'min');
    b.link(rMax, 'out', rim, 'max');
    const rimTint = b.add('Color', 420, 710, { color: [0.38, 0.92, 1.0] });
    const rimMasked = b.add('Multiply', 640, 560);
    b.link(rim, 'out', rimMasked, 'a');
    b.link(hl, 'out', rimMasked, 'b');
    const rimGlow = b.add('Multiply', 820, 590);
    b.link(rimMasked, 'out', rimGlow, 'a');
    b.link(rimTint, 'rgb', rimGlow, 'b');

    const withRim = b.add('Add', 840, 240, {}, '+ Rim Light');
    b.link(spMix, 'out', withRim, 'a');
    b.link(rimGlow, 'out', withRim, 'b');

    // Dark ink silhouette outline via Fresnel
    const fPow = b.add('Float', 640, 750, { value: 2.8 });
    const fres = b.add('Fresnel', 820, 740, {}, 'Outline');
    b.link(fPow, 'out', fres, 'power');
    const oThr = b.add('Float', 820, 880, { value: 0.44 });
    const oMask = b.add('Step', 1020, 760, {}, 'Ink Mask');
    b.link(oThr, 'out', oMask, 'a');
    b.link(fres, 'out', oMask, 'b');
    const inkCol = b.add('Color', 1020, 590, { color: [0.05, 0.04, 0.11] }, 'Ink Line');

    const finalCol = b.add('Lerp', 1060, 260, {}, 'Toon Final');
    b.link(withRim, 'out', finalCol, 'a');
    b.link(inkCol, 'rgb', finalCol, 'b');
    b.link(oMask, 'out', finalCol, 't');

    b.link(finalCol, 'out', b.out, 'albedo');

    b.group('셀 쉐이딩 3단 밴드', [hl, celRamp], '#ec4899');
    b.group('스페큘러 & 림라이트', [spec, spStep, spMix, rim, rimGlow], '#38bdf8');
    b.group('잉크 아웃라인', [fres, oMask, inkCol], '#6366f1');
    return b.build();
  }

  /* 6. 오로라 (Aurora) */
  function buildAuroraExample() {
    const b = makeBuilder('오로라 (Aurora)', { blendMode: 'opaque', twoSided: false, unlit: false });

    const uv = b.add('UV', -40, 220);
    const time = b.add('Time', -40, 360, { speed: 0.22 });

    // Flowing ribbon coordinate warp
    const wDir = b.add('Vec2', 140, 360, { value: [0.55, 0.18] });
    const drift = b.add('Multiply', 310, 350);
    b.link(time, 'out', drift, 'a');
    b.link(wDir, 'out', drift, 'b');

    const tiled = b.add('TilingAndOffset', 310, 170);
    b.link(uv, 'out', tiled, 'uv');
    b.link(drift, 'out', tiled, 'offset');

    const sScale = b.add('Float', 310, 480, { value: 2.6 });
    const warp = b.add('SimplexNoise', 500, 290, {}, 'Ribbon Warp');
    b.link(tiled, 'out', warp, 'uv');
    b.link(sScale, 'out', warp, 'scale');

    const uvSplit = b.add('Split', 140, 100);
    b.link(uv, 'out', uvSplit, 'v');

    const wScale = b.add('Float', 500, 440, { value: 0.48 });
    const wOff = b.add('Multiply', 680, 320);
    b.link(warp, 'out', wOff, 'a');
    b.link(wScale, 'out', wOff, 'b');

    const xWarp = b.add('Add', 680, 140);
    b.link(uvSplit, 'x', xWarp, 'a');
    b.link(wOff, 'out', xWarp, 'b');

    // Curtain bands via Sin wave
    const freq = b.add('Float', 680, 460, { value: 16.0 });
    const bandPhase = b.add('Multiply', 860, 180);
    b.link(xWarp, 'out', bandPhase, 'a');
    b.link(freq, 'out', bandPhase, 'b');
    const bandSin = b.add('Sin', 1030, 180);
    b.link(bandPhase, 'out', bandSin, 'x');
    const bandAbs = b.add('Abs', 1190, 180);
    b.link(bandSin, 'out', bandAbs, 'x');
    const bandInv = b.add('OneMinus', 1350, 180);
    b.link(bandAbs, 'out', bandInv, 'x');
    const bandPow = b.add('Power', 1510, 180, {}, 'Curtain');
    const bpExp = b.add('Float', 1350, 310, { value: 3.2 });
    b.link(bandInv, 'out', bandPow, 'a');
    b.link(bpExp, 'out', bandPow, 'b');

    // Northern lights palette
    const auroraRamp = b.add('ColorRamp', 1510, 360, {
      stops: [
        { pos: 0.0, color: [0.02, 0.92, 0.56] },
        { pos: 0.38, color: [0.08, 0.78, 1.0] },
        { pos: 0.72, color: [0.58, 0.24, 1.0] },
        { pos: 1.0, color: [1.0, 0.26, 0.68] },
      ],
    }, 'Aurora Palette');
    const palPhase = b.add('Add', 1350, 450);
    b.link(uvSplit, 'y', palPhase, 'a');
    b.link(warp, 'out', palPhase, 'b');
    const palMod = b.add('TriangleWave', 1350, 580);
    b.link(palPhase, 'out', palMod, 'x');
    b.link(palMod, 'out', auroraRamp, 't');

    // Vertical taper & Fresnel boost
    const fresPow = b.add('Float', 1350, 720, { value: 2.3 });
    const fres = b.add('Fresnel', 1510, 690);
    b.link(fresPow, 'out', fres, 'power');

    const glowStr = b.add('Add', 1690, 260);
    b.link(bandPow, 'out', glowStr, 'a');
    const fAmt = b.add('Float', 1510, 820, { value: 0.65 });
    const fScaled = b.add('Multiply', 1690, 680);
    b.link(fres, 'out', fScaled, 'a');
    b.link(fAmt, 'out', fScaled, 'b');
    b.link(fScaled, 'out', glowStr, 'b');

    const emCol = b.add('Multiply', 1860, 280, {}, 'Aurora Glow');
    b.link(auroraRamp, 'out', emCol, 'a');
    b.link(glowStr, 'out', emCol, 'b');

    const skyCol = b.add('Color', 1690, 60, { color: [0.004, 0.008, 0.028] }, 'Night Sky');
    const rough = b.add('Float', 1860, 460, { value: 0.22 });
    const metal = b.add('Float', 1860, 550, { value: 0.24 });

    // Gentle curtain ripple
    const wNorm = b.add('WorldNormal', 1690, 840);
    const vAmp = b.add('Float', 1510, 930, { value: 0.022 });
    const vMag = b.add('Multiply', 1690, 940);
    b.link(bandPow, 'out', vMag, 'a');
    b.link(vAmp, 'out', vMag, 'b');
    const vOff = b.add('Multiply', 1860, 840);
    b.link(wNorm, 'out', vOff, 'a');
    b.link(vMag, 'out', vOff, 'b');

    b.link(skyCol, 'rgb', b.out, 'albedo');
    b.link(emCol, 'out', b.out, 'emission');
    b.link(metal, 'out', b.out, 'metallic');
    b.link(rough, 'out', b.out, 'roughness');
    b.link(vOff, 'out', b.out, 'vertexOffset');

    b.group('도메인 워프 오로라 커튼', [uv, tiled, warp, xWarp, bandSin, bandPow], '#10b981');
    b.group('오로라 색 띠 & 프레넬 헤일로', [auroraRamp, fres, emCol], '#8b5cf6');
    return b.build();
  }

  const EXAMPLES = [
    { id: 'water', name: '물 (Water)', desc: '이중 스크롤 파동·카우스틱·프레넬 투명 수면', build: buildWaterExample },
    { id: 'lava', name: '용암 (Lava)', desc: '도메인 워프 현무암 지각과 맥동하는 용암 균열', build: buildLavaExample },
    { id: 'hologram', name: '홀로그램 (Hologram)', desc: '스캔라인·스윕 빔·글리치 지터 SF 투영', build: buildHologramExample },
    { id: 'dissolve', name: '디졸브 (Dissolve)', desc: 'FBM 알파 클립과 불타는 엠버 가장자리 소멸', build: buildDissolveExample },
    { id: 'toon', name: '툰 (Toon)', desc: '3단 셀 쉐이딩·하이라이트·림라이트·잉크 윤곽선', build: buildToonExample },
    { id: 'aurora', name: '오로라 (Aurora)', desc: '흘러가는 극광 리본과 프레넬 대기 발광', build: buildAuroraExample },
  ];

  function buildExampleById(id) {
    const ex = EXAMPLES.find((e) => e.id === id) || EXAMPLES[0];
    return ex.build();
  }

  /* Stress Graph: exactly 500 nodes, structured & valid WebGL2 compilation */
  function buildStressGraph(targetCount = 500) {
    const b = makeBuilder(`스트레스 테스트 (${targetCount} 노드)`, { blendMode: 'opaque', unlit: false });
    const cols = 20;
    const rows = Math.ceil((targetCount - 1) / cols);
    const grid = [];

    const sourceTypes = ['UV', 'Time', 'WorldNormal', 'Float', 'Color'];
    const midTypes = ['Add', 'Multiply', 'Sin', 'Cos', 'Fract', 'Abs', 'OneMinus', 'Saturate', 'Lerp', 'Smoothstep'];

    let created = 1; // Output already exists
    for (let c = 0; c < cols && created < targetCount; c++) {
      const colNodes = [];
      for (let r = 0; r < rows && created < targetCount; r++) {
        const x = c * 228;
        const y = r * 145;
        let type;
        let params = {};
        if (c === 0) {
          type = sourceTypes[r % sourceTypes.length];
          if (type === 'Float') params = { value: 0.25 + (r % 5) * 0.15 };
          if (type === 'Color') params = { color: [(r % 7) / 7, 0.45, 0.85 - (r % 5) * 0.1] };
          if (type === 'Time') params = { speed: 0.6 };
        } else {
          type = midTypes[(c * 3 + r * 5) % midTypes.length];
        }
        const id = b.add(type, x, y, params);
        colNodes.push({ id, type });
        created++;

        // Wire to previous column nodes (sparse so shader stays fast to compile while genuinely connected!)
        if (c > 0 && grid[c - 1].length) {
          const prevA = grid[c - 1][r % grid[c - 1].length];
          const inPorts = SGE.getNodeDef(type).inputs;
          if (inPorts.length) {
            const p0 = SGE.getNodeDef(prevA.type).outputs[0];
            if (p0) b.link(prevA.id, p0.id, id, inPorts[0].id);
          }
          if (inPorts.length >= 2 && r % 2 === 0) {
            const prevB = grid[c - 1][(r + 1) % grid[c - 1].length];
            const p1 = SGE.getNodeDef(prevB.type).outputs[0];
            if (p1) b.link(prevB.id, p1.id, id, inPorts[1].id);
          }
        }
      }
      grid.push(colNodes);
    }

    // Wire last column representative into Output with a crisp gradient color
    const lastCol = grid[grid.length - 1];
    if (lastCol && lastCol.length) {
      const rampNode = lastCol[0];
      const outP = SGE.getNodeDef(rampNode.type).outputs[0];
      if (outP) b.link(rampNode.id, outP.id, b.out, 'albedo');
      if (lastCol.length > 2) {
        const emN = lastCol[2];
        const emP = SGE.getNodeDef(emN.type).outputs[0];
        if (emP) b.link(emN.id, emP.id, b.out, 'emission');
      }
    }

    b.nodes[0].x = cols * 228 + 80;
    b.nodes[0].y = (rows * 145) * 0.45;

    // Add grouping comments
    b.comment('입력 소스 레이어', -24, -40, 230, rows * 145 + 40, '#e6a23c');
    b.comment('중간 연산 클러스터 A', 430, -40, 920, rows * 145 + 40, '#5b9bd5');
    b.comment('후반 연산 클러스터 B', 2020, -40, 920, rows * 145 + 40, '#9b72f2');

    return b.build(false);
  }

  /* Demo Timeline: builds Dissolve step-by-step from empty canvas! */
  function buildDemoTimeline() {
    const target = buildDissolveExample();
    const steps = [];
    const added = new Set(['out_1']);

    // Order nodes roughly left -> right so user watches pipeline emerge naturally
    const orderedNodes = target.nodes
      .filter((n) => n.id !== 'out_1')
      .slice()
      .sort((a, b) => a.x - b.x || a.y - b.y);

    const stepLabels = {
      UV: 'UV 좌표 노드 추가',
      Float: '상수 파라미터 추가',
      FBM: '프랙탈 노이즈(FBM)로 소멸 패턴 생성',
      SineTime: '시간에 따라 왕복하는 디졸브 임계값 추가',
      Subtract: '노이즈와 임계값의 거리 계산',
      Smoothstep: '소멸 경계면 마스크 추출',
      ColorRamp: '그라디언트 컬러 램프 설정',
      Color: '탄 자국(Charred) 색상 노드 추가',
      Lerp: '표면색과 탄 자국색 혼합',
    };

    for (const nd of orderedNodes) {
      const def = SGE.getNodeDef(nd.type);
      const label = nd.label
        ? `${nd.label} (${def.shortTitle}) 추가`
        : stepLabels[nd.type] || `${def.shortTitle} 노드 추가`;
      steps.push({ kind: 'node', node: SGE.deepClone(nd), caption: label });
      added.add(nd.id);

      // Immediately connect any incoming edges whose endpoints are already placed!
      const readyEdges = target.edges.filter(
        (e) => added.has(e.fromNode) && added.has(e.toNode) && (e.fromNode === nd.id || e.toNode === nd.id)
      );
      for (const e of readyEdges) {
        const fromNd = target.nodes.find((n) => n.id === e.fromNode);
        const toNd = target.nodes.find((n) => n.id === e.toNode);
        const fn = fromNd ? SGE.getNodeDisplayTitle(fromNd, target) : e.fromNode;
        const tn = toNd ? SGE.getNodeDisplayTitle(toNd, target) : e.toNode;
        steps.push({ kind: 'edge', edge: SGE.deepClone(e), caption: `${fn} → ${tn}.${e.toPort} 연결` });
      }
    }

    // Add comment boxes last + set blend mode to cutout
    steps.push({
      kind: 'outputMode',
      params: { blendMode: 'cutout', twoSided: true },
      caption: '출력 모드를 Cutout(알파 클립)으로 전환',
    });

    for (const c of target.comments) {
      steps.push({ kind: 'comment', comment: SGE.deepClone(c), caption: `코멘트 영역 추가: ${c.title}` });
    }

    return { steps, target };
  }

  /* Seeded PRNG + Random Valid Graph Generator (for ?verify=1 200-graph compile test) */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SAFE_NODE_POOL = Object.keys(SGE.NODE_DEFS).filter((k) => {
    const d = SGE.NODE_DEFS[k];
    return !d.hiddenInSearch && d.type !== 'Subgraph' && d.type !== 'CustomGLSL' && d.outputs.length > 0;
  });

  function generateRandomValidGraph(seed) {
    const rng = mulberry32(seed * 2654435761 + 17);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const b = makeBuilder(`Random #${seed}`, {
      blendMode: pick(['opaque', 'alpha', 'additive', 'cutout']),
      twoSided: rng() > 0.5,
      unlit: rng() > 0.7,
    });

    const nodeCount = 5 + Math.floor(rng() * 14);
    const placed = [];

    for (let i = 0; i < nodeCount; i++) {
      const type = pick(SAFE_NODE_POOL);
      const col = Math.floor((i / nodeCount) * 4);
      const row = i % 5;
      const params = SGE.getDefaultParams(type);
      if (type === 'Float') params.value = Math.round((rng() * 4 - 2) * 100) / 100;
      if (type === 'Color') params.color = [rng(), rng(), rng()];
      if (type === 'FBM') params.octaves = 1 + Math.floor(rng() * 5);

      const id = b.add(type, col * 240, row * 150, params);
      const def = SGE.getNodeDef(type);

      // Connect 1..all inputs ONLY to previously placed nodes -> guaranteed acyclic DAG!
      if (placed.length > 0 && def.inputs.length > 0) {
        for (const inp of def.inputs) {
          if (rng() < 0.72) {
            const src = pick(placed);
            const srcOut = pick(src.def.outputs);
            b.link(src.id, srcOut.id, id, inp.id);
          }
        }
      }

      placed.push({ id, type, def });
    }

    // Wire a few random outputs into Output node ports
    const outPorts = SGE.getNodeDef('Output').inputs;
    for (const op of outPorts) {
      if (op.id === 'albedo' || rng() < 0.42) {
        const src = pick(placed);
        const srcOut = pick(src.def.outputs);
        b.link(src.id, srcOut.id, b.out, op.id);
      }
    }

    return b.build();
  }

  SGE.EXAMPLES = EXAMPLES;
  SGE.buildExampleById = buildExampleById;
  SGE.buildStressGraph = buildStressGraph;
  SGE.buildDemoTimeline = buildDemoTimeline;
  SGE.generateRandomValidGraph = generateRandomValidGraph;
  SGE.mulberry32 = mulberry32;
})((window.SGE = window.SGE || {}));
