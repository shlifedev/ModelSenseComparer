// Float64 Free-Flight Camera Controller with Automatic Altitude-Scaled Speed,
// Mouse-Drag Look, Direct Sun Dragging, Horizon Leveling, and Terrain Collision Clamping.

import { PLANET_RADIUS } from './constants.js';
import {
  addScaled3,
  cross3,
  dot3,
  len3,
  normalize3,
  rotateAxis,
  clamp,
  localENU,
} from './math.js';
import { sampleTerrainElevationExact } from './terrain.js';

export class CameraController {
  constructor(canvas, onUserTakeover, onSunChange) {
    this.canvas = canvas;
    this.onUserTakeover = onUserTakeover;
    this.onSunChange = onSunChange;

    // Float64 ECEF world position (meters) and orthonormal orientation basis
    this.pos = [PLANET_RADIUS + 8000000.0, 0, 0];
    this.forward = [-1, 0, 0];
    this.up = [0, 1, 0];
    this.right = [0, 0, 1];
    this.fovDeg = 55.0;

    // Free flight dynamics
    this.speedMultiplier = 1.0;
    this.currentSpeed = 0.0;
    this.altitudeAboveGround = 8000000.0;
    this.altitudeAboveSea = 8000000.0;

    this.keys = new Set();
    this.draggingLook = false;
    this.draggingSun = false;
    this.lastX = 0;
    this.lastY = 0;

    // Sun spherical parameters in local Hero frame (updated by presets or user drag!)
    this.sunDir = normalize3([0.5, 0.3, 0.8]);

    this._bindEvents();
  }

