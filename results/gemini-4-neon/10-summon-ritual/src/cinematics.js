// Exclusive 8.6s–8.8s 5-Star Character Entrance Cinematics.
// All three (Solaris, Nereid, Vesper) have COMPLETELY different:
// - Composition (Monumental Vertical Symmetry vs Diagonal S-Curve Underwater Flow vs Kinetic Fractured Slash Cut-ins)
// - Color Palette (Obsidian/Gold/Ivory vs Abyssal Blue/Cyan/Jade vs Charcoal/Crimson/Razor White)
// - Motion Language (Slow Gravity Eclipse Collapse vs Fluid Caustic Sine Waves vs Staccato Clockwork + Blade Splits)

import { drawCharacterFitted } from './illustrations.js';
import { getCharacterById } from './characters.js';

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t) {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

// Deterministic pseudo-random helper so cinematics are 100% reproducible frame-for-frame!
function hash(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function fireBeat(firedSet, beatKey, onBeat, characterId) {
  if (!firedSet || firedSet.has(beatKey)) return;
  firedSet.add(beatKey);
  if (onBeat) onBeat(characterId, beatKey);
}

// ============================================================================
// 1. SOLARIS (8600ms) — SOLAR CORONA DESCENT
// Composition: Symmetrical Vertical Monumental Axis
// Palette: Obsidian Black / Molten Gold / Incandescent White / Vermilion Ember
// Motion: Slow Gravity Reversal -> Vertical Sun-Pillar -> Staggered 6-Ray Ignition -> Levitation
// ============================================================================
function renderSolarisCinematic(ctx, W, H, tMs, durMs, firedBeats, onBeat) {
  const cx = W * 0.5;
  const s = tMs / 1000; // seconds

  fireBeat(firedBeats, 'open', onBeat, 'solaris');
  if (s >= 2.2) fireBeat(firedBeats, 'pillar', onBeat, 'solaris');
  for (let i = 0; i < 6; i++) {
    if (s >= 4.65 + i * 0.24) fireBeat(firedBeats, `ray_${i}`, onBeat, 'solaris');
  }
  if (s >= 6.45) fireBeat(firedBeats, 'reveal', onBeat, 'solaris');

  // Deep obsidian-amber cathedral void backdrop
  const bg = ctx.createRadialGradient(cx, H * 0.34, 10, cx, H * 0.45, H * 0.85);
  const glowIntensity = s < 2.2 ? easeOutCubic(s / 2.2) * 0.45 : s < 6.5 ? 0.65 : 0.92;
  bg.addColorStop(0, `rgba(120, 53, 15, ${glowIntensity})`);
  bg.addColorStop(0.45, '#140b07');
  bg.addColorStop(1, '#050406');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical cathedral architectural shafts
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
  ctx.lineWidth = 1;
  for (const offset of [-0.36, -0.22, 0.22, 0.36]) {
    ctx.beginPath();
    ctx.moveTo(cx + W * offset, 0);
    ctx.lineTo(cx + W * offset, H);
    ctx.stroke();
  }
  ctx.restore();

  // Reverse-gravity golden ash motes drifting solemnly UPWARD
  ctx.save();
  for (let i = 0; i < 58; i++) {
    const px = hash(i * 3 + 1) * W;
    const speedY = 26 + hash(i * 3 + 2) * 58;
    const py = (H + hash(i * 3 + 3) * H - s * speedY) % (H + 40) - 20;
    const r = 1.2 + hash(i * 7) * 2.4;
    const alpha = 0.25 + 0.65 * Math.sin(s * 3 + i) * 0.5 + 0.3;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255, 251, 235, ${alpha})` : `rgba(251, 191, 36, ${alpha})`;
    ctx.beginPath();
    ctx.arc(px + Math.sin(s * 1.4 + i) * 6, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Act 1 & 2 (0.0s - 6.5s): Blazing Eclipse Disk + Interlocking Monumental Sun-Rings
  const eclipseY = H * (0.28 + easeInOutQuad((s - 2.0) / 2.2) * 0.11);
  const eclipseR = W * (0.14 + easeOutCubic(s / 2.1) * 0.14);

  // Solar corona behind eclipse
  const corona = ctx.createRadialGradient(cx, eclipseY, eclipseR * 0.7, cx, eclipseY, eclipseR * 2.9);
  corona.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
  corona.addColorStop(0.28, 'rgba(251, 191, 36, 0.75)');
  corona.addColorStop(0.62, 'rgba(234, 88, 12, 0.25)');
  corona.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, eclipseY, eclipseR * 2.9, 0, Math.PI * 2);
  ctx.fill();

  // Three monumental concentric geometric astrolabe sun-rings interlocking
  if (s >= 1.1) {
    const ringAlpha = easeOutCubic((s - 1.1) / 1.2);
    ctx.save();
    ctx.translate(cx, eclipseY);
    ctx.globalAlpha = ringAlpha;
    const radii = [eclipseR * 1.35, eclipseR * 1.72, eclipseR * 2.05];
    const speeds = [0.22, -0.16, 0.11];
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      ctx.save();
      ctx.rotate(s * speeds[rIdx] + rIdx);
      ctx.strokeStyle = rIdx === 1 ? '#fffbeb' : '#fbbf24';
      ctx.lineWidth = rIdx === 0 ? 2.4 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, radii[rIdx], 0.2, Math.PI * 1.85);
      ctx.stroke();
      // Engraved cardinal solar notches
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const inner = radii[rIdx] - 5;
        const outer = radii[rIdx] + (k % 3 === 0 ? 11 : 5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Act 2 (2.2s - 6.6s): Towering Vertical Sun-Beam Pillar splitting the entire viewport!
  if (s >= 2.2) {
    const pillarT = easeOutCubic((s - 2.2) / 0.85);
    const fadeOut = s > 6.5 ? 1 - easeOutCubic((s - 6.5) / 1.2) * 0.55 : 1;
    const beamHalfW = W * (0.04 + 0.15 * Math.sin(clamp01((s - 2.2) / 4.2) * Math.PI * 0.7)) * fadeOut;
    const beamH = H * pillarT;
    const beamGrad = ctx.createLinearGradient(cx - beamHalfW * 2.2, 0, cx + beamHalfW * 2.2, 0);
    beamGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    beamGrad.addColorStop(0.32, `rgba(251, 191, 36, ${0.42 * fadeOut})`);
    beamGrad.addColorStop(0.5, `rgba(255, 251, 235, ${0.9 * fadeOut})`);
    beamGrad.addColorStop(0.68, `rgba(251, 191, 36, ${0.42 * fadeOut})`);
    beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(cx - beamHalfW * 2.2, 0, beamHalfW * 4.4, beamH);
  }

  // Dark eclipse core disk
  ctx.fillStyle = '#09070a';
  ctx.beginPath();
  ctx.arc(cx, eclipseY, eclipseR * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Act 3 (4.2s - 6.45s): Iconic Silhouette Reveal + 6 Symmetrical Golden Lance-Rays Igniting!
  if (s >= 4.2) {
    const rayAngles = [-2.42, -2.04, -1.72, -1.42, -1.10, -0.72];
    for (let i = 0; i < 6; i++) {
      const startRay = 4.65 + i * 0.24;
      if (s < startRay) continue;
      const rt = easeOutCubic((s - startRay) / 0.35);
      const a = rayAngles[i];
      ctx.save();
      ctx.translate(cx, eclipseY + H * 0.08);
      ctx.rotate(a + Math.PI / 2);
      const rayGrad = ctx.createLinearGradient(0, 0, 0, -H * 0.56 * rt);
      rayGrad.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
      rayGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.65)');
      rayGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10 * rt, -H * 0.56 * rt);
      ctx.lineTo(10 * rt, -H * 0.56 * rt);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Expanding halo shockwave per ray
      const waveT = clamp01((s - startRay) / 0.7);
      if (waveT < 1) {
        ctx.strokeStyle = `rgba(255, 251, 235, ${(1 - waveT) * 0.55})`;
        ctx.lineWidth = 2.5 * (1 - waveT);
        ctx.beginPath();
        ctx.arc(cx, eclipseY, eclipseR * (0.9 + waveT * 2.2), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Silhouette rising cleanly inside the solar core (4.2s -> 6.45s), then FULL character!
    const revealPhase = s >= 6.45;
    const appearT = easeOutCubic((s - 4.2) / 0.85);
    const charH = Math.min(H * 0.62, W * 1.12);
    const charY = H * 0.49 - (1 - appearT) * 28;

    if (!revealPhase) {
      drawCharacterFitted(ctx, 'solaris', cx, charY, charH, {
        mode: 'silhouette',
        tint: '#09070a',
        alpha: appearT,
        shadowColor: '#fbbf24',
        shadowBlur: 28
      });
    } else {
      const revT = easeOutCubic((s - 6.45) / 0.55);
      drawCharacterFitted(ctx, 'solaris', cx, charY, charH * (1.06 - revT * 0.06), {
        mode: 'full',
        alpha: 1,
        breathePhase: s * 2.1,
        shadowColor: 'rgba(251, 191, 36, 0.75)',
        shadowBlur: 32
      });
    }
  }

  // Incandescent white-gold unveil flash at 6.45s
  if (s >= 6.38 && s <= 7.25) {
    const flash = s < 6.52 ? clamp01((s - 6.38) / 0.14) : 1 - easeOutCubic((s - 6.52) / 0.73);
    ctx.fillStyle = `rgba(255, 251, 235, ${flash * 0.92})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Act 4 (6.75s - 8.6s): Symmetrical Golden Cathedral Title Plaque
  if (s >= 6.75) {
    const ch = getCharacterById('solaris');
    const tt = easeOutCubic((s - 6.75) / 0.65);
    ctx.save();
    ctx.globalAlpha = tt;
    const bottomY = H * 0.85;
    // Filigree divider line
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 110 * tt, bottomY - 38);
    ctx.lineTo(cx + 110 * tt, bottomY - 38);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillText('★★★★★   S O L A R I S', cx, bottomY - 48);
    ctx.fillStyle = '#fffbeb';
    ctx.font = '700 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(ch.name, cx, bottomY - 6);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
    ctx.font = '500 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(ch.title, cx, bottomY + 18);
    ctx.restore();
  }
}

// ============================================================================
// 2. NEREID (8600ms) — ABYSSAL CURRENT & BIOLUMINESCENT SURGE
// Composition: Diagonal Flowing S-Curve Underwater Pan (Lower-Left -> Upper-Right)
// Palette: Deep Prussian Blue / Electric Cyan / Seafoam Jade / Pearl Iridescence
// Motion: Undulating Caustic Light Shafts -> Sweeping Silk Wave Ribbons -> Harp Sonic Ripples
// ============================================================================
function renderNereidCinematic(ctx, W, H, tMs, durMs, firedBeats, onBeat) {
  const s = tMs / 1000;

  fireBeat(firedBeats, 'open', onBeat, 'nereid');
  if (s >= 2.15) fireBeat(firedBeats, 'surge', onBeat, 'nereid');
  if (s >= 4.55) fireBeat(firedBeats, 'harp', onBeat, 'nereid');
  if (s >= 6.55) fireBeat(firedBeats, 'reveal', onBeat, 'nereid');

  // Deep abyssal oceanic gradient (angled diagonally!)
  const bg = ctx.createLinearGradient(0, H, W, 0);
  bg.addColorStop(0, '#020814');
  bg.addColorStop(0.5, '#041c32');
  bg.addColorStop(1, '#083344');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Swaying diagonal underwater caustic sunlight shafts piercing from upper-right!
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const baseX = W * (0.15 + i * 0.16) + Math.sin(s * 0.9 + i * 1.3) * 26;
    const beamW = 28 + (i % 3) * 22;
    const alpha = (0.06 + 0.05 * Math.sin(s * 1.8 + i)) * easeOutCubic(s / 1.4);
    const grad = ctx.createLinearGradient(baseX + 120, 0, baseX - 180, H);
    grad.addColorStop(0, `rgba(165, 243, 252, ${alpha * 2.2})`);
    grad.addColorStop(0.6, `rgba(34, 211, 238, ${alpha})`);
    grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX + 80, -20);
    ctx.lineTo(baseX + 80 + beamW, -20);
    ctx.lineTo(baseX - 160 + beamW * 2.1, H + 20);
    ctx.lineTo(baseX - 160, H + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rising glowing bubbles & bioluminescent plankton drifting diagonally lower-left -> upper-right
  ctx.save();
  for (let i = 0; i < 64; i++) {
    const drift = s * (32 + hash(i * 5) * 44);
    const bx = (hash(i * 5 + 1) * W + drift * 0.45 + Math.sin(s * 2 + i) * 14) % (W + 40) - 20;
    const by = (H + hash(i * 5 + 2) * H - drift) % (H + 40) - 20;
    const r = 1.4 + hash(i * 5 + 3) * 3.8;
    ctx.strokeStyle = `rgba(165, 243, 252, ${0.25 + hash(i) * 0.5})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.55)';
      ctx.fill();
    }
  }
  ctx.restore();

  // Act 2 (1.8s - 8.6s): Flowing S-Curve Silk Tidal Ribbons sweeping across the frame
  if (s >= 1.5) {
    const ribbonIn = easeOutCubic((s - 1.5) / 1.4);
    ctx.save();
    for (let r = 0; r < 4; r++) {
      const yBase = H * (0.26 + r * 0.17);
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 14) {
        const nx = x / W;
        const wave = Math.sin(nx * 5.2 - s * (2.2 + r * 0.35) + r * 1.4) * (28 + r * 8) * ribbonIn;
        const diagOffset = (0.5 - nx) * H * 0.26;
        const y = yBase + diagOffset + wave;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = r % 2 === 0
        ? `rgba(34, 211, 238, ${0.42 * ribbonIn})`
        : `rgba(45, 212, 191, ${0.32 * ribbonIn})`;
      ctx.lineWidth = 10 - r * 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Luminous translucent star-jellyfish silhouettes pulsing diagonally upward (2.1s - 6.6s)
  if (s >= 2.1 && s <= 7.2) {
    const jfAlpha = s < 5.8 ? easeOutCubic((s - 2.1) / 0.8) : 1 - easeOutCubic((s - 5.8) / 1.4);
    ctx.save();
    ctx.globalAlpha = jfAlpha * 0.65;
    for (let j = 0; j < 5; j++) {
      const jt = s - 2.1 - j * 0.32;
      if (jt < 0) continue;
      const jx = W * (0.14 + j * 0.18) + jt * 28;
      const jy = H * 0.92 - jt * (65 + j * 12);
      const pulse = 1 + Math.sin(s * 5 + j) * 0.12;
      ctx.strokeStyle = '#67e8f9';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(jx, jy, 16 * pulse, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let t = -2; t <= 2; t++) {
        ctx.beginPath();
        ctx.moveTo(jx + t * 5, jy);
        ctx.quadraticCurveTo(jx + t * 5 + Math.sin(s * 6 + t) * 8, jy + 18, jx + t * 4, jy + 34);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Act 3 (4.3s - 6.55s): Backlit Crescent Wave Parts -> Nereid Silhouette & Harp Sonic Ripples
  if (s >= 4.3) {
    const glideT = easeOutCubic((s - 4.3) / 1.15);
    const charH = Math.min(H * 0.61, W * 1.1);
    const startX = W * 0.28;
    const endX = W * 0.51;
    const startY = H * 0.62;
    const endY = H * 0.48;
    const nx = startX + (endX - startX) * glideT;
    const ny = startY + (endY - startY) * glideT + Math.sin(s * 2.4) * 7;

    // Backlit cyan tidal crescent behind her
    const tideGlow = ctx.createRadialGradient(nx, ny, 14, nx, ny, W * 0.56);
    tideGlow.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
    tideGlow.addColorStop(0.35, 'rgba(34, 211, 238, 0.45)');
    tideGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = tideGlow;
    ctx.beginPath();
    ctx.arc(nx, ny, W * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Harp sonic ripple rings emanating from her crescent harp (4.55s+)
    for (let k = 0; k < 4; k++) {
      const startR = 4.6 + k * 0.36;
      if (s < startR) continue;
      const wt = clamp01((s - startR) / 1.1);
      ctx.strokeStyle = `rgba(165, 243, 252, ${(1 - wt) * 0.8})`;
      ctx.lineWidth = 2.4 * (1 - wt);
      ctx.beginPath();
      ctx.ellipse(nx + W * 0.14, ny - H * 0.02, 24 + wt * W * 0.55, 16 + wt * W * 0.34, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (s < 6.55) {
      drawCharacterFitted(ctx, 'nereid', nx, ny, charH, {
        mode: 'silhouette',
        tint: '#031224',
        alpha: glideT,
        shadowColor: '#22d3ee',
        shadowBlur: 30
      });
    } else {
      drawCharacterFitted(ctx, 'nereid', nx, ny, charH, {
        mode: 'full',
        alpha: 1,
        breathePhase: s * 1.9,
        shadowColor: 'rgba(34, 211, 238, 0.72)',
        shadowBlur: 34
      });
    }
  }

  // Pearl-cyan bioluminescent wave bloom at 6.55s
  if (s >= 6.45 && s <= 7.35) {
    const flash = s < 6.62 ? clamp01((s - 6.45) / 0.17) : 1 - easeOutCubic((s - 6.62) / 0.73);
    ctx.fillStyle = `rgba(224, 242, 254, ${flash * 0.88})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Act 4 (6.85s - 8.6s): Flowing Wave-Crest Calligraphy Title (Asymmetric Lower-Left Anchor)
  if (s >= 6.85) {
    const ch = getCharacterById('nereid');
    const tt = easeOutCubic((s - 6.85) / 0.7);
    ctx.save();
    ctx.globalAlpha = tt;
    const tx = W * 0.1 + (1 - tt) * 24;
    const ty = H * 0.84;

    // Gentle sinusoidal wave underline
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let x = 0; x <= W * 0.76 * tt; x += 8) {
      const y = ty + 28 + Math.sin(x * 0.05 - s * 3) * 3;
      if (x === 0) ctx.moveTo(tx + x, y);
      else ctx.lineTo(tx + x, y);
    }
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#67e8f9';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillText('★★★★★   N E R E I D', tx, ty - 34);
    ctx.fillStyle = '#f0f9ff';
    ctx.font = '700 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(ch.name, tx, ty - 2);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.9)';
    ctx.font = '500 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(ch.title, tx, ty + 20);
    ctx.restore();
  }
}

// ============================================================================
// 3. VESPER (8800ms) — SHATTERED CLOCKWORK & BLADE SLASH
// Composition: High-Contrast Kinetic Diagonal Cut-Ins & Split-Screen Slashes
// Palette: Gunmetal Charcoal / Volcanic Crimson / Razor Ink-White
// Motion: Staccato Clockwork Ticks -> Monochrome Time-Freeze -> 3 Violent Blade Slashes -> Impact Recoil
// ============================================================================
function renderVesperCinematic(ctx, W, H, tMs, durMs, firedBeats, onBeat) {
  const cx = W * 0.5;
  const cy = H * 0.45;
  const s = tMs / 1000;

  // Staccato ticks at 0.15, 0.58, 1.01, 1.44, 1.87s
  for (let k = 0; k < 5; k++) {
    if (s >= 0.15 + k * 0.43) fireBeat(firedBeats, `tick_${k}`, onBeat, 'vesper');
  }
  if (s >= 2.2) fireBeat(firedBeats, 'snap', onBeat, 'vesper');
  if (s >= 4.45) fireBeat(firedBeats, 'slash_0', onBeat, 'vesper');
  if (s >= 5.05) fireBeat(firedBeats, 'slash_1', onBeat, 'vesper');
  if (s >= 5.65) fireBeat(firedBeats, 'slash_2', onBeat, 'vesper');
  if (s >= 6.6) fireBeat(firedBeats, 'reveal', onBeat, 'vesper');

  // Kinetic impact micro-shake on ticks, snap, slashes, and landing!
  let shakeAmp = 0;
  for (const impactTime of [0.58, 1.01, 1.44, 1.87, 2.2, 4.45, 5.05, 5.65, 6.6]) {
    const dt = s - impactTime;
    if (dt >= 0 && dt < 0.24) {
      const strength = impactTime >= 4.4 ? 11 : impactTime === 2.2 ? 9 : 3.5;
      shakeAmp = Math.max(shakeAmp, (1 - dt / 0.24) * strength);
    }
  }
  const shakeX = shakeAmp ? Math.sin(s * 145) * shakeAmp : 0;
  const shakeY = shakeAmp ? Math.cos(s * 173) * shakeAmp : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Monochrome Time-Freeze inversion window (2.2s -> 2.48s)
  const isInvertedFreeze = s >= 2.2 && s < 2.46;
  ctx.fillStyle = isInvertedFreeze ? '#fafafa' : '#09070a';
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Subtle crimson vignette pulse
  if (!isInvertedFreeze) {
    const vig = ctx.createRadialGradient(cx, cy, 20, cx, cy, H * 0.78);
    vig.addColorStop(0, s >= 6.5 ? 'rgba(185, 28, 28, 0.52)' : 'rgba(127, 29, 29, 0.34)');
    vig.addColorStop(0.65, 'rgba(24, 24, 27, 0.2)');
    vig.addColorStop(1, 'rgba(9, 7, 10, 0.98)');
    ctx.fillStyle = vig;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }

  // Act 1 & 2 (0.0s - 5.65s): Colossal Shattering Clockface!
  if (s < 6.65) {
    const splitAmount = s >= 5.65 ? easeOutCubic((s - 5.65) / 0.7) * 84 : s >= 5.05 ? 24 : s >= 4.45 ? 10 : 0;
    const tickCount = Math.min(5, Math.floor(Math.max(0, s - 0.15) / 0.43) + 1);
    const clockScale = 1 + tickCount * 0.045;
    const clockR = W * 0.43 * clockScale;

    for (const half of [-1, 1]) {
      ctx.save();
      // Split clock diagonally along the 3rd slash plane!
      ctx.beginPath();
      if (half === -1) {
        ctx.moveTo(-40, -40); ctx.lineTo(W + 40, -40); ctx.lineTo(W + 40, H * 0.22); ctx.lineTo(-40, H * 0.78);
      } else {
        ctx.moveTo(-40, H * 0.78); ctx.lineTo(W + 40, H * 0.22); ctx.lineTo(W + 40, H + 40); ctx.lineTo(-40, H + 40);
      }
      ctx.closePath();
      ctx.clip();
      ctx.translate(cx + half * splitAmount * 0.75, cy - half * splitAmount * 0.55);

      const fg = isInvertedFreeze ? '#09090b' : '#ef4444';
      const subFg = isInvertedFreeze ? '#3f3f46' : 'rgba(250, 250, 250, 0.28)';

      ctx.strokeStyle = fg;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, clockR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = subFg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, clockR * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      // 12 stark clock hour markers
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.strokeStyle = h === 0 ? '#fafafa' : fg;
        ctx.lineWidth = h % 3 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * clockR * 0.78, Math.sin(a) * clockR * 0.78);
        ctx.lineTo(Math.cos(a) * clockR * 0.96, Math.sin(a) * clockR * 0.96);
        ctx.stroke();
      }

      // Staccato jerking clock hands snapping to XII (midnight!)
      const handAngle = s >= 2.2
        ? -Math.PI / 2
        : -Math.PI / 2 - (5 - tickCount) * 0.22;
      ctx.strokeStyle = isInvertedFreeze ? '#09090b' : '#fafafa';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(handAngle) * clockR * 0.78, Math.sin(handAngle) * clockR * 0.78);
      ctx.stroke();

      // Glowing crimson eye-slit flickering behind clock center on ticks 3-5
      if (tickCount >= 3 && s < 2.2 && (s * 12) % 2 > 0.6) {
        ctx.strokeStyle = '#ff1e42';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-26, -6);
        ctx.lineTo(42, -16);
        ctx.stroke();
      }

      // Racing jagged crimson fracture cracks across glass (2.3s+)
      if (s >= 2.3) {
        const crackT = easeOutCubic((s - 2.3) / 1.4);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.6;
        for (let c = 0; c < 7; c++) {
          const ang = (c / 7) * Math.PI * 2 + 0.35;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          const midR = clockR * 0.55 * crackT;
          const endR = clockR * 1.15 * crackT;
          ctx.lineTo(Math.cos(ang + 0.14) * midR, Math.sin(ang + 0.14) * midR);
          ctx.lineTo(Math.cos(ang - 0.08) * endR, Math.sin(ang - 0.08) * endR);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // Act 3 (4.45s - 6.6s): THREE VIOLENT KINETIC DIAGONAL BLADE SLASHES!
  const slashSpecs = [
    { t: 4.45, x1: -20, y1: H * 0.18, x2: W + 20, y2: H * 0.68, color: '#ef4444' },
    { t: 5.05, x1: W + 20, y1: H * 0.16, x2: -20, y2: H * 0.62, color: '#fafafa' },
    { t: 5.65, x1: -20, y1: H * 0.78, x2: W + 20, y2: H * 0.22, color: '#ff1e42' }
  ];
  for (let i = 0; i < slashSpecs.length; i++) {
    const sp = slashSpecs[i];
    if (s < sp.t) continue;
    const dt = s - sp.t;
    if (dt > 0.9) continue;
    const drawT = easeOutCubic(dt / 0.12);
    const fadeT = 1 - clamp01((dt - 0.12) / 0.78);
    const ex = sp.x1 + (sp.x2 - sp.x1) * drawT;
    const ey = sp.y1 + (sp.y2 - sp.y1) * drawT;

    ctx.save();
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = (i === 2 ? 36 : 22) * fadeT;
    ctx.globalAlpha = fadeT;
    ctx.beginPath();
    ctx.moveTo(sp.x1, sp.y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = (i === 2 ? 10 : 6) * fadeT;
    ctx.beginPath();
    ctx.moveTo(sp.x1, sp.y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }

  // Vesper's Jagged Silhouetted Lunge locks in behind the 3rd slash (5.68s -> 6.6s), then FULL Illustration!
  if (s >= 5.68) {
    const charH = Math.min(H * 0.62, W * 1.12);

    // Exploding razor-sharp crimson glass shards & clock gears flying outward in slow motion!
    ctx.save();
    const burstS = s - 5.68;
    for (let i = 0; i < 42; i++) {
      const ang = hash(i * 4 + 1) * Math.PI * 2;
      const spd = 48 + hash(i * 4 + 2) * 140;
      const dist = Math.pow(burstS, 0.75) * spd;
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist;
      const sz = 4 + hash(i * 4 + 3) * 14;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang + burstS * (2 + hash(i) * 4));
      ctx.fillStyle = i % 3 === 0 ? '#fafafa' : i % 2 === 0 ? '#ef4444' : '#27272a';
      ctx.globalAlpha = clamp01(1 - burstS / 3.4);
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.6, sz * 0.4);
      ctx.lineTo(-sz * 0.5, sz * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (s < 6.6) {
      const silT = easeOutBack((s - 5.68) / 0.45);
      // Dramatic crimson diagonal backdrop band behind silhouette
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.64);
      ctx.lineTo(W, H * 0.22);
      ctx.lineTo(W, H * 0.42);
      ctx.lineTo(0, H * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      drawCharacterFitted(ctx, 'vesper', cx, H * 0.49, charH * (0.9 + silT * 0.1), {
        mode: 'silhouette',
        tint: '#09090b',
        shadowColor: '#ef4444',
        shadowBlur: 34
      });
    } else {
      const landT = easeOutCubic((s - 6.6) / 0.35);
      // Bold diagonal crimson kinetic speed-band
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.66);
      ctx.lineTo(W, H * 0.20);
      ctx.lineTo(W, H * 0.44);
      ctx.lineTo(0, H * 0.90);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      drawCharacterFitted(ctx, 'vesper', cx + (1 - landT) * 34, H * 0.49, charH * (1.12 - landT * 0.12), {
        mode: 'full',
        breathePhase: s * 3.1,
        shadowColor: 'rgba(239, 68, 68, 0.82)',
        shadowBlur: 32
      });
    }
  }

  // Stark razor crimson-white impact flash at 6.6s
  if (s >= 6.55 && s <= 7.2) {
    const flash = s < 6.66 ? clamp01((s - 6.55) / 0.11) : 1 - easeOutCubic((s - 6.66) / 0.54);
    ctx.fillStyle = `rgba(255, 241, 242, ${flash * 0.9})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }

  // Act 4 (6.95s - 8.8s): Sharp Angular Diagonal Crimson Title Stamp (Lower-Right Anchor)
  if (s >= 6.95) {
    const ch = getCharacterById('vesper');
    const tt = easeOutCubic((s - 6.95) / 0.45);
    ctx.save();
    ctx.globalAlpha = tt;
    const tx = W * 0.9 - (1 - tt) * 36;
    const ty = H * 0.85;

    // Skewed crimson stamp ribbon
    ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.beginPath();
    ctx.moveTo(tx - 210 * tt, ty - 28);
    ctx.lineTo(tx + 8, ty - 34);
    ctx.lineTo(tx - 4, ty + 6);
    ctx.lineTo(tx - 222 * tt, ty + 12);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fca5a5';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText('V E S P E R   ★★★★★', tx, ty - 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(ch.name, tx - 8, ty - 3);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = '600 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(ch.title, tx, ty + 28);
    ctx.restore();
  }

  ctx.restore();
}

export function renderFiveStarCinematic(ctx, W, H, characterId, elapsedMs, durationMs, firedBeats, onBeat) {
  if (characterId === 'nereid') {
    renderNereidCinematic(ctx, W, H, elapsedMs, durationMs, firedBeats, onBeat);
  } else if (characterId === 'vesper') {
    renderVesperCinematic(ctx, W, H, elapsedMs, durationMs, firedBeats, onBeat);
  } else {
    renderSolarisCinematic(ctx, W, H, elapsedMs, durationMs, firedBeats, onBeat);
  }
}
