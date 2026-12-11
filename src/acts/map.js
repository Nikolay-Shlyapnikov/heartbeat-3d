// Moscow map (stylised: rings, river, radial highways, parks) → the master-plan site is outlined
// with its parameters → mirror-glass towers rise out of the plan.
import * as THREE from 'three';
import { Act, addSun } from '../core/act.js';
import { canvas, tex } from '../core/textures.js';
import { clamp, ease, inPoly, lerp, rng, seg } from '../core/util.js';

const SIZE = 40; // world size of the map plane
// master-plan site in map UV (0..1), south-west, on a bend of the river
const SITE = [[0.33, 0.6], [0.42, 0.57], [0.47, 0.63], [0.45, 0.72], [0.36, 0.74], [0.31, 0.68]];

function ring(ctx, cx, cy, rx, ry, wob, seed) {
  const r = rng(seed);
  const ph = [r() * 6, r() * 6, r() * 6];
  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    const k = 1 + wob * (Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 5 + ph[1]) * 0.3 + Math.sin(a * 9 + ph[2]) * 0.2);
    const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function riverPath(W) {
  // Moskva: enters NW, meanders through the centre, leaves SE
  return [[0.02, 0.3], [0.14, 0.36], [0.2, 0.5], [0.3, 0.52], [0.36, 0.45], [0.44, 0.5], [0.4, 0.58], [0.46, 0.6], [0.52, 0.55], [0.56, 0.47], [0.6, 0.52], [0.66, 0.62], [0.76, 0.66], [0.86, 0.78], [0.99, 0.84]].map(([x, y]) => [x * W, y * W]);
}

function drawSmooth(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(l[0], l[1]);
}

function moscowMap() {
  const W = 2048;
  const c = canvas(W);
  const x = c.getContext('2d');
  const r = rng(101);
  x.fillStyle = '#070b14';
  x.fillRect(0, 0, W, W);
  const cx = W * 0.5, cy = W * 0.48;
  // street grain inside the MKAD
  x.save();
  ring(x, cx, cy, W * 0.43, W * 0.47, 0.05, 3);
  x.clip();
  for (let p = 0; p < 420; p++) {
    const px = r() * W, py = r() * W, a = r() * Math.PI, s = 30 + r() * 70;
    x.save();
    x.translate(px, py);
    x.rotate(a);
    x.strokeStyle = `rgba(90,120,170,${0.1 + r() * 0.12})`;
    x.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) {
      x.beginPath(); x.moveTo(-s, i * (s / 3.5)); x.lineTo(s, i * (s / 3.5)); x.stroke();
      x.beginPath(); x.moveTo(i * (s / 3.5), -s); x.lineTo(i * (s / 3.5), s); x.stroke();
    }
    x.restore();
  }
  x.restore();
  // parks
  x.fillStyle = 'rgba(40,110,70,0.35)';
  for (const [px, py, rx, ry] of [[0.62, 0.2, 0.09, 0.07], [0.48, 0.86, 0.05, 0.06], [0.78, 0.4, 0.05, 0.05], [0.56, 0.3, 0.03, 0.03], [0.3, 0.36, 0.04, 0.03], [0.46, 0.6, 0.03, 0.02]]) {
    x.beginPath(); x.ellipse(px * W, py * W, rx * W, ry * W, r(), 0, Math.PI * 2); x.fill();
  }
  // radial highways
  x.strokeStyle = 'rgba(150,180,230,0.45)';
  x.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + r() * 0.15;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * W * 0.05, cy + Math.sin(a) * W * 0.05);
    const mid = 0.25 + r() * 0.05;
    x.quadraticCurveTo(cx + Math.cos(a + 0.1) * W * mid, cy + Math.sin(a + 0.1) * W * mid, cx + Math.cos(a) * W * 0.7, cy + Math.sin(a) * W * 0.7);
    x.stroke();
  }
  // rings: Boulevard, Garden, TTK, MKAD
  for (const [rx, ry, wob, lw, a] of [[0.045, 0.04, 0.08, 3, 0.5], [0.075, 0.07, 0.06, 4, 0.6], [0.14, 0.13, 0.07, 5, 0.6], [0.43, 0.47, 0.05, 8, 0.85]]) {
    x.strokeStyle = `rgba(190,210,255,${a})`;
    x.lineWidth = lw;
    ring(x, cx, cy, rx * W, ry * W, wob, Math.round(rx * 1000));
    x.stroke();
  }
  // river
  const rp = riverPath(W);
  x.strokeStyle = '#1d4f86';
  x.lineWidth = 22;
  x.lineCap = x.lineJoin = 'round';
  drawSmooth(x, rp);
  x.stroke();
  x.strokeStyle = '#3a7cc2';
  x.lineWidth = 9;
  drawSmooth(x, rp);
  x.stroke();
  // labels
  x.fillStyle = 'rgba(200,215,255,0.75)';
  x.font = '600 34px "Inter", "Segoe UI", sans-serif';
  x.fillText('МКАД', cx + W * 0.36, cy - W * 0.3);
  x.font = '700 48px "Inter", "Segoe UI", sans-serif';
  x.fillText('МОСКВА', cx - 90, cy - 30);
  return c;
}

