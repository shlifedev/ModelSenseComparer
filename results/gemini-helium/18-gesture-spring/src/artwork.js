(function (root) {
  'use strict';

  /**
   * Seeded PRNG (mulberry32) so every travel photo is deterministic and crisp.
   */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash1(n) {
    var s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function valueNoise1D(x, seed) {
    var i = Math.floor(x);
    var f = x - i;
    var u = f * f * (3 - 2 * f);
    return hash1(i + seed * 19.31) * (1 - u) + hash1(i + 1 + seed * 19.31) * u;
  }

  function fbm1D(x, seed, octaves) {
    var val = 0, amp = 0.5, freq = 1, norm = 0;
    for (var i = 0; i < (octaves || 4); i++) {
      val += amp * valueNoise1D(x * freq, seed + i * 7.13);
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return val / norm;
  }

  /**
   * Rich atmospheric palettes keyed by timeOfDay.
   */
  var SKY_PALETTES = {
    dawn:     ['#283459', '#6b5e85', '#d98c84', '#f8d2a7'],
    morning:  ['#3c7fb6', '#72a8d2', '#b8d7eb', '#e8f1f5'],
    midday:   ['#2469ad', '#5497d0', '#96c4e6', '#d8eaf6'],
    golden:   ['#4c6c94', '#a88c8c', '#e6a66c', '#f9dfa2'],
    sunset:   ['#26244b', '#87415c', '#d8664e', '#f7b96b'],
    bluehour: ['#0e1a36', '#1e3966', '#3d5f8d', '#7b8aa8'],
    night:    ['#050a18', '#0c1730', '#16284a', '#243a5e']
  };

  function adjustSkyForWeather(pal, weather) {
    if (weather === 'cloudy') return pal.map(function (c) { return mixHex(c, '#7c8794', 0.36); });
    if (weather === 'mist') return pal.map(function (c) { return mixHex(c, '#c4ccd2', 0.48); });
    if (weather === 'rain') return pal.map(function (c) { return mixHex(c, '#3e4a58', 0.52); });
    if (weather === 'snow') return pal.map(function (c) { return mixHex(c, '#c8d1da', 0.42); });
    return pal;
  }

  function hexToRgb(color) {
    if (color.indexOf('rgb') === 0) {
      var parts = color.match(/\d+/g);
      return [parseInt(parts[0], 10), parseInt(parts[1], 10), parseInt(parts[2], 10)];
    }
    var h = color.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function mixHex(a, b, t) {
    var ca = hexToRgb(a), cb = hexToRgb(b);
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    var g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    var bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function rgbStr(hex, alpha) {
    var c = hex.indexOf('rgb') === 0
      ? hex.match(/\d+/g).map(Number)
      : hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  }

  function drawSky(ctx, w, h, pal, horizonRatio, sunX, sunY, entry, rng) {
    var hy = h * horizonRatio;
    var g = ctx.createLinearGradient(0, 0, 0, hy * 1.18);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.42, pal[1]);
    g.addColorStop(0.76, pal[2]);
    g.addColorStop(1, pal[3]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Stars for night / late bluehour
    if (entry.timeOfDay === 'night' || (entry.timeOfDay === 'bluehour' && entry.weather === 'clear')) {
      var starCount = entry.timeOfDay === 'night' ? 140 : 40;
      for (var s = 0; s < starCount; s++) {
        var sx = rng() * w;
        var sy = rng() * hy * 0.88;
        var sr = (rng() * rng()) * (w * 0.0032) + 0.4;
        var sa = (entry.timeOfDay === 'night' ? 0.9 : 0.45) * (0.35 + 0.65 * rng());
        ctx.fillStyle = 'rgba(255,252,240,' + sa.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sun or moon halo
    if (entry.weather !== 'rain' && entry.weather !== 'snow') {
      var isNight = entry.timeOfDay === 'night' || entry.timeOfDay === 'bluehour';
      var sunColor = isNight ? '#eef4ff' : (entry.timeOfDay === 'sunset' || entry.timeOfDay === 'dawn' ? '#ffd39d' : '#fff7e0');
      var haloR = w * (isNight ? 0.16 : 0.34);
      var hg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, haloR);
      hg.addColorStop(0, rgbStr(sunColor, isNight ? 0.55 : 0.85));
      hg.addColorStop(0.18, rgbStr(sunColor, isNight ? 0.18 : 0.42));
      hg.addColorStop(0.55, rgbStr(pal[3], 0.16));
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, haloR, 0, Math.PI * 2);
      ctx.fill();

      var discR = w * (isNight ? 0.024 : 0.036);
      ctx.fillStyle = isNight ? 'rgba(244,248,255,0.92)' : 'rgba(255,250,235,0.96)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, discR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft feathered painterly volumetric clouds (radial puffs, zero hard ellipse seams)
    var cloudCount = entry.weather === 'cloudy' ? 8 : entry.weather === 'rain' ? 10 : entry.weather === 'mist' ? 6 : entry.timeOfDay === 'night' ? 3 : 5;
    var cloudBase = entry.weather === 'rain' ? '#4a5562'
      : entry.timeOfDay === 'sunset' ? '#ebb093'
      : entry.timeOfDay === 'dawn' ? '#f7d1bc'
      : entry.timeOfDay === 'golden' ? '#fae3c6'
      : entry.timeOfDay === 'night' ? '#243554'
      : '#f7f9fc';
    for (var i = 0; i < cloudCount; i++) {
      var cx = rng() * w;
      var cy = hy * (0.14 + rng() * 0.54);
      var cw = w * (0.20 + rng() * 0.30);
      var ch = cw * (0.16 + rng() * 0.14);
      var alpha = entry.weather === 'cloudy' || entry.weather === 'rain' ? 0.34 : 0.22 + rng() * 0.16;
      ctx.save();
      for (var p = 0; p < 7; p++) {
        var px = cx + (p - 3) * cw * 0.13 + (rng() - 0.5) * cw * 0.08;
        var py = cy + Math.abs(p - 3) * ch * 0.11 - ch * 0.08 + (rng() - 0.5) * ch * 0.18;
        var pr = cw * (0.16 + rng() * 0.11);
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1.35, 0.56);
        var cg = ctx.createRadialGradient(0, -pr * 0.15, 0, 0, 0, pr);
        cg.addColorStop(0, rgbStr(cloudBase, alpha.toFixed(2)));
        cg.addColorStop(0.55, rgbStr(cloudBase, (alpha * 0.5).toFixed(2)));
        cg.addColorStop(1, rgbStr(cloudBase, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function fillRidge(ctx, w, h, baseY, amp, seed, color, freq, fillBottom) {
    ctx.beginPath();
    ctx.moveTo(0, fillBottom || h);
    var steps = 48;
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var x = t * w;
      var y = baseY - (fbm1D(t * (freq || 3.2), seed, 4) - 0.35) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, fillBottom || h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawWater(ctx, w, h, startY, topColor, bottomColor, sunX, sunColor, rng, rippleAlpha) {
    var wg = ctx.createLinearGradient(0, startY, 0, h);
    wg.addColorStop(0, topColor);
    wg.addColorStop(1, bottomColor);
    ctx.fillStyle = wg;
    ctx.fillRect(0, startY, w, h - startY);

    // Sun shimmer column
    if (sunColor) {
      var count = 55;
      for (var i = 0; i < count; i++) {
        var p = i / count;
        var y = startY + p * p * (h - startY) * 0.96;
        var spread = w * (0.04 + p * 0.24);
        var rw = w * (0.025 + rng() * 0.085) * (0.6 + p * 0.9);
        var rx = sunX + (rng() - 0.5) * spread * 2;
        ctx.fillStyle = rgbStr(sunColor, (0.14 + (1 - p) * 0.42) * (rippleAlpha || 1));
        ctx.fillRect(rx - rw * 0.5, y, rw, Math.max(1, h * 0.004 * (0.6 + p)));
      }
    }

    // Subtle horizontal wave strokes
    for (var r = 0; r < 34; r++) {
      var rp = rng();
      var ry = startY + rp * (h - startY);
      var rx2 = rng() * w;
      var len = w * (0.06 + rng() * 0.14);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.04 + 0.07 * rng()).toFixed(2) + ')';
      ctx.fillRect(rx2, ry, len, Math.max(0.8, h * 0.0022));
    }
  }

  function drawPine(ctx, x, y, size, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * 0.28, y - size * 0.42);
    ctx.lineTo(x + size * 0.15, y - size * 0.44);
    ctx.lineTo(x + size * 0.36, y);
    ctx.lineTo(x - size * 0.36, y);
    ctx.lineTo(x - size * 0.15, y - size * 0.44);
    ctx.lineTo(x - size * 0.28, y - size * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  function drawWeatherOverlay(ctx, w, h, entry, rng) {
    if (entry.weather === 'mist') {
      var mg = ctx.createLinearGradient(0, h * 0.32, 0, h * 0.85);
      mg.addColorStop(0, 'rgba(225,232,238,0)');
      mg.addColorStop(0.55, 'rgba(225,232,238,0.28)');
      mg.addColorStop(1, 'rgba(218,225,232,0.08)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, h * 0.3, w, h * 0.58);
    } else if (entry.weather === 'rain') {
      ctx.strokeStyle = 'rgba(218,232,245,0.34)';
      ctx.lineWidth = Math.max(0.7, w * 0.0018);
      ctx.beginPath();
      for (var i = 0; i < 95; i++) {
        var rx = rng() * w;
        var ry = rng() * h;
        var len = h * (0.04 + rng() * 0.05);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.16, ry + len);
      }
      ctx.stroke();
    } else if (entry.weather === 'snow') {
      for (var s = 0; s < 120; s++) {
        var sx = rng() * w;
        var sy = rng() * h;
        var sr = w * (0.002 + rng() * 0.006);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + rng() * 0.5).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function applyFilmFinish(ctx, w, h, rng, entry) {
    // Subtle lens warmth / cool grade
    if (entry.timeOfDay === 'golden' || entry.timeOfDay === 'sunset') {
      ctx.fillStyle = 'rgba(255,160,90,0.06)';
      ctx.fillRect(0, 0, w, h);
    } else if (entry.timeOfDay === 'bluehour') {
      ctx.fillStyle = 'rgba(40,85,160,0.08)';
      ctx.fillRect(0, 0, w, h);
    }

    // Vignette
    var vg = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(10,12,18,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    // Subtle analog film grain speckles (lightweight)
    var count = w > 600 ? 1100 : 380;
    for (var i = 0; i < count; i++) {
      var gx = rng() * w;
      var gy = rng() * h;
      var light = rng() > 0.5;
      ctx.fillStyle = light ? 'rgba(255,252,245,0.045)' : 'rgba(12,12,18,0.045)';
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // --- 14 DISTINCT SCENE PAINTERS ---

  var SCENES = {
    volcanicCoast: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.54;
      var sunX = w * (0.28 + rng() * 0.48);
      drawSky(ctx, w, h, pal, 0.54, sunX, hy * (0.58 + rng() * 0.34), e, rng);
      fillRidge(ctx, w, h, hy + h * 0.01, h * 0.14, e.seed * 0.1, mixHex(pal[1], '#2f4558', 0.55), 2.5, hy + 4);
      var seaTop = mixHex(pal[2], e.timeOfDay === 'morning' || e.timeOfDay === 'midday' ? '#1c8ea1' : '#1b4764', 0.65);
      var seaBot = e.timeOfDay === 'sunset' ? '#1b2844' : '#0f394c';
      drawWater(ctx, w, h, hy, seaTop, seaBot, sunX, pal[3], rng, 1.1);
      // Basalt headland
      fillRidge(ctx, w, h, h * 0.72, h * 0.2, e.seed * 0.23, '#1e2128', 2.8, h);
      // Sea foam curve
      ctx.strokeStyle = 'rgba(244,250,255,0.52)';
      ctx.lineWidth = h * 0.008;
      ctx.beginPath();
      for (var i = 0; i <= 40; i++) {
        var t = i / 40;
        var x = t * w;
        var y = h * 0.74 - Math.sin(t * Math.PI * 1.4) * h * 0.05 + (rng() - 0.5) * 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Foreground basalt rocks
      for (var r = 0; r < 6; r++) {
        ctx.fillStyle = r % 2 === 0 ? '#181a20' : '#252932';
        ctx.beginPath();
        ctx.ellipse(w * (0.06 + r * 0.18 + (rng() - 0.5) * 0.08), h * (0.9 + rng() * 0.09), w * (0.09 + rng() * 0.08), h * (0.06 + rng() * 0.05), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Ice shards for Diamond Beach
      if (e.seed === 305) {
        for (var d = 0; d < 10; d++) {
          var dx = w * (0.08 + rng() * 0.84), dy = h * (0.76 + rng() * 0.19);
          var ds = w * (0.025 + rng() * 0.04);
          ctx.fillStyle = 'rgba(205,235,255,0.82)';
          ctx.beginPath();
          ctx.moveTo(dx - ds, dy);
          ctx.lineTo(dx - ds * 0.3, dy - ds * 0.9);
          ctx.lineTo(dx + ds * 0.7, dy - ds * 0.5);
          ctx.lineTo(dx + ds, dy + ds * 0.15);
          ctx.closePath();
          ctx.fill();
        }
      }
    },

    flowerField: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.48;
      var sunX = w * (0.65 - rng() * 0.35);
      drawSky(ctx, w, h, pal, 0.48, sunX, hy * 0.45, e, rng);
      // Iconic cone peak (Sanbangsan / coastal ridge)
      fillRidge(ctx, w, h, hy + h * 0.02, h * 0.24, e.seed * 0.15, mixHex(pal[1], '#39524f', 0.6), 2.1, hy + h * 0.06);
      fillRidge(ctx, w, h, hy + h * 0.05, h * 0.09, e.seed * 0.31, '#3a6646', 3.4, h);
      // Meadow base
      var mg = ctx.createLinearGradient(0, h * 0.52, 0, h);
      mg.addColorStop(0, '#5a8f41');
      mg.addColorStop(0.55, '#6d9b37');
      mg.addColorStop(1, '#3a5d27');
      ctx.fillStyle = mg;
      ctx.fillRect(0, h * 0.53, w, h * 0.47);
      // Golden canola blossoms or wildflowers
      var isWildflower = e.seed === 505;
      var blossoms = isWildflower ? ['#f5e898', '#f0a6b3', '#e7edf5', '#ffd166'] : ['#f6d438', '#ffdf4d', '#e5b822', '#fff08a'];
      for (var i = 0; i < 650; i++) {
        var p = rng();
        var fy = h * 0.54 + Math.pow(p, 1.35) * h * 0.46;
        var fx = rng() * w;
        var fr = w * (0.004 + p * 0.011);
        ctx.fillStyle = blossoms[Math.floor(rng() * blossoms.length)];
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Curved winding dirt path
      ctx.fillStyle = 'rgba(196,174,132,0.52)';
      ctx.beginPath();
      ctx.moveTo(w * 0.46, h * 0.55);
      ctx.quadraticCurveTo(w * 0.32, h * 0.72, w * 0.58, h);
      ctx.lineTo(w * 0.72, h);
      ctx.quadraticCurveTo(w * 0.41, h * 0.72, w * 0.49, h * 0.55);
      ctx.closePath();
      ctx.fill();
      // Stone wall line
      ctx.fillStyle = '#2d3034';
      for (var k = 0; k < 28; k++) {
        ctx.beginPath();
        ctx.ellipse((k / 27) * w, h * 0.545 + Math.sin(k * 0.4) * 3, w * 0.022, h * 0.011, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    dawnSummit: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.56;
      var sunX = w * 0.52;
      drawSky(ctx, w, h, pal, 0.56, sunX, hy * 0.9, e, rng);
      drawWater(ctx, w, h, hy, mixHex(pal[2], '#2c4f6b', 0.6), '#0f2338', sunX, '#ffd7a0', rng, 1.3);
      // Dramatic layered ridges framing sea sunrise
      fillRidge(ctx, w, h, h * 0.52, h * 0.25, e.seed * 0.14, mixHex(pal[1], '#2a2d40', 0.72), 2.4, h * 0.68);
      fillRidge(ctx, w, h, h * 0.66, h * 0.18, e.seed * 0.22, '#181e2c', 2.0, h);
      // Silhouette crater cliff on left
      ctx.fillStyle = '#12151f';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.34);
      ctx.quadraticCurveTo(w * 0.14, h * 0.36, w * 0.28, h * 0.56);
      ctx.quadraticCurveTo(w * 0.36, h * 0.74, w * 0.46, h);
      ctx.closePath();
      ctx.fill();
      // Subtle mist glow over sea
      var glow = ctx.createRadialGradient(sunX, hy, 4, sunX, hy, w * 0.45);
      glow.addColorStop(0, 'rgba(255,212,158,0.45)');
      glow.addColorStop(1, 'rgba(255,212,158,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    },

    stoneHarbor: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.56;
      var sunX = w * 0.32;
      drawSky(ctx, w, h, pal, 0.56, sunX, hy * 0.62, e, rng);
      fillRidge(ctx, w, h, hy + h * 0.02, h * 0.16, e.seed * 0.17, mixHex(pal[1], '#394859', 0.55), 3.1, hy + 6);
      drawWater(ctx, w, h, hy, mixHex(pal[2], '#296b88', 0.58), '#153447', sunX, pal[3], rng, 1.0);
      // Pier & lighthouse / Nordic cabins
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(0, h * 0.66, w * 0.44, h * 0.08);
      if (e.seed === 802) {
        // Red Lofoten rorbu cabins
        for (var c = 0; c < 4; c++) {
          var bx = w * (0.06 + c * 0.12), bw = w * 0.095, bh = h * 0.085;
          ctx.fillStyle = c % 2 === 0 ? '#a8362f' : '#c44536';
          ctx.fillRect(bx, h * 0.58, bw, bh);
          ctx.fillStyle = '#23262b';
          ctx.beginPath();
          ctx.moveTo(bx - 4, h * 0.58);
          ctx.lineTo(bx + bw / 2, h * 0.53);
          ctx.lineTo(bx + bw + 4, h * 0.58);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f8e6a8';
          ctx.fillRect(bx + bw * 0.3, h * 0.605, bw * 0.38, bh * 0.34);
        }
      } else {
        // Lighthouse tower
        var lx = w * 0.28;
        ctx.fillStyle = '#f4efe6';
        ctx.beginPath();
        ctx.moveTo(lx - w * 0.028, h * 0.66);
        ctx.lineTo(lx - w * 0.018, h * 0.42);
        ctx.lineTo(lx + w * 0.018, h * 0.42);
        ctx.lineTo(lx + w * 0.028, h * 0.66);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c4493b';
        ctx.fillRect(lx - w * 0.024, h * 0.48, w * 0.048, h * 0.04);
        ctx.fillRect(lx - w * 0.022, h * 0.39, w * 0.044, h * 0.032);
      }
      // Small anchored boats with masts
      for (var b = 0; b < 3; b++) {
        var bx2 = w * (0.56 + b * 0.14), by2 = h * (0.68 + (b % 2) * 0.08);
        var bs = w * (0.065 + (b === 1 ? 0.02 : 0));
        ctx.fillStyle = '#f5f2ea';
        ctx.beginPath();
        ctx.moveTo(bx2 - bs, by2);
        ctx.lineTo(bx2 + bs, by2);
        ctx.lineTo(bx2 + bs * 0.66, by2 + bs * 0.32);
        ctx.lineTo(bx2 - bs * 0.72, by2 + bs * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = b === 0 ? '#2e6f95' : '#bf513f';
        ctx.fillRect(bx2 - bs * 0.72, by2 + bs * 0.12, bs * 1.44, bs * 0.1);
        ctx.strokeStyle = 'rgba(30,36,44,0.85)';
        ctx.lineWidth = Math.max(1.2, w * 0.003);
        ctx.beginPath();
        ctx.moveTo(bx2, by2);
        ctx.lineTo(bx2, by2 - bs * 1.5);
        ctx.stroke();
      }
      // Dark stone foreground quay
      fillRidge(ctx, w, h, h * 0.9, h * 0.08, e.seed * 0.5, '#1d2026', 6, h);
    },

    mistyForest: function (ctx, w, h, pal, e, rng) {
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, mixHex(pal[1], '#b8c8c1', 0.45));
      bg.addColorStop(0.55, '#587866');
      bg.addColorStop(1, '#1d2e26');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      var isBamboo = e.seed === 205;
      var layers = [
        { count: 16, col: isBamboo ? 'rgba(90,128,88,0.42)' : 'rgba(54,82,69,0.46)', wScale: 0.014, hPad: 0.06 },
        { count: 12, col: isBamboo ? 'rgba(66,108,68,0.68)' : 'rgba(36,60,48,0.72)', wScale: 0.022, hPad: 0.02 },
        { count: 9,  col: isBamboo ? '#2a4d30' : '#1b2d24', wScale: 0.036, hPad: -0.04 }
      ];
      layers.forEach(function (L) {
        for (var i = 0; i < L.count; i++) {
          var tx = rng() * w;
          var tw = w * L.wScale * (0.7 + rng() * 0.65);
          ctx.fillStyle = L.col;
          ctx.fillRect(tx - tw / 2, 0, tw, h);
          if (isBamboo) {
            ctx.fillStyle = 'rgba(20,38,24,0.35)';
            for (var seg = 0; seg < 10; seg++) {
              ctx.fillRect(tx - tw / 2 - 1, seg * h * 0.1 + rng() * 8, tw + 2, 2);
            }
          }
        }
        // Misty veil between trunk depths
        var fg = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.85);
        fg.addColorStop(0, 'rgba(220,232,226,0.2)');
        fg.addColorStop(1, 'rgba(200,218,210,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);
      });
      // Winding forest floor path
      ctx.fillStyle = '#332d25';
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h * 0.56);
      ctx.quadraticCurveTo(w * 0.3, h * 0.78, w * 0.2, h);
      ctx.lineTo(w * 0.78, h);
      ctx.quadraticCurveTo(w * 0.62, h * 0.76, w * 0.52, h * 0.56);
      ctx.closePath();
      ctx.fill();
    },

    mapleBridge: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.55;
      drawSky(ctx, w, h, pal, 0.55, w * 0.7, hy * 0.4, e, rng);
      fillRidge(ctx, w, h, hy - h * 0.04, h * 0.2, e.seed * 0.19, '#5e4340', 3.0, hy + 8);
      // Soft painterly autumn foliage hillside
      var autumnCols = ['#b83b2a', '#d6682b', '#e29d3a', '#7e2a28', '#4f643e'];
      for (var f = 0; f < 260; f++) {
        var fx = rng() * w;
        var fy = hy * (0.58 + rng() * 0.42);
        var fr = w * (0.022 + rng() * 0.044);
        var fcol = autumnCols[Math.floor(rng() * autumnCols.length)];
        var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
        fg.addColorStop(0, rgbStr(fcol, 0.72));
        fg.addColorStop(0.65, rgbStr(fcol, 0.36));
        fg.addColorStop(1, rgbStr(fcol, 0));
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Reflective river/pond
      drawWater(ctx, w, h, hy, mixHex(pal[2], '#6d5044', 0.42), '#263440', w * 0.5, '#f2c18a', rng, 0.8);
      // Mirror autumn glow on water
      for (var mr = 0; mr < 36; mr++) {
        ctx.fillStyle = rgbStr(autumnCols[mr % 4], 0.22);
        ctx.fillRect(rng() * w, hy + rng() * (h - hy) * 0.55, w * (0.08 + rng() * 0.14), h * 0.012);
      }
      // Arched wooden bridge
      ctx.strokeStyle = '#5c3c28';
      ctx.lineWidth = h * 0.028;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.64);
      ctx.quadraticCurveTo(w * 0.5, h * 0.48, w * 0.92, h * 0.64);
      ctx.stroke();
      ctx.strokeStyle = '#8b5e3c';
      ctx.lineWidth = h * 0.012;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.60);
      ctx.quadraticCurveTo(w * 0.5, h * 0.44, w * 0.92, h * 0.60);
      ctx.stroke();
      // Framing dappled maple canopies along top corners (soft organic branches tucked behind leaves)
      ctx.strokeStyle = 'rgba(48,30,24,0.42)';
      ctx.lineWidth = Math.max(1.2, w * 0.0055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, h * 0.05); ctx.quadraticCurveTo(w * 0.12, h * 0.08, w * 0.25, h * 0.03);
      ctx.moveTo(w + 4, h * 0.04); ctx.quadraticCurveTo(w * 0.86, h * 0.09, w * 0.74, h * 0.04);
      ctx.stroke();
      for (var c = 0; c < 130; c++) {
        var isLeft = c % 2 === 0;
        var sx = isLeft ? rng() * w * 0.44 : w - rng() * w * 0.44;
        var sy = rng() * h * 0.25 * (1 - (isLeft ? sx : w - sx) / (w * 0.52));
        var sr = w * (0.02 + rng() * 0.042);
        var lc = autumnCols[Math.floor(rng() * 3)];
        var lg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
        lg.addColorStop(0, rgbStr(lc, 0.88));
        lg.addColorStop(0.62, rgbStr(lc, 0.45));
        lg.addColorStop(1, rgbStr(lc, 0));
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    toriiGate: function (ctx, w, h, pal, e, rng) {
      drawSky(ctx, w, h, pal, 0.58, w * 0.5, h * 0.4, e, rng);
      fillRidge(ctx, w, h, h * 0.56, h * 0.22, e.seed * 0.12, '#3a343b', 2.6, h);
      // Warm dirt corridor
      ctx.fillStyle = '#47362b';
      ctx.fillRect(0, h * 0.66, w, h * 0.34);
      // Repeating perspective vermilion torii gates
      for (var i = 0; i < 6; i++) {
        var depth = 1 - i * 0.13;
        var gw = w * 0.72 * depth;
        var gh = h * 0.58 * depth;
        var gx = w * 0.5;
        var base = h * 0.92 - i * h * 0.055;
        var col = mixHex('#c83b27', '#4a1b18', i * 0.12);
        ctx.fillStyle = col;
        var pW = Math.max(4, w * 0.048 * depth);
        // Pillars
        ctx.fillRect(gx - gw * 0.34 - pW / 2, base - gh, pW, gh);
        ctx.fillRect(gx + gw * 0.34 - pW / 2, base - gh, pW, gh);
        // Lower lintel
        ctx.fillRect(gx - gw * 0.44, base - gh * 0.78, gw * 0.88, pW * 0.9);
        // Top curved kasagi beam
        ctx.fillRect(gx - gw * 0.52, base - gh, gw * 1.04, pW * 1.15);
        ctx.fillStyle = '#1e1918';
        ctx.fillRect(gx - gw * 0.54, base - gh - pW * 0.4, gw * 1.08, pW * 0.48);
      }
      // Sunlight slats across floor
      for (var s = 0; s < 5; s++) {
        ctx.fillStyle = 'rgba(255,216,145,0.22)';
        ctx.fillRect(w * 0.15, h * (0.7 + s * 0.055), w * 0.7, h * 0.018);
      }
    },

    lanternAlley: function (ctx, w, h, pal, e, rng) {
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, pal[0]);
      bg.addColorStop(0.6, pal[1]);
      bg.addColorStop(1, '#121319');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Narrow wet cobblestone lane
      ctx.fillStyle = '#1e212b';
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h * 0.44);
      ctx.lineTo(w * 0.58, h * 0.44);
      ctx.lineTo(w * 0.92, h);
      ctx.lineTo(w * 0.08, h);
      ctx.closePath();
      ctx.fill();

      // Wooden facades closing in from left & right
      ctx.fillStyle = '#1f1b1a';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.42, h * 0.24); ctx.lineTo(w * 0.42, h * 0.54); ctx.lineTo(w * 0.08, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w, 0); ctx.lineTo(w * 0.58, h * 0.24); ctx.lineTo(w * 0.58, h * 0.54); ctx.lineTo(w * 0.92, h); ctx.lineTo(w, h); ctx.closePath();
      ctx.fill();

      // Glowing shoji windows & paper lanterns + wet reflections
      for (var i = 0; i < 7; i++) {
        var t = i / 6;
        var y = h * (0.28 + t * 0.36);
        var xL = w * (0.4 - t * 0.22);
        var xR = w * (0.6 + t * 0.22);
        var lr = w * (0.015 + t * 0.025);
        [xL, xR].forEach(function (lx, idx) {
          var g = ctx.createRadialGradient(lx, y, 0, lx, y, lr * 4.2);
          var warm = idx === 0 ? '#ffb55e' : '#ff9452';
          g.addColorStop(0, 'rgba(255,220,165,0.85)');
          g.addColorStop(0.25, rgbStr(warm, 0.35));
          g.addColorStop(1, 'rgba(255,150,70,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, y, lr * 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = idx === 0 ? '#ffd89e' : '#ffb885';
          ctx.beginPath();
          ctx.ellipse(lx, y, lr * 0.72, lr * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();

          // Wet ground vertical reflection
          var reflX = w * 0.5 + (lx - w * 0.5) * 0.65;
          var rg = ctx.createLinearGradient(0, h * 0.62, 0, h);
          rg.addColorStop(0, rgbStr(warm, 0.24));
          rg.addColorStop(1, rgbStr(warm, 0.02));
          ctx.fillStyle = rg;
          ctx.fillRect(reflX - lr * 0.5, h * 0.64 + t * 18, lr, h * 0.34);
        });
      }
    },

    auroraLake: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.6;
      drawSky(ctx, w, h, pal, 0.6, w * 0.8, h * 0.16, e, rng);

      // Sweeping aurora ribbons
      var ribbons = [
        { y: h * 0.18, amp: h * 0.08, h: h * 0.22, col: 'rgba(62,240,170,0.44)', top: 'rgba(130,90,255,0.16)' },
        { y: h * 0.28, amp: h * 0.06, h: h * 0.18, col: 'rgba(84,255,188,0.34)', top: 'rgba(60,200,190,0.08)' }
      ];
      ribbons.forEach(function (rb, idx) {
        ctx.save();
        for (var x = 0; x < w; x += Math.max(2, w / 90)) {
          var t = x / w;
          var base = rb.y + Math.sin(t * Math.PI * 2.4 + idx * 1.3 + e.seed) * rb.amp;
          var colH = rb.h * (0.65 + 0.55 * fbm1D(t * 4, e.seed + idx * 3, 3));
          var ag = ctx.createLinearGradient(0, base - colH, 0, base + colH * 0.2);
          ag.addColorStop(0, 'rgba(120,80,220,0)');
          ag.addColorStop(0.55, rb.top);
          ag.addColorStop(0.88, rb.col);
          ag.addColorStop(1, 'rgba(62,240,170,0)');
          ctx.fillStyle = ag;
          ctx.fillRect(x, base - colH, Math.max(3, w / 70), colH * 1.2);
        }
        ctx.restore();
      });

      // Snow ridge horizon
      fillRidge(ctx, w, h, hy + h * 0.01, h * 0.18, e.seed * 0.18, '#1a273a', 2.8, hy + 4);
      // Dark reflective lake mirroring aurora
      drawWater(ctx, w, h, hy, '#102935', '#060f1a', w * 0.5, '#6df5c4', rng, 0.45);
      // Cabin silhouette with warm window on shore
      if (e.seed === 307 || rng() > 0.3) {
        var cx = w * 0.24, cy = hy - h * 0.04;
        ctx.fillStyle = '#0e141f';
        ctx.fillRect(cx, cy, w * 0.08, h * 0.055);
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy);
        ctx.lineTo(cx + w * 0.04, cy - h * 0.04);
        ctx.lineTo(cx + w * 0.08 + 5, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffcb74';
        ctx.fillRect(cx + w * 0.025, cy + h * 0.014, w * 0.028, h * 0.022);
      }
      // Shore pine trees
      for (var p = 0; p < 8; p++) {
        drawPine(ctx, w * (0.04 + p * 0.13 + rng() * 0.03), hy + 4, h * (0.09 + rng() * 0.08), '#0a121d');
      }
    },

    fjordCliff: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.58;
      drawSky(ctx, w, h, pal, 0.58, w * 0.5, hy * 0.46, e, rng);
      // Distant misty cliff band
      fillRidge(ctx, w, h, hy - h * 0.02, h * 0.18, e.seed * 0.11, mixHex(pal[1], '#2f3d4d', 0.62), 2.5, hy + 4);
      // Deep fjord water
      drawWater(ctx, w, h, hy, mixHex(pal[2], '#1c3e52', 0.68), '#0e1e2b', w * 0.5, pal[3], rng, 0.7);
      // Towering steep left & right fjord walls
      ctx.fillStyle = '#1f2833';
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(0, h * 0.18);
      ctx.lineTo(w * 0.28, h * 0.26); ctx.lineTo(w * 0.36, h * 0.68); ctx.lineTo(w * 0.22, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#27313d';
      ctx.beginPath();
      ctx.moveTo(w, h); ctx.lineTo(w, h * 0.12);
      ctx.lineTo(w * 0.7, h * 0.24); ctx.lineTo(w * 0.62, h * 0.64); ctx.lineTo(w * 0.84, h);
      ctx.closePath();
      ctx.fill();

      // Cascading white waterfall
      var wx = e.seed === 303 ? w * 0.48 : w * 0.72;
      var wg = ctx.createLinearGradient(wx, h * 0.25, wx, h * 0.66);
      wg.addColorStop(0, 'rgba(235,245,255,0.88)');
      wg.addColorStop(1, 'rgba(215,232,245,0.32)');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, h * 0.25, e.seed === 303 ? w * 0.09 : w * 0.025, h * 0.4);
      // Mist puff at waterfall base
      var mg = ctx.createRadialGradient(wx + w * 0.02, h * 0.64, 2, wx + w * 0.02, h * 0.64, w * 0.16);
      mg.addColorStop(0, 'rgba(240,248,255,0.6)');
      mg.addColorStop(1, 'rgba(240,248,255,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(wx + w * 0.02, h * 0.64, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
    },

    alpineLake: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.54;
      drawSky(ctx, w, h, pal, 0.54, w * 0.72, hy * 0.38, e, rng);
      // Jagged snow-capped peaks
      var peaks = [[0.0, 0.52], [0.18, 0.28], [0.36, 0.43], [0.54, 0.22], [0.74, 0.38], [0.9, 0.26], [1.0, 0.48]];
      ctx.fillStyle = mixHex(pal[1], '#39526b', 0.55);
      ctx.beginPath();
      ctx.moveTo(0, hy + 2);
      peaks.forEach(function (pt) { ctx.lineTo(pt[0] * w, pt[1] * h); });
      ctx.lineTo(w, hy + 2);
      ctx.closePath();
      ctx.fill();

      // Sunlit snow caps
      ctx.fillStyle = e.timeOfDay === 'dawn' ? '#f8dce0' : '#f1f5f9';
      peaks.forEach(function (pt, idx) {
        if (idx % 2 === 1) {
          ctx.beginPath();
          ctx.moveTo(pt[0] * w, pt[1] * h);
          ctx.lineTo((pt[0] - 0.07) * w, (pt[1] + 0.14) * h);
          ctx.lineTo((pt[0] + 0.02) * w, (pt[1] + 0.11) * h);
          ctx.lineTo((pt[0] + 0.06) * w, (pt[1] + 0.14) * h);
          ctx.closePath();
          ctx.fill();
        }
      });

      // Emerald / glacial blue lake
      var lakeCol = e.seed === 304 ? '#2b6e8c' : '#1b8a8b';
      drawWater(ctx, w, h, hy, mixHex(pal[3], lakeCol, 0.72), '#0d3f4a', w * 0.65, '#f8f0dc', rng, 0.9);
      // Floating icebergs for Jokulsarlon
      if (e.seed === 304) {
        for (var ib = 0; ib < 6; ib++) {
          var ix = w * (0.1 + ib * 0.15 + rng() * 0.05), iy = h * (0.64 + (ib % 3) * 0.08);
          var iw = w * (0.06 + rng() * 0.06);
          ctx.fillStyle = 'rgba(220,240,255,0.88)';
          ctx.beginPath();
          ctx.moveTo(ix - iw, iy); ctx.lineTo(ix - iw * 0.4, iy - iw * 0.55); ctx.lineTo(ix + iw * 0.5, iy - iw * 0.35); ctx.lineTo(ix + iw, iy);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Pine treeline shore
        for (var p = 0; p < 18; p++) {
          var px = (p / 17) * w + (rng() - 0.5) * 14;
          drawPine(ctx, px, hy + 4, h * (0.08 + rng() * 0.07), '#163028');
        }
      }
      // Foreground shore
      fillRidge(ctx, w, h, h * 0.92, h * 0.07, e.seed * 0.7, '#273a32', 4, h);
    },

    snowPeak: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.62;
      drawSky(ctx, w, h, pal, 0.62, w * 0.3, h * 0.34, e, rng);
      // Matterhorn / Kirkjufell inspired hero peak
      ctx.fillStyle = mixHex(pal[1], '#394860', 0.6);
      ctx.beginPath();
      ctx.moveTo(0, hy + 10);
      ctx.lineTo(w * 0.28, hy - h * 0.12);
      ctx.lineTo(w * 0.52, h * 0.18);
      ctx.lineTo(w * 0.78, hy - h * 0.08);
      ctx.lineTo(w, hy + 10);
      ctx.closePath();
      ctx.fill();
      // Lit snow flank (alpenglow at dawn/sunset!)
      ctx.fillStyle = e.timeOfDay === 'dawn' || e.timeOfDay === 'sunset' ? '#f9c7b8' : '#eef4fa';
      ctx.beginPath();
      ctx.moveTo(w * 0.52, h * 0.18);
      ctx.lineTo(w * 0.72, hy - h * 0.1);
      ctx.lineTo(w * 0.58, hy - h * 0.04);
      ctx.lineTo(w * 0.48, hy - h * 0.16);
      ctx.closePath();
      ctx.fill();
      // Meadow or snowy ground
      var groundTop = e.weather === 'snow' || e.seed === 306 ? '#dce5ef' : '#4a7c44';
      var groundBot = e.weather === 'snow' || e.seed === 306 ? '#9cb0c7' : '#244726';
      var gg = ctx.createLinearGradient(0, hy, 0, h);
      gg.addColorStop(0, groundTop);
      gg.addColorStop(1, groundBot);
      ctx.fillStyle = gg;
      ctx.fillRect(0, hy, w, h - hy);
      // Alpine chalet
      if (e.seed !== 306) {
        ctx.fillStyle = '#5c3c28';
        ctx.fillRect(w * 0.62, hy + h * 0.06, w * 0.11, h * 0.075);
        ctx.fillStyle = '#2d241f';
        ctx.beginPath();
        ctx.moveTo(w * 0.6, hy + h * 0.06);
        ctx.lineTo(w * 0.675, hy + h * 0.015);
        ctx.lineTo(w * 0.75, hy + h * 0.06);
        ctx.closePath();
        ctx.fill();
      }
      // Foreground pines
      for (var i = 0; i < 11; i++) {
        drawPine(ctx, w * (0.04 + i * 0.09 + rng() * 0.04), h * (0.86 + rng() * 0.14), h * (0.14 + rng() * 0.1), '#152822');
      }
    },

    coastalTerrace: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.48;
      drawSky(ctx, w, h, pal, 0.48, w * 0.78, h * 0.24, e, rng);
      drawWater(ctx, w, h, hy, '#1b79a8', '#0d446b', w * 0.76, '#fff2cf', rng, 1.15);
      // Terraced Amalfi hillside with shaded slope
      var hillG = ctx.createLinearGradient(0, hy - h * 0.05, w * 0.56, h);
      hillG.addColorStop(0, '#446d46');
      hillG.addColorStop(1, '#26422d');
      ctx.fillStyle = hillG;
      ctx.beginPath();
      ctx.moveTo(0, hy - h * 0.06);
      ctx.quadraticCurveTo(w * 0.34, h * 0.42, w * 0.60, h * 0.86);
      ctx.lineTo(w * 0.42, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      // Varied Mediterranean terraced houses with sunlit & shadow sides
      var houses = ['#f4d9bc', '#e6a884', '#f4e8b0', '#d47f6a', '#f2efe7', '#e3bfa4'];
      for (var row = 0; row < 5; row++) {
        var colsInRow = 5 - Math.floor(row * 0.5);
        for (var col = 0; col < colsInRow; col++) {
          var hw = w * (0.052 + rng() * 0.038);
          var hh = h * (0.048 + rng() * 0.038);
          var hx = w * (0.02 + col * 0.088 + (rng() - 0.5) * 0.032);
          var hy2 = h * (0.48 + row * 0.088 + (rng() - 0.5) * 0.025);
          if (hx + hw > w * (0.56 - row * 0.02)) continue;
          var baseC = houses[Math.floor(rng() * houses.length)];
          ctx.fillStyle = baseC;
          ctx.fillRect(hx, hy2, hw * 0.72, hh);
          ctx.fillStyle = mixHex(baseC, '#4a352d', 0.28);
          ctx.fillRect(hx + hw * 0.72, hy2, hw * 0.28, hh);
          ctx.fillStyle = '#9e5340';
          ctx.beginPath();
          ctx.moveTo(hx - 2, hy2);
          ctx.lineTo(hx + hw * 0.5, hy2 - hh * 0.22);
          ctx.lineTo(hx + hw + 2, hy2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(38,48,56,0.72)';
          ctx.fillRect(hx + hw * 0.18, hy2 + hh * 0.28, hw * 0.16, hh * 0.28);
          ctx.fillRect(hx + hw * 0.44, hy2 + hh * 0.28, hw * 0.16, hh * 0.28);
        }
      }
      // Dark cypress / olive trees nestled along terraces
      for (var t = 0; t < 14; t++) {
        var tx = w * (0.03 + rng() * 0.46);
        var ty = h * (0.50 + rng() * 0.44);
        ctx.fillStyle = t % 2 === 0 ? '#1f3a29' : '#2f5236';
        ctx.beginPath();
        ctx.ellipse(tx, ty, w * 0.014, h * (0.028 + rng() * 0.018), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Small white sailboats in bay
      for (var b = 0; b < 3; b++) {
        var sx = w * (0.66 + b * 0.11), sy = h * (0.58 + b * 0.1);
        ctx.fillStyle = 'rgba(255,253,248,0.92)';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - h * 0.065);
        ctx.lineTo(sx + w * 0.035, sy - h * 0.008);
        ctx.closePath();
        ctx.fill();
      }
    },

    desertDune: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.44;
      drawSky(ctx, w, h, pal, 0.44, w * 0.72, h * 0.32, e, rng);
      // Distant dune layers
      fillRidge(ctx, w, h, h * 0.56, h * 0.12, e.seed * 0.13, '#cc7e49', 2.0, h);
      // Dramatic sunlit/shadowed hero dune
      ctx.fillStyle = '#b95a2c';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.34, h * 0.48, w * 0.6, h * 0.6);
      ctx.quadraticCurveTo(w * 0.84, h * 0.72, w, h * 0.58);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();

      // Sunlit crest face
      var lg = ctx.createLinearGradient(0, h * 0.52, w, h);
      lg.addColorStop(0, '#f1b26b');
      lg.addColorStop(0.55, '#d67e3e');
      lg.addColorStop(1, '#9e4c24');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.34, h * 0.48, w * 0.58, h * 0.62);
      ctx.quadraticCurveTo(w * 0.3, h * 0.76, w * 0.1, h);
      ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();

      // Shadow ridge crest on foreground dune
      ctx.fillStyle = '#6f2e22';
      ctx.beginPath();
      ctx.moveTo(w, h * 0.74);
      ctx.quadraticCurveTo(w * 0.68, h * 0.62, w * 0.42, h);
      ctx.lineTo(w, h); ctx.closePath();
      ctx.fill();

      // Tiny camel caravan silhouettes on ridge
      for (var c = 0; c < 4; c++) {
        var cx = w * (0.28 + c * 0.055), cy = h * (0.565 - (c === 1 ? 0.01 : 0));
        ctx.fillStyle = '#2d1a14';
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.013, h * 0.008, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - w * 0.008, cy, 1.5, h * 0.018);
        ctx.fillRect(cx + w * 0.005, cy, 1.5, h * 0.018);
      }
    },

    desertNight: function (ctx, w, h, pal, e, rng) {
      drawSky(ctx, w, h, ['#040714', '#09112a', '#142244', '#26365e'], 0.64, w * 0.78, h * 0.22, e, rng);
      // Milky Way diagonal band
      ctx.save();
      ctx.translate(w * 0.5, h * 0.32);
      ctx.rotate(-0.48);
      var mw = ctx.createRadialGradient(0, 0, 8, 0, 0, w * 0.52);
      mw.addColorStop(0, 'rgba(205,220,255,0.22)');
      mw.addColorStop(0.5, 'rgba(130,150,210,0.09)');
      mw.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mw;
      ctx.fillRect(-w * 0.7, -h * 0.16, w * 1.4, h * 0.32);
      for (var i = 0; i < 160; i++) {
        ctx.fillStyle = 'rgba(255,250,235,' + (0.25 + rng() * 0.65).toFixed(2) + ')';
        ctx.fillRect((rng() - 0.5) * w * 1.1, (rng() - 0.5) * h * 0.22, 1.4, 1.4);
      }
      ctx.restore();
      // Silhouette dunes
      fillRidge(ctx, w, h, h * 0.7, h * 0.15, e.seed * 0.4, '#0c101b', 2.1, h);
      // Glowing desert tent
      ctx.fillStyle = '#f2b866';
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h * 0.8);
      ctx.lineTo(w * 0.48, h * 0.71);
      ctx.lineTo(w * 0.55, h * 0.8);
      ctx.closePath();
      ctx.fill();
      var tg = ctx.createRadialGradient(w * 0.48, h * 0.78, 2, w * 0.48, h * 0.78, w * 0.18);
      tg.addColorStop(0, 'rgba(255,190,95,0.45)');
      tg.addColorStop(1, 'rgba(255,190,95,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(w * 0.25, h * 0.6, w * 0.46, h * 0.35);
    },

    medinaArch: function (ctx, w, h, pal, e, rng) {
      var isBlue = e.seed === 607;
      var wall = isBlue ? '#4a85c4' : '#c97b55';
      var wallDark = isBlue ? '#285287' : '#8a462b';
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);
      // Sunbeam diagonal
      ctx.fillStyle = 'rgba(255,244,210,0.22)';
      ctx.beginPath();
      ctx.moveTo(w * 0.35, 0); ctx.lineTo(w * 0.7, 0);
      ctx.lineTo(w * 0.9, h); ctx.lineTo(w * 0.18, h);
      ctx.closePath();
      ctx.fill();
      // Outer horseshoe arch framing courtyard sky
      ctx.fillStyle = wallDark;
      ctx.beginPath();
      ctx.moveTo(w * 0.14, h);
      ctx.lineTo(w * 0.14, h * 0.46);
      ctx.arc(w * 0.5, h * 0.4, w * 0.36, Math.PI * 0.9, Math.PI * 0.1, false);
      ctx.lineTo(w * 0.86, h);
      ctx.closePath();
      ctx.fill();
      // Inner sunlit sky opening
      var sg = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.72);
      sg.addColorStop(0, pal[0]); sg.addColorStop(0.6, pal[2]); sg.addColorStop(1, pal[3]);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(w * 0.24, h * 0.76);
      ctx.lineTo(w * 0.24, h * 0.46);
      ctx.arc(w * 0.5, h * 0.41, w * 0.26, Math.PI * 0.92, Math.PI * 0.08, false);
      ctx.lineTo(w * 0.76, h * 0.76);
      ctx.closePath();
      ctx.fill();
      // Tiled floor & fountain pool
      ctx.fillStyle = isBlue ? '#1d3c63' : '#b36b47';
      ctx.fillRect(0, h * 0.76, w, h * 0.24);
      ctx.fillStyle = '#3c8e99';
      ctx.fillRect(w * 0.32, h * 0.81, w * 0.36, h * 0.12);
      // Flower pots
      [0.2, 0.8].forEach(function (px) {
        ctx.fillStyle = '#9c4e36';
        ctx.fillRect(w * px - 10, h * 0.76, 20, h * 0.055);
        ctx.fillStyle = '#4e7d47';
        ctx.beginPath(); ctx.arc(w * px, h * 0.75, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e04f5f';
        ctx.beginPath(); ctx.arc(w * px - 5, h * 0.74, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(w * px + 6, h * 0.73, 4, 0, Math.PI * 2); ctx.fill();
      });
    },

    lisbonTram: function (ctx, w, h, pal, e, rng) {
      drawSky(ctx, w, h, pal, 0.42, w * 0.72, h * 0.24, e, rng);
      // Hillside pastel townhouses
      var cols = ['#e6c78c', '#d88c6c', '#e6dfd0', '#c7694f', '#92afc4'];
      for (var i = 0; i < 6; i++) {
        var bx = i * w * 0.18 - w * 0.04;
        var bh = h * (0.36 + (i % 3) * 0.08);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(bx, h * 0.68 - bh, w * 0.21, bh + h * 0.1);
        ctx.fillStyle = '#a24e3c';
        ctx.fillRect(bx, h * 0.68 - bh, w * 0.21, h * 0.028);
        for (var wy = 0; wy < 3; wy++) {
          ctx.fillStyle = '#33404f';
          ctx.fillRect(bx + w * 0.04, h * 0.73 - bh + wy * h * 0.09, w * 0.045, h * 0.055);
          ctx.fillRect(bx + w * 0.115, h * 0.73 - bh + wy * h * 0.09, w * 0.045, h * 0.055);
        }
      }
      // Cobblestone slope + rails
      ctx.fillStyle = '#6f6c69';
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      ctx.strokeStyle = '#3c3e42';
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.beginPath();
      ctx.moveTo(w * 0.38, h * 0.68); ctx.lineTo(w * 0.18, h);
      ctx.moveTo(w * 0.56, h * 0.68); ctx.lineTo(w * 0.78, h);
      ctx.stroke();

      // Classic yellow Lisbon tram (or timber Bergen house accent)
      var tx = w * 0.28, ty = h * 0.44, tw = w * 0.42, th = h * 0.38;
      ctx.fillStyle = '#f2be2c';
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = '#f7f3e8';
      ctx.fillRect(tx, ty + th * 0.08, tw, th * 0.38);
      ctx.fillStyle = '#34485c';
      ctx.fillRect(tx + tw * 0.09, ty + th * 0.14, tw * 0.36, th * 0.27);
      ctx.fillRect(tx + tw * 0.54, ty + th * 0.14, tw * 0.36, th * 0.27);
      ctx.fillStyle = '#f2be2c';
      ctx.fillRect(tx + tw * 0.1, ty + th * 0.85, tw * 0.8, th * 0.05);
      // Headlight glow
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath(); ctx.arc(tx + tw * 0.5, ty + th * 0.68, tw * 0.08, 0, Math.PI * 2); ctx.fill();
      // Overhead wire
      ctx.strokeStyle = 'rgba(30,30,30,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.12); ctx.quadraticCurveTo(w * 0.5, h * 0.28, w, h * 0.08);
      ctx.stroke();
    },

    cloudWindow: function (ctx, w, h, pal, e, rng) {
      drawSky(ctx, w, h, pal, 0.72, w * 0.78, h * 0.28, e, rng);
      // Cloud sea below wing
      for (var i = 0; i < 42; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,232,0.85)' : 'rgba(224,210,198,0.68)';
        ctx.beginPath();
        ctx.ellipse(rng() * w, h * (0.58 + rng() * 0.42), w * (0.14 + rng() * 0.18), h * (0.06 + rng() * 0.08), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Airplane wing cutting diagonally
      ctx.fillStyle = '#d8dee6';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.66);
      ctx.lineTo(w * 0.76, h * 0.48);
      ctx.lineTo(w * 0.8, h * 0.53);
      ctx.lineTo(0, h * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b4bec9';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78);
      ctx.lineTo(w * 0.79, h * 0.52);
      ctx.lineTo(w * 0.8, h * 0.53);
      ctx.lineTo(0, h * 0.82);
      ctx.closePath();
      ctx.fill();
      // Subtle oval window frame rim
      ctx.strokeStyle = 'rgba(28,32,40,0.45)';
      ctx.lineWidth = w * 0.04;
      ctx.strokeRect(0, 0, w, h);
    },

    trainWindow: function (ctx, w, h, pal, e, rng) {
      drawSky(ctx, w, h, pal, 0.52, w * 0.6, h * 0.28, e, rng);
      fillRidge(ctx, w, h, h * 0.54, h * 0.2, e.seed * 0.21, '#3b4e52', 2.8, h);
      fillRidge(ctx, w, h, h * 0.7, h * 0.12, e.seed * 0.41, '#263a2f', 3.4, h);
      for (var i = 0; i < 10; i++) {
        drawPine(ctx, w * (0.04 + i * 0.1 + rng() * 0.04), h * 0.88, h * (0.18 + rng() * 0.12), '#17241e');
      }
      // Interior wooden window frame
      ctx.fillStyle = '#25211e';
      ctx.fillRect(0, 0, w * 0.07, h);
      ctx.fillRect(w * 0.93, 0, w * 0.07, h);
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
      ctx.fillRect(0, 0, w, h * 0.06);
      // Rain droplets on glass
      if (e.weather === 'rain') {
        for (var d = 0; d < 28; d++) {
          var dx = w * (0.08 + rng() * 0.84), dy = h * (0.08 + rng() * 0.75);
          ctx.fillStyle = 'rgba(235,245,255,0.45)';
          ctx.beginPath();
          ctx.arc(dx, dy, w * (0.004 + rng() * 0.008), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },

    coffeeTerrace: function (ctx, w, h, pal, e, rng) {
      drawSky(ctx, w, h, pal, 0.52, w * 0.38, h * 0.34, e, rng);
      fillRidge(ctx, w, h, h * 0.58, h * 0.12, e.seed * 0.16, mixHex(pal[1], '#424759', 0.6), 2.5, h * 0.72);
      // Warm stone wall & balustrade
      ctx.fillStyle = '#332d2b';
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
      // Tabletop in foreground
      ctx.fillStyle = '#5c4636';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.96, w * 0.62, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Espresso / wine glass silhouette
      ctx.fillStyle = '#f2eee4';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.86, w * 0.1, h * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ece6da';
      ctx.fillRect(w * 0.44, h * 0.74, w * 0.12, h * 0.12);
      ctx.fillStyle = '#4a2b18';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.74, w * 0.055, h * 0.018, 0, 0, Math.PI * 2);
      ctx.fill();
      // String lights across top
      ctx.strokeStyle = 'rgba(20,18,18,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, h * 0.12); ctx.quadraticCurveTo(w * 0.5, h * 0.26, w, h * 0.1); ctx.stroke();
      for (var l = 0; l < 6; l++) {
        var lt = (l + 0.5) / 6;
        var lx = lt * w;
        var ly = h * 0.12 + 4 * lt * (1 - lt) * h * 0.075;
        var lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, w * 0.06);
        lg.addColorStop(0, 'rgba(255,228,168,0.9)');
        lg.addColorStop(1, 'rgba(255,200,110,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly, w * 0.06, 0, Math.PI * 2); ctx.fill();
      }
    },

    campfireNight: function (ctx, w, h, pal, e, rng) {
      var hy = h * 0.6;
      drawSky(ctx, w, h, pal, 0.6, w * 0.28, h * 0.18, e, rng);
      fillRidge(ctx, w, h, hy, h * 0.18, e.seed * 0.27, '#0f1826', 2.6, hy + 4);
      drawWater(ctx, w, h, hy, '#0f2033', '#070e18', w * 0.5, '#ffbb6b', rng, 0.65);
      // Shore bank
      fillRidge(ctx, w, h, h * 0.78, h * 0.08, e.seed * 0.4, '#101418', 4, h);
      // Campfire warm glow
      var fx = w * 0.5, fy = h * 0.84;
      var fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, w * 0.42);
      fg.addColorStop(0, 'rgba(255,190,85,0.75)');
      fg.addColorStop(0.35, 'rgba(235,105,40,0.34)');
      fg.addColorStop(1, 'rgba(235,90,30,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(fx, fy, w * 0.42, 0, Math.PI * 2); ctx.fill();
      // Flames
      ctx.fillStyle = '#ff9838';
      ctx.beginPath(); ctx.moveTo(fx - w * 0.045, fy); ctx.quadraticCurveTo(fx, fy - h * 0.12, fx + w * 0.045, fy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe59c';
      ctx.beginPath(); ctx.moveTo(fx - w * 0.022, fy); ctx.quadraticCurveTo(fx, fy - h * 0.075, fx + w * 0.022, fy); ctx.closePath(); ctx.fill();
      // Rising sparks
      for (var s = 0; s < 16; s++) {
        ctx.fillStyle = 'rgba(255,220,120,' + (0.4 + rng() * 0.6).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(fx + (rng() - 0.5) * w * 0.16, fy - h * (0.08 + rng() * 0.25), 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  };

  var thumbCache = new Map();
  var hiResCache = new Map(); // simple LRU order
  var HI_RES_LIMIT = 14;

  function renderToCanvas(entry, width) {
    var w = Math.max(64, Math.round(width));
    var h = Math.max(64, Math.round(w / entry.ar));
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    var rng = mulberry32(entry.seed * 2654435761);
    var basePal = SKY_PALETTES[entry.timeOfDay] || SKY_PALETTES.morning;
    var pal = adjustSkyForWeather(basePal, entry.weather);
    var painter = SCENES[entry.scene] || SCENES.volcanicCoast;
    painter(ctx, w, h, pal, entry, rng);
    drawWeatherOverlay(ctx, w, h, entry, rng);
    applyFilmFinish(ctx, w, h, rng, entry);
    return canvas;
  }

  function getThumbnailUrl(entry) {
    if (thumbCache.has(entry.id)) return thumbCache.get(entry.id);
    var c = renderToCanvas(entry, 320);
    var url = c.toDataURL('image/jpeg', 0.84);
    thumbCache.set(entry.id, url);
    return url;
  }

  function getHiResUrl(entry) {
    if (hiResCache.has(entry.id)) {
      var existing = hiResCache.get(entry.id);
      hiResCache.delete(entry.id);
      hiResCache.set(entry.id, existing);
      return existing;
    }
    var c = renderToCanvas(entry, 1080);
    var url = c.toDataURL('image/jpeg', 0.9);
    hiResCache.set(entry.id, url);
    if (hiResCache.size > HI_RES_LIMIT) {
      var oldest = hiResCache.keys().next().value;
      hiResCache.delete(oldest);
    }
    return url;
  }

  function preloadNeighbors(entries, idx) {
    var idxs = [idx - 1, idx + 1];
    idxs.forEach(function (i) {
      if (i >= 0 && i < entries.length && !hiResCache.has(entries[i].id)) {
        setTimeout(function () {
          getHiResUrl(entries[i]);
        }, 40);
      }
    });
  }

  root.Yeojung = root.Yeojung || {};
  root.Yeojung.artwork = {
    getThumbnailUrl: getThumbnailUrl,
    getHiResUrl: getHiResUrl,
    preloadNeighbors: preloadNeighbors,
    renderToCanvas: renderToCanvas
  };
})(window);
