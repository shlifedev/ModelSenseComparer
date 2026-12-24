// Five Gallery-Worthy Spectral Path Tracing Scenes + White Furnace Verification Builder
// Scene 1: Gallery Cornell Box (rough metal, rough glass, crystal glass caustic, NEE/BSDF/MIS)
// Scene 2: Darkroom Optical Prism (exact 60-deg SF11 flint prism, collimated beam, dispersion rainbow + haze)
// Scene 3: Soap Bubbles & Oil Slick (Airy thin-film interference on bubbles + swirling oil pool)
// Scene 4: Brilliant-Cut Diamond (exact 57-facet Tolkowsky cut, spectral fire + caustic sparkles)
// Scene 5: Procedural Sculpture (131,072+ triangles fluted gold trefoil + crystal glass helix, custom SAH BVH)

(function (global) {
  'use strict';

  const { MeshBuilder, v3Sub, v3Cross, v3Norm } = global.Geometry;

  // Material factory helpers matching shader uMatA / uMatB / uMatC layout:
  // A: [type, roughness, param1, param2]
  // B: [emission, filmVarAmp, absorbSigma, extra]
  // C: [hintR, hintG, hintB, lightIdx]
  function matDiffuse(pigmentId, hintRGB, scale = 1.0) {
    return { A: [0, 1.0, pigmentId, scale], B: [0, 0, 0, 0], C: [hintRGB[0], hintRGB[1], hintRGB[2], -1] };
  }
  function matMetal(metalId, roughness, hintRGB, isHero = false) {
    return { A: [1, roughness, metalId, 0], B: [0, 0, 0, isHero ? 1 : 0], C: [hintRGB[0], hintRGB[1], hintRGB[2], -1] };
  }
  function matGlass(sellmeierId, roughness, dispScale = 1.0, absorb = 0.0, isHero = false) {
    return { A: [2, roughness, sellmeierId, dispScale], B: [0, 0, absorb, isHero ? 1 : 0], C: [0.92, 0.96, 1.0, -1] };
  }
  function matSoapBubble(baseNm, varAmp, isHero = false) {
    return { A: [3, 0.0, 3, baseNm], B: [0, varAmp, 0, isHero ? 1 : 0], C: [0.75, 0.85, 0.95, -1] };
  }
  function matOilSlick(baseNm, varAmp, roughness, subPigmentId = 10) {
    return { A: [4, roughness, 4, baseNm], B: [0, varAmp, 0, subPigmentId], C: [0.25, 0.35, 0.45, -1] };
  }
  function matEmissive(intensity, specType, tempK, lightIdx) {
    return { A: [5, 0.0, specType, tempK], B: [intensity, 0, 0, 0], C: [1.0, 0.98, 0.95, lightIdx] };
  }

  // Adds a rectangular area/slit/spot light to BOTH the mesh (2 triangles) AND lights array
  // normal points in the emitting direction (cross(E1, E2) normalized)
  function addRectLight(mb, materials, lights, center, normal, upHint, width, height, intensity, specType, tempK, kind = 0, halfAngleDeg = 90) {
    const n = v3Norm(normal);
    let uAxis = v3Cross(upHint, n);
    if (Math.hypot(uAxis[0], uAxis[1], uAxis[2]) < 1e-4) {
      uAxis = v3Cross([1, 0, 0], n);
    }
    uAxis = v3Norm(uAxis);
    const vAxis = v3Norm(v3Cross(n, uAxis));

    const E1 = [uAxis[0] * width, uAxis[1] * width, uAxis[2] * width];
    const E2 = [vAxis[0] * height, vAxis[1] * height, vAxis[2] * height];
    const P0 = [
      center[0] - 0.5 * (E1[0] + E2[0]),
      center[1] - 0.5 * (E1[1] + E2[1]),
      center[2] - 0.5 * (E1[2] + E2[2]),
    ];
    const P1 = [P0[0] + E1[0], P0[1] + E1[1], P0[2] + E1[2]];
    const P2 = [P1[0] + E2[0], P1[1] + E2[1], P1[2] + E2[2]];
    const P3 = [P0[0] + E2[0], P0[1] + E2[1], P0[2] + E2[2]];

    const cr = v3Cross(E1, E2);
    const area = Math.hypot(cr[0], cr[1], cr[2]);
    const emitN = [cr[0] / area, cr[1] / area, cr[2] / area];

    const lightIdx = lights.length;
    const matId = materials.length;
    materials.push(matEmissive(intensity, specType, tempK, lightIdx));

    // Add emitting quad (outward normal == emitN)
    mb.addQuad(P0, P1, P2, P3, matId, emitN, emitN, emitN, emitN, true);

    const cosHalf = kind > 0 ? Math.cos((halfAngleDeg * Math.PI) / 180) : 0.0;
    const solidAngle = kind > 0 ? 2 * Math.PI * (1 - cosHalf) : Math.PI;
    const power = intensity * area * solidAngle;

    lights.push({
      P0, E1, E2,
      normal: emitN,
      area,
      cosHalf,
      kind,
      intensity,
      specType,
      tempK,
      matId,
      power,
    });
    return lightIdx;
  }

  function normalizeLightWeights(lights) {
    let total = 0;
    for (const l of lights) total += Math.max(l.power, 1e-6);
    for (const l of lights) l.weight = Math.max(l.power, 1e-6) / Math.max(total, 1e-6);
  }

  // ---------------- SCENE 1: GALLERY CORNELL BOX ----------------
  function buildScene1() {
    const mb = new MeshBuilder(4096);
    const materials = [
      matDiffuse(1, [0.78, 0.76, 0.73]),     // 0: Warm gallery plaster white
      matDiffuse(2, [0.66, 0.14, 0.11]),     // 1: Vermilion-terracotta red wall
      matDiffuse(3, [0.13, 0.43, 0.24]),     // 2: Sage-emerald green wall
      matDiffuse(9, [0.70, 0.67, 0.62]),     // 3: Limestone pedestal
      matDiffuse(4, [0.05, 0.05, 0.06]),     // 4: Obsidian trim
      matMetal(0, 0.22, [0.94, 0.76, 0.36]), // 5: Brushed Gold sculpture
      matGlass(1, 0.24, 1.0, 0.0),           // 6: Frosted Rough BK7 Glass cylinder
      matGlass(0, 0.0, 1.0, 0.0, true),      // 7: Hero SF11 Crystal Glass Sphere (adjustable!)
      matMetal(1, 0.28, [0.90, 0.56, 0.42]), // 8: Brushed Copper orb
      matMetal(4, 0.30, [0.30, 0.32, 0.35]), // 9: Light fixture bezel
    ];
    const lights = [];

    // Room bounds: x in [-1.45, 1.45], y in [0, 2.55], z in [-1.45, 1.45]
    const W = 1.45, H = 2.55, D = 1.45;
    // Floor (+Y)
    mb.addQuad([-W, 0, D], [W, 0, D], [W, 0, -D], [-W, 0, -D], 0, null, null, null, null, true);
    // Ceiling (-Y)
    mb.addQuad([-W, H, -D], [W, H, -D], [W, H, D], [-W, H, D], 0, null, null, null, null, true);
    // Back wall (+Z)
    mb.addQuad([-W, 0, -D], [W, 0, -D], [W, H, -D], [-W, H, -D], 0, null, null, null, null, true);
    // Left wall (+X, Red)
    mb.addQuad([-W, 0, D], [-W, 0, -D], [-W, H, -D], [-W, H, D], 1, null, null, null, null, true);
    // Right wall (-X, Green)
    mb.addQuad([W, 0, -D], [W, 0, D], [W, H, D], [W, H, -D], 2, null, null, null, null, true);

    // Subtle recessed architectural trim around bottom & ceiling light bezel
    mb.addBox([0, 0.025, -D + 0.015], [W * 2, 0.05, 0.03], 4);
    mb.addBox([-W + 0.015, 0.025, 0], [0.03, 0.05, D * 2], 4);
    mb.addBox([W - 0.015, 0.025, 0], [0.03, 0.05, D * 2], 4);

    // Overhead recessed softbox light (downward -Y)
    addRectLight(mb, materials, lights, [0, H - 0.02, -0.04], [0, -1, 0], [0, 0, -1], 0.96, 0.96, 15.5, 1, 5600, 0);
    // Slim bezel strips framing the ceiling light
    mb.addBox([0, H - 0.015, -0.04 - 0.50], [1.04, 0.03, 0.04], 9);
    mb.addBox([0, H - 0.015, -0.04 + 0.50], [1.04, 0.03, 0.04], 9);
    mb.addBox([-0.50, H - 0.015, -0.04], [0.04, 0.03, 0.96], 9);
    mb.addBox([0.50, H - 0.015, -0.04], [0.04, 0.03, 0.96], 9);

    // Left Tall Limestone Plinth + Brushed Gold Sculpted Torus
    mb.addBox([-0.58, 0.58, -0.40], [0.68, 1.16, 0.68], 3, 0, 0.30, 0);
    mb.addTorus([-0.58, 1.41, -0.40], 0.18, 0.072, 48, 28, 5, Math.PI * 0.5, 0.45, 0.0);

    // Right Medium Limestone Plinth + Energy-Conserving Frosted Rough Glass Cylinder
    mb.addBox([0.58, 0.32, -0.38], [0.64, 0.64, 0.64], 3, 0, -0.28, 0);
    mb.addCylinder([0.58, 0.88, -0.38], 0.21, 0.21, 0.48, 48, 6);

    // Analytic Spheres:
    // 1. Hero Crystal Dispersive SF11 Glass Sphere on floor (casts crisp caustic pool!)
    // 2. Brushed Copper Orb in front-left
    const spheres = [
      { pos: [0.24, 0.36, 0.46], rad: 0.36, matId: 7, seed: 1.0 },
      { pos: [-0.66, 0.21, 0.56], rad: 0.21, matId: 8, seed: 2.0 },
    ];

    normalizeLightWeights(lights);
    return {
      id: 1,
      name: 'Gallery Cornell Box',
      subtitle: 'Spectral GI · Rough Metal & Frosted Glass · Dispersive Caustics',
      mesh: mb.finish(),
      materials,
      lights,
      spheres,
      heroMatId: 7,
      causticTarget: [0.24, 0.36, 0.46, 0.42],
      hazeDensity: 0.0,
      bgRadianceXYZ: [0.0, 0.0, 0.0],
      exposure: 0.0,
      toneMapMode: 0,
      camera: {
        pos: [0.0, 1.24, 3.72],
        target: [0.0, 1.12, -0.15],
        fov: 38,
        focalDist: 3.30,
        aperture: 0.012,
      },
      defaults: {
        materialPreset: 'sf11',
        roughness: 0.0,
        dispOrFilm: 1.0,
        lightIntensity: 1.0,
        lightTempK: 5600,
        lightAngle: 0,
      },
    };
  }

  // ---------------- SCENE 2: PRISM IN A DARK ROOM ----------------
  function buildScene2(lightAngleOffsetDeg = 0) {
    const mb = new MeshBuilder(2048);
    const materials = [
      matDiffuse(4, [0.045, 0.045, 0.052]),   // 0: Matte obsidian optical bench & darkroom
      matDiffuse(5, [0.90, 0.90, 0.90]),      // 1: Matte white museum projection screen
      matMetal(4, 0.26, [0.24, 0.26, 0.30]),  // 2: Brushed dark anodized titanium optical mounts
      matMetal(0, 0.22, [0.85, 0.68, 0.32]),  // 3: Brass optical dial accent
      matGlass(0, 0.0, 1.0, 0.0, true),       // 4: Hero Schott SF11 Dense Flint 60-deg Prism
    ];
    const lights = [];

    // Darkroom optical bench surface (y = 0)
    mb.addQuad([-6, 0, 6], [6, 0, 6], [6, 0, -6], [-6, 0, -6], 0, null, null, null, null, true);
    // Subtle recessed groove lines / matte darkroom rear enclosure
    mb.addQuad([-6, 0, -4.5], [6, 0, -4.5], [6, 5.5, -4.5], [-6, 5.5, -4.5], 0, null, null, null, null, true);

    // Exact 60-degree Equilateral SF11 Prism (apex pointing +Z toward viewer so rainbow fans toward back-right screen!)
    // Center at (0, 0.62, 0), sideLen = 1.15, height = 1.05 -> y in [0.095, 1.145]
    const prismInfo = mb.addEquilateralPrism([0.0, 0.62, 0.0], 1.15, 1.05, 4, Math.PI);

    // Sleek dark anodized optical stage beneath the prism (below y = 0.095, never touching optical faces)
    mb.addCylinder([0.0, 0.045, 0.0], 0.74, 0.70, 0.09, 48, 2);
    mb.addRing([0.0, 0.092, 0.0], 0.64, 0.70, 0.012, 48, 3);

    // Collimated Slit Beam Light:
    // Left face normal (after rotY=PI) is nL = (-sqrt(3)/2, 0, +0.5)
    // Exact 62.0 deg incidence angle -> d_in = (cos(32 deg), 0, sin(32 deg)) = (+0.848048, 0, +0.529919)
    const thetaIncDeg = 62.0 + lightAngleOffsetDeg;
    // Direction angle in XZ: -nL is at angle -30 deg (+0.866, 0, -0.5); rotate +thetaIncDeg -> (thetaIncDeg - 30) deg!
    const beamAzim = ((thetaIncDeg - 30.0) * Math.PI) / 180;
    const beamDir = [Math.cos(beamAzim), 0.0, Math.sin(beamAzim)];

    // Entry target point on prism left face (slightly closer to apex so beam cleanly hits right face without base clipping!)
    const entryPt = [-0.25, 0.56, 0.145];
    const beamDist = 2.05;
    const slitCenter = [
      entryPt[0] - beamDir[0] * beamDist,
      entryPt[1],
      entryPt[2] - beamDir[2] * beamDist,
    ];

    // Intense narrow collimated white slit light (half-angle 0.32 deg -> ultra-crisp spectrum!)
    // Emitting Equal-Energy / D65 white spectrum
    addRectLight(
      mb, materials, lights,
      slitCenter, beamDir, [0, 1, 0],
      0.068, 0.52,
      62000.0, 0, 6500, // D65 pure white sunlight spectrum
      1, 0.34           // lightKind = 1 (collimated slit), halfAngle = 0.34 deg
    );

    // Sleek dark anodized optical projector housing behind the slit (positioned cleanly behind slitCenter!)
    const housingPos = [
      slitCenter[0] - beamDir[0] * 0.24,
      slitCenter[1],
      slitCenter[2] - beamDir[2] * 0.24,
    ];
    mb.addBox(housingPos, [0.42, 0.72, 0.24], 2, 0, -beamAzim, 0);
    // Projector pedestal post to optical bench
    mb.addCylinder([housingPos[0], housingPos[1] * 0.5 - 0.16, housingPos[2]], 0.06, 0.05, housingPos[1] - 0.32, 24, 2);
    mb.addCylinder([housingPos[0], 0.025, housingPos[2]], 0.20, 0.18, 0.05, 32, 2);

    // Angled Matte White Museum Projection Screen positioned on the right to catch the full 380-720nm rainbow!
    // Center of dispersed spectrum (~550nm) exits prism at angle ~(32 - 67.3) = -35.3 deg -> (+0.816, 0, -0.578)
    const screenDist = 2.25;
    const screenDir = [Math.cos(-36 * Math.PI / 180), 0, Math.sin(-36 * Math.PI / 180)];
    const screenCenter = [
      0.24 + screenDir[0] * screenDist,
      0.66,
      0.14 + screenDir[2] * screenDist,
    ];
    const screenRotY = Math.atan2(-screenDir[0], -screenDir[2]);
    // Matte museum screen slab + thin dark frame
    mb.addBox(screenCenter, [1.82, 1.24, 0.04], 1, 0, screenRotY, 0);
    mb.addBox(
      [screenCenter[0] + screenDir[0] * 0.03, screenCenter[1], screenCenter[2] + screenDir[2] * 0.03],
      [1.90, 1.32, 0.03], 2, 0, screenRotY, 0
    );
    // Screen feet on bench
    mb.addBox([screenCenter[0], 0.02, screenCenter[2]], [1.86, 0.04, 0.22], 2, 0, screenRotY, 0);

    // Very dim overhead dark-studio rim light so prism silhouette & optical bench read like fine-art photography
    addRectLight(mb, materials, lights, [0.2, 3.4, 0.8], [0, -1, -0.15], [0, 0, -1], 2.4, 1.4, 0.14, 0, 6500, 0);

    normalizeLightWeights(lights);
    // Give the collimated slit light 98% of photon sampling probability in Light Tracing!
    lights[0].weight = 0.985;
    lights[1].weight = 0.015;

    return {
      id: 2,
      name: 'Prism in a Dark Studio',
      subtitle: 'Schott SF11 Sellmeier Dispersion · Exact 60° Optics · Haze & Spectrum',
      mesh: mb.finish(),
      materials,
      lights,
      spheres: [],
      heroMatId: 4,
      causticTarget: [0.0, 0.56, 0.0, 0.0], // Slit beam aims directly via lightKind=1!
      hazeDensity: 0.055,
      bgRadianceXYZ: [0.0, 0.0, 0.0],
      exposure: 0.35,
      toneMapMode: 1, // Soft filmic preserves vivid pure spectral rainbow!
      prismMeta: {
        ...prismInfo,
        thetaIncDeg: 62.0,
        beamDir,
        entryPt,
        slitCenter,
      },
      camera: {
        pos: [0.35, 1.56, 3.55],
        target: [0.58, 0.56, -0.15],
        fov: 38,
        focalDist: 3.65,
        aperture: 0.012,
      },
      defaults: {
        materialPreset: 'sf11',
        roughness: 0.0,
        dispOrFilm: 1.0,
        lightIntensity: 1.0,
        lightTempK: 6500,
        lightAngle: 0,
      },
    };
  }

  // ---------------- SCENE 3: SOAP BUBBLES & OIL SLICK ----------------
  function buildScene3() {
    const mb = new MeshBuilder(4096);
    const materials = [
      matOilSlick(460.0, 520.0, 0.055, 10),   // 0: Iridescent Oil Slick on Water
      matSoapBubble(410.0, 340.0, true),      // 1: Hero Soap Bubbles (Airy interference, adjustable thickness!)
      matDiffuse(10, [0.03, 0.032, 0.038]),   // 2: Wet dark river basalt pebbles & basin
      matMetal(4, 0.14, [0.16, 0.18, 0.22]),  // 3: Sleek wet polished stone accent
    ];
    const lights = [];

    // Mirror-still water pool covered by swirling iridescent oil slick (y = 0)
    mb.addQuad([-6.5, 0, 6.5], [6.5, 0, 6.5], [6.5, 0, -6.5], [-6.5, 0, -6.5], 0, null, null, null, null, true);

    // Dark studio rear cyclorama backdrop so thin-film interference pops dramatically
    mb.addQuad([-7, 0, -5.0], [7, 0, -5.0], [7, 6.0, -5.0], [-7, 6.0, -5.0], 2, null, null, null, null, true);

    // Smooth wet dark river pebbles framing the water edge
    mb.addPebble([-1.45, 0.05, -0.45], 0.52, 0.22, 0.38, 28, 16, 3, 1.2);
    mb.addPebble([-1.75, 0.03, 0.28], 0.34, 0.15, 0.26, 24, 14, 3, 2.8);
    mb.addPebble([1.58, 0.04, -0.68], 0.48, 0.19, 0.36, 28, 16, 3, 4.1);
    mb.addPebble([1.35, 0.02, 0.55], 0.28, 0.11, 0.22, 22, 12, 3, 5.6);

    // Large Overhead-Rear Studio Softbox (reflects right across the oil slick into camera + lights bubble crowns!)
    addRectLight(
      mb, materials, lights,
      [0.0, 2.75, -2.15],
      [0.0, -0.78, 0.625],
      [0, 1, 0],
      5.4, 2.2,
      4.4, 0, 6500, 0
    );

    // Crisp Side Rim Strip Softbox (wraps vivid curved iridescent reflections around bubble rims!)
    addRectLight(
      mb, materials, lights,
      [-2.85, 1.42, 0.35],
      [0.92, -0.35, 0.15],
      [0, 1, 0],
      1.05, 2.35,
      4.6, 1, 7200, 0
    );

    // Subtle Warm Right Accent Strip Softbox
    addRectLight(
      mb, materials, lights,
      [2.95, 1.35, 0.55],
      [-0.92, -0.36, 0.12],
      [0, 1, 0],
      0.85, 2.1,
      2.6, 1, 4800, 0
    );

    // Floating & Resting Soap Bubble Cluster (analytic spheres for razor-crisp Airy thin-film reflections!)
    const spheres = [
      { pos: [0.02, 0.72, 0.08], rad: 0.66, matId: 1, seed: 1.3 },   // Hero center bubble hovering over oil slick
      { pos: [-0.90, 0.31, 0.44], rad: 0.35, matId: 1, seed: 3.1 },  // Resting on water surface
      { pos: [0.88, 1.02, -0.22], rad: 0.29, matId: 1, seed: 5.4 },  // Floating upper-right
      { pos: [0.64, 0.24, 0.78], rad: 0.23, matId: 1, seed: 7.2 },   // Foreground glossy mini-bubble
      { pos: [-0.52, 1.24, -0.76], rad: 0.33, matId: 1, seed: 9.6 }, // Soft background bubble
      { pos: [0.32, 1.46, -0.45], rad: 0.16, matId: 1, seed: 11.4 }, // Delicate high companion bubble
    ];

    normalizeLightWeights(lights);
    return {
      id: 3,
      name: 'Soap Bubbles & Oil Slick',
      subtitle: 'Exact Complex Airy Thin-Film Interference · Gravity Swirl & Oil Ripples',
      mesh: mb.finish(),
      materials,
      lights,
      spheres,
      heroMatId: 1,
      causticTarget: [0, 0, 0, 0], // Pure path tracing handles thin-film cleanly with zero bias!
      hazeDensity: 0.0,
      bgRadianceXYZ: [0.004, 0.0045, 0.006],
      exposure: 0.35,
      toneMapMode: 1,
      camera: {
        pos: [0.16, 1.16, 3.18],
        target: [0.0, 0.54, 0.04],
        fov: 38,
        focalDist: 3.12,
        aperture: 0.024,
      },
      defaults: {
        materialPreset: 'soap',
        roughness: 0.055,
        dispOrFilm: 410, // Film thickness nm
        lightIntensity: 1.0,
        lightTempK: 6500,
        lightAngle: 0,
      },
    };
  }

  // ---------------- SCENE 4: BRILLIANT-CUT DIAMOND ----------------
  function buildScene4(lightAngleOffsetDeg = 0) {
    const mb = new MeshBuilder(4096);
    const materials = [
      matDiffuse(6, [0.032, 0.036, 0.052]),   // 0: Deep indigo-charcoal jeweler's velvet
      matDiffuse(4, [0.042, 0.042, 0.048]),   // 1: Dark matte obsidian gallery stage
      matMetal(3, 0.16, [0.78, 0.80, 0.83]),  // 2: Brushed Platinum bezel ring
      matGlass(2, 0.0, 1.0, 0.0, true),       // 3: Hero Type IIa Brilliant-Cut Diamond (n~2.417, strong dispersion!)
    ];
    const lights = [];

    // Circular Velvet Jeweler's Pedestal (y = 0 top surface) + Dark Obsidian Gallery Table
    mb.addCylinder([0.0, -0.06, 0.0], 2.15, 2.10, 0.12, 64, 0);
    mb.addRing([0.0, -0.005, 0.0], 2.08, 2.14, 0.03, 64, 2);
    mb.addQuad([-7, -0.12, 7], [7, -0.12, 7], [7, -0.12, -7], [-7, -0.12, -7], 1, null, null, null, null, true);
    // Dark matte studio enclosure walls
    mb.addQuad([-7, -0.12, -4.2], [7, -0.12, -4.2], [7, 5.5, -4.2], [-7, 5.5, -4.2], 1, null, null, null, null, true);

    // Minimalist low Platinum cradling ring so hero diamond sits gracefully elevated without floating
    mb.addRing([0.0, 0.065, 0.0], 0.42, 0.48, 0.13, 48, 2);

    // Hero 57-Facet Tolkowsky Round Brilliant Cut Diamond (radius 0.80, tilted ~20 deg toward camera)
    mb.addBrilliantDiamond([0.0, 0.69, 0.0], 0.80, 3, 0.34, 0.22, -0.18);

    // Companion smaller Brilliant Cut Diamond resting naturally on its pavilion/crown facet to the left
    mb.addBrilliantDiamond([-1.12, 0.30, 0.56], 0.38, 3, 1.18, 0.72, 0.25);

    // Jeweler's Lighting (Small Intense Spotlights for vivid spectral fire + Soft overhead fill for brilliance)
    const az = (lightAngleOffsetDeg * Math.PI) / 180;
    const rotXZ = (p) => [p[0] * Math.cos(az) - p[2] * Math.sin(az), p[1], p[0] * Math.sin(az) + p[2] * Math.cos(az)];

    const spot1Pos = rotXZ([1.75, 2.55, 1.15]);
    const spot1Dir = v3Norm(v3Sub([0.0, 0.62, 0.0], spot1Pos));
    addRectLight(mb, materials, lights, spot1Pos, spot1Dir, [0, 1, 0], 0.20, 0.20, 95.0, 1, 5200, 2, 30);

    const spot2Pos = rotXZ([-1.55, 2.35, -1.25]);
    const spot2Dir = v3Norm(v3Sub([0.0, 0.62, 0.0], spot2Pos));
    addRectLight(mb, materials, lights, spot2Pos, spot2Dir, [0, 1, 0], 0.20, 0.20, 82.0, 1, 7600, 2, 30);

    const spot3Pos = rotXZ([-0.65, 2.45, 1.85]);
    const spot3Dir = v3Norm(v3Sub([0.0, 0.62, 0.0], spot3Pos));
    addRectLight(mb, materials, lights, spot3Pos, spot3Dir, [0, 1, 0], 0.16, 0.16, 65.0, 0, 6500, 2, 28);

    // Soft studio overhead softbox for clean white table/bezel brilliance
    addRectLight(mb, materials, lights, [0.1, 3.65, 0.75], [0, -0.97, -0.22], [0, 0, -1], 2.8, 1.9, 1.35, 0, 6500, 0);

    normalizeLightWeights(lights);
    // Focus Light Tracer photons strongly on the 3 crisp jewel spotlights!
    lights[0].weight = 0.40;
    lights[1].weight = 0.34;
    lights[2].weight = 0.24;
    lights[3].weight = 0.02;

    return {
      id: 4,
      name: 'Brilliant-Cut Diamond',
      subtitle: '57-Facet Tolkowsky Geometry · Diamond Sellmeier Fire · Spectral Caustics',
      mesh: mb.finish(),
      materials,
      lights,
      spheres: [],
      heroMatId: 3,
      causticTarget: [0.0, 0.58, 0.0, 0.88],
      hazeDensity: 0.0,
      bgRadianceXYZ: [0.002, 0.0022, 0.003],
      exposure: 0.20,
      toneMapMode: 1,
      camera: {
        pos: [0.42, 1.48, 2.68],
        target: [-0.14, 0.48, 0.10],
        fov: 34,
        focalDist: 2.82,
        aperture: 0.022,
      },
      defaults: {
        materialPreset: 'diamond',
        roughness: 0.0,
        dispOrFilm: 1.0,
        lightIntensity: 1.0,
        lightTempK: 5800,
        lightAngle: 0,
      },
    };
  }

  // ---------------- SCENE 5: 131,072+ TRIANGLE PROCEDURAL SCULPTURE ----------------
  function buildScene5(lightAngleOffsetDeg = 0) {
    const mb = new MeshBuilder(140000);
    const materials = [
      matDiffuse(7, [0.34, 0.31, 0.27]),           // 0: Warm museum travertine floor
      matDiffuse(8, [0.09, 0.10, 0.12]),           // 1: Deep gallery slate architectural wall
      matDiffuse(4, [0.045, 0.045, 0.052]),        // 2: Obsidian museum plinth
      matMetal(0, 0.20, [0.95, 0.77, 0.36], true), // 3: Hero Brushed Spectral Gold (98,304 tris, adjustable!)
      matGlass(0, 0.02, 1.0, 0.0),                 // 4: Interlocking Dispersive SF11 Crystal Ribbon (32,768 tris)
      matMetal(3, 0.24, [0.76, 0.78, 0.81]),       // 5: Brushed Platinum plinth collar
    ];
    const lights = [];

    // Museum Gallery Floor & Backdrop
    mb.addQuad([-8, 0, 8], [8, 0, 8], [8, 0, -6], [-8, 0, -6], 0, null, null, null, null, true);
    mb.addQuad([-8, 0, -3.4], [8, 0, -3.4], [8, 6.5, -3.4], [-8, 6.5, -3.4], 1, null, null, null, null, true);

    // Stepped Museum Sculpture Plinth (y in [0, 0.42])
    mb.addCylinder([0.0, 0.18, 0.0], 1.18, 1.12, 0.36, 64, 2);
    mb.addCylinder([0.0, 0.39, 0.0], 1.02, 0.98, 0.06, 64, 5);
    mb.addCylinder([0.0, 0.435, 0.0], 0.94, 0.92, 0.03, 64, 2);

    // Hero Procedural Fluted Trefoil Sculpture (98,304 Gold tris + 32,768 SF11 Crystal tris = 131,072 tris!)
    mb.addFlutedTrefoilSculpture([0.0, 1.54, 0.0], 0.84, 3, 4);

    // Museum Gallery Lighting
    const az = (lightAngleOffsetDeg * Math.PI) / 180;
    const rotXZ = (p) => [p[0] * Math.cos(az) - p[2] * Math.sin(az), p[1], p[0] * Math.sin(az) + p[2] * Math.cos(az)];

    const keyPos = rotXZ([-2.6, 3.2, 2.0]);
    const keyDir = v3Norm(v3Sub([0.0, 1.45, 0.0], keyPos));
    addRectLight(mb, materials, lights, keyPos, keyDir, [0, 1, 0], 2.2, 1.8, 9.8, 1, 4800, 0);

    const rimPos = rotXZ([2.7, 2.6, -1.6]);
    const rimDir = v3Norm(v3Sub([0.0, 1.45, 0.0], rimPos));
    addRectLight(mb, materials, lights, rimPos, rimDir, [0, 1, 0], 1.3, 2.6, 9.2, 1, 7400, 0);

    addRectLight(mb, materials, lights, [0.0, 4.3, 0.4], [0, -1, 0], [0, 0, -1], 1.8, 1.8, 3.2, 0, 6500, 0);

    normalizeLightWeights(lights);
    return {
      id: 5,
      name: 'Aurelia · 131k Procedural Sculpture',
      subtitle: '131,000+ Triangles · Fluted Spectral Gold & Crystal Helix · Custom SAH BVH',
      mesh: mb.finish(),
      materials,
      lights,
      spheres: [],
      heroMatId: 3,
      causticTarget: [0.0, 1.54, 0.0, 1.15],
      hazeDensity: 0.0,
      bgRadianceXYZ: [0.008, 0.009, 0.012],
      exposure: 0.15,
      toneMapMode: 0,
      camera: {
        pos: [0.42, 1.76, 4.05],
        target: [0.0, 1.40, 0.0],
        fov: 38,
        focalDist: 4.08,
        aperture: 0.022,
      },
      defaults: {
        materialPreset: 'gold',
        roughness: 0.20,
        dispOrFilm: 1.0,
        lightIntensity: 1.0,
        lightTempK: 5200,
        lightAngle: 0,
      },
    };
  }

  // ---------------- WHITE FURNACE VERIFICATION SCENE ----------------
  function buildWhiteFurnaceScene(materialSpec) {
    const mb = new MeshBuilder(16);
    const materials = [materialSpec];
    return {
      id: 0,
      name: 'White Furnace',
      mesh: mb.finish(), // empty triangle mesh -> only the test sphere!
      materials,
      lights: [],
      spheres: [{ pos: [0, 0, 0], rad: 1.0, matId: 0, seed: 1.0 }],
      heroMatId: 0,
      causticTarget: [0, 0, 0, 0],
      hazeDensity: 0.0,
      bgRadianceXYZ: [0, 0, 0],
      exposure: 0.0,
      toneMapMode: 2,
      camera: {
        pos: [0, 0, 2.35],
        target: [0, 0, 0],
        fov: 44,
        focalDist: 2.35,
        aperture: 0.0,
      },
    };
  }

  function buildSceneById(id, lightAngleOffsetDeg = 0) {
    switch (id) {
      case 1: return buildScene1();
      case 2: return buildScene2(lightAngleOffsetDeg);
      case 3: return buildScene3();
      case 4: return buildScene4(lightAngleOffsetDeg);
      case 5: return buildScene5(lightAngleOffsetDeg);
      default: return buildScene1();
    }
  }

  global.Scenes = {
    buildSceneById,
    buildWhiteFurnaceScene,
    matDiffuse,
    matMetal,
    matGlass,
    matSoapBubble,
    matOilSlick,
  };
})(window);
