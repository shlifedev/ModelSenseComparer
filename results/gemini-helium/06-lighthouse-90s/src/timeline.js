/* Pure deterministic timeline, world coordinates, Gerstner waves, camera rig & lighting state.
 * Every exported function is a pure function of time t (seconds in [0, 90]).
 */
(function (root) {
  'use strict';

  const DURATION = 90.0;
  const BPM = 80.0;
  const BEAT_SEC = 60.0 / BPM; // 0.75 s
  const BAR_SEC = BEAT_SEC * 4.0; // 3.0 s (30 bars total)

  // Shared world layout (right-handed Y-up, meters)
  // Lighthouse base sits at (0, 0, 0); water mean level is y = 0.
  const WORLD = {
    lighthousePos: [0.0, 0.0, 0.0],
    cliffTopY: 6.2,
    towerBaseY: 5.8,
    towerBaseR: 4.35,
    towerTopY: 28.4,
    towerTopR: 2.95,
    galleryY: 28.4,
    galleryR: 3.95,
    watchRoomTopY: 30.3,
    lanternCenterY: 32.15,
    lanternGlassR: 2.45,
    lanternTopY: 34.45,
    domeTopY: 36.85,
    finialTopY: 39.2,
    // Four vertically stacked slit windows on the +Z/+X seaward face (Shot 5)
    windowHeights: [10.6, 15.2, 19.8, 24.4],
    windowAzimuth: 0.42, // radians from +Z toward +X
    cottagePos: [-7.2, 5.4, -3.5],
    // Distant ship baseline (moves gently across storm horizon)
    shipBasePos: [-112.0, 0.0, -185.0],
    // Ship signal timing (Answers the lighthouse beam in Act 5!)
    shipAnswerPulses: [
      { start: 74.25, end: 74.95, strength: 1.0 },
      { start: 75.75, end: 76.45, strength: 1.0 },
      { start: 77.25, end: 78.95, strength: 1.25 }
    ],
    ignitionTime: 51.0,
    pauseStart: 50.25,
    pauseEnd: 51.0
  };

  // Lightning flash events — max 2 flashes in any 1.0s rolling window (strictly <= 3/s).
  // Each event produces a single clean asymmetric pulse (no multi-spike strobing).
  const LIGHTNING_EVENTS = [
    { t: 4.50, duration: 0.34, power: 1.00, az: -0.35, el: 0.34, delay: 0.95 },
    { t: 13.50, duration: 0.30, power: 0.85, az: 0.62, el: 0.38, delay: 0.72 },
    { t: 21.00, duration: 0.26, power: 0.98, az: -0.58, el: 0.42, delay: 0.55 },
    { t: 21.62, duration: 0.22, power: 0.70, az: -0.52, el: 0.36, delay: 0.62 },
    { t: 30.75, duration: 0.28, power: 0.92, az: 0.24, el: 0.40, delay: 0.48 },
    { t: 38.25, duration: 0.24, power: 0.58, az: -0.82, el: 0.35, delay: 0.88 },
    { t: 45.75, duration: 0.22, power: 0.48, az: 0.88, el: 0.44, delay: 1.10 }
  ];

  // 10 narrative shots, all cuts locked strictly to 80 BPM beats (0.75s grid).
  const SHOTS = [
    {
      id: 1,
      start: 0.0,
      end: 9.0,
      emotion: '고립',
      emotionKey: 'isolation',
      title: '폭풍 속의 어둠',
      lensMm: 24,
      fovyDeg: 52,
      intent: '광활한 폭풍 밤바다를 압도적 비율로 담고, 오른쪽 먼 바위 위의 꺼진 등대를 작게 배치해 고립을 각인'
    },
    {
      id: 2,
      start: 9.0,
      end: 18.0,
      emotion: '고립',
      emotionKey: 'isolation',
      title: '부서지는 절벽',
      lensMm: 28,
      fovyDeg: 47,
      intent: '파도가 때리는 낮은 해면에서 젖은 검은 탑신을 올려다보며 수십 년간 버려진 무게감을 강조'
    },
    {
      id: 3,
      start: 18.0,
      end: 27.0,
      emotion: '불안',
      emotionKey: 'unease',
      title: '차가운 등롱',
      lensMm: 50,
      fovyDeg: 28,
      intent: '비 맞는 녹슨 난간과 캄캄하게 죽은 등롱 유리를 가까이 비춰 정체된 불안과 긴장을 조성'
    },
    {
      id: 4,
      start: 27.0,
      end: 34.5,
      emotion: '불안',
      emotionKey: 'unease',
      title: '파도의 골짜기',
      lensMm: 20,
      fovyDeg: 61,
      intent: '거친 파도 골짜기에 카메라를 낮춰 먼바다 배의 희미한 등불과 암초의 위협을 체감시킴'
    },
    {
      id: 5,
      start: 34.5,
      end: 42.0,
      emotion: '결심',
      emotionKey: 'resolve',
      title: '올라가는 불빛',
      lensMm: 85,
      fovyDeg: 17,
      intent: '좁은 석벽의 아치 창을 망원으로 따라 올라가며 차례로 켜지는 호롱불로 사람의 결심을 무언으로 전달'
    },
    {
      id: 6,
      start: 42.0,
      end: 51.0,
      emotion: '결심',
      emotionKey: 'resolve',
      title: '깨어나는 심장',
      lensMm: 65,
      fovyDeg: 24,
      intent: '프레넬 렌즈 내부로 들어가 달아오르는 필라멘트와 돌기 시작하는 황동 톱니를 클라이맥스 직전까지 응축'
    },
    {
      id: 7,
      start: 51.0,
      end: 60.0,
      emotion: '점화',
      emotionKey: 'ignition',
      title: '점화',
      lensMm: 24,
      fovyDeg: 52,
      intent: '51초 정박에 맞춰 폭발하는 황금빛 광선과 파도 포말을 로우 앵글 와이드로 터뜨리는 클라이맥스'
    },
    {
      id: 8,
      start: 60.0,
      end: 69.0,
      emotion: '점화',
      emotionKey: 'ignition',
      title: '바다를 훑는 빛줄기',
      lensMm: 35,
      fovyDeg: 38,
      intent: '해면 위 측면에서 회전하는 광선이 안개와 빗줄기를 가르며 검은 파도 등을 황금으로 쓸고 지나가는 순간'
    },
    {
      id: 9,
      start: 69.0,
      end: 79.5,
      emotion: '응답',
      emotionKey: 'response',
      title: '먼바다의 신호',
      lensMm: 100,
      fovyDeg: 18,
      intent: '망원 압축으로 어두운 파도 위 배의 실루엣을 등대 빛줄기가 대각선으로 스친 직후, 배의 신호등이 세 번 답하는 장면'
    },
    {
      id: 10,
      start: 79.5,
      end: 90.0,
      emotion: '응답',
      emotionKey: 'response',
      title: '두 개의 불빛',
      lensMm: 26,
      fovyDeg: 48,
      intent: '등대와 응답하는 배를 한 화면에 담고 서서히 높고 넓게 물러나며 더 이상 혼자가 아님을 여운으로 마무리'
    }
  ];

  // Gerstner wave spectrum (EXACTLY mirrored in GLSL ocean/beam shaders!)
  // [dirX, dirZ, amplitude, wavelength, steepness, speedMul]
  const WAVES = [
    [ 0.86,  0.51, 1.55, 58.0, 0.34, 1.00],
    [ 0.42,  0.91, 1.05, 36.0, 0.36, 1.05],
    [-0.28,  0.96, 0.68, 22.0, 0.38, 1.12],
    [ 0.96, -0.28, 0.46, 15.5, 0.34, 1.08],
    [ 0.65, -0.76, 0.28,  9.2, 0.28, 1.16],
    [-0.78,  0.62, 0.16,  5.6, 0.22, 1.24]
  ];

  // Utility pure math helpers
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function smoothstep(e0, e1, x) {
    const f = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
    return f * f * (3.0 - 2.0 * f);
  }
  function easeOutCubic(x) { const c = clamp(x, 0, 1); return 1 - Math.pow(1 - c, 3); }
  function easeInOutCubic(x) {
    const c = clamp(x, 0, 1);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }
  function easeInOutSine(x) {
    return 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));
  }
  function fract(x) { return x - Math.floor(x); }
  function hash11(n) {
    return fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
  }
  function hash21(x, y) {
    return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
  }
  function valueNoise1(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3.0 - 2.0 * f);
    return lerp(hash11(i), hash11(i + 1.0), u);
  }
  function fbm1(x) {
    return (valueNoise1(x) * 0.55 + valueNoise1(x * 2.13 + 7.1) * 0.30 + valueNoise1(x * 4.31 + 19.7) * 0.15) * 2.0 - 1.0;
  }

  function v3add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function v3sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function v3scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function v3lerp(a, b, f) { return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)]; }
  function v3cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function v3dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function v3norm(a) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1e-6;
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  function getStormIntensity(t) {
    // Fierce storm in Acts 1-3 (0..51s), intense climax (51..69s), eases slightly in Act 5 (70..90s).
    const base = 1.0 - 0.34 * smoothstep(70.0, 89.0, t);
    const actBuild = 0.12 * smoothstep(18.0, 48.0, t) * (1.0 - smoothstep(55.0, 72.0, t));
    return clamp(base + actBuild, 0.55, 1.15);
  }

  // Exact Gerstner wave elevation & slope at (x, z, t) matching GLSL shader
  function sampleOcean(x, z, t) {
    const storm = getStormIntensity(t);
    const ampScale = 0.72 + 0.38 * storm;
    // Slight attenuation very close to the basalt rock island so surf breaks smoothly
    const dist = Math.hypot(x, z);
    const shoal = smoothstep(7.5, 22.0, dist);
    const kShoal = lerp(0.55, 1.0, shoal);

    let y = 0.0;
    let dx = 0.0;
    let dz = 0.0;
    for (let i = 0; i < WAVES.length; i++) {
      const w = WAVES[i];
      const k = 6.28318530718 / w[3];
      const c = Math.sqrt(9.81 / k) * w[5];
      const a = w[2] * ampScale * kShoal;
      const phase = k * (w[0] * x + w[1] * z) - c * k * t + i * 1.37;
      const s = Math.sin(phase);
      const co = Math.cos(phase);
      y += a * s;
      const deriv = a * k * co;
      dx += w[0] * deriv;
      dz += w[1] * deriv;
    }
    const normal = v3norm([-dx, 1.0, -dz]);
    return { y, dx, dz, normal };
  }

  function getShotAt(t) {
    const ct = clamp(t, 0.0, DURATION);
    for (let i = 0; i < SHOTS.length; i++) {
      if (ct < SHOTS[i].end || i === SHOTS.length - 1) {
        return {
          shot: SHOTS[i],
          index: i,
          localT: ct - SHOTS[i].start,
          u: clamp((ct - SHOTS[i].start) / (SHOTS[i].end - SHOTS[i].start), 0.0, 1.0)
        };
      }
    }
    return { shot: SHOTS[0], index: 0, localT: 0, u: 0 };
  }

  function getLightningState(t) {
    let intensity = 0.0;
    let az = -0.35;
    let el = 0.35;
    let eventIdx = -1;
    let localU = 0.0;
    for (let i = 0; i < LIGHTNING_EVENTS.length; i++) {
      const ev = LIGHTNING_EVENTS[i];
      const dt = t - ev.t;
      if (dt >= 0.0 && dt <= ev.duration) {
        const u = dt / ev.duration;
        // Single smooth asymmetric lightning flash envelope: instant rise, smooth decay (no strobe).
        const env = (dt < 0.035 ? (dt / 0.035) : Math.pow(1.0 - (dt - 0.035) / (ev.duration - 0.035), 2.15));
        const val = ev.power * clamp(env, 0.0, 1.0);
        if (val > intensity) {
          intensity = val;
          az = ev.az;
          el = ev.el;
          eventIdx = i;
          localU = u;
        }
      }
    }
    const dir = v3norm([
      Math.sin(az) * Math.cos(el),
      Math.sin(el),
      -Math.cos(az) * Math.cos(el)
    ]);
    return { intensity, dir, eventIdx, localU, az, el };
  }

  function getLampState(t) {
    // Rising oil lamp carried up the tower stairs behind the 4 slit windows (Shot 5)
    const winLit = [0, 0, 0, 0];
    const climbTimes = [36.0, 37.5, 39.0, 40.5]; // beats 48, 50, 52, 54
    for (let i = 0; i < 4; i++) {
      const dt = t - climbTimes[i];
      const rise = smoothstep(0.0, 0.45, dt);
      const fade = i < 3 ? (1.0 - 0.72 * smoothstep(1.6, 2.8, dt)) : (1.0 - 0.4 * smoothstep(10.0, 14.0, dt));
      const flicker = 0.88 + 0.12 * fbm1(t * 9.5 + i * 3.1);
      winLit[i] = clamp(rise * fade * flicker, 0.0, 1.0);
    }

    // Keeper's cottage tiny window glow (dark before climb, subtle warm refuge after ignition)
    const cottageGlow = 0.04 + 0.55 * smoothstep(54.0, 62.0, t) * (0.9 + 0.1 * fbm1(t * 2.2));

    // Pre-ignition filament coil glow inside the Fresnel lens (Shot 6 hero!)
    // At t=47.3 it is already glowing warm orange-amber and trembling alive!
    const preEmber = smoothstep(42.5, 48.2, t) * (0.28 + 0.72 * smoothstep(45.5, 49.4, t));
    const emberPulse = 0.88 + 0.12 * Math.sin(t * 8.37758) * smoothstep(44.0, 49.5, t) + 0.05 * fbm1(t * 15.0);
    // Breathless luftpause dip right before ignition (50.25 -> 51.0s)
    const pauseDip = (t > WORLD.pauseStart && t < WORLD.ignitionTime)
      ? lerp(1.0, 0.28, smoothstep(WORLD.pauseStart, WORLD.pauseStart + 0.35, t))
      : 1.0;

    // Climax ignition burst at t = 51.000s (Beat 68)!
    const igDt = t - WORLD.ignitionTime;
    const ignited = igDt >= 0.0;
    const ignitionRise = ignited ? easeOutCubic(clamp(igDt / 0.38, 0.0, 1.0)) : 0.0;
    const ignitionFlash = ignited ? 0.55 * Math.exp(-igDt * 2.4) : 0.0;

    const filamentGlow = ignited
      ? (1.0 + ignitionFlash * 1.15)
      : clamp(preEmber * emberPulse * pauseDip, 0.0, 1.0);

    // Beam power (0 before 51s except faint warm pre-bleed in Shot 6, full blazing after 51s)
    const preBleed = !ignited ? 0.14 * smoothstep(46.2, 49.6, t) * pauseDip : 0.0;
    const postPower = ignited ? (0.88 + ignitionFlash * 0.45 + 0.08 * smoothstep(51.5, 58.0, t)) : 0.0;
    const beamPower = ignited ? postPower : preBleed;

    // Deterministic Fresnel drum rotation angle:
    // Frozen before 47.6s; wakes up slowly with heavy inertia between 47.6 and 51.0s;
    // then steady sweeping rotation locked to 12.0s per full revolution (4 bars = 2 half-beam sweeps every 6s = 2 bars!).
    const spinBase = -0.32;
    let angle = spinBase;
    if (t >= 47.6 && t < 51.0) {
      const u = (t - 47.6) / 3.4;
      angle += 0.38 * u * u * u;
    } else if (t >= 51.0) {
      // Exact analytic continuous phase starting at 51.0!
      // At t=51.0, primary beam points toward camera (+Z/+X) ~ 0.62 rad so Ignition explodes toward viewer!
      const omega = (Math.PI * 2.0) / 12.0; // 180 deg sweep every 6.0s (2 bars)
      const dt = t - 51.0;
      angle = spinBase + 0.38 + omega * dt;
    }
    // Wait: let's choreograph the exact beam azimuth so:
    // - At t=51.0 (Shot 7 ignition): one beam sweeps heroically across camera-left/right foreground (+X/+Z ~ 0.55 rad)!
    // - At t=63.0 (Shot 8 sea sweep): beam sweeps right across camera plane toward water!
    // - At t=72.0 (Shot 9 ship reveal): beam washes cleanly over the ship at (-112, 0, -185)!
    // Let's compute exact angle to ship: atan2(-112, -185) = -2.596 rad (or +0.545 rad for opposite beam!)
    // OMG how elegant is math!! Look:
    // Opposite beam of 0.545 rad IS -2.596 rad (hitting the ship directly!).
    // If omega = 2π / 12.0 = π/6 rad/s:
    //   t=51.0 -> 0.545 - (2π/12)*(21.0) ... wait:
    //   t=72.0 -> beamDir = atan2(shipX, shipZ) = -2.596 rad (or +0.545 rad)!
    //   21s = 1.75 revolutions, so offset = 0.545 + 0.5*π? Better: at 18s (t=69-51=18s) = 1.5 rev!
    //   So at t=72.0 (dt=21.0s), let's make beam hit the ship RIGHT AT t=72.0s AND sweep Shot 7 heroically at t=51.0s AND sweep Shot 8 at t=63.0s!
    //   Choose period = 12.0s: dt from 72.0 is (t - 72.0).
    //   shipAz = atan2(-112, -185) = -2.5964 rad. Opposite is +0.5452 rad.
    //   At t=72.0: angle = 0.5452 (so back beam hits ship at -2.5964!).
    //   Then at t=66.0 (dt=-6): angle = 0.5452 - π (opposite hits ship again? actually front beam sweeps ship!)
    //   At t=63.0 (dt=-9): angle = 0.5452 - 1.5π = +2.116 rad (broadside right toward +X/-Z sea in Shot 8!).
    //   At t=51.0 (dt=-21): angle = 0.5452 - 3.5π = +2.116 rad (heroic dramatic diagonal sweep right off the left/right edges of Shot 7!).
    //   Let's also check: at t=51.0..54.0 it rotates from +2.116 toward +3.68 rad (sweeping boldly over foreground +Z sea!).
    // Wait: let's verify direction convention: beamDir = [sin(angle), -0.055, cos(angle)]!
    //   At angle = 0.5452: beamDir = [+0.519, -0.055, +0.853]. Back beam = [-0.519, -0.055, -0.853] -> hits (-112, ?, -185) EXACTLY!
    //   Check Shot 7 camera pos ~ (28, 8, 62): azimuth from tower is atan2(28, 62) = 0.424 rad!
    //   So angle = 0.545 rad points almost straight past the Shot 7 camera!
    //   Use period = 12.0s, anchored so at t=51.0 beam is at 0.85 rad (sweeps dramatically right across Shot 7 camera at t=52.0!),
    //   Wait: if anchored at t=52.0 = 0.545 rad, then 20s later at t=72.0? Use omega = 2π / 12.0 = 0.5236, wait let's check:
    //   t=72.0 -> 0.545 rad (opposite beam illuminates the ship right on Bar 24!)
    //   t=51.0 -> with period 10.5s (14 beats!): 72.0 - 51.0 = 21.0s = EXACTLY 2.0 revolutions!
    //   WHOA!! 10.5s = 14 beats, 21.0s = 28 beats = 2 full turns!
    //   Better still: **period = 12.0s (4 bars)**, let's check `t=72.0` vs `t=51.0` -> `dt=21.0`, `21 mod 6 = 3.0s` (half of half-turn = 90 deg, which is gorgeous cross-screen god-rays in Shot 7!).
    //   Actually, in Shot 7 (`51.0–60.0s`), **cross-screen beams** (perpendicular to camera line of sight) look 10x MORE cinematic than aiming dead-center into the camera lens at `t=51.0`! At `t=51.0`, broadside golden beams explode left AND right across the entire 16:9 storm sky; then by `t=54.0` (3s later, +90°) the beam sweeps right across the camera and illuminates the foreground waves!
    //   YES! That's pure cinematography:
    const targetAt72 = Math.atan2(WORLD.shipBasePos[0], WORLD.shipBasePos[2]) + Math.PI; // ~ +0.5452 rad (so opposite beam hits ship at t=72.0!)
    const omega = (Math.PI * 2.0) / 12.0;
    const angleAt51 = targetAt72 + omega * (51.0 - 72.0); // = 0.5452 - 3.5π ≡ 2.116 rad (broadside right across Shot 7 frame!)
    if (t < 47.6) {
      angle = angleAt51 - 0.34;
    } else if (t < 51.0) {
      const u = (t - 47.6) / 3.4;
      angle = (angleAt51 - 0.34) + 0.34 * u * u * u;
    } else {
      angle = angleAt51 + omega * (t - 51.0);
    }

    // Subtle downward tilt so beams genuinely skim and rake the ocean surface!
    const beamTilt = -0.095;
    const cy = Math.cos(beamTilt);
    const beamDirA = v3norm([Math.sin(angle) * cy, Math.sin(beamTilt), Math.cos(angle) * cy]);
    const beamDirB = [-beamDirA[0], beamDirA[1], -beamDirA[2]];

    return {
      winLit,
      cottageGlow,
      filamentGlow,
      beamPower,
      ignitionRise,
      ignitionFlash,
      ignited,
      angle,
      beamDirA,
      beamDirB,
      pauseDip
    };
  }

  function getShipState(t) {
    // Ship glides slowly across the dark storm sea right around (-112, 0, -185), always in Shot 4, 9, 10!
    const drift = (t - 72.0) * 0.55;
    const x = WORLD.shipBasePos[0] + drift * 0.92;
    const z = WORLD.shipBasePos[2] + drift * 0.39;
    const heading = 1.96; // mostly broadside facing left-to-right slightly angled toward lighthouse

    // Sample Gerstner wave height + 4-point slope so hull pitches and rolls physically!
    const center = sampleOcean(x, z, t);
    const fwdX = Math.sin(heading), fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading), rightZ = -Math.sin(heading);
    const bow = sampleOcean(x + fwdX * 14.0, z + fwdZ * 14.0, t);
    const stern = sampleOcean(x - fwdX * 14.0, z - fwdZ * 14.0, t);
    const stbd = sampleOcean(x + rightX * 4.5, z + rightZ * 4.5, t);
    const port = sampleOcean(x - rightX * 4.5, z - rightZ * 4.5, t);

    const y = (center.y * 0.5 + (bow.y + stern.y) * 0.25) - 0.15;
    const pitch = Math.atan2(bow.y - stern.y, 28.0) * 0.82;
    const roll = Math.atan2(port.y - stbd.y, 9.0) * 0.65;

    // Answer signal pulses (dot-dot-dash in Act 5!), then holds a warm steady answering beacon in Shot 10!
    let signal = 0.0;
    for (let i = 0; i < WORLD.shipAnswerPulses.length; i++) {
      const p = WORLD.shipAnswerPulses[i];
      if (t >= p.start - 0.04 && t <= p.end + 0.18) {
        const up = smoothstep(p.start - 0.04, p.start + 0.07, t);
        const dn = 1.0 - smoothstep(p.end - 0.02, p.end + 0.18, t);
        signal = Math.max(signal, p.strength * up * dn);
      }
    }
    // Gentle warm sustained deck/masthead answer glow after dot-dot-dash completes so Shot 10 shows both lights talking!
    const afterAnswer = 0.42 * smoothstep(78.6, 80.5, t) * (1.0 - 0.25 * smoothstep(87.0, 90.0, t));
    signal = Math.max(signal, afterAnswer);

    // Bridge & deck lights dim before answer, warm up subtly after ignition
    const deckLight = 0.45 + 0.55 * smoothstep(70.0, 81.0, t);
    // World position of the bridge-roof mounted signal lamp (facing roughly toward lighthouse)
    const lampOffset = [-0.4 * fwdX + 0.6 * rightX, 11.75, -0.4 * fwdZ + 0.6 * rightZ];
    const lampPos = [x + lampOffset[0], y + lampOffset[1], z + lampOffset[2]];
    const toLighthouse = v3norm([-lampPos[0], WORLD.lanternCenterY - lampPos[1], -lampPos[2]]);

    return {
      pos: [x, y, z],
      heading,
      pitch,
      roll,
      signal,
      deckLight,
      lampPos,
      signalDir: toLighthouse
    };
  }

  function getCameraState(t) {
    const ct = clamp(t, 0.0, DURATION);
    const info = getShotAt(ct);
    const { shot, index, localT, u } = info;
    const e = easeInOutSine(u);
    const lin = u;
    const lantern = [0.0, WORLD.lanternCenterY, 0.0];
    const ship = getShipState(ct);
    const storm = getStormIntensity(ct);

    let pos = [0, 20, 100];
    let target = [0, 18, 0];
    let roll = 0.0;
    let fovyDeg = shot.fovyDeg;
    let interiorMode = 0.0; // 1.0 when camera is inside the lantern room (Shot 6)
    let rainLevel = storm;
    let fogDensity = 0.0046;
    let exposure = 1.15;
    let fade = 1.0;

    // Gentle deterministic handheld breathing helper
    const breathX = fbm1(ct * 0.47 + 2.3);
    const breathY = fbm1(ct * 0.39 + 11.7);
    const breathR = fbm1(ct * 0.31 + 5.9);

    switch (shot.id) {
      case 1: {
        // Vast storm horizon — lighthouse isolated small on the right third!
        pos = v3lerp([36.0, 22.0, 178.0], [28.0, 19.5, 146.0], e);
        target = v3lerp([-26.0, 12.0, 0.0], [-18.0, 13.5, 0.0], e);
        roll = 0.012 * Math.sin(ct * 0.48);
        fogDensity = 0.0052;
        exposure = 1.24;
        // Soft cinematic fade-in from darkness
        fade = smoothstep(0.0, 1.8, ct);
        break;
      }
      case 2: {
        // Low-angle crag base — waves smash wet basalt, dark tower looms straight upward
        const oceanNear = sampleOcean(24.0, 34.0, ct);
        pos = v3lerp([28.0, 6.4, 48.0], [18.5, 5.2, 34.0], e);
        pos[1] += oceanNear.y * 0.25;
        target = v3lerp([0.0, 16.5, 0.0], [0.0, 21.5, 0.0], e);
        roll = -0.022 + 0.014 * Math.sin(ct * 0.72);
        fogDensity = 0.0062;
        exposure = 1.22;
        rainLevel = storm * 1.12;
        break;
      }
      case 3: {
        // Dark dormant lantern room exterior — wet iron gallery & dead cold glass prisms
        pos = v3lerp([6.6, 31.3, 6.8], [4.9, 31.8, 5.3], e);
        pos[0] += breathX * 0.14;
        pos[1] += breathY * 0.09;
        target = v3lerp([0.0, 32.0, 0.0], [0.3, 32.15, -0.2], e);
        roll = 0.024 + breathR * 0.014;
        fogDensity = 0.0082;
        exposure = 1.28;
        rainLevel = storm * 1.22;
        break;
      }
      case 4: {
        // Trough-level sea danger — pitching right inside a dark ocean wave trough facing cliff & distant ship!
        const cx = lerp(-36.0, -52.0, lin);
        const cz = lerp(24.0, -28.0, lin);
        const w = sampleOcean(cx, cz, ct);
        pos = [cx, Math.max(w.y + 3.4, 2.2), cz];
        // Look toward distant tossing ship & edge of black lighthouse cliff
        target = v3lerp([ship.pos[0] * 0.55 + 10, 9.0, ship.pos[2] * 0.55], [ship.pos[0] * 0.78, 8.2, ship.pos[2] * 0.78], e);
        roll = clamp(-w.dx * 0.08 + w.dz * 0.06, -0.09, 0.09);
        fogDensity = 0.0056;
        exposure = 1.28;
        rainLevel = storm * 1.18;
        break;
      }
      case 5: {
        // Telephoto vertical climb along the 4 arched slit windows as amber light rises floor by floor!
        const wAz = WORLD.windowAzimuth;
        const nX = Math.sin(wAz), nZ = Math.cos(wAz);
        const riseY = lerp(11.0, 24.8, easeInOutCubic(u));
        pos = [nX * 44.0 + 4.4 * nZ, riseY - 0.8, nZ * 44.0 - 4.4 * nX];
        target = [nX * 2.5, riseY + 0.4, nZ * 2.5];
        roll = 0.008 * breathR;
        fogDensity = 0.0048;
        exposure = 1.24;
        rainLevel = storm * 0.90;
        break;
      }
      case 6: {
        // MACRO HERO SHOT INSIDE the Fresnel lens housing!
        // Camera rests right inside lantern glass (r ~ 2.08m), looking across glowing filament coil & rotating brass/crystal drum!
        interiorMode = 1.0;
        const theta = lerp(0.55, 0.14, e);
        const dist = lerp(2.14, 1.82, easeInOutCubic(u));
        pos = [Math.sin(theta) * dist, WORLD.lanternCenterY + lerp(-0.14, 0.06, e), Math.cos(theta) * dist];
        pos[0] += breathX * 0.016;
        pos[1] += breathY * 0.012;
        target = [0.0, WORLD.lanternCenterY + 0.02, 0.0];
        roll = -0.020 + breathR * 0.008;
        fovyDeg = lerp(36.0, 28.0, easeInOutCubic(u));
        fogDensity = 0.0038;
        exposure = 1.02;
        rainLevel = storm * 1.05; // visible rain streaking *outside* glass
        break;
      }
      case 7: {
        // IGNITION CLIMAX — Wide low-angle hero reveal exploding outward with golden beams!
        const dt = ct - WORLD.ignitionTime;
        const shake = Math.exp(-dt * 4.2) * (0.65 * Math.sin(dt * 38.0));
        const waveHit = dt > 0.7 ? Math.exp(-(dt - 0.7) * 5.0) * 0.35 * Math.sin((dt - 0.7) * 28.0) : 0.0;
        pos = v3lerp([32.0, 10.2, 62.0], [50.0, 15.8, 94.0], easeOutCubic(u));
        pos[0] += shake * 0.65 + waveHit * 0.3;
        pos[1] += shake * 0.45 + waveHit * 0.4;
        target = v3lerp([0.0, 24.5, 0.0], [0.0, 20.0, 0.0], e);
        roll = -0.018 * (1.0 - e) + shake * 0.015;
        fogDensity = 0.0042;
        exposure = 0.96;
        rainLevel = storm * 1.1;
        break;
      }
      case 8: {
        // Elevated side-over-sea medium wide — twin golden beams rake across choppy wave crests!
        pos = v3lerp([84.0, 24.0, 36.0], [98.0, 21.0, -26.0], e);
        target = v3lerp([4.0, 11.0, -4.0], [-4.0, 9.0, -10.0], e);
        roll = 0.016 * Math.sin(ct * 0.55);
        fogDensity = 0.0042;
        exposure = 1.00;
        rainLevel = storm * 1.0;
        break;
      }
      case 9: {
        // Telephoto off-axis flank over dark stormy waves — cleanly shows detailed ship hull,
        // dark navy storm sky, lighthouse beam slicing diagonally across, and 3 crisp signal flashes!
        pos = v3lerp([-26.0, 17.5, -138.0], [-36.0, 16.5, -148.0], e);
        pos[0] += breathX * 0.12;
        pos[1] += breathY * 0.09;
        target = v3lerp(
          [ship.pos[0] + 1.0, ship.pos[1] + 8.0, ship.pos[2]],
          [ship.pos[0] + 0.5, ship.pos[1] + 8.5, ship.pos[2]],
          e
        );
        roll = 0.006 * breathR;
        fogDensity = 0.0032;
        exposure = 1.12;
        rainLevel = storm * 0.72;
        break;
      }
      case 10: {
        // Grand final pullback perpendicular to the lighthouse->ship axis so lighthouse sits cleanly
        // on the LEFT third and the answering ship sits cleanly on the RIGHT third across dark sea!
        pos = v3lerp([88.0, 26.0, -32.0], [168.0, 56.0, -52.0], easeInOutCubic(u));
        target = v3lerp([-48.0, 14.0, -82.0], [-56.0, 13.0, -94.0], e);
        roll = 0.0;
        fogDensity = 0.0024;
        exposure = 1.05;
        rainLevel = storm * 0.58;
        fade = 1.0 - 0.86 * smoothstep(88.2, 90.0, ct);
        break;
      }
    }

    // Subtle global lightning exposure boost? Keep tiny to avoid excessive luminance jumps.
    return {
      shotIndex: index,
      shot,
      localT,
      u,
      pos,
      target,
      roll,
      fovyDeg,
      interiorMode,
      rainLevel,
      fogDensity,
      exposure,
      fade,
      storm,
      lantern
    };
  }

  function makeViewProj(cam, aspect, near, far) {
    const f = 1.0 / Math.tan((cam.fovyDeg * Math.PI / 180.0) * 0.5);
    const nf = 1.0 / (near - far);
    const proj = new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);

    const fwd = v3norm(v3sub(cam.target, cam.pos));
    const baseUp = [0, 1, 0];
    let right = v3norm(v3cross(fwd, baseUp));
    let up = v3cross(right, fwd);
    // Apply camera roll around forward axis
    if (Math.abs(cam.roll) > 1e-6) {
      const c = Math.cos(cam.roll), s = Math.sin(cam.roll);
      const r2 = v3add(v3scale(right, c), v3scale(up, s));
      const u2 = v3add(v3scale(right, -s), v3scale(up, c));
      right = r2;
      up = u2;
    }

    const view = new Float32Array([
      right[0], up[0], -fwd[0], 0,
      right[1], up[1], -fwd[1], 0,
      right[2], up[2], -fwd[2], 0,
      -v3dot(right, cam.pos), -v3dot(up, cam.pos), v3dot(fwd, cam.pos), 1
    ]);

    const viewProj = mulMat4(proj, view);
    const invViewProj = invertMat4(viewProj);
    return { view, proj, viewProj, invViewProj, fwd, right, up };
  }

  function mulMat4(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[0 * 4 + row] * b[col * 4 + 0] +
          a[1 * 4 + row] * b[col * 4 + 1] +
          a[2 * 4 + row] * b[col * 4 + 2] +
          a[3 * 4 + row] * b[col * 4 + 3];
      }
    }
    return out;
  }

  function invertMat4(m) {
    const inv = new Float32Array(16);
    inv[0] = m[5]*m[10]*m[15]-m[5]*m[11]*m[14]-m[9]*m[6]*m[15]+m[9]*m[7]*m[14]+m[13]*m[6]*m[11]-m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15]+m[4]*m[11]*m[14]+m[8]*m[6]*m[15]-m[8]*m[7]*m[14]-m[12]*m[6]*m[11]+m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15]-m[4]*m[11]*m[13]-m[8]*m[5]*m[15]+m[8]*m[7]*m[13]+m[12]*m[5]*m[11]-m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14]+m[4]*m[10]*m[13]+m[8]*m[5]*m[14]-m[8]*m[6]*m[13]-m[12]*m[5]*m[10]+m[12]*m[6]*m[9];
    inv[1] = -m[1]*m[10]*m[15]+m[1]*m[11]*m[14]+m[9]*m[2]*m[15]-m[9]*m[3]*m[14]-m[13]*m[2]*m[11]+m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15]-m[0]*m[11]*m[14]-m[8]*m[2]*m[15]+m[8]*m[3]*m[14]+m[12]*m[2]*m[11]-m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15]+m[0]*m[11]*m[13]+m[8]*m[1]*m[15]-m[8]*m[3]*m[13]-m[12]*m[1]*m[11]+m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14]-m[0]*m[10]*m[13]-m[8]*m[1]*m[14]+m[8]*m[2]*m[13]+m[12]*m[1]*m[10]-m[12]*m[2]*m[9];
    inv[2] = m[1]*m[6]*m[15]-m[1]*m[7]*m[14]-m[5]*m[2]*m[15]+m[5]*m[3]*m[14]+m[13]*m[2]*m[7]-m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15]+m[0]*m[7]*m[14]+m[4]*m[2]*m[15]-m[4]*m[3]*m[14]-m[12]*m[2]*m[7]+m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15]-m[0]*m[7]*m[13]-m[4]*m[1]*m[15]+m[4]*m[3]*m[13]+m[12]*m[1]*m[7]-m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14]+m[0]*m[6]*m[13]+m[4]*m[1]*m[14]-m[4]*m[2]*m[13]-m[12]*m[1]*m[6]+m[12]*m[2]*m[5];
    inv[3] = -m[1]*m[6]*m[11]+m[1]*m[7]*m[10]+m[5]*m[2]*m[11]-m[5]*m[3]*m[10]-m[9]*m[2]*m[7]+m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11]-m[0]*m[7]*m[10]-m[4]*m[2]*m[11]+m[4]*m[3]*m[10]+m[8]*m[2]*m[7]-m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11]+m[0]*m[7]*m[9]+m[4]*m[1]*m[11]-m[4]*m[3]*m[9]-m[8]*m[1]*m[7]+m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10]-m[0]*m[6]*m[9]-m[4]*m[1]*m[10]+m[4]*m[2]*m[9]+m[8]*m[1]*m[6]-m[8]*m[2]*m[5];
    let det = m[0]*inv[0]+m[1]*inv[4]+m[2]*inv[8]+m[3]*inv[12];
    if (Math.abs(det) < 1e-12) return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    det = 1.0 / det;
    for (let i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }

  function makeModelMat(tx, ty, tz, yaw, pitch, roll, sx, sy, sz) {
    sx = sx === undefined ? 1 : sx;
    sy = sy === undefined ? 1 : sy;
    sz = sz === undefined ? 1 : sz;
    const cy = Math.cos(yaw || 0), syw = Math.sin(yaw || 0);
    const cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0);
    const cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
    // Y (yaw) * X (pitch) * Z (roll)
    return new Float32Array([
      (cy*cr + syw*sp*sr)*sx, (cp*sr)*sx, (-syw*cr + cy*sp*sr)*sx, 0,
      (-cy*sr + syw*sp*cr)*sy, (cp*cr)*sy, (syw*sr + cy*sp*cr)*sy, 0,
      (syw*cp)*sz, (-sp)*sz, (cy*cp)*sz, 0,
      tx || 0, ty || 0, tz || 0, 1
    ]);
  }

  function evaluateFrame(t) {
    const ct = clamp(t, 0.0, DURATION);
    return {
      t: ct,
      storm: getStormIntensity(ct),
      lightning: getLightningState(ct),
      lamp: getLampState(ct),
      ship: getShipState(ct),
      cam: getCameraState(ct)
    };
  }

  root.LH = root.LH || {};
  root.LH.Timeline = {
    DURATION,
    BPM,
    BEAT_SEC,
    BAR_SEC,
    WORLD,
    SHOTS,
    WAVES,
    LIGHTNING_EVENTS,
    clamp,
    lerp,
    smoothstep,
    easeOutCubic,
    easeInOutCubic,
    easeInOutSine,
    hash11,
    hash21,
    fbm1,
    v3norm,
    sampleOcean,
    getStormIntensity,
    getShotAt,
    getLightningState,
    getLampState,
    getShipState,
    getCameraState,
    makeViewProj,
    makeModelMat,
    mulMat4,
    evaluateFrame
  };
})(window);
