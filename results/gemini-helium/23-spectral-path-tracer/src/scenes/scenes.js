// Scene definitions (1..5): cameras, lighting, materials, optical parameters.

export const SCENES = [
  {
    id: 1,
    key: 'cornell',
    label: '코넬 박스',
    subtitle: 'Cornell Box · Spectral MIS & Caustics',
    camera: {
      pos: [0.0, 1.02, 4.18],
      target: [0.16, 0.88, -0.05],
      fovDeg: 38.0,
      aperture: 0.0,
      focusDist: 4.1,
    },
    defaults: {
      roughness: 0.14,
      materialMode: 0, // 0: Default scene mix, 1: Gold Metal, 2: Dispersive Glass, 3: Thin Film
      lightIntensity: 18.0,
      lightTempK: 5000,
      lightAzimuthDeg: 0,
      filmThicknessNm: 420,
      dispersionScale: 1.0,
      glassType: 0, // BK7 natural crisp crown dispersion in Cornell Box (SF11/Diamond selectable!)
    },
    supportsCaustics: true,
    hasMesh: false,
  },
  {
    id: 2,
    key: 'prism',
    label: '암실의 프리즘',
    subtitle: 'Darkroom Prism · Schott N-SF11 Sellmeier Dispersion',
    camera: {
      pos: [0.22, 1.62, 5.25],
      target: [0.46, 0.68, 0.0],
      fovDeg: 35.0,
      aperture: 0.0,
      focusDist: 5.2,
    },
    defaults: {
      roughness: 0.0,
      materialMode: 0,
      lightIntensity: 26.0,
      lightTempK: 6504,
      lightAzimuthDeg: 0,
      filmThicknessNm: 420,
      dispersionScale: 1.0,
      glassType: 1, // SF11 dense flint glass
    },
    supportsCaustics: true,
    hasMesh: false,
  },
  {
    id: 3,
    key: 'thinfilm',
    label: '비눗방울과 기름막',
    subtitle: 'Thin-Film Interference · Airy Multi-Bounce Optics',
    camera: {
      pos: [0.0, 1.48, 4.35],
      target: [0.16, 0.50, -0.10],
      fovDeg: 40.0,
      aperture: 0.010,
      focusDist: 4.25,
    },
    defaults: {
      roughness: 0.06,
      materialMode: 0,
      lightIntensity: 14.0,
      lightTempK: 6200,
      lightAzimuthDeg: -22,
      filmThicknessNm: 460,
      dispersionScale: 1.0,
      glassType: 0,
    },
    supportsCaustics: false,
    hasMesh: false,
  },
  {
    id: 4,
    key: 'diamond',
    label: '다이아몬드',
    subtitle: '57-Facet Tolkowsky Brilliant Cut · Fire & Caustics',
    camera: {
      pos: [0.0, 1.72, 3.48],
      target: [0.20, 0.34, -0.02],
      fovDeg: 34.0,
      aperture: 0.008,
      focusDist: 3.65,
    },
    defaults: {
      roughness: 0.0,
      materialMode: 0,
      lightIntensity: 22.0,
      lightTempK: 6504,
      lightAzimuthDeg: 18,
      filmThicknessNm: 380,
      dispersionScale: 1.0,
      glassType: 2, // Diamond
    },
    supportsCaustics: true,
    hasMesh: true,
    meshType: 'diamond',
  },
  {
    id: 5,
    key: 'procedural',
    label: '절차 생성 조각',
    subtitle: '131,072-Triangle Fluted Trefoil · Custom SAH BVH',
    camera: {
      pos: [2.25, 1.88, 4.55],
      target: [0.42, 0.72, 0.0],
      fovDeg: 36.0,
      aperture: 0.008,
      focusDist: 4.95,
    },
    defaults: {
      roughness: 0.24,
      materialMode: 1, // Default: brushed antique gold metal (energy-conserving!)
      lightIntensity: 18.0,
      lightTempK: 4800,
      lightAzimuthDeg: 32,
      filmThicknessNm: 450,
      dispersionScale: 1.0,
      glassType: 1,
    },
    supportsCaustics: false,
    hasMesh: true,
    meshType: 'procedural',
  },
];

export function getSceneById(id) {
  const n = parseInt(id, 10);
  return SCENES.find((s) => s.id === n) || SCENES[0];
}
