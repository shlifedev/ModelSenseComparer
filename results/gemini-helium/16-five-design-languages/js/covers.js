(function () {
  'use strict';

  const coverCache = new Map();
  const sceneCache = new Map();

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toDataUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function buildTexture(id, type, color) {
    if (type === 'grid') {
      return `<pattern id="${id}" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M 18 0 L 0 0 0 18" fill="none" stroke="${color}" stroke-opacity="0.18" stroke-width="0.8"/></pattern>`;
    }
    if (type === 'hatch') {
      return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="10" stroke="${color}" stroke-opacity="0.2" stroke-width="1"/></pattern>`;
    }
    if (type === 'dots') {
      return `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.15" fill="${color}" fill-opacity="0.22"/></pattern>`;
    }
    if (type === 'scan') {
      return `<pattern id="${id}" width="8" height="6" patternUnits="userSpaceOnUse"><line x1="0" y1="2" x2="8" y2="2" stroke="${color}" stroke-opacity="0.18" stroke-width="1.1"/></pattern>`;
    }
    if (type === 'lines') {
      return `<pattern id="${id}" width="24" height="12" patternUnits="userSpaceOnUse"><line x1="0" y1="11" x2="24" y2="11" stroke="${color}" stroke-opacity="0.18" stroke-width="0.9"/></pattern>`;
    }
    return '';
  }

  function drawArtwork(arch, w, h, pal, r, seed) {
    const [bg, p, s, acc, ink] = pal;
    const cx = w * (0.36 + r() * 0.28);
    const cy = h * (0.3 + r() * 0.26);
    let out = '';

    switch (arch) {
      case 'eclipse': {
        const rad = Math.min(w, h) * (0.24 + r() * 0.08);
        for (let i = 0; i < 4; i++) {
          const rx = rad * (1.2 + i * 0.34);
          const ry = rx * (0.28 + r() * 0.14);
          const ang = -28 + r() * 56;
          out += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${ang.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="none" stroke="${i % 2 ? s : acc}" stroke-opacity="${(0.85 - i * 0.15).toFixed(2)}" stroke-width="${i === 0 ? 2.4 : 1.2}"/>`;
        }
        out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${acc}"/>`;
        out += `<circle cx="${(cx + rad * (0.22 + r() * 0.12)).toFixed(1)}" cy="${(cy - rad * 0.12).toFixed(1)}" r="${(rad * 0.88).toFixed(1)}" fill="${bg}"/>`;
        for (let i = 0; i < 24; i++) {
          const sx = r() * w, sy = r() * h;
          out += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="${ink}" fill-opacity="${(0.35 + r() * 0.55).toFixed(2)}"/>`;
        }
        const ox = cx + Math.cos(r() * 6.28) * rad * 1.3;
        const oy = cy + Math.sin(r() * 6.28) * rad * 0.55;
        out += `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="7" fill="${s}" stroke="${bg}" stroke-width="2"/>`;
        break;
      }

      case 'monolith': {
        const count = 4 + Math.floor(r() * 4);
        const baseY = h * 0.84;
        for (let i = 0; i < count; i++) {
          const bw = 28 + r() * 54;
          const bh = 90 + r() * (h * 0.54);
          const bx = (w / count) * i - 8 + r() * 24;
          const skew = 14 + r() * 14;
          out += `<polygon points="${bx},${baseY} ${bx},${baseY - bh} ${bx + bw},${baseY - bh - skew} ${bx + bw},${baseY - skew}" fill="${i % 2 === 0 ? p : s}"/>`;
          out += `<polygon points="${bx + bw},${baseY - bh - skew} ${bx + bw + 18},${baseY - bh - skew + 12} ${bx + bw + 18},${baseY - skew + 12} ${bx + bw},${baseY - skew}" fill="${i % 3 === 0 ? acc : bg}" fill-opacity="0.9"/>`;
          if (i % 2 === 0) {
            out += `<line x1="${bx + 6}" y1="${baseY - bh + 16}" x2="${bx + bw - 6}" y2="${baseY - bh - skew + 22}" stroke="${ink}" stroke-opacity="0.55" stroke-width="2"/>`;
          }
          for (let wy = baseY - bh + 32; wy < baseY - 24; wy += 18) {
            if (r() > 0.45) {
              out += `<rect x="${(bx + 8 + r() * 8).toFixed(1)}" y="${wy.toFixed(1)}" width="${Math.min(18, bw * 0.4).toFixed(1)}" height="5" fill="${acc}" fill-opacity="0.85"/>`;
            }
          }
        }
        out += `<rect x="0" y="${baseY}" width="${w}" height="${h - baseY}" fill="${bg}"/>`;
        out += `<line x1="0" y1="${baseY}" x2="${w}" y2="${baseY}" stroke="${acc}" stroke-width="2.5"/>`;
        break;
      }

      case 'contour': {
        for (let i = 0; i < 11; i++) {
          const rad = 18 + i * (18 + r() * 5);
          const pts = [];
          const steps = 20;
          for (let a = 0; a < steps; a++) {
            const ang = (a / steps) * Math.PI * 2;
            const wob = 1 + 0.16 * Math.sin(ang * 3 + seed + i * 0.35) + 0.1 * Math.cos(ang * 2 - i * 0.4);
            pts.push(`${(cx + Math.cos(ang) * rad * wob).toFixed(1)},${(cy + Math.sin(ang) * rad * wob * 0.85).toFixed(1)}`);
          }
          out += `<polygon points="${pts.join(' ')}" fill="none" stroke="${i % 3 === 0 ? acc : i % 2 === 0 ? p : s}" stroke-width="${i % 3 === 0 ? 2.2 : 1.1}" stroke-opacity="${(0.95 - i * 0.05).toFixed(2)}"/>`;
        }
        out += `<line x1="${cx - 18}" y1="${cy}" x2="${cx + 18}" y2="${cy}" stroke="${acc}" stroke-width="2"/>`;
        out += `<line x1="${cx}" y1="${cy - 18}" x2="${cx}" y2="${cy + 18}" stroke="${acc}" stroke-width="2"/>`;
        out += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${acc}"/>`;
        out += `<text x="${(cx + 10).toFixed(1)}" y="${(cy - 8).toFixed(1)}" fill="${ink}" font-family="monospace" font-size="11" font-weight="700">+${(820 + (seed % 900))}m</text>`;
        break;
      }

      case 'noir': {
        const doorX = w * (0.28 + r() * 0.24);
        const doorW = w * 0.28;
        const doorY = h * 0.14;
        const doorH = h * 0.68;
        out += `<rect x="${doorX}" y="${doorY}" width="${doorW}" height="${doorH}" fill="${acc}" fill-opacity="0.82"/>`;
        out += `<polygon points="${doorX},${doorY + doorH} ${doorX + doorW},${doorY + doorH} ${w},${h} ${0},${h}" fill="${s}" fill-opacity="0.24"/>`;
        const slats = 14 + Math.floor(r() * 5);
        for (let i = 0; i < slats; i++) {
          const y = i * (h / slats);
          out += `<polygon points="0,${y} ${w},${y - 26} ${w},${y - 12} 0,${y + 14}" fill="${bg}" fill-opacity="0.72"/>`;
        }
        const sx = doorX + doorW * 0.45;
        out += `<circle cx="${sx}" cy="${doorY + doorH * 0.34}" r="18" fill="${bg}"/>`;
        out += `<path d="M ${sx - 28} ${doorY + doorH} L ${sx - 20} ${doorY + doorH * 0.48} L ${sx + 20} ${doorY + doorH * 0.48} L ${sx + 30} ${doorY + doorH} Z" fill="${bg}"/>`;
        out += `<rect x="${sx - 24}" y="${doorY + doorH * 0.27}" width="48" height="7" fill="${bg}"/>`;
        break;
      }

      case 'dungeon': {
        const cols = 6, rows = 8;
        const cw = w / cols, ch = (h * 0.85) / rows;
        const rooms = [];
        for (let gx = 1; gx < cols - 1; gx++) {
          for (let gy = 1; gy < rows - 1; gy++) {
            if (r() > 0.36) {
              const rx = gx * cw + 4, ry = gy * ch + 18;
              const rw = cw - 8, rh = ch - 8;
              rooms.push([gx, gy, rx + rw / 2, ry + rh / 2]);
              out += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${r() > 0.5 ? p : bg}" stroke="${s}" stroke-width="2"/>`;
            }
          }
        }
        for (let i = 1; i < rooms.length; i++) {
          const [ , , x1, y1] = rooms[i - 1];
          const [ , , x2, y2] = rooms[i];
          out += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${i % 3 === 0 ? acc : s}" stroke-width="3" stroke-linecap="square"/>`;
        }
        if (rooms.length) {
          const [, , fx, fy] = rooms[0];
          const [, , lx, ly] = rooms[rooms.length - 1];
          out += `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="8" fill="${acc}"/>`;
          out += `<rect x="${(lx - 8).toFixed(1)}" y="${(ly - 8).toFixed(1)}" width="16" height="16" transform="rotate(45 ${lx.toFixed(1)} ${ly.toFixed(1)})" fill="${ink}"/>`;
        }
        break;
      }

      case 'radar': {
        const rr = Math.min(w, h) * 0.41;
        for (let i = 1; i <= 4; i++) {
          out += `<circle cx="${cx}" cy="${cy}" r="${(rr * i / 4).toFixed(1)}" fill="none" stroke="${s}" stroke-opacity="0.7" stroke-width="${i === 4 ? 2.2 : 1}"/>`;
        }
        out += `<line x1="${cx - rr}" y1="${cy}" x2="${cx + rr}" y2="${cy}" stroke="${s}" stroke-opacity="0.55" stroke-width="1"/>`;
        out += `<line x1="${cx}" y1="${cy - rr}" x2="${cx}" y2="${cy + rr}" stroke="${s}" stroke-opacity="0.55" stroke-width="1"/>`;
        const a1 = r() * Math.PI * 2;
        const a2 = a1 + 0.65;
        out += `<path d="M ${cx} ${cy} L ${(cx + Math.cos(a1) * rr).toFixed(1)} ${(cy + Math.sin(a1) * rr).toFixed(1)} A ${rr} ${rr} 0 0 1 ${(cx + Math.cos(a2) * rr).toFixed(1)} ${(cy + Math.sin(a2) * rr).toFixed(1)} Z" fill="${acc}" fill-opacity="0.32"/>`;
        out += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a2) * rr).toFixed(1)}" y2="${(cy + Math.sin(a2) * rr).toFixed(1)}" stroke="${acc}" stroke-width="2.5"/>`;
        for (let i = 0; i < 6; i++) {
          const ba = r() * Math.PI * 2, bd = rr * (0.2 + r() * 0.72);
          const bx = cx + Math.cos(ba) * bd, by = cy + Math.sin(ba) * bd;
          out += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${i === 0 ? 5.5 : 3.5}" fill="${i === 0 ? acc : ink}"/>`;
          out += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${i === 0 ? 11 : 7}" fill="none" stroke="${i === 0 ? acc : ink}" stroke-opacity="0.45" stroke-width="1"/>`;
        }
        break;
      }

      case 'speed': {
        const hy = h * (0.34 + r() * 0.14);
        out += `<rect x="0" y="${hy}" width="${w}" height="${h - hy}" fill="${p}"/>`;
        out += `<polygon points="${w * 0.44},${hy} ${w * 0.56},${hy} ${w * 1.15},${h} ${-w * 0.15},${h}" fill="${bg}"/>`;
        for (let i = 0; i < 7; i++) {
          const t = i / 6;
          const y1 = hy + Math.pow(t, 1.9) * (h - hy);
          const y2 = hy + Math.pow(t + 0.08, 1.9) * (h - hy);
          const halfW = 2 + Math.pow(t, 1.6) * 14;
          out += `<polygon points="${w / 2 - halfW},${y1} ${w / 2 + halfW},${y1} ${w / 2 + halfW * 1.4},${y2} ${w / 2 - halfW * 1.4},${y2}" fill="${i % 2 === 0 ? acc : s}"/>`;
        }
        for (let i = 0; i < 9; i++) {
          const ang = -0.35 + (i / 8) * 0.7;
          const lx = w * 0.5 + Math.sin(ang) * 40;
          const ex = w * 0.5 + Math.sin(ang) * w * 1.1;
          out += `<line x1="${lx.toFixed(1)}" y1="${hy}" x2="${ex.toFixed(1)}" y2="${(hy - 95 - r() * 60).toFixed(1)}" stroke="${i % 3 === 0 ? acc : s}" stroke-width="${i % 2 === 0 ? 2.5 : 1}" stroke-opacity="0.65"/>`;
        }
        for (let i = 0; i < 3; i++) {
          const cy2 = h * (0.14 + i * 0.06);
          out += `<polygon points="${-10},${cy2} ${w * (0.3 + i * 0.12)},${cy2} ${w * (0.26 + i * 0.12)},${cy2 + 10} ${-10},${cy2 + 10}" fill="${acc}" fill-opacity="${0.9 - i * 0.25}"/>`;
        }
        break;
      }

      case 'cathedral': {
        const rr = Math.min(w, h) * 0.34;
        const rcy = h * 0.39;
        out += `<path d="M ${w * 0.14} ${h} L ${w * 0.14} ${h * 0.42} Q ${w * 0.14} ${h * 0.06} ${w * 0.5} ${h * 0.06} Q ${w * 0.86} ${h * 0.06} ${w * 0.86} ${h * 0.42} L ${w * 0.86} ${h}" fill="none" stroke="${s}" stroke-width="5"/>`;
        out += `<circle cx="${w * 0.5}" cy="${rcy}" r="${rr}" fill="${p}" stroke="${s}" stroke-width="3.5"/>`;
        const petals = 8 + (seed % 3) * 4;
        for (let i = 0; i < petals; i++) {
          const ang = (i / petals) * Math.PI * 2;
          const x2 = w * 0.5 + Math.cos(ang) * rr;
          const y2 = rcy + Math.sin(ang) * rr;
          out += `<line x1="${w * 0.5}" y1="${rcy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${bg}" stroke-width="2.4"/>`;
          const px = w * 0.5 + Math.cos(ang) * rr * 0.62;
          const py = rcy + Math.sin(ang) * rr * 0.62;
          out += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(rr * 0.18).toFixed(1)}" fill="${i % 2 === 0 ? acc : s}" fill-opacity="0.88" stroke="${bg}" stroke-width="1.6"/>`;
        }
        out += `<circle cx="${w * 0.5}" cy="${rcy}" r="${(rr * 0.24).toFixed(1)}" fill="${bg}" stroke="${s}" stroke-width="3"/>`;
        out += `<circle cx="${w * 0.5}" cy="${rcy}" r="${(rr * 0.1).toFixed(1)}" fill="${acc}"/>`;
        break;
      }

      case 'transit': {
        const colors = [p, s, acc, ink];
        for (let i = 0; i < 4; i++) {
          const yStart = h * (0.16 + i * 0.14);
          const xMid = w * (0.28 + r() * 0.44);
          const yEnd = h * (0.22 + r() * 0.52);
          out += `<path d="M 0 ${yStart.toFixed(1)} L ${xMid.toFixed(1)} ${yStart.toFixed(1)} L ${(xMid + 44).toFixed(1)} ${yEnd.toFixed(1)} L ${w} ${yEnd.toFixed(1)}" fill="none" stroke="${colors[i]}" stroke-width="${i === 2 ? 10 : 7}" stroke-linecap="square"/>`;
          out += `<circle cx="${xMid.toFixed(1)}" cy="${yStart.toFixed(1)}" r="8" fill="${bg}" stroke="${colors[i]}" stroke-width="3.5"/>`;
          out += `<circle cx="${(xMid + 44).toFixed(1)}" cy="${yEnd.toFixed(1)}" r="6" fill="${bg}" stroke="${colors[i]}" stroke-width="3"/>`;
        }
        const vx = w * (0.4 + r() * 0.2);
        out += `<line x1="${vx.toFixed(1)}" y1="0" x2="${vx.toFixed(1)}" y2="${h}" stroke="${p}" stroke-width="7"/>`;
        for (let k = 0; k < 4; k++) {
          const sy = h * (0.18 + k * 0.17);
          out += `<circle cx="${vx.toFixed(1)}" cy="${sy.toFixed(1)}" r="9" fill="${bg}" stroke="${ink}" stroke-width="3.5"/>`;
        }
        break;
      }

      case 'wave': {
        const sunX = w * (0.28 + r() * 0.44), sunY = h * 0.26;
        out += `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="34" fill="${acc}"/>`;
        out += `<polygon points="${sunX},${sunY} ${w},${h * 0.46} ${w},${h * 0.18}" fill="${acc}" fill-opacity="0.22"/>`;
        for (let i = 0; i < 6; i++) {
          const wy = h * (0.42 + i * 0.088);
          const amp = 12 + i * 3;
          let d = `M 0 ${wy.toFixed(1)}`;
          for (let x = 0; x <= w; x += 30) {
            const yy = wy + Math.sin((x / w) * Math.PI * (2 + (i % 2)) + seed + i) * amp;
            d += ` L ${x} ${yy.toFixed(1)}`;
          }
          d += ` L ${w} ${h} L 0 ${h} Z`;
          out += `<path d="${d}" fill="${i % 2 === 0 ? p : s}" fill-opacity="${0.92 - i * 0.06}"/>`;
          out += `<path d="${d.split(' L ' + w + ' ' + h)[0]}" fill="none" stroke="${ink}" stroke-opacity="0.35" stroke-width="1.5"/>`;
        }
        const lx = sunX > w * 0.5 ? w * 0.22 : w * 0.78;
        out += `<polygon points="${lx - 10},${h * 0.48} ${lx + 10},${h * 0.48} ${lx + 5},${h * 0.22} ${lx - 5},${h * 0.22}" fill="${ink}"/>`;
        out += `<rect x="${lx - 7}" y="${h * 0.2}" width="14" height="8" fill="${acc}"/>`;
        break;
      }

      case 'dune': {
        out += `<circle cx="${w * 0.68}" cy="${h * 0.23}" r="42" fill="${acc}"/>`;
        out += `<circle cx="${w * 0.26}" cy="${h * 0.16}" r="14" fill="${s}"/>`;
        for (let i = 0; i < 5; i++) {
          const by = h * (0.42 + i * 0.11);
          const pkx = w * (0.15 + r() * 0.7);
          const pky = by - 36 - r() * 24;
          out += `<path d="M 0 ${by} Q ${pkx * 0.6} ${pky} ${pkx} ${pky + 12} Q ${(pkx + w) * 0.55} ${by + 28} ${w} ${by - 12} L ${w} ${h} L 0 ${h} Z" fill="${i % 2 === 0 ? p : s}"/>`;
          out += `<path d="M ${pkx} ${pky + 12} Q ${(pkx + w) * 0.55} ${by + 28} ${w} ${by - 12} L ${w} ${h} L ${pkx + 12} ${h} Z" fill="${bg}" fill-opacity="0.18"/>`;
        }
        break;
      }

      case 'crystal': {
        const nodes = [];
        for (let i = 0; i < 10; i++) {
          nodes.push([w * (0.12 + r() * 0.76), h * (0.12 + r() * 0.66)]);
        }
        for (let i = 0; i < nodes.length; i++) {
          const [x1, y1] = nodes[i];
          const [x2, y2] = nodes[(i + 1) % nodes.length];
          const [x3, y3] = nodes[(i + 3) % nodes.length];
          const fill = i % 3 === 0 ? acc : i % 2 === 0 ? p : s;
          out += `<polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)} ${x3.toFixed(1)},${y3.toFixed(1)}" fill="${fill}" fill-opacity="${(0.62 + r() * 0.34).toFixed(2)}" stroke="${ink}" stroke-opacity="0.45" stroke-width="1.2"/>`;
        }
        out += `<polygon points="${w * 0.5},${h * 0.14} ${w * 0.7},${h * 0.44} ${w * 0.5},${h * 0.68} ${w * 0.3},${h * 0.44}" fill="none" stroke="${ink}" stroke-width="2.5"/>`;
        break;
      }

      case 'mecha': {
        out += `<polygon points="28,28 96,28 72,52 28,52" fill="${s}"/>`;
        out += `<polygon points="${w - 28},28 ${w - 96},28 ${w - 72},52 ${w - 28},52" fill="${s}"/>`;
        out += `<circle cx="${w / 2}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.27}" fill="none" stroke="${acc}" stroke-width="4" stroke-dasharray="36 14"/>`;
        out += `<polygon points="${w * 0.5},${h * 0.18} ${w * 0.66},${h * 0.32} ${w * 0.62},${h * 0.56} ${w * 0.38},${h * 0.56} ${w * 0.34},${h * 0.32}" fill="${p}" stroke="${ink}" stroke-width="2.5"/>`;
        out += `<polygon points="${w * 0.41},${h * 0.34} ${w * 0.59},${h * 0.34} ${w * 0.56},${h * 0.41} ${w * 0.44},${h * 0.41}" fill="${acc}"/>`;
        out += `<line x1="20" y1="${h * 0.42}" x2="${w - 20}" y2="${h * 0.42}" stroke="${acc}" stroke-opacity="0.7" stroke-width="1.5"/>`;
        out += `<line x1="${w * 0.5}" y1="22" x2="${w * 0.5}" y2="${h * 0.66}" stroke="${s}" stroke-opacity="0.7" stroke-width="1.5"/>`;
        for (let i = 0; i < 6; i++) {
          out += `<rect x="${26 + i * 16}" y="${h * 0.62}" width="10" height="${12 + (i % 3) * 8}" fill="${i < 4 ? acc : s}"/>`;
        }
        break;
      }

      case 'heraldic': {
        out += `<rect x="0" y="0" width="${w / 2}" height="${h}" fill="${p}" fill-opacity="0.45"/>`;
        out += `<path d="M ${w * 0.2} ${h * 0.14} L ${w * 0.8} ${h * 0.14} L ${w * 0.8} ${h * 0.46} Q ${w * 0.8} ${h * 0.68} ${w * 0.5} ${h * 0.78} Q ${w * 0.2} ${h * 0.68} ${w * 0.2} ${h * 0.46} Z" fill="${s}" stroke="${acc}" stroke-width="4"/>`;
        out += `<polygon points="${w * 0.2},${h * 0.36} ${w * 0.5},${h * 0.24} ${w * 0.8},${h * 0.36} ${w * 0.8},${h * 0.46} ${w * 0.5},${h * 0.34} ${w * 0.2},${h * 0.46}" fill="${acc}"/>`;
        out += `<circle cx="${w * 0.5}" cy="${h * 0.54}" r="22" fill="${bg}" stroke="${ink}" stroke-width="2.5"/>`;
        out += `<line x1="${w * 0.5}" y1="${h * 0.08}" x2="${w * 0.5}" y2="${h * 0.82}" stroke="${ink}" stroke-opacity="0.4" stroke-width="2"/>`;
        break;
      }

      case 'mountain': {
        for (let layer = 0; layer < 4; layer++) {
          const base = h * (0.42 + layer * 0.12);
          let d = `M 0 ${h} L 0 ${base}`;
          const segs = 4 + layer;
          for (let i = 1; i <= segs; i++) {
            const px = (w / segs) * i;
            const py = base - (i % 2 === 1 ? (50 + r() * 68) : (10 + r() * 24));
            d += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
          }
          d += ` L ${w} ${h} Z`;
          out += `<path d="${d}" fill="${layer === 0 ? s : layer === 1 ? p : layer === 2 ? acc : bg}" fill-opacity="${layer === 3 ? 0.92 : 0.95}"/>`;
        }
        out += `<line x1="${w - 28}" y1="28" x2="${w - 28}" y2="${h * 0.72}" stroke="${ink}" stroke-opacity="0.6" stroke-width="1.4"/>`;
        for (let y = 38; y < h * 0.72; y += 22) {
          out += `<line x1="${w - 38}" y1="${y}" x2="${w - 20}" y2="${y}" stroke="${ink}" stroke-opacity="0.6" stroke-width="1.2"/>`;
        }
        break;
      }

      case 'synthgrid': {
        const hy = h * 0.48;
        const sunR = Math.min(w, h) * 0.25;
        out += `<circle cx="${w * 0.5}" cy="${hy - 12}" r="${sunR}" fill="${acc}"/>`;
        for (let i = 0; i < 6; i++) {
          const sy = hy - 22 + i * 14;
          out += `<rect x="${w * 0.5 - sunR - 6}" y="${sy}" width="${sunR * 2 + 12}" height="${3 + i * 1.1}" fill="${bg}"/>`;
        }
        out += `<rect x="0" y="${hy}" width="${w}" height="${h - hy}" fill="${p}" fill-opacity="0.55"/>`;
        for (let i = -5; i <= 5; i++) {
          out += `<line x1="${w * 0.5 + i * 12}" y1="${hy}" x2="${w * 0.5 + i * 68}" y2="${h}" stroke="${s}" stroke-width="1.6" stroke-opacity="0.8"/>`;
        }
        for (let i = 0; i < 8; i++) {
          const y = hy + Math.pow(i / 7, 1.8) * (h - hy);
          out += `<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}" stroke="${acc}" stroke-width="1.4" stroke-opacity="0.72"/>`;
        }
        break;
      }
    }
    return out;
  }

  function generateCover(game) {
    if (coverCache.has(game.id)) return coverCache.get(game.id);
    const { archetype, palette, seed, texture, layout } = game.cover;
    const [bg, p, s, acc, ink] = palette;
    const r = rng(seed);
    const texId = `tx-${game.id}`;
    const texDef = buildTexture(texId, texture, ink);
    const art = drawArtwork(archetype, 300, 400, palette, r, seed);

    let framing = '';
    const titleShort = esc(game.title);
    const code = esc(game.code);
    const idx = String(game.index).padStart(2, '0');
    const sub = esc(game.subtitle.toUpperCase());

    if (layout === 'band-bottom') {
      framing = `
        <rect x="0" y="302" width="300" height="98" fill="${bg}" fill-opacity="0.95"/>
        <line x1="18" y1="302" x2="282" y2="302" stroke="${acc}" stroke-width="3"/>
        <text x="20" y="328" fill="${acc}" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1.6">${idx} / ${code}</text>
        <text x="20" y="358" fill="${ink}" font-family="sans-serif" font-size="22" font-weight="900">${titleShort}</text>
        <text x="20" y="380" fill="${ink}" fill-opacity="0.78" font-family="monospace" font-size="9.5" letter-spacing="1.2">${sub.slice(0, 26)}</text>`;
    } else if (layout === 'top-bar') {
      framing = `
        <rect x="0" y="0" width="300" height="86" fill="${bg}" fill-opacity="0.94"/>
        <rect x="0" y="0" width="300" height="6" fill="${acc}"/>
        <text x="20" y="30" fill="${acc}" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1.5">${code} · ${idx}</text>
        <text x="20" y="61" fill="${ink}" font-family="sans-serif" font-size="21" font-weight="900">${titleShort}</text>
        <rect x="20" y="366" width="84" height="18" fill="${acc}"/>
        <text x="26" y="379" fill="${bg}" font-family="monospace" font-size="9.5" font-weight="700">${esc(game.genre)}</text>`;
    } else if (layout === 'band-top') {
      framing = `
        <rect x="16" y="16" width="268" height="68" fill="${bg}" stroke="${ink}" stroke-opacity="0.55" stroke-width="1.5"/>
        <text x="28" y="38" fill="${acc}" font-family="monospace" font-size="10.5" font-weight="700">${idx} — ${code}</text>
        <text x="28" y="66" fill="${ink}" font-family="sans-serif" font-size="20" font-weight="900">${titleShort}</text>`;
    } else if (layout === 'center-seal') {
      framing = `
        <rect x="28" y="294" width="244" height="74" fill="${bg}" fill-opacity="0.94" stroke="${acc}" stroke-width="2"/>
        <text x="150" y="317" text-anchor="middle" fill="${acc}" font-family="monospace" font-size="10" font-weight="700" letter-spacing="2">${code}</text>
        <text x="150" y="346" text-anchor="middle" fill="${ink}" font-family="serif" font-size="20" font-weight="700">${titleShort}</text>`;
    } else if (layout === 'split-left') {
      framing = `
        <rect x="0" y="0" width="22" height="400" fill="${acc}"/>
        <text x="15" y="380" transform="rotate(-90 15 380)" fill="${bg}" font-family="monospace" font-size="10" font-weight="700" letter-spacing="2">${code} // ${idx} // ${sub.slice(0, 18)}</text>
        <rect x="34" y="318" width="248" height="64" fill="${bg}" fill-opacity="0.95"/>
        <text x="46" y="352" fill="${ink}" font-family="sans-serif" font-size="21" font-weight="900">${titleShort}</text>
        <text x="46" y="370" fill="${acc}" font-family="monospace" font-size="9.5" font-weight="700">${esc(game.genre)} · ${game.releaseDate.slice(0, 4)}</text>`;
    } else if (layout === 'split-right') {
      framing = `
        <rect x="268" y="0" width="32" height="400" fill="${p}"/>
        <text x="288" y="24" transform="rotate(90 288 24)" fill="${ink}" font-family="monospace" font-size="10" font-weight="700" letter-spacing="2">${code} · ${idx}</text>
        <rect x="18" y="312" width="234" height="68" fill="${bg}" fill-opacity="0.94" stroke="${s}" stroke-width="1.5"/>
        <text x="30" y="344" fill="${ink}" font-family="sans-serif" font-size="20" font-weight="900">${titleShort}</text>
        <text x="30" y="365" fill="${acc}" font-family="monospace" font-size="9">${sub.slice(0, 22)}</text>`;
    } else if (layout === 'corner-stamp') {
      framing = `
        <rect x="16" y="16" width="66" height="24" fill="${acc}"/>
        <text x="49" y="32" text-anchor="middle" fill="${bg}" font-family="monospace" font-size="10.5" font-weight="700">${code}</text>
        <rect x="16" y="316" width="268" height="66" fill="${bg}" fill-opacity="0.92"/>
        <line x1="16" y1="316" x2="120" y2="316" stroke="${acc}" stroke-width="4"/>
        <text x="26" y="349" fill="${ink}" font-family="sans-serif" font-size="21" font-weight="900">${titleShort}</text>
        <text x="26" y="369" fill="${ink}" fill-opacity="0.72" font-family="monospace" font-size="9.5">${sub.slice(0, 24)}</text>`;
    } else if (layout === 'diag-band') {
      framing = `
        <polygon points="0,310 300,280 300,400 0,400" fill="${bg}" fill-opacity="0.96"/>
        <polygon points="0,305 300,275 300,282 0,312" fill="${acc}"/>
        <text x="20" y="344" fill="${acc}" font-family="monospace" font-size="10" font-weight="700" letter-spacing="1.6">${idx} · ${code}</text>
        <text x="20" y="373" fill="${ink}" font-family="sans-serif" font-size="21" font-weight="900">${titleShort}</text>`;
    } else {
      framing = `
        <rect x="248" y="18" width="34" height="364" fill="${bg}" fill-opacity="0.9" stroke="${acc}" stroke-width="1.5"/>
        <text x="269" y="36" transform="rotate(90 269 36)" fill="${ink}" font-family="sans-serif" font-size="15" font-weight="900" letter-spacing="2">${titleShort}</text>
        <rect x="16" y="18" width="76" height="22" fill="${acc}"/>
        <text x="54" y="33" text-anchor="middle" fill="${bg}" font-family="monospace" font-size="10" font-weight="700">${code}</text>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">
      <defs>${texDef}</defs>
      <rect width="300" height="400" fill="${bg}"/>
      ${texDef ? `<rect width="300" height="400" fill="url(#${texId})"/>` : ''}
      ${art}
      <rect x="6" y="6" width="288" height="388" fill="none" stroke="${ink}" stroke-opacity="0.16" stroke-width="1"/>
      ${framing}
    </svg>`;

    const uri = toDataUri(svg);
    coverCache.set(game.id, uri);
    return uri;
  }

  function generateScene(game, slot) {
    const key = `${game.id}-${slot}`;
    if (sceneCache.has(key)) return sceneCache.get(key);
    const { archetype, palette, seed, texture } = game.cover;
    const [bg, p, s, acc, ink] = palette;
    const r = rng(seed + slot * 97);
    const texId = `sc-${key}`;
    const texDef = buildTexture(texId, texture, ink);
    const art = drawArtwork(archetype, 480, 270, slot === 1 ? palette : slot === 2 ? [p, bg, acc, s, ink] : [bg, s, p, acc, ink], r, seed + slot * 13);

    const hudLabels = ['VIEW 01 · 현장 시야', 'VIEW 02 · 전술 오버레이', 'VIEW 03 · 근접 기록'];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270" width="480" height="270">
      <defs>${texDef}</defs>
      <rect width="480" height="270" fill="${slot === 2 ? p : bg}"/>
      ${texDef ? `<rect width="480" height="270" fill="url(#${texId})"/>` : ''}
      ${art}
      <rect x="12" y="12" width="456" height="246" fill="none" stroke="${ink}" stroke-opacity="0.28" stroke-width="1"/>
      <rect x="12" y="232" width="166" height="26" fill="${bg}" fill-opacity="0.88"/>
      <text x="20" y="249" fill="${ink}" font-family="monospace" font-size="10.5" font-weight="700">${esc(game.code)} · ${hudLabels[slot - 1]}</text>
      <rect x="392" y="12" width="76" height="22" fill="${acc}"/>
      <text x="430" y="27" text-anchor="middle" fill="${bg}" font-family="monospace" font-size="10" font-weight="700">FRAME 0${slot}</text>
    </svg>`;

    const uri = toDataUri(svg);
    sceneCache.set(key, uri);
    return uri;
  }

  window.COVER_ENGINE = {
    getCover: generateCover,
    getScene: generateScene
  };
})();
