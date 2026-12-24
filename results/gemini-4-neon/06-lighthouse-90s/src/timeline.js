// Deterministic 90-second cinematic timeline, 10-shot camera choreography,
// musical beat synchronization (80 BPM, 30 bars), lighthouse state, ship state, and lightning budget.
const Timeline = (() => {
  const DURATION = 90.0;
  const BPM = 80.0;
  const BEAT = 60.0 / BPM;     // 0.75s
  const BAR = BEAT * 4.0;      // 3.00s (30 bars exact in 90.0s)

  const BEAM_ORIGIN = [0.0, 37.5, 0.0];

  // 10 narrative shots aligned strictly to 4/4 bar boundaries (multiples of 3.0s)
  const SHOTS = [
    {
      id: 1,
      start: 0.0,
      end: 12.0,
      act: '고립',
      actEn: 'Isolation',
      lensMm: 24,
      title: '폭풍 속 침묵의 곶',
      intent: '와이드 24mm 로우 앵글. 거친 파도 너머 어둡게 잠긴 등대와 바위 곶의 고립감 확립.',
      interior: false,
    },
    {
      id: 2,
      start: 12.0,
      end: 21.0,
      act: '고립',
      actEn: 'Isolation',
      lensMm: 50,
      title: '잠든 탑과 빈 등실',
      intent: '표준 50mm 느린 틸트업. 젖은 석조 기반과 녹슨 철문에서 꺼진 유리 등실까지 수십 년의 정적을 훑음.',
      interior: false,
    },
    {
      id: 3,
      start: 21.0,
      end: 30.0,
      act: '불안',
      actEn: 'Unease',
      lensMm: 85,
      title: '암초 너머 표류하는 선박',
      intent: '망원 85mm 바다 쪽 시선. 거대한 파도 뒤로 번개 속에 잠시 드러나는 먼 배의 위태로운 실루엣.',
      interior: false,
    },
    {
      id: 4,
      start: 30.0,
      end: 39.0,
      act: '결심',
      actEn: 'Resolve',
      lensMm: 35,
      title: '계단을 오르는 작은 불빛',
      intent: '미디엄 35mm 상향 트래킹. 등대 나선 계단의 좁은 창마다 따뜻한 호박빛 랜턴이 층층이 올라감.',
      interior: false,
    },
    {
      id: 5,
      start: 39.0,
      end: 45.0,
      act: '결심',
      actEn: 'Resolve',
      lensMm: 65,
      title: '황동 스위치와 깨어나는 톱니',
      intent: '디테일 65mm 등실 내부 클로즈업. 42.0초 정박에 주 스위치가 닫히며 스파크와 함께 기어가 맞물림.',
      interior: true,
    },
    {
      id: 6,
      start: 45.0,
      end: 51.0,
      act: '점화',
      actEn: 'Ignition',
      lensMm: 28,
      title: '프레넬 렌즈의 점화',
      intent: '로우 28mm 렌즈 코어 클로즈업. 필라멘트가 적열에서 백열로 치솟아 48.0초 정박에 폭발적 점화.',
      interior: true,
    },
    {
      id: 7,
      start: 51.0,
      end: 63.0,
      act: '점화',
      actEn: 'Ignition',
      lensMm: 21,
      title: '안개와 파도를 가르는 빛줄기',
      intent: '울트라와이드 21mm 극적 풀백. 쌍둥이 황금빛 광선이 빗줄기와 안개를 가르고 파도 면을 훑음.',
      interior: false,
    },
    {
      id: 8,
      start: 63.0,
      end: 72.0,
      act: '응답',
      actEn: 'Response',
      lensMm: 75,
      title: '바다 위 선박에 닿은 광선',
      intent: '해수면 75mm 망원. 솟구치는 파도 너머 66.0초에 등대 광선이 배의 선체를 정면으로 비춤.',
      interior: false,
    },
    {
      id: 9,
      start: 72.0,
      end: 81.0,
      act: '응답',
      actEn: 'Response',
      lensMm: 78,
      title: '먼바다의 신호등 응답',
      intent: '망원 78mm 선박 전체 프레이밍. 73.5·75.0·76.5초 음악 박에 맞춰 배의 알디스 신호등이 세 번 빛으로 응답.',
      interior: false,
    },
    {
      id: 10,
      start: 81.0,
      end: 90.0,
      act: '응답',
      actEn: 'Response',
      lensMm: 26,
      title: '두 불빛이 나눈 밤바다',
      intent: '그랜드 와이드 26mm 상승 풀백. 등대의 회전 광선과 안전히 항해하는 배의 불빛이 한 프레임에 담김.',
      interior: false,
    },
  ];

  // Explicit deterministic lightning events (all aligned to musical beats, min spacing >= 4.5s -> strictly <= 1 flash per 1s window!)
  const LIGHTNING_EVENTS = [
    { time:  3.00, duration: 0.36, intensity: 0.85, azimuth: -0.55, elevation: 0.22, boltSeed: 1.13 },
    { time:  9.00, duration: 0.40, intensity: 1.00, azimuth:  0.18, elevation: 0.26, boltSeed: 2.71 },
    { time: 15.00, duration: 0.35, intensity: 0.88, azimuth: -0.25, elevation: 0.34, boltSeed: 3.47 },
    { time: 22.50, duration: 0.42, intensity: 1.00, azimuth:  0.16, elevation: 0.18, boltSeed: 4.89 },
    { time: 27.00, duration: 0.38, intensity: 0.94, azimuth: -0.08, elevation: 0.21, boltSeed: 5.63 },
    { time: 36.00, duration: 0.32, intensity: 0.72, azimuth: -0.40, elevation: 0.30, boltSeed: 6.29 },
    { time: 44.25, duration: 0.28, intensity: 0.60, azimuth:  0.35, elevation: 0.25, boltSeed: 7.51 },
    { time: 57.00, duration: 0.36, intensity: 0.82, azimuth: -0.62, elevation: 0.24, boltSeed: 8.93 },
  ];

  // Ship Aldis signal lamp response pulses (aligned to 80 BPM beats, >= 1.5s apart)
  const SIGNAL_PULSES = [
    { time: 73.50, duration: 0.42, strength: 1.00 }, // Pulse 1 (short crisp dot)
    { time: 75.00, duration: 0.45, strength: 1.00 }, // Pulse 2 (short crisp dot)
    { time: 76.50, duration: 1.05, strength: 1.15 }, // Pulse 3 (long emphatic dash + foghorn)
    { time: 83.25, duration: 0.55, strength: 0.85 }, // Final farewell blink in wide shot
    { time: 86.25, duration: 0.55, strength: 0.75 }, // Gentle answering blink
  ];

  function getShot(t) {
    const tc = Math3D.clamp(t, 0, DURATION);
    for (let i = 0; i < SHOTS.length; i++) {
      if (tc < SHOTS[i].end || i === SHOTS.length - 1) return SHOTS[i];
    }
    return SHOTS[0];
  }

  // Evaluate active lightning flash intensity, sky bolt visibility, and bolt direction at time t
  function evalLightning(t) {
    let totalIntensity = 0;
    let bestBolt = 0;
    let boltAz = 0;
    let boltEl = 0.24;
    let boltSeed = 1.0;

    for (let i = 0; i < LIGHTNING_EVENTS.length; i++) {
      const ev = LIGHTNING_EVENTS[i];
      const dt = t - ev.time;
      if (dt >= -0.02 && dt <= ev.duration) {
        // Single smooth sharp rise & exponential tail (NO rapid multi-strobe sub-oscillations!)
        const rise = Math3D.smoothstep(-0.015, 0.025, dt);
        const decay = Math.exp(-Math.max(0, dt - 0.02) / (ev.duration * 0.28));
        const val = ev.intensity * rise * decay;
        totalIntensity += val;
        if (val > bestBolt) {
          bestBolt = val;
          boltAz = ev.azimuth;
          boltEl = ev.elevation;
          boltSeed = ev.boltSeed;
        }
      }
    }

    const dirX = Math.sin(boltAz) * Math.cos(boltEl);
    const dirY = Math.sin(boltEl);
    const dirZ = Math.cos(boltAz) * Math.cos(boltEl);

    return {
      intensity: Math3D.clamp(totalIntensity, 0, 1.15),
      boltIntensity: Math3D.clamp(bestBolt, 0, 1.0),
      boltDir: [dirX, dirY, dirZ],
      boltSeed,
    };
  }

  // Evaluate lighthouse mechanical, electrical, filament, and beam state purely from t
  function evalLighthouse(t) {
    // 1. Keeper's climbing stair lantern glow (4 narrow windows along tower, y = 15, 19.5, 24, 28.5)
    // Appears on beats in Shot 04: 30.75s, 33.00s, 35.25s, 37.50s, then enters watchroom 39.0s+
    const winTimes = [30.75, 33.00, 35.25, 37.50];
    const stairWindows = winTimes.map((wt) => {
      const dt = t - wt;
      const on = Math3D.smoothstep(-0.45, 0.25, dt);
      const fade = 1.0 - Math3D.smoothstep(1.3, 3.2, dt) * 0.85;
      const flicker = 0.92 + 0.08 * Math.sin(t * 17.0 + wt * 3.1);
      return Math3D.clamp(on * fade * flicker, 0, 1);
    });

    // Interior keeper's warm handheld lantern light in watchroom (Shots 05-06 before full ignition)
    const keeperLamp = Math3D.smoothstep(38.0, 39.5, t) * (1.0 - 0.65 * Math3D.smoothstep(48.0, 50.5, t));

    // 2. Heavy brass master knife-switch throw at t = 42.0s (Shot 05 exact downbeat!)
    const switchProgress = Math3D.smootherstep(41.88, 42.28, t);

    // 3. Electrical switch arc sparks burst right as switch engages (42.0 - 44.5s)
    // Smooth single-surge envelope (no rapid strobing -> keeps rendered flash rate <= 1/s!)
    const sparkEnv = Math3D.smoothstep(41.98, 42.05, t) * Math.exp(-Math.max(0, t - 42.05) / 0.65);
    const sparkPulse = sparkEnv;

    // 4. Clockwork gear angular rotation (pure analytical integral! Zero accumulated state!)
    // Gears engage at t=42.0s and reach steady rotation by t=49.0s
    const gearSpeedMax = 1.65; // rad/s for pinion
    const gearAngle = gearSpeedMax * Math3D.integrateSmoothRamp(t, 42.10, 49.00);

    // 5. Filament temperature & luminous intensity
    // - 42.2..45.0: faint warm readiness glow
    // - 45.0..48.0: dramatic heating with 3 beat-synced surges (45.75, 46.50, 47.25) -> gorgeous amber at t=47.3!
    // - 48.0: EXPLOSIVE IGNITION CLIMAX!
    const preHeat = 0.06 * Math3D.smoothstep(42.2, 44.8, t)
      + 0.34 * Math3D.smoothstep(45.0, 47.85, t);
    const surge1 = 0.08 * Math.exp(-Math.pow((t - 45.75) / 0.16, 2));
    const surge2 = 0.12 * Math.exp(-Math.pow((t - 46.50) / 0.16, 2));
    const surge3 = 0.16 * Math.exp(-Math.pow((t - 47.25) / 0.18, 2));
    const igniteRise = Math3D.smoothstep(47.88, 48.28, t);
    const igniteOvershoot = 0.42 * Math.exp(-Math.max(0, t - 48.05) / 0.95) * Math3D.smoothstep(47.92, 48.08, t);

    const filamentHeat = Math3D.clamp(preHeat + surge1 + surge2 + surge3 + igniteRise * 0.72, 0, 1);
    const beamPower = Math3D.clamp(
      (preHeat * 0.28 + surge1 * 0.3 + surge2 * 0.4 + surge3 * 0.5)
      + igniteRise * 0.92
      + igniteOvershoot,
      0,
      1.45
    );

    // 6. Fresnel lens rotation angle (pure analytical integral!)
    // Calibrated carefully so the twin opposing beams (azimuth & azimuth + PI) sweep across key targets ON THE BEAT:
    // Steady speed = PI / 6.0 rad/s (180 degrees every 6.0s -> twin beams sweep every 6.0s = 2 bars!)
    // At t = 66.0s (Shot 08, Bar 23 downbeat): we want beam azimuth pointing directly toward the ship (~0.16 rad)!
    const omegaBeam = Math.PI / 6.0; // 0.5235987756 rad/s (2 bars per half-revolution)
    const rawIntegral = omegaBeam * Math3D.integrateSmoothRamp(t, 47.5, 52.5);
    const rawAt66 = omegaBeam * Math3D.integrateSmoothRamp(66.0, 47.5, 52.5);
    const targetAzAt66 = 0.155; // Azimuth toward distant ship at t=66.0s
    const beamAzimuth = rawIntegral - rawAt66 + targetAzAt66;
    // Notice what this automatically aligns!
    // - t = 54.0s (Shot 07): azimuth = targetAzAt66 - 2*PI = 0.155 -> sweeps DIRECTLY across Shot 07 wide camera!
    // - t = 60.0s (Shot 07): azimuth = 0.155 - PI -> opposite twin beam sweeps across cliffs & wide foreground!
    // - t = 66.0s (Shot 08): azimuth = 0.155 -> primary beam strikes the distant ship square on the downbeat!
    // - t = 72.0s (Shot 08/09 cut): opposite beam sweeps across the ship!
    // - t = 78.0s (Shot 09): beam passes across ship again after its Aldis signal response!
    // - t = 84.0s (Shot 10): sweeping gracefully across wide vista!

    // Slight downward pitch so the beam cone naturally grazes ocean crests out to ~260m
    const beamPitch = -0.115;
    const cosP = Math.cos(beamPitch);
    const beamDir = [
      Math.sin(beamAzimuth) * cosP,
      Math.sin(beamPitch),
      Math.cos(beamAzimuth) * cosP,
    ];

    return {
      stairWindows,
      keeperLamp,
      switchProgress,
      sparkPulse,
      gearAngle,
      filamentHeat,
      beamPower,
      beamAzimuth,
      beamDir,
    };
  }

  // Evaluate distant ship position, wave-coupled pitch/roll/heave, and answering Aldis signal lamp
  function evalShip(t) {
    // Ship begins dangerously drifting inward toward reefs (x ~ 16..24, z ~ 155),
    // then after being illuminated (t >= 66s) and signaling (t >= 73.5s), alters course safely seaward (+X, +Z)!
    const courseChange = Math3D.smootherstep(68.0, 89.5, t);
    const x = Math3D.lerp(15.0, 26.5, Math3D.smoothstep(0.0, 68.0, t)) + courseChange * 38.0;
    const z = Math3D.lerp(178.0, 152.0, Math3D.smoothstep(0.0, 68.0, t)) + courseChange * 22.0;

    // Heading yaw: initially broadside-ish drifting toward cliffs, then turning cleanly starboard seaward
    const yaw = Math3D.lerp(1.28, 0.72, courseChange);

    // Sample ocean at 4 hull points for realistic wave-coupled buoyancy (pure function of t!)
    const halfL = 16.0;
    const halfW = 3.6;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const hBow   = OceanModel.sampleHeight(x + sy * halfL, z + cy * halfL, t);
    const hStern = OceanModel.sampleHeight(x - sy * halfL, z - cy * halfL, t);
    const hPort  = OceanModel.sampleHeight(x - cy * halfW, z + sy * halfW, t);
    const hStbd  = OceanModel.sampleHeight(x + cy * halfW, z - sy * halfW, t);

    const heave = (hBow + hStern + hPort + hStbd) * 0.25 - 0.25;
    const pitch = Math.atan2(hBow - hStern, halfL * 2.0) * 0.85;
    const roll  = Math.atan2(hStbd - hPort, halfW * 2.0) * 0.65;

    // Answering Aldis signal lamp pulses
    let signalPower = 0;
    for (let i = 0; i < SIGNAL_PULSES.length; i++) {
      const p = SIGNAL_PULSES[i];
      const dt = t - p.time;
      if (dt >= -0.04 && dt <= p.duration + 0.14) {
        const up = Math3D.smoothstep(-0.03, 0.05, dt);
        const dn = 1.0 - Math3D.smoothstep(p.duration - 0.06, p.duration + 0.12, dt);
        signalPower = Math.max(signalPower, p.strength * up * dn);
      }
    }

    // Bridge warm cabin illumination turns on after first answering signal
    const cabinGlow = 0.08 + 0.92 * Math3D.smoothstep(74.8, 77.2, t);

    // World position of the bridge-wing Aldis signal lamp (mounted on +X starboard bridge wing facing lighthouse!)
    // Local (+3.55, 9.55, -2.40) transformed by ship yaw (note mat4TRS Y-rot: wx = lx*cy + lz*sy, wz = -lx*sy + lz*cy)
    const lampLocalX = 3.55;
    const lampLocalY = 9.55;
    const lampLocalZ = -2.40;
    const lampPos = [
      x + lampLocalX * cy + lampLocalZ * sy,
      heave + lampLocalY,
      z - lampLocalX * sy + lampLocalZ * cy,
    ];

    return {
      pos: [x, heave, z],
      yaw,
      pitch,
      roll,
      signalPower,
      cabinGlow,
      lampPos,
    };
  }

  // Evaluate deterministic camera (eye, target, roll, fovY, lensMm, exposure, fade) for any t in [0, 90]
  function evalCamera(t, shipState, lhState) {
    const tc = Math3D.clamp(t, 0, DURATION);
    const shot = getShot(tc);
    const u = Math3D.clamp((tc - shot.start) / Math.max(1e-6, shot.end - shot.start), 0, 1);
    const s = Math3D.smootherstep(0, 1, u);

    let eye = [0, 10, 60];
    let target = [0, 24, 0];
    let roll = 0;
    let lensMm = shot.lensMm;
    let exposure = 1.05;
    let rainOnLens = 0.45;

    // Deterministic gentle storm camera breath / sea-motion sway
    const microX = Math3D.fbm1D(tc * 0.65 + 1.3);
    const microY = Math3D.fbm1D(tc * 0.58 + 7.9);

    switch (shot.id) {
      case 1: {
        // 0-12s: Wide 24mm low establishing shot across churning swells toward dark silhouette of lighthouse (right-third)
        const startEye = [-54.0, 8.2, 86.0];
        const endEye   = [-41.0, 9.6, 68.0];
        eye = Math3D.lerp3(startEye, endEye, s);
        const waveY = OceanModel.sampleHeight(eye[0], eye[2], tc);
        eye[1] = Math.max(eye[1], waveY + 4.2) + microY * 0.35;
        target = Math3D.lerp3([-6.0, 23.5, 0.0], [-4.5, 25.5, 0.0], s);
        roll = Math.sin(tc * 0.42) * 0.016;
        exposure = 1.12;
        rainOnLens = 0.55;
        break;
      }
      case 2: {
        // 12-21s: Standard 50mm architectural slow tilt-up from wet cliff/door to silent dead lantern glass
        eye = Math3D.lerp3([19.0, 13.8, 30.0], [17.5, 16.5, 28.5], s);
        target = Math3D.lerp3([0.0, 14.5, 0.0], [0.0, 36.2, 0.0], s);
        eye[0] += microX * 0.08;
        eye[1] += microY * 0.08;
        roll = -0.008;
        exposure = 1.10;
        rainOnLens = 0.35;
        break;
      }
      case 3: {
        // 21-30s: Telephoto 85mm looking OUTWARD past reef rocks toward the distant struggling ship in stormy swells
        eye = Math3D.lerp3([-10.5, 12.6, 26.0], [-8.0, 12.2, 29.0], s);
        eye[0] += microX * 0.22;
        eye[1] += microY * 0.20;
        target = [
          Math3D.lerp(shipState.pos[0] - 5.0, shipState.pos[0], s),
          Math3D.lerp(3.5, 5.0, s),
          shipState.pos[2],
        ];
        roll = Math.sin(tc * 0.72 + 1.0) * 0.022;
        exposure = 1.18;
        rainOnLens = 0.50;
        break;
      }
      case 4: {
        // 30-39s: Medium 35mm ascending exterior track following the warm amber lantern climbing the spiral-stair windows!
        eye = Math3D.lerp3([13.0, 15.2, 19.5], [10.5, 29.5, 17.2], s);
        target = Math3D.lerp3([0.6, 15.6, 0.9], [0.2, 31.0, 0.4], s);
        eye[0] += microX * 0.07;
        eye[1] += microY * 0.07;
        roll = 0.006;
        exposure = 1.12;
        rainOnLens = 0.30;
        break;
      }
      case 5: {
        // 39-45s: Unobstructed 65mm interior macro framing interlocking brass gears (lower-left)
        // AND the master brass knife-switch control panel (right-center) with dark storm glass behind!
        const jolt = Math.exp(-Math.pow((tc - 42.10) / 0.14, 2)) * 0.026;
        eye = Math3D.lerp3([0.16, 35.28, 1.88], [0.34, 35.22, 1.56], s);
        eye[0] += microX * 0.010 + Math.sin(tc * 34.0) * jolt;
        eye[1] += microY * 0.010 + Math.cos(tc * 29.0) * jolt;
        target = Math3D.lerp3([0.52, 34.96, 0.46], [0.68, 34.98, 0.50], s);
        roll = -0.016 + jolt * 0.35;
        exposure = 1.08;
        rainOnLens = 0.0;
        break;
      }
      case 6: {
        // 45-51s: Dramatic 28mm low interior close-up looking into the catadioptric Fresnel crystal core!
        const igniteShake = Math.exp(-Math.max(0, tc - 48.0) / 0.70) * Math3D.smoothstep(47.92, 48.02, tc) * 0.05;
        eye = Math3D.lerp3([-1.82, 36.50, 1.08], [-1.88, 36.78, 1.24], s);
        eye[0] += microX * 0.016 + Math.sin(tc * 32.0) * igniteShake;
        eye[1] += microY * 0.016 + Math.cos(tc * 27.0) * igniteShake;
        target = [0.0, Math3D.lerp(37.45, 37.56, s), 0.0];
        roll = Math3D.lerp(-0.03, 0.015, s);
        exposure = Math3D.lerp(1.04, 0.72, Math3D.smoothstep(47.6, 48.6, tc));
        rainOnLens = 0.0;
        break;
      }
      case 7: {
        // 51-63s: Heroic Ultra-Wide 21mm pull-back over stormy ocean as twin golden beams slice fog & sweep waves!
        eye = Math3D.lerp3([26.0, 23.0, 58.0], [56.0, 32.0, 96.0], s);
        eye[0] += microX * 0.22;
        eye[1] += microY * 0.22;
        target = Math3D.lerp3([-2.0, 28.0, 0.0], [-4.0, 22.0, 6.0], s);
        roll = Math.sin(tc * 0.35) * 0.012;
        exposure = 0.98;
        rainOnLens = 0.35;
        break;
      }
      case 8: {
        // 63-72s: Low Sea-Level 75mm Telephoto from flanking swell looking diagonally across rolling dark waves
        // so the golden lighthouse beam slices cleanly from upper-left straight onto the pitching ship!
        lensMm = 75;
        eye = Math3D.lerp3([-42.0, 8.8, 86.0], [-34.0, 9.4, 92.0], s);
        const wH = OceanModel.sampleHeight(eye[0], eye[2], tc);
        eye[1] = Math.max(eye[1], wH + 4.4) + Math.sin(tc * 1.05) * 0.28;
        target = [
          shipState.pos[0],
          shipState.pos[1] + 5.8,
          shipState.pos[2],
        ];
        roll = Math.sin(tc * 0.78) * 0.020;
        exposure = 1.06;
        rainOnLens = 0.34;
        break;
      }
      case 9: {
        // 72-81s: Telephoto 78mm framing the ENTIRE pitching ship silhouette + dark rolling waves
        // as its visible starboard bridge-wing Aldis signal lamp flashes back toward the lighthouse!
        lensMm = 78;
        eye = Math3D.lerp3([-20.0, 10.6, 80.0], [-14.0, 11.4, 86.0], s);
        const wH = OceanModel.sampleHeight(eye[0], eye[2], tc);
        eye[1] = Math.max(eye[1], wH + 4.5) + Math.sin(tc * 0.85 + 0.5) * 0.22;
        target = [
          shipState.pos[0],
          shipState.pos[1] + 6.5,
          shipState.pos[2],
        ];
        roll = Math.sin(tc * 0.60) * 0.014;
        exposure = 1.04;
        rainOnLens = 0.22;
        break;
      }
      case 10:
      default: {
        // 81-90s: Grand Wide 26mm high coastal vista looking SE past the blazing lighthouse (left-third)
        // across the dark sea toward the ship gliding safely on the right horizon!
        eye = Math3D.lerp3([-42.0, 34.0, -48.0], [-56.0, 44.0, -64.0], s);
        eye[0] += microX * 0.14;
        eye[1] += microY * 0.14;
        target = Math3D.lerp3([19.0, 17.5, 48.0], [22.0, 16.0, 56.0], s);
        roll = 0.0;
        exposure = 1.00;
        rainOnLens = 0.15 * (1.0 - s * 0.65);
        break;
      }
    }

    // Gentle fade-in at start (0..1.5s) and graceful fade-out at end (88.2..90.0s)
    const fadeIn = Math3D.smoothstep(0.0, 1.5, tc);
    const fadeOut = 1.0 - Math3D.smoothstep(88.2, 90.0, tc);
    const fade = fadeIn * fadeOut;

    return {
      shot,
      eye,
      target,
      roll,
      lensMm,
      fovY: Math3D.lensToFovY(lensMm),
      exposure,
      fade,
      rainOnLens,
    };
  }

  // Evaluate complete frame state purely from timestamp t
  function evaluate(t) {
    const tc = Math3D.clamp(t, 0, DURATION);
    const lightning = evalLightning(tc);
    const lighthouse = evalLighthouse(tc);
    const ship = evalShip(tc);
    const camera = evalCamera(tc, ship, lighthouse);
    const storm = OceanModel.evalStormScale(tc);
    // Rain intensity: heavy torrential storm 0..72, easing gently in closing vista
    const rainIntensity = Math3D.lerp(1.0, 0.45, Math3D.smoothstep(74.0, 89.0, tc));
    // Fog density: moody atmospheric storm mist while keeping distant ship & horizon dark and crisp
    const fogDensity = Math3D.lerp(0.0040, 0.0026, Math3D.smoothstep(70.0, 89.0, tc));

    return {
      t: tc,
      beat: tc / BEAT,
      bar: tc / BAR,
      storm,
      rainIntensity,
      fogDensity,
      lightning,
      lighthouse,
      ship,
      camera,
    };
  }

  return {
    DURATION,
    BPM,
    BEAT,
    BAR,
    BEAM_ORIGIN,
    SHOTS,
    LIGHTNING_EVENTS,
    SIGNAL_PULSES,
    getShot,
    evalLightning,
    evalLighthouse,
    evalShip,
    evalCamera,
    evaluate,
  };
})();