function siteOverlay() {
  const c = canvas(1024);
  return { c, ctx: c.getContext('2d') };
}

/**
 * Curtain wall: a 4 × 4 grid of floor-to-ceiling panes (panoramic glazing) with spandrel bands at
 * every slab and thin mullions. color / roughness+metalness (G, B) / lit windows for the night.
 */
function curtainWall() {
  const N = 256, P = N / 4;
  const mk = () => {
    const c = canvas(N);
    return { c, g: c.getContext('2d') };
  };
  const col = mk(), rm = mk(), lit = mk();
  const r = rng(7);
  col.g.fillStyle = '#6f8396';
  col.g.fillRect(0, 0, N, N);
  rm.g.fillStyle = 'rgb(0, 10, 255)'; // glass: mirror-smooth, fully metallic reflection
  rm.g.fillRect(0, 0, N, N);
  lit.g.fillStyle = '#000';
  lit.g.fillRect(0, 0, N, N);
  for (let fy = 0; fy < 4; fy++) {
    for (let fx = 0; fx < 4; fx++) {
      const x = fx * P, y = fy * P;
      // a slight tint variation from pane to pane, like real insulated glass units
      const t = 168 + r() * 26;
      col.g.fillStyle = `rgb(${t - 28}, ${t + 4}, ${t + 40})`;
      col.g.fillRect(x + 2, y + 2, P - 4, P - 12);
      if (r() < 0.07) {
        lit.g.fillStyle = `rgb(${200 + r() * 55}, ${150 + r() * 60}, ${90 + r() * 40})`;
        lit.g.fillRect(x + 3, y + 3, P - 6, P - 14);
      }
    }
    // spandrel band at the slab
    col.g.fillStyle = '#8c949c';
    col.g.fillRect(0, fy * P + P - 10, N, 10);
    rm.g.fillStyle = 'rgb(0, 110, 150)';
    rm.g.fillRect(0, fy * P + P - 10, N, 10);
  }
  // mullions
  col.g.fillStyle = '#c3c9cf';
  rm.g.fillStyle = 'rgb(0, 80, 200)';
  for (let fx = 0; fx <= 4; fx++) {
    col.g.fillRect(fx * P - 2, 0, 4, N);
    rm.g.fillRect(fx * P - 2, 0, 4, N);
  }
  const T = (c, srgb) => {
    const t = tex(c, { srgb });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  return { color: T(col.c, true), rm: T(rm.c, false), lit: T(lit.c, true) };
}

const FLOOR = 0.1; // one storey in scene units: a 4-unit tower is ~50 floors

/** Wraps a facade around a geometry: u along the wall, v up by storeys; roofs get the spandrel tone. */
function facadeUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ny = Math.abs(n.getY(i));
    if (ny > 0.7) {
      uv.setXY(i, 0.1, 0.5); // roofs: dark glass, not the bright spandrel
      continue;
    }
    const along = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? p.getZ(i) : p.getX(i);
    const ang = Math.atan2(p.getZ(i), p.getX(i));
    const isRound = geo.userData.round;
    uv.setXY(i, (isRound ? ang * 0.5 : along) / (FLOOR * 4), p.getY(i) / (FLOOR * 4));
  }
  uv.needsUpdate = true;
  return geo;
}

