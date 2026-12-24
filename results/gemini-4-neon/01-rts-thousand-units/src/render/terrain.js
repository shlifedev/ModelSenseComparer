// Procedural Map Terrain Texture generator (2048x2048 full-map + 256x256 minimap base).
// Draws stylized sci-fi terrain with elevation cliffs, ramps, water shorelines, and metal bridges.

import {
  MAP_W, MAP_H,
  TERRAIN_WATER, TERRAIN_LOW, TERRAIN_HIGH, TERRAIN_RAMP, TERRAIN_BRIDGE,
} from '../sim/constants.js';

export const TERRAIN_TEX_SIZE = 2048; // 16px per tile (128 * 16 = 2048)
const PX_PER_TILE = TERRAIN_TEX_SIZE / MAP_W; // 16

function hash2d(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) & 255;
}

export function createTerrainTextures(map) {
  const canvas = document.createElement('canvas');
  canvas.width = TERRAIN_TEX_SIZE;
  canvas.height = TERRAIN_TEX_SIZE;
  const ctx = canvas.getContext('2d');

  const miniCanvas = document.createElement('canvas');
  miniCanvas.width = MAP_W;
  miniCanvas.height = MAP_H;
  const mctx = miniCanvas.getContext('2d');
  const mImg = mctx.createImageData(MAP_W, MAP_H);
  const md = mImg.data;

  const terrain = map.terrain;
  const walkable = map.baseWalkable;

  // Draw tile-by-tile terrain with subtle procedural noise & elevation depth
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const idx = y * MAP_W + x;
      const t = terrain[idx];
      const w = walkable[idx];
      const h = hash2d(x, y);
      const v = (h - 128) * 0.06; // subtle per-tile tone variation

      let r, g, b;
      if (t === TERRAIN_WATER) {
        // Deep tactical ocean / river with wave shimmer
        const wave = ((x * 3 + y * 5) & 15) < 3 ? 8 : 0;
        r = 16 + wave + v;
        g = 42 + wave + v;
        b = 68 + wave * 1.4 + v;
      } else if (t === TERRAIN_HIGH) {
        if (!w) {
          // Cliff edge wall — dark rock bevel so high ground pops dramatically!
          r = 46 + v;
          g = 44 + v;
          b = 42 + v;
        } else {
          // Elevated plateau (warm sunlit sandstone-slate)
          r = 66 + v * 1.2;
          g = 72 + v * 1.1;
          b = 68 + v;
        }
      } else if (t === TERRAIN_RAMP) {
        // Striped industrial ramp connecting low & high ground
        r = 74 + v;
        g = 80 + v;
        b = 76 + v;
      } else if (t === TERRAIN_BRIDGE) {
        // Industrial metal bridge deck
        r = 76 + v * 0.6;
        g = 84 + v * 0.6;
        b = 96 + v * 0.6;
      } else {
        // Low ground (cool dark mossy basalt plain)
        r = 39 + v * 1.1;
        g = 50 + v * 1.1;
        b = 48 + v;
      }

      const px = x * PX_PER_TILE;
      const py = y * PX_PER_TILE;
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(px, py, PX_PER_TILE, PX_PER_TILE);

      // Subtle tile micro-grid on ground
      if (t !== TERRAIN_WATER && ((x & 3) === 0 || (y & 3) === 0)) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        if ((x & 3) === 0) ctx.fillRect(px, py, 1, PX_PER_TILE);
        if ((y & 3) === 0) ctx.fillRect(px, py, PX_PER_TILE, 1);
      }

      // Shoreline foam highlight where water meets land
      if (t === TERRAIN_WATER) {
        const adjLand =
          (x > 0 && terrain[idx - 1] !== TERRAIN_WATER) ||
          (x < MAP_W - 1 && terrain[idx + 1] !== TERRAIN_WATER) ||
          (y > 0 && terrain[idx - MAP_W] !== TERRAIN_WATER) ||
          (y < MAP_H - 1 && terrain[idx + MAP_W] !== TERRAIN_WATER);
        if (adjLand) {
          ctx.fillStyle = 'rgba(110, 200, 235, 0.25)';
          ctx.fillRect(px, py, PX_PER_TILE, PX_PER_TILE);
        }
      }

      // Bridge rivets, plating, and yellow safety edges
      if (t === TERRAIN_BRIDGE) {
        ctx.fillStyle = 'rgba(190, 215, 240, 0.14)';
        ctx.fillRect(px + 1, py + 1, PX_PER_TILE - 2, PX_PER_TILE - 2);
        // Hazard guardrail if adjacent to water
        ctx.fillStyle = '#e3b33a';
        if (y > 0 && terrain[idx - MAP_W] === TERRAIN_WATER) ctx.fillRect(px, py, PX_PER_TILE, 3);
        if (y < MAP_H - 1 && terrain[idx + MAP_W] === TERRAIN_WATER) ctx.fillRect(px, py + PX_PER_TILE - 3, PX_PER_TILE, 3);
        if (x > 0 && terrain[idx - 1] === TERRAIN_WATER) ctx.fillRect(px, py, 3, PX_PER_TILE);
        if (x < MAP_W - 1 && terrain[idx + 1] === TERRAIN_WATER) ctx.fillRect(px + PX_PER_TILE - 3, py, 3, PX_PER_TILE);
      }

      // Ramp chevron treads
      if (t === TERRAIN_RAMP) {
        ctx.fillStyle = 'rgba(215, 225, 210, 0.16)';
        ctx.fillRect(px + 2, py + 3, PX_PER_TILE - 4, 3);
        ctx.fillRect(px + 2, py + 10, PX_PER_TILE - 4, 3);
      }

      // Cliff drop shadow on low ground south-east of high ground
      if (t === TERRAIN_LOW) {
        const upHigh = y > 0 && terrain[idx - MAP_W] === TERRAIN_HIGH;
        const leftHigh = x > 0 && terrain[idx - 1] === TERRAIN_HIGH;
        if (upHigh || leftHigh) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(px, py, PX_PER_TILE, PX_PER_TILE);
        }
      }

      // High ground top bevel highlight
      if (t === TERRAIN_HIGH && !w) {
        ctx.fillStyle = 'rgba(255, 235, 195, 0.18)';
        ctx.fillRect(px, py, PX_PER_TILE, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.fillRect(px, py + PX_PER_TILE - 4, PX_PER_TILE, 4);
      }

      // Minimap pixel
      const mi = idx * 4;
      md[mi] = Math.max(0, Math.min(255, r * 1.15)) | 0;
      md[mi + 1] = Math.max(0, Math.min(255, g * 1.15)) | 0;
      md[mi + 2] = Math.max(0, Math.min(255, b * 1.15)) | 0;
      md[mi + 3] = 255;
    }
  }

  mctx.putImageData(mImg, 0, 0);
  return { terrainCanvas: canvas, minimapCanvas: miniCanvas };
}
