// Deterministic FNV-1a 32-bit state hasher for SimState verification.
// Hashes every authoritative field of SimState in strict canonical order.

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function mixInt(h, v) {
  const n = v | 0;
  h ^= n & 0xff;
  h = Math.imul(h, FNV_PRIME);
  h ^= (n >>> 8) & 0xff;
  h = Math.imul(h, FNV_PRIME);
  h ^= (n >>> 16) & 0xff;
  h = Math.imul(h, FNV_PRIME);
  h ^= (n >>> 24) & 0xff;
  h = Math.imul(h, FNV_PRIME);
  return h >>> 0;
}

function mixString(h, s) {
  if (!s) return mixInt(h, 0);
  h = mixInt(h, s.length);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i) & 0xff;
    h = Math.imul(h, FNV_PRIME);
  }
  return h >>> 0;
}

export function hashSimState(state) {
  let h = FNV_OFFSET;
  h = mixInt(h, state.frame);
  h = mixInt(h, state.rng);
  h = mixInt(h, state.round);
  h = mixInt(h, state.roundPhase);
  h = mixInt(h, state.roundTimer);
  h = mixInt(h, state.phaseTimer);
  h = mixInt(h, state.hitstop);
  h = mixInt(h, state.winner);
  h = mixInt(h, state.scores[0]);
  h = mixInt(h, state.scores[1]);
  h = mixInt(h, state.nextProjId);

  // Super freeze state
  const sf = state.superFreeze;
  h = mixInt(h, sf.active ? 1 : 0);
  h = mixInt(h, sf.owner);
  h = mixString(h, sf.superId);
  h = mixInt(h, sf.startFrame);
  h = mixInt(h, sf.duration);
  h = mixInt(h, sf.elapsed);
  h = mixInt(h, sf.totalCinematic);

  // Both fighters
  for (let i = 0; i < 2; i++) {
    const f = state.fighters[i];
    h = mixInt(h, f.id);
    h = mixString(h, f.charId);
    h = mixInt(h, f.x);
    h = mixInt(h, f.y);
    h = mixInt(h, f.vx);
    h = mixInt(h, f.vy);
    h = mixInt(h, f.facing);
    h = mixInt(h, f.hp);
    h = mixInt(h, f.maxHp);
    h = mixInt(h, f.meter);
    h = mixInt(h, f.state);
    h = mixInt(h, f.stateFrame);
    h = mixString(h, f.moveId);
    h = mixInt(h, f.moveFrame);
    h = mixInt(h, f.moveHitCount);
    h = mixInt(h, f.moveConnected);
    h = mixInt(h, f.moveBlocked);
    h = mixInt(h, f.stunFrames);
    h = mixInt(h, f.invulnFrames);
    h = mixInt(h, f.armorHits);
    h = mixInt(h, f.comboCount);
    h = mixInt(h, f.comboDamage);
    h = mixInt(h, f.comboInitialScale);
    h = mixInt(h, f.throwTechTimer);
    h = mixInt(h, f.jumpDir);
    h = mixInt(h, f.prevInput);
    h = mixInt(h, f.bufferedBits);
    h = mixInt(h, f.bufferedTimer);
    h = mixInt(h, f.superCinematicFrames);
    h = mixString(h, f.superCinematicId);
    h = mixInt(h, f.superCinematicStart);
    // Input history ring
    h = mixInt(h, f.histHead);
    for (let k = 0; k < f.histDir.length; k++) {
      h = mixInt(h, f.histDir[k]);
      h = mixInt(h, f.histBtn[k]);
    }
  }

  // Projectiles
  h = mixInt(h, state.projectiles.length);
  for (let i = 0; i < state.projectiles.length; i++) {
    const p = state.projectiles[i];
    h = mixInt(h, p.id);
    h = mixInt(h, p.owner);
    h = mixString(h, p.kind);
    h = mixInt(h, p.x);
    h = mixInt(h, p.y);
    h = mixInt(h, p.vx);
    h = mixInt(h, p.vy);
    h = mixInt(h, p.facing);
    h = mixInt(h, p.life);
    h = mixInt(h, p.hitsLeft);
    h = mixInt(h, p.hitCooldown);
    h = mixInt(h, p.damage);
    h = mixInt(h, p.hitstun);
    h = mixInt(h, p.blockstun);
    h = mixInt(h, p.hitstop);
    h = mixInt(h, p.pushback);
    h = mixInt(h, p.chipDamage);
    h = mixInt(h, p.w);
    h = mixInt(h, p.h);
    h = mixInt(h, p.isSuper ? 1 : 0);
    h = mixInt(h, p.hitIndex);
  }

  return h >>> 0;
}

export function formatHash(h) {
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}
