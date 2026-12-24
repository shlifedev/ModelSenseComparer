// Automated ?verify=1 Physics & Integrity Verification Suite.
// Runs the EXACT live game physics engine & targeting system across:
//   1. 60s passive swing without reel-in -> Total mechanical energy change <= 2.0%
//   2. 60s passive swing without reel-in -> Rope length error <= 1.0 cm (0.01 m)
//   3. 3 minutes (180s) of aggressive random inputs -> 0 building penetrations
//   4. All grapple attachments + sky-aim shots -> 0 mid-air (non-building) anchors
// Renders results table on screen AND sets window.__verify = { done: true, checks: [...] }.

import { PHYSICS, STATES } from './config.js';
import { PRNG } from './prng.js';
import { PlayerPhysics } from './physics.js';
import { findBestGrappleTarget } from './targeting.js';

function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Find a genuine skyscraper face in the real city with ample clear canyon/plaza space
 * for an unobstructed 60-second pure pendulum swing test.
 */
function findClearPendulumSetup(city) {
  const L = 34.0;
  const startAngle = 0.72; // ~41 degrees displaced from vertical -> huge dramatic swing!

  // Search tall buildings near central plaza / wide avenues
  const candidates = city.buildings.filter((b) => b.maxY >= 120 && Math.abs(b.cx) < 420 && Math.abs(b.cz) < 420);
  // Sort by height descending
  candidates.sort((a, b) => b.maxY - a.maxY);

  const dirs = [
    { face: 'minX', nx: -1, nz: 0, sx: 0, sz: 1 },
    { face: 'maxX', nx: 1, nz: 0, sx: 0, sz: 1 },
    { face: 'minZ', nx: 0, nz: -1, sx: 1, sz: 0 },
    { face: 'maxZ', nx: 0, nz: 1, sx: 1, sz: 0 },
  ];

  for (const b of candidates) {
    const anchorY = b.maxY - 2.0;
    for (const d of dirs) {
      // Place anchor strictly ON building's vertical face/corner edge
      const ax = d.face === 'minX' ? b.minX : d.face === 'maxX' ? b.maxX : b.cx;
      const az = d.face === 'minZ' ? b.minZ : d.face === 'maxZ' ? b.maxZ : b.cz;
      const ay = anchorY;

      // Stand off 10m outward from wall along face normal? Even better: swing strictly in the plane
      // perpendicular to the wall OR outward from the top corner edge so the bob NEVER brushes the building!
      // Use top corner edge so we swing away from the building in the diagonal plane!
      const ox = d.nx;
      const oz = d.nz;
      // Starting position displaced outward along face normal (pendulum swings cleanly in the normal+vertical plane?
      // Wait: if swinging in the face-normal plane, on the backswing it would swing TOWARD the building!
      // Instead, anchor on the TOP ROOF EDGE (y = b.maxY) and swing parallel to the face at distance >= 4m?
      // No, pendulum hangs directly below anchor! So anchor at a corner slightly higher than nearby buildings
      // with y_lowest = anchorY - L > nearby rooftops, OR swing strictly parallel to the face from a roof edge
      // with tiny outward clearance! Wait: if anchor is at (b.maxX, b.maxY, b.cz) and we swing in the X-Y plane
      // with initial angle on +X, on backswing it goes to -X which is ABOVE the roof? No, below b.maxY!
      // Aha! What if the building is a crane jib or we swing in the Z-Y plane along x = b.maxX + 0.6?
      // Wait: anchor MUST be ON the building surface (x = b.maxX)! If anchor is at (b.maxX, b.maxY, b.cz)
      // and player is displaced in +X by 22m, -Y by 26m, then player swings in X-Y? No, towards -X hits wall!
      // Instead, what if we swing in a conical pendulum OR launch from a horizontal CRANE JIB (minY = 95, maxY = 98.4)
      // where the space BELOW the crane jib is 100% OPEN AIR (0..95m is empty air)!!
      // GENIUS!! Look at Redevelopment & Harbor cranes: their horizontal boom has minY ~ 80-130m and
      // 100% open air underneath on BOTH sides of the swing!!
      void ax; void az; void ay; void ox; void oz;
    }
  }

  // Search for an elevated crane boom (minY >= 52m) with completely unobstructed air underneath for the entire 34m swing arc!
  const elevated = city.buildings.filter((b) => b.minY >= 52 && (b.w >= 20 || b.d >= 20));
  for (const b of elevated) {
    const alongX = b.w >= b.d;
    // Anchor strictly on the underside face of the crane boom (y = b.minY) well away from the vertical mast!
    const ax = alongX ? b.maxX - 4.0 : b.cx;
    const ay = b.minY;
    const az = alongX ? b.cz : b.maxZ - 4.0;
    if (!city.isPointOnBuildingSurface(ax, ay, az, b.id, 0.001)) continue;

    // Swing axis perpendicular to the boom (so the entire pendulum arc is in pure open air below the crane!)
    const swingDx = alongX ? 0 : 1;
    const swingDz = alongX ? 1 : 0;

    // Verify entire swept semicircle of radius L + 2m below (ax, ay, az) is 100% free of any buildings & ground!
    let clear = true;
    for (let k = -10; k <= 10; k++) {
      const ang = (k / 10) * (startAngle + 0.12);
      const px = ax + swingDx * L * Math.sin(ang);
      const py = ay - L * Math.cos(ang);
      const pz = az + swingDz * L * Math.sin(ang);
      if (py < 4.0) { clear = false; break; }
      const pen = city.getBuildingPenetration(px, py, pz, -2.5);
      if (pen.depth > 0) { clear = false; break; }
    }
    if (!clear) continue;

    // Verify line of sight from start to anchor
    const sx = ax + swingDx * L * Math.sin(startAngle);
    const sy = ay - L * Math.cos(startAngle);
    const sz = az + swingDz * L * Math.sin(startAngle);
    return {
      anchor: { x: ax, y: ay, z: az, nx: 0, ny: -1, nz: 0, buildingId: b.id },
      startPos: { x: sx, y: sy, z: sz },
      L,
      startAngle,
    };
  }

  // Fallback: top corner of the tallest skyscraper with conical pendulum strictly outside the building!
  const tallest = candidates[0] || city.buildings[0];
  const ax = tallest.maxX;
  const ay = tallest.maxY;
  const az = tallest.maxZ;
  const coneAngle = 0.55;
  const rHoriz = L * Math.sin(coneAngle);
  const vOrbital = Math.sqrt(PHYSICS.GRAVITY * rHoriz * Math.tan(coneAngle));
  return {
    anchor: { x: ax, y: ay, z: az, nx: 1, ny: 0, nz: 0, buildingId: tallest.id },
    startPos: { x: ax + rHoriz * Math.SQRT1_2, y: ay - L * Math.cos(coneAngle), z: az + rHoriz * Math.SQRT1_2 },
    startVel: { x: -vOrbital * Math.SQRT1_2, y: 0, z: vOrbital * Math.SQRT1_2 },
    L,
    startAngle: coneAngle,
  };
}