/** One glass skyscraper: a slab, a stepped tower or a round tower, with a light metal crown. */
function tower(r, w, h, glass, crownM) {
  const g = new THREE.Group();
  const kind = r();
  const parts = [];
  const snap = (y) => Math.max(FLOOR * 6, Math.round(y / FLOOR) * FLOOR);
  if (kind < 0.45) {
    // stepped tower: two or three setbacks
    let y = 0, ww = w, dd = w * (0.75 + r() * 0.35);
    const n = 2 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) {
      const hh = snap(k === n - 1 ? h - y : h * (0.45 + r() * 0.2) / (k + 1));
      parts.push({ geo: new THREE.BoxGeometry(ww, hh, dd), y: y + hh / 2, w: ww, d: dd });
      y += hh;
      ww *= 0.78;
      dd *= 0.78;
      if (y >= h - FLOOR * 6) break;
    }
  } else if (kind < 0.75) {
    // slender slab
    const hh = snap(h);
    parts.push({ geo: new THREE.BoxGeometry(w * 1.1, hh, w * 0.55), y: hh / 2, w: w * 1.1, d: w * 0.55 });
  } else {
    // round tower
    const hh = snap(h);
    const geo = new THREE.CylinderGeometry(w * 0.48, w * 0.52, hh, 32, 1, false);
    geo.userData.round = true;
    parts.push({ geo, y: hh / 2, w, d: w, round: true });
  }
  let top = 0;
  for (const pt of parts) {
    pt.geo.translate(0, pt.y, 0);
    const m = new THREE.Mesh(facadeUV(pt.geo), glass);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    // a light metal cornice ring on each roof
    const ty = pt.y + pt.geo.parameters.height / 2;
    const crown = pt.round
      ? new THREE.CylinderGeometry(pt.w * 0.5, pt.w * 0.5, 0.05, 32)
      : new THREE.BoxGeometry(pt.w + 0.03, 0.05, pt.d + 0.03);
    crown.translate(0, ty, 0);
    const c = new THREE.Mesh(crown, crownM);
    c.castShadow = true;
    g.add(c);
    top = Math.max(top, ty);
  }
  if (h > 2.6) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.03, 0.5, 8), crownM);
    spire.position.y = top + 0.25;
    g.add(spire);
  }
  return g;
}

