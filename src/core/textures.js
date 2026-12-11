// Procedural textures painted on <canvas>. Nothing is downloaded: every surface in the film
// (concrete, plaster, facades, sky gradients) is generated at start-up.
import * as THREE from 'three';
import { fbm, rng, vnoise } from './util.js';

export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function tex(c, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Fill a canvas pixel by pixel with fn(u, v) -> [r, g, b] (0..255). */
function paint(c, fn) {
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const d = img.data;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      const [r, g, b] = fn(x / c.width, y / c.height, x, y);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return ctx;
}

/** Low-frequency noise is painted at low resolution and upscaled, then fine grain is added
 *  per pixel with a cheap PRNG: ~50x faster than full-resolution fbm. */
function lowres(size, low, fn, grain, seed) {
  const small = canvas(low);
  paint(small, fn);
  const c = canvas(size);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  const r = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const g = (r() - 0.5) * grain;
    d[i] += g; d[i + 1] += g; d[i + 2] += g;
  }
  ctx.putImageData(img, 0, 0);
  return { c, ctx };
}

const cache = new Map();

/** Cast-in-place concrete: formwork panels, tie holes, pores and water stains. */
export function concrete(size = 1024, seed = 3) {
  const key = `concrete:${size}:${seed}`;
  if (cache.has(key)) return cache.get(key);
  const r = rng(seed);
  const { c, ctx } = lowres(size, 256, (u, v) => {
    const n = fbm(u * 8 + seed, v * 8, 5);
    const fine = vnoise(u * 90, v * 90);
    const stain = Math.max(0, fbm(u * 2.5 + 9 + seed, v * 1.2, 3) - 0.45) * 1.6;
    const g = 150 + (n - 0.5) * 60 + (fine - 0.5) * 18 - stain * 55;
    return [g, g * 0.985, g * 0.95];
  }, 22, seed);
  // formwork seams
  ctx.strokeStyle = 'rgba(60,58,55,0.35)';
  ctx.lineWidth = 2;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size); ctx.stroke();
  }
  // tie holes
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const cx = (x + ox) * step, cy = (y + oy) * step;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size / 90);
      g.addColorStop(0, 'rgba(40,38,36,0.9)');
      g.addColorStop(1, 'rgba(40,38,36,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, size / 90, 0, Math.PI * 2); ctx.fill();
    }
  }
  // pores
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(50,48,45,${0.2 + r() * 0.5})`;
    ctx.beginPath();
    ctx.arc(r() * size, r() * size, 0.4 + r() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  cache.set(key, c);
  return c;
}

/** Warm lime plaster for the neoclassical mansion. */
export function plaster(size = 512, base = [236, 224, 200], seed = 5) {
  const { c } = lowres(size, 128, (u, v) => {
    const n = fbm(u * 10 + seed, v * 10, 4) - 0.5;
    const k = 1 + n * 0.12;
    return [base[0] * k, base[1] * k, base[2] * k];
  }, 10, seed);
  return c;
}

/** Rusticated ashlar (horizontal grooves) for the mansion's ground floor. */
export function rustication(size = 512) {
  const c = plaster(size, [226, 214, 190], 11);
  const ctx = c.getContext('2d');
  const rows = 8;
  for (let i = 0; i <= rows; i++) {
    const y = (i / rows) * size;
    ctx.fillStyle = 'rgba(90,80,60,0.45)';
    ctx.fillRect(0, y - 3, size, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, y + 2, size, 2);
  }
  return c;
}

/** Vertical gradient used for sky backgrounds and environment lighting. */
export function gradient(stops, h = 512) {
  const c = canvas(4, h);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [p, col] of stops) g.addColorStop(p, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, h);
  return c;
}

export function skyTexture(stops) {
  const t = tex(gradient(stops), { aniso: 1 });
  return t;
}

/** Night facade: a grid of windows, a few of them lit. */
export function nightFacade(w = 1024, h = 1024, { cols = 14, rows = 18, lit = 0.22, seed = 9, base = '#121822' } = {}) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const cw = w / cols, ch = h / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const on = r() < lit;
    const warm = r();
    const x0 = x * cw + cw * 0.1, y0 = y * ch + ch * 0.12, ww = cw * 0.8, hh = ch * 0.7;
    if (on) {
      // room light: warm glow from inside, brighter at the ceiling, blinds on some windows
      const g = ctx.createRadialGradient(x0 + ww * (0.3 + warm * 0.4), y0 + hh * 0.25, 1, x0 + ww / 2, y0 + hh / 2, ww * 0.8);
      g.addColorStop(0, `hsl(${32 + warm * 14}, 90%, ${70 + warm * 15}%)`);
      g.addColorStop(1, `hsl(${25 + warm * 10}, 70%, ${22 + warm * 10}%)`);
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, ww, hh);
      if (r() < 0.35) {
        ctx.fillStyle = 'rgba(40,25,15,0.55)';
        const bl = hh * (0.2 + r() * 0.5);
        for (let k = 0; k < bl; k += 3) ctx.fillRect(x0, y0 + k, ww, 1.5);
      }
    } else {
      // dark glass reflecting the night sky
      const g = ctx.createLinearGradient(0, y0, 0, y0 + hh);
      g.addColorStop(0, `rgb(${28 + r() * 14},${36 + r() * 14},${56 + r() * 20})`);
      g.addColorStop(1, `rgb(${10 + r() * 8},${13 + r() * 8},${20 + r() * 10})`);
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, ww, hh);
    }
    // mullion
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x0 + ww / 2 - 1, y0, 2, hh);
  }
  // slabs
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let y = 0; y <= rows; y++) ctx.fillRect(0, y * ch - 2, w, 4);
  return c;
}

/** Day facade for the glass / concrete towers in the whale and graffiti scenes. */
export function dayFacade(w = 1024, h = 1024, { cols = 10, rows = 14, seed = 2, wall = '#d6d1c8', glass = '#3d5568' } = {}) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  // wall with subtle concrete mottling
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.05})`;
    ctx.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6);
  }
  const cw = w / cols, ch = h / rows;
  // sky reflection is one continuous gradient across the whole facade (reads as real glass)
  const sky = ctx.createLinearGradient(0, 0, w * 0.3, h);
  sky.addColorStop(0, '#9fbad0');
  sky.addColorStop(0.45, glass);
  sky.addColorStop(1, '#1f2e3b');
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const x0 = x * cw + cw * 0.12, y0 = y * ch + ch * 0.12, ww = cw * 0.76, hh = ch * 0.68;
    // reveal shadow (window set back into the wall)
    ctx.fillStyle = 'rgba(40,35,30,0.5)';
    ctx.fillRect(x0 - 2, y0 - 2, ww + 4, hh + 5);
    ctx.fillStyle = sky;
    ctx.fillRect(x0, y0, ww, hh);
    // curtains / blinds / room depth
    const k = r();
    if (k < 0.3) {
      ctx.fillStyle = `rgba(${220 + r() * 30},${210 + r() * 30},${190 + r() * 30},0.55)`;
      ctx.fillRect(x0 + (r() < 0.5 ? 0 : ww * 0.55), y0, ww * 0.45, hh);
    } else if (k < 0.45) {
      ctx.fillStyle = 'rgba(230,225,215,0.5)';
      const bl = hh * (0.2 + r() * 0.6);
      for (let q = 0; q < bl; q += 4) ctx.fillRect(x0, y0 + q, ww, 2);
    }
    // glint and mullion
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x0, y0, ww, hh * 0.12);
    ctx.fillStyle = 'rgba(30,30,32,0.8)';
    ctx.fillRect(x0 + ww * 0.5 - 1.5, y0, 3, hh);
    ctx.fillRect(x0, y0 + hh * 0.3, ww, 2);
    // sill
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x0 - 3, y0 + hh + 2, ww + 6, 3);
  }
  // floor slabs
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 1; y < rows; y++) ctx.fillRect(0, y * ch - 1, w, 2);
  return c;
}