  setPose(posF64, targetF64, upHint = null) {
    this.pos = [posF64[0], posF64[1], posF64[2]];
    const fwd = normalize3([
      targetF64[0] - posF64[0],
      targetF64[1] - posF64[1],
      targetF64[2] - posF64[2],
    ]);
    let up = upHint ? normalize3(upHint) : normalize3(this.pos);
    if (Math.abs(dot3(fwd, up)) > 0.995) {
      up = Math.abs(fwd[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    }
    const right = normalize3(cross3(fwd, up));
    up = normalize3(cross3(right, fwd));
    this.forward = fwd;
    this.right = right;
    this.up = up;
    this.updateAltitudes();
  }

  setPoseFromAngles(posF64, azimuthRadFromEast, pitchRad) {
    this.pos = [posF64[0], posF64[1], posF64[2]];
    const { east, north, up } = localENU(posF64);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);
    const cosA = Math.cos(azimuthRadFromEast);
    const sinA = Math.sin(azimuthRadFromEast);

    const horiz = [
      east[0] * cosA + north[0] * sinA,
      east[1] * cosA + north[1] * sinA,
      east[2] * cosA + north[2] * sinA,
    ];
    this.forward = normalize3([
      horiz[0] * cosP + up[0] * sinP,
      horiz[1] * cosP + up[1] * sinP,
      horiz[2] * cosP + up[2] * sinP,
    ]);
    this.right = normalize3(cross3(this.forward, up));
    this.up = normalize3(cross3(this.right, this.forward));
    this.updateAltitudes();
  }

  levelHorizon() {
    const radialUp = normalize3(this.pos);
    if (Math.abs(dot3(this.forward, radialUp)) > 0.995) return;
    this.right = normalize3(cross3(this.forward, radialUp));
    this.up = normalize3(cross3(this.right, this.forward));
  }

  updateAltitudes() {
    const r = len3(this.pos);
    const dir = [this.pos[0] / r, this.pos[1] / r, this.pos[2] / r];
    this.altitudeAboveSea = r - PLANET_RADIUS;
    const terrainElev = sampleTerrainElevationExact(dir[0], dir[1], dir[2]);
    const surfaceElev = Math.max(0.0, terrainElev);
    this.altitudeAboveGround = this.altitudeAboveSea - surfaceElev;
    return surfaceElev;
  }

  // Automatic altitude-scaled flight speed across 7 orders of magnitude (2m -> 20,000km)
  computeAutoSpeed() {
    const h = Math.max(1.5, this.altitudeAboveGround);
    // Walking/hover speed ~2.8 m/s at 2m, smoothly scaling linearly with altitude up to 4,500 km/s in orbit!
    const base = clamp(h * 0.52 + 1.6, 2.5, 4500000.0);
    return base * this.speedMultiplier;
  }

  update(dtSec, allowControl = true) {
    if (!allowControl) {
      this.updateAltitudes();
      this.currentSpeed = 0;
      return;
    }

    const dt = Math.min(dtSec, 0.1);
    const speed = this.computeAutoSpeed();
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 3.2 : 1.0;
    const fine = this.keys.has('AltLeft') || this.keys.has('AltRight') ? 0.25 : 1.0;
    const v = speed * boost * fine;

    let moveF = 0, moveR = 0, moveU = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;
    if (this.keys.has('KeyE') || this.keys.has('Space')) moveU += 1;
    if (this.keys.has('KeyQ') || this.keys.has('KeyC')) moveU -= 1;

    const moving = (moveF !== 0 || moveR !== 0 || moveU !== 0);
    if (moving) {
      if (this.onUserTakeover) this.onUserTakeover();
      const radialUp = normalize3(this.pos);
      const step = v * dt;
      this.pos = addScaled3(this.pos, this.forward, moveF * step);
      this.pos = addScaled3(this.pos, this.right, moveR * step);
      this.pos = addScaled3(this.pos, radialUp, moveU * step);
      this.currentSpeed = v;

      // Gently re-align horizon up when flying inside atmosphere (< 150km) so camera stays intuitively upright
      if (this.altitudeAboveSea < 150000.0) {
        const newUp = normalize3(this.pos);
        if (Math.abs(dot3(this.forward, newUp)) < 0.98) {
          const targetRight = normalize3(cross3(this.forward, newUp));
          const blend = Math.min(1.0, dt * 4.5);
          this.right = normalize3([
            this.right[0] * (1 - blend) + targetRight[0] * blend,
            this.right[1] * (1 - blend) + targetRight[1] * blend,
            this.right[2] * (1 - blend) + targetRight[2] * blend,
          ]);
          this.up = normalize3(cross3(this.right, this.forward));
        }
      }
    } else {
      this.currentSpeed = 0;
    }

    // Clamp camera safely above terrain/ocean surface (minimum 1.6m above ground/sea)
    const surfElev = this.updateAltitudes();
    const minAlt = surfElev + 1.6;
    if (this.altitudeAboveSea < minAlt) {
      const dir = normalize3(this.pos);
      const targetR = PLANET_RADIUS + minAlt;
      this.pos = [dir[0] * targetR, dir[1] * targetR, dir[2] * targetR];
      this.updateAltitudes();
    }
    // Clamp max orbital distance to 32,000 km
    const maxR = PLANET_RADIUS + 32000000.0;
    const curR = len3(this.pos);
    if (curR > maxR) {
      const s = maxR / curR;
      this.pos = [this.pos[0] * s, this.pos[1] * s, this.pos[2] * s];
      this.updateAltitudes();
    }
  }

  rotateLook(dx, dy) {
    const sens = 0.0032;
    const yaw = -dx * sens;
    const pitch = -dy * sens;

    // Yaw around local radial up when near surface, or camera up when in deep space
    const yawAxis = this.altitudeAboveSea < 400000.0 ? normalize3(this.pos) : this.up;
    this.forward = normalize3(rotateAxis(this.forward, yawAxis, yaw));
    this.right = normalize3(rotateAxis(this.right, yawAxis, yaw));
    this.up = normalize3(cross3(this.right, this.forward));

    // Pitch around camera right (clamped softly near surface to prevent flipping)
    const nextFwd = normalize3(rotateAxis(this.forward, this.right, pitch));
    if (this.altitudeAboveSea < 400000.0) {
      const radialUp = normalize3(this.pos);
      if (Math.abs(dot3(nextFwd, radialUp)) < 0.992) {
        this.forward = nextFwd;
        this.up = normalize3(cross3(this.right, this.forward));
      }
    } else {
      this.forward = nextFwd;
      this.up = normalize3(cross3(this.right, this.forward));
    }
  }

  dragSun(dx, dy) {
    const sens = 0.0045;
    // Rotate sun around camera's local radial up (azimuth) and camera right/tangent (elevation)
    const radialUp = normalize3(this.pos);
    let s = rotateAxis(this.sunDir, radialUp, -dx * sens);
    const elevAxis = normalize3(cross3(radialUp, s));
    if (len3(elevAxis) > 0.01) {
      s = rotateAxis(s, elevAxis, -dy * sens);
    }
    this.sunDir = normalize3(s);
    if (this.onSunChange) this.onSunChange(this.sunDir);
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.levelHorizon();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
      // Right-click OR Shift+Left-click drags the Sun directly in the sky!
      if (e.button === 2 || e.shiftKey) {
        this.draggingSun = true;
      } else if (e.button === 0) {
        this.draggingLook = true;
        if (this.onUserTakeover) this.onUserTakeover();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.draggingLook && !this.draggingSun) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      if (this.draggingSun) {
        this.dragSun(dx, dy);
      } else if (this.draggingLook) {
        this.rotateLook(dx, dy);
      }
    });

    const endDrag = () => {
      this.draggingLook = false;
      this.draggingSun = false;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      // Wheel smoothly adjusts flight speed multiplier (0.1x .. 10x)
      const factor = Math.exp(-e.deltaY * 0.0012);
      this.speedMultiplier = clamp(this.speedMultiplier * factor, 0.12, 12.0);
    }, { passive: false });
  }
}