export class MapAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Мастер-план', beats: 7, transition: 'zoom', thumbBeat: 5 });
    const s = this.scene;
    s.background = new THREE.Color(0.004, 0.008, 0.016);
    s.fog = new THREE.Fog(0x02040a, 40, 90);
    this.sun = addSun(s, { pos: [-14, 22, 12], intensity: 0, size: 14, hemi: null });
    this.hemi = new THREE.HemisphereLight(0xdfe8ff, 0x202030, 0);
    s.add(this.hemi);

    this.mapMat = new THREE.MeshStandardMaterial({ map: tex(moscowMap()), roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 1 });
    this.mapMat.emissiveMap = this.mapMat.map;
    const map = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), this.mapMat);
    map.rotation.x = -Math.PI / 2;
    map.receiveShadow = true;
    s.add(map);

    // animated outline of the site
    this.ov = siteOverlay();
    this.ovTex = new THREE.CanvasTexture(this.ov.c);
    this.ovTex.colorSpace = THREE.SRGBColorSpace;
    const ov = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: this.ovTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    ov.rotation.x = -Math.PI / 2;
    ov.position.y = 0.02;
    s.add(ov);

    // white architectural model inside the site
    const toW = (u, v) => new THREE.Vector3((u - 0.5) * SIZE, 0, (v - 0.5) * SIZE);
    const poly = SITE.map(([u, v]) => ({ x: u, y: v }));
    const r = rng(55);
    this.blocks = [];
    const minU = 0.3, maxU = 0.48, minV = 0.56, maxV = 0.75, step = 0.03;
    const facade = curtainWall();
    const glass = new THREE.MeshStandardMaterial({
      map: facade.color, roughnessMap: facade.rm, metalnessMap: facade.rm, roughness: 1, metalness: 1,
      emissive: 0xffc98a, emissiveMap: facade.lit, emissiveIntensity: 0, envMapIntensity: 1.4,
    });
    const crownM = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.3, metalness: 0.9 });
    this.glass = glass;
    for (let v = minV; v < maxV; v += step) {
      for (let u = minU; u < maxU; u += step) {
        const cu = u + step * 0.5 + (r() - 0.5) * step * 0.25, cv = v + step * 0.5 + (r() - 0.5) * step * 0.25;
        if (!inPoly(poly, cu - step * 0.4, cv - step * 0.4) || !inPoly(poly, cu + step * 0.4, cv + step * 0.4)) continue;
        if (r() < 0.12) continue; // squares and parks between the towers
        // taller towards the middle of the site: a skyline with a peak
        const dc = Math.hypot(cu - 0.395, cv - 0.655) / 0.09;
        const h = (0.9 + r() * 0.9) * (1 + 1.2 * Math.max(0, 1 - dc)) + (r() < 0.1 ? 0.8 : 0);
        const g = tower(r, step * SIZE * (0.42 + r() * 0.14), h, glass, crownM);
        g.position.copy(toW(cu, cv));
        g.rotation.y = r() < 0.3 ? Math.PI / 4 * (r() < 0.5 ? 1 : -1) * 0.5 : 0;
        g.userData = { h: h + 0.4, delay: r() * 0.6 };
        s.add(g);
        this.blocks.push(g);
      }
    }
    // the mirror glass needs a sky to reflect
    s.environment = ctx.envRoom; // studio softboxes: crisp, neutral reflections in the mirror glass
    s.environmentIntensity = 0;
    // trees along the site
    const treeGeo = new THREE.IcosahedronGeometry(0.11, 1);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x6aa36a, flatShading: true });
    this.trees = new THREE.InstancedMesh(treeGeo, treeMat, 160);
    const mm = new THREE.Matrix4();
    let n = 0;
    while (n < 160) {
      const u = minU + r() * (maxU - minU), v = minV + r() * (maxV - minV);
      if (!inPoly(poly, u, v)) continue;
      mm.makeTranslation(toW(u, v).add(new THREE.Vector3(0, 0.15, 0)));
      this.trees.setMatrixAt(n++, mm);
    }
    this.trees.castShadow = true;
    s.add(this.trees);

    const sc = SITE.reduce((a, [u, v]) => [a[0] + u / SITE.length, a[1] + v / SITE.length], [0, 0]);
    this.siteC = toW(sc[0], sc[1]);
    this.sun.target.position.copy(this.siteC);
    this.cam.fov = 40;
    this.cam.far = 200;
  }

  start() {
    if (!this.ctx.thumb) this.ctx.params.show(false);
  }

  end() {
    this.ctx.params.show(false);
  }

  onBeat(i) {
    if (this.ctx.thumb) return;
    if (i === 1) this.ctx.params.show(true);
    if (i === 2) this.ctx.sound.chime();
    if (i === 5) this.ctx.params.show(false);
  }

  drawOutline(k, fill, t) {
    const { c, ctx } = this.ov;
    const W = c.width;
    ctx.clearRect(0, 0, W, W);
    if (k <= 0) return;
    const pts = SITE.map(([u, v]) => [u * W, v * W]);
    // perimeter length
    const segs = pts.map((p, i) => {
      const q = pts[(i + 1) % pts.length];
      return Math.hypot(q[0] - p[0], q[1] - p[1]);
    });
    const total = segs.reduce((a, b) => a + b, 0);
    ctx.fillStyle = `rgba(255,170,60,${0.22 * fill})`;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,90,1)';
    ctx.lineWidth = 5;
    ctx.setLineDash([total * k, total]);
    ctx.lineDashOffset = 0;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // pulsing corner markers
    for (const [x, y] of pts) {
      ctx.fillStyle = `rgba(255,220,150,${k})`;
      ctx.beginPath(); ctx.arc(x, y, 6 + Math.sin(t * 6) * 2, 0, Math.PI * 2); ctx.fill();
    }
    this.ovTex.needsUpdate = true;
  }

  update(dt, bt) {
    // 0: map arrives (zoom), 1: site outline + params, 2: buildings rise, 3..5: orbit, 6: out
    const outline = ease.inOutCubic(seg(bt, 0.9, 1.7));
    const build = seg(bt, 2.0, 3.2);
    this.drawOutline(outline, 1 - build * 0.7, bt);
    for (const b of this.blocks) {
      // each tower rises out of the plan (the map hides what is still underground)
      const k = ease.outCubic ? ease.outCubic(clamp((build - b.userData.delay * 0.5) / 0.5)) : clamp((build - b.userData.delay * 0.5) / 0.5);
      b.position.y = -b.userData.h * (1 - k);
      b.visible = k > 0.001;
    }
    this.scene.environmentIntensity = lerp(0, 1.5, build);
    this.glass.emissiveIntensity = lerp(0, 0.7, build);
    this.trees.visible = build > 0.3;
    // lighting switches from "glowing map" to "daylight model render"
    this.mapMat.emissiveIntensity = lerp(1.0, 0.25, build);
    this.sun.intensity = lerp(0, 3.2, build);
    this.hemi.intensity = lerp(0, 0.7, build);

    // camera: top-down on the city → onto the site → oblique orbit around the model
    const toSite = ease.inOutCubic(seg(bt, 0, 1.6));
    const tilt = ease.inOutCubic(seg(bt, 1.9, 3.4));
    const orbit = seg(bt, 2.5, 7) * 1.4;
    const c = this.siteC;
    const top = new THREE.Vector3(lerp(0, c.x, toSite), lerp(46, 13, toSite), lerp(0.01, c.z + 0.01, toSite));
    const a = -0.4 + orbit;
    const obl = new THREE.Vector3(c.x + Math.sin(a) * 9, 6, c.z + Math.cos(a) * 9);
    this.cam.position.lerpVectors(top, obl, tilt);
    const look = new THREE.Vector3(lerp(0, c.x, toSite), 0, lerp(0, c.z, toSite));
    this.cam.up.set(0, tilt, -(1 - tilt)).normalize();
    this.cam.lookAt(look);
  }
}