/** Islamic eight-point star lattice used as an alpha map for the openwork roof. */
export function starLattice(size = 1024, cells = 10) {
  const c = canvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  const s = size / cells;
  const star = (cx, cy, rad, rot) => {
    for (const a0 of [0, Math.PI / 4]) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = a0 + rot + (i * Math.PI) / 2;
        const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
  };
  for (let y = 0; y <= cells; y++) for (let x = 0; x <= cells; x++) {
    ctx.lineWidth = s * 0.07;
    star(x * s, y * s, s * 0.5, Math.PI / 8);
    ctx.lineWidth = s * 0.045;
    star(x * s, y * s, s * 0.26, 0);
    star((x + 0.5) * s, (y + 0.5) * s, s * 0.2, Math.PI / 8);
  }
  return c;
}

/** Autumn leaf with veins, like the macro shot in the brief's reference. */
export function leafTexture(size = 512) {
  const { c, ctx } = lowres(size, 128, (u, v) => {
    const n = fbm(u * 6, v * 6, 4);
    const k = 0.75 + n * 0.5;
    return [210 * k, 70 * k + 40 * (1 - v), 40 * k];
  }, 14, 2);
  ctx.strokeStyle = 'rgba(255,220,170,0.7)';
  ctx.lineCap = 'round';
  const midX = size / 2;
  ctx.lineWidth = size * 0.012;
  ctx.beginPath(); ctx.moveTo(midX, size); ctx.lineTo(midX, 0); ctx.stroke();
  const r = rng(4);
  for (let i = 1; i < 11; i++) {
    const y = size - (i / 11) * size;
    for (const dir of [-1, 1]) {
      ctx.lineWidth = size * 0.006;
      ctx.beginPath();
      ctx.moveTo(midX, y);
      const ex = midX + dir * size * (0.42 - i * 0.018), ey = y - size * 0.12;
      ctx.quadraticCurveTo(midX + dir * size * 0.15, y - size * 0.02, ex, ey);
      ctx.stroke();
      // capillaries
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 6; k++) {
        const t = r();
        const sx = midX + dir * size * 0.15 * t * 2, sy = y - size * 0.05 * t;
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.lineTo(sx + dir * (r() * 30), sy - 20 - r() * 30);
        ctx.stroke();
      }
    }
  }
  return c;
}

export function roundedAlpha(w = 256, h = 192, rad = 18) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, rad);
  ctx.fill();
  return c;
}

/** Soft round sprite for particle systems. */
export function dotSprite(size = 64) {
  const c = canvas(size);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