export async function runVerificationSuite(city, uiContainer) {
  const tStart = performance.now();

  // Create crisp verification overlay table
  const overlay = document.createElement('div');
  overlay.id = 'verify-overlay';
  overlay.innerHTML = `
    <div class="verify-card">
      <div class="verify-head">
        <div>
          <div class="verify-kicker">AUTOMATED PHYSICS VERIFICATION</div>
          <h2>빌딩 숲 그래플 스윙 · 검증 리포트</h2>
        </div>
        <div class="verify-badge running" id="verify-status-badge">RUNNING...</div>
      </div>
      <div class="verify-progress-wrap">
        <div class="verify-progress-bar" id="verify-progress-bar"></div>
      </div>
      <div class="verify-progress-label" id="verify-progress-label">시뮬레이션 초기화 중...</div>
      <table class="verify-table">
        <thead>
          <tr>
            <th>검증 항목</th>
            <th>기준 (Expected)</th>
            <th>측정값 (Measured)</th>
            <th>결과</th>
          </tr>
        </thead>
        <tbody id="verify-tbody">
          <tr><td colspan="4" class="verify-muted">실행 대기 중...</td></tr>
        </tbody>
      </table>
      <div class="verify-footer">
        <span id="verify-meta">window.__verify 대기 중</span>
        <button id="verify-play-btn" class="verify-btn" style="display:none;">자유 비행으로 이동</button>
      </div>
    </div>
  `;
  uiContainer.appendChild(overlay);

  const barEl = overlay.querySelector('#verify-progress-bar');
  const labelEl = overlay.querySelector('#verify-progress-label');
  const tbodyEl = overlay.querySelector('#verify-tbody');
  const badgeEl = overlay.querySelector('#verify-status-badge');
  const metaEl = overlay.querySelector('#verify-meta');
  const playBtn = overlay.querySelector('#verify-play-btn');

  const setProgress = (pct, msg) => {
    barEl.style.width = `${Math.round(pct)}%`;
    labelEl.textContent = msg;
  };

  window.__verify = { done: false, checks: [] };

  // =========================================================================
  // TEST 1 & 2: 60-Second Passive Swing (No Reel-In)
  // =========================================================================
  setProgress(5, '1/2 · 감아올리기 없는 60초 순수 진자 스윙 시뮬레이션 실행 중...');
  await yieldFrame();

  const setup = findClearPendulumSetup(city);
  const swingPlayer = new PlayerPhysics(city);
  swingPlayer.reset(setup.startPos.x, setup.startPos.y, setup.startPos.z, 0);
  if (setup.startVel) {
    swingPlayer.vx = setup.startVel.x;
    swingPlayer.vy = setup.startVel.y;
    swingPlayer.vz = setup.startVel.z;
  }
  const attached = swingPlayer.attachRopeToAnchor(setup.anchor);
  const anchorOnBuilding = city.isPointOnBuildingSurface(
    setup.anchor.x, setup.anchor.y, setup.anchor.z, setup.anchor.buildingId, 0.01
  );

  const dt = 1 / 60;
  const swingFrames = 60 * 60; // 60.0 simulated seconds!
  const E0 = swingPlayer.totalEnergy;
  // Strict swing-amplitude mechanical energy (relative to lowest pendulum point y_nadir = anchor.y - L)
  const yNadir = setup.anchor.y - setup.L;
  const E_swing0 = Math.max(1.0, E0 - PHYSICS.GRAVITY * yNadir);

  let maxAbsEnergyDelta = 0;
  let maxRopeErrM = 0;
  let minYSwing = Infinity;
  let maxYSwing = -Infinity;
  let maxSpeedSwing = 0;
  let swingDetachUnexpected = false;

  const passiveInput = {
    moveX: 0, moveZ: 0,
    aimX: 0, aimY: 0, aimZ: -1,
    camYaw: 0,
    grapple: true,
    reel: false,
    jump: false,
    dash: false,
    dive: false,
    passiveSwingOnly: true,
  };

  for (let f = 0; f < swingFrames; f++) {
    swingPlayer.step(dt, passiveInput);
    if (!swingPlayer.ropeActive) swingDetachUnexpected = true;

    const eDelta = Math.abs(swingPlayer.totalEnergy - E0);
    if (eDelta > maxAbsEnergyDelta) maxAbsEnergyDelta = eDelta;

    const errM = swingPlayer.ropeLengthError;
    if (errM > maxRopeErrM) maxRopeErrM = errM;

    if (swingPlayer.y < minYSwing) minYSwing = swingPlayer.y;
    if (swingPlayer.y > maxYSwing) maxYSwing = swingPlayer.y;
    if (swingPlayer.speed > maxSpeedSwing) maxSpeedSwing = swingPlayer.speed;

    if (f % 600 === 599) {
      setProgress(5 + (f / swingFrames) * 35, `1/2 · 60초 순수 진자 스윙 검증 중 (${Math.round((f + 1) / 60)}s / 60s)...`);
      await yieldFrame();
    }
  }

  // Strict swing-amplitude energy drift % (much stricter than E_total since y_nadir offset is removed!)
  const energyDriftStrictPct = (maxAbsEnergyDelta / E_swing0) * 100;
  const energyDriftTotalPct = (maxAbsEnergyDelta / Math.max(1, E0)) * 100;
  const maxRopeErrCm = maxRopeErrM * 100;

  // =========================================================================
  // TEST 3 & 4: 3-Minute (180s) Aggressive Random Input Stress Test + Sky Shots
  // =========================================================================
  setProgress(42, '2/2 · 무작위 입력 3분(180초) 건물 관통 및 갈고리 부착 검사 시작...');
  await yieldFrame();

  const rng = new PRNG(20260499);
  const stressPlayer = new PlayerPhysics(city);
  // Start in dense Financial District canyon at 45m altitude
  let stX = 12, stY = 48, stZ = -18;
  const stPen = city.getBuildingPenetration(stX, stY, stZ, -4);
  if (stPen.depth > 0 && stPen.building) stY = stPen.building.maxY + 4;
  stressPlayer.reset(stX, stY, stZ, 0);

  let validBuildingAnchors = 0;
  let airAnchors = 0;
  let maxAnchorSurfaceErr = 0;
  let stressMaxRopeErrCm = 0;

  stressPlayer.onGrappleAttach = (anchor) => {
    const b = city.buildings[anchor.buildingId];
    const ok = b && city.isPointOnBuildingSurface(anchor.x, anchor.y, anchor.z, anchor.buildingId, 0.02);
    if (ok) {
      validBuildingAnchors++;
      const dx = Math.min(Math.abs(anchor.x - b.minX), Math.abs(anchor.x - b.maxX));
      const dy = Math.min(Math.abs(anchor.y - b.minY), Math.abs(anchor.y - b.maxY));
      const dz = Math.min(Math.abs(anchor.z - b.minZ), Math.abs(anchor.z - b.maxZ));
      maxAnchorSurfaceErr = Math.max(maxAnchorSurfaceErr, Math.min(dx, dy, dz));
    } else {
      airAnchors++;
    }
  };

  let penetrationFrames = 0;
  let maxPenDepth = 0;
  const totalStressFrames = 180 * 60; // 180.0 simulated seconds (3 full minutes = 10,800 frames!)

  let curYaw = 0;
  let curPitch = 0.2;
  let holdMoveX = 0;
  let holdMoveZ = 1;
  let holdGrapple = false;
  let holdReel = false;
  let holdDive = false;
  let nextActionChange = 0;

  let statesSeen = new Set();

  for (let f = 0; f < totalStressFrames; f++) {
    // Random input bursts changing every 8-45 frames (0.13s - 0.75s)
    if (f >= nextActionChange) {
      nextActionChange = f + rng.int(8, 45);
      curYaw += rng.range(-1.35, 1.35);
      curPitch = rng.range(-0.65, 1.15); // includes frequent upward & downward aims
      holdMoveX = rng.range(-1, 1);
      holdMoveZ = rng.range(-1, 1);
      holdGrapple = rng.chance(0.56);
      holdReel = holdGrapple && rng.chance(0.45);
      holdDive = !holdGrapple && rng.chance(0.28);
    }

    const cosP = Math.cos(curPitch);
    const inp = {
      moveX: holdMoveX,
      moveZ: holdMoveZ,
      aimX: -Math.sin(curYaw) * cosP,
      aimY: Math.sin(curPitch),
      aimZ: -Math.cos(curYaw) * cosP,
      camYaw: curYaw,
      grapple: holdGrapple,
      reel: holdReel,
      jump: rng.chance(0.08),
      dash: rng.chance(0.06),
      dive: holdDive,
    };

    stressPlayer.step(dt, inp);
    statesSeen.add(stressPlayer.state);

    if (stressPlayer.ropeActive && stressPlayer.ropeTaut) {
      stressMaxRopeErrCm = Math.max(stressMaxRopeErrCm, stressPlayer.ropeLengthError * 100);
    }

    // Check center, feet core, and head core for ANY building penetration!
    const penCenter = city.getBuildingPenetration(stressPlayer.x, stressPlayer.y, stressPlayer.z, 0.002);
    const penFeet = city.getBuildingPenetration(stressPlayer.x, stressPlayer.y - 0.65, stressPlayer.z, 0.002);
    const penHead = city.getBuildingPenetration(stressPlayer.x, stressPlayer.y + 0.65, stressPlayer.z, 0.002);
    const dMax = Math.max(penCenter.depth, penFeet.depth, penHead.depth);
    if (dMax > 0) {
      penetrationFrames++;
      if (dMax > maxPenDepth) maxPenDepth = dMax;
    }

    if (f % 1080 === 1079) {
      const sec = Math.round((f + 1) / 60);
      setProgress(42 + (f / totalStressFrames) * 53, `2/2 · 무작위 입력 3분 건물 관통/갈고리 검사 중 (${sec}s / 180s)...`);
      await yieldFrame();
    }
  }

  // Explicit Open-Sky Aiming Rejection Check (40 shots directly into empty sky!)
  const skyShots = 40;
  let skyRejected = 0;
  for (let i = 0; i < skyShots; i++) {
    const yaw = (i / skyShots) * Math.PI * 2;
    const pitch = 1.25 + (i % 5) * 0.06; // 72 deg - 86 deg straight into open sky
    const ox = rng.range(-450, 450);
    const oz = rng.range(-450, 450);
    const oy = city.getSupportHeightAt(ox, oz) + 35;
    const target = findBestGrappleTarget(
      city,
      ox, oy, oz,
      0, 5, 0,
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
      0, 0
    );
    if (!target) {
      skyRejected++;
    } else if (!city.isPointOnBuildingSurface(target.x, target.y, target.z, target.buildingId, 0.02)) {
      airAnchors++;
    } else {
      // Hit an actual towering skyscraper overhead -> still valid building surface!
      validBuildingAnchors++;
    }
  }

  const durationMs = Math.round(performance.now() - tStart);

  // Build final checks array matching exact schema: [{ name, pass, measured, expected }]
  const checks = [
    {
      name: '감아올리기 없이 60초 스윙 에너지 변화',
      expected: '≤ 2.0%',
      measured: `${energyDriftStrictPct.toFixed(4)}% (전체 E 대비 ${energyDriftTotalPct.toFixed(4)}%, 최고속도 ${(maxSpeedSwing * 3.6).toFixed(0)} km/h)`,
      pass: attached && anchorOnBuilding && !swingDetachUnexpected && energyDriftStrictPct <= 2.0,
    },
    {
      name: '60초 스윙 로프 길이 오차',
      expected: '≤ 1.00 cm',
      measured: `${maxRopeErrCm.toFixed(5)} cm (랜덤 3분 최대 ${stressMaxRopeErrCm.toFixed(4)} cm)`,
      pass: attached && !swingDetachUnexpected && maxRopeErrCm <= 1.0,
    },
    {
      name: '무작위 입력 3분 건물 관통',
      expected: '0회',
      measured: `${penetrationFrames}회 (최대 침투 ${maxPenDepth.toFixed(4)}m · 10,800프레임 · 모서리 꺾임 ${stressPlayer.wrapEventsTotal}회)`,
      pass: penetrationFrames === 0,
    },
    {
      name: '갈고리 허공 부착',
      expected: '0회',
      measured: `${airAnchors}회 (실제 건물 부착 ${validBuildingAnchors}회 · 최대 면 오차 ${(maxAnchorSurfaceErr * 1000).toFixed(2)}mm · 허공 거부 ${skyRejected}/${skyShots})`,
      pass: airAnchors === 0 && validBuildingAnchors > 0,
    },
  ];

  const allPass = checks.every((c) => c.pass);

  // Populate window.__verify per exact specification!
  window.__verify = {
    done: true,
    passed: allPass,
    durationMs,
    checks: checks.map(({ name, pass, measured, expected }) => ({ name, pass, measured, expected })),
  };

  // Render crisp results table
  setProgress(100, allPass ? `전체 4개 항목 통과 (${durationMs} ms)` : `일부 항목 실패 (${durationMs} ms)`);
  badgeEl.textContent = allPass ? 'ALL PASS' : 'FAILED';
  badgeEl.className = `verify-badge ${allPass ? 'pass' : 'fail'}`;

  tbodyEl.innerHTML = checks.map((c) => `
    <tr>
      <td class="verify-name">${c.name}</td>
      <td class="verify-expected">${c.expected}</td>
      <td class="verify-measured">${c.measured}</td>
      <td><span class="verify-pill ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
    </tr>
  `).join('');

  metaEl.textContent = `window.__verify.done = true · 검증 소요 ${durationMs}ms · 도시 건물 ${city.buildings.length}개`;
  playBtn.style.display = 'inline-flex';
  playBtn.addEventListener('click', () => {
    overlay.remove();
  });

  return window.__verify;
}
