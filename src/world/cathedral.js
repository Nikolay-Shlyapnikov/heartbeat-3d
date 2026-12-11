// A procedural cathedral in the manner of St Isaac's in St Petersburg, at real scale (metres):
// a granite podium, a grey-marble cube with four porticoes of red granite columns with gilded
// Corinthian capitals, pediments with bronze figures, four belfries with gilded cupolas and the
// great gilded dome on a colonnaded drum, crowned by a lantern and a cross (~100 m).
import * as THREE from 'three';
import { GeoBag } from '../core/geobag.js';

const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));

function triPrism(w, h, d) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
}

function archFrame(ro, ri, d) {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, Math.PI, false);
  s.lineTo(-ri, 0);
  s.absarc(0, 0, ri, Math.PI, 0, true);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 });
}

/** One column of unit height 1 (radius 0.054 at the foot), parts keyed by material. */
function columnParts() {
  const base = new THREE.LatheGeometry(v2([[0, 0], [0.085, 0], [0.085, 0.02], [0.074, 0.024], [0.079, 0.034], [0.068, 0.045], [0.06, 0.05], [0, 0.05]]), 32);
  const shaft = new THREE.CylinderGeometry(0.047, 0.054, 0.83, 40, 6, true);
  // slight entasis
  const p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 0.83 + 0.5;
    const k = 1 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 1.6)) * (1 - t);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  shaft.computeVertexNormals();
  shaft.translate(0, 0.05 + 0.415, 0);
  // Corinthian capital: a bell dressed in two rows of curling acanthus leaves, corner volutes
  // springing from the leaves, a concave abacus with a rosette on each face
  const bell = new THREE.LatheGeometry(v2([[0, 0.878], [0.05, 0.878], [0.051, 0.9], [0.056, 0.935], [0.066, 0.968], [0, 0.968]]), 24);
  const abacus = new THREE.BoxGeometry(0.168, 0.022, 0.168);
  abacus.translate(0, 0.979, 0);
  const leaves = [];
  const rows = [
    { n: 8, h: 0.042, w: 0.03, y: 0.879, r: 0.05, off: 0 },
    { n: 8, h: 0.064, w: 0.032, y: 0.886, r: 0.049, off: 0.5 },
  ];
  for (const R of rows) {
    const leaf = acanthusLeaf(R.w, R.h, R.h * 0.35);
    for (let i = 0; i < R.n; i++) {
      const a = ((i + R.off) / R.n) * Math.PI * 2;
      const g = leaf.clone();
      g.rotateX(0.12);
      g.rotateY(Math.PI / 2 - a);
      g.translate(Math.cos(a) * R.r, R.y, Math.sin(a) * R.r);
      leaves.push(g);
    }
  }
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const d = new THREE.Vector3(sx, 0, sz).normalize();
    const v = new THREE.TubeGeometry(new VoluteCurve(d), 28, 0.0042, 5, false);
    leaves.push(v);
  }
  for (const [rx, rz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ros = new THREE.SphereGeometry(0.009, 10, 6);
    ros.scale(1, 1, 0.5);
    ros.rotateY(Math.atan2(rx, rz));
    ros.translate(rx * 0.084, 0.979, rz * 0.084);
    leaves.push(ros);
  }
  return { base, shaft, bell, abacus, leaves };
}

/**
 * One acanthus leaf (front faces +z, base at the origin): a tapering blade with lobed edges,
 * a raised midrib, cupped sides and a tip that curls forward and down.
 */
function acanthusLeaf(w, h, curl) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + 0.5; // u in -1..1 across, t 0..1 up
    const lobes = 0.8 + 0.2 * Math.abs(Math.sin(t * Math.PI * 4.5));
    const prof = t < 0.55 ? 0.55 + 0.45 * (t / 0.55) : Math.max(0.04, (1 - t) / 0.45);
    const x = u * 0.5 * w * prof * lobes;
    const tc = Math.max(0, t - 0.55) / 0.45; // the curl starts above the middle
    const y = t * h - curl * 0.55 * tc * tc;
    const z = curl * tc * tc * 1.1 + w * (0.18 * u * u - 0.08 * Math.max(0, 1 - Math.abs(u) * 5));
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** A corner volute: a spiral springing out of the leaves under the corner of the abacus. */
class VoluteCurve extends THREE.Curve {
  constructor(dir) {
    super();
    this.d = dir;
  }
  getPoint(t, out = new THREE.Vector3()) {
    if (t < 0.3) {
      // the stalk climbing out of the leaves towards the corner
      const k = t / 0.3;
      const r = 0.055 + k * 0.024;
      return out.copy(this.d).multiplyScalar(r).setY(0.925 + k * 0.035);
    }
    const k = (t - 0.3) / 0.7;
    const a = k * Math.PI * 2.2;
    const rad = 0.014 * (1 - k * 0.75);
    const cx = 0.079 + 0.006, cy = 0.96 - 0.014;
    const r = cx + Math.sin(a) * rad;
    return out.copy(this.d).multiplyScalar(r).setY(cy + Math.cos(a) * rad);
  }
}

/** Gilded letters cut from a canvas: the inscription of the south portico (Psalm 20). */
function inscriptionMaterial(gold) {
  const c = document.createElement('canvas');
  c.width = 4096;
  c.height = 205;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.font = '600 150px "Times New Roman", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const text = 'ГОСПОДИ СИЛОЮ ТВОЕЮ ВОЗВЕСЕЛИТСЯ ЦАРЬ';
  const w = g.measureText(text).width;
  g.save();
  g.translate(c.width / 2, c.height / 2 + 6);
  g.scale(Math.min(1, (c.width - 40) / w), 1);
  g.fillText(text, 0, 0);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  const m = gold.clone();
  m.side = THREE.FrontSide;
  m.alphaMap = tex;
  m.alphaTest = 0.5;
  return m;
}

const DENTIL = new THREE.BoxGeometry(0.32, 0.36, 0.34);

/** A run of dentils under a cornice, along x from -len/2 to len/2 at (y, z), turned by rot. */
function dentils(bag, len, y, z, rot, ox = 0, oz = 0) {
  const n = Math.floor(len / 0.72);
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const lx = -len / 2 + (i / n) * len;
    bag.add('marble', DENTIL, [ox + c * lx + s * z, y, oz - s * lx + c * z], [0, rot, 0]);
  }
}

function addColumn(bag, P, x, y, z, h) {
  const s = [h, h, h];
  bag.add('bronze', P.base, [x, y, z], [0, 0, 0], s);
  bag.add('granite', P.shaft, [x, y, z], [0, 0, 0], s);
  bag.add('gold', P.bell, [x, y, z], [0, 0, 0], s);
  bag.add('marble', P.abacus, [x, y, z], [0, 0, 0], s);
  for (const l of P.leaves) bag.add('gold', l, [x, y, z], [0, 0, 0], s);
}

/** Entablature (architrave, frieze, cornice) along x, centred at (x, y, z) with depth d. */
function entablature(bag, w, d, x, y, z, rot = 0) {
  bag.box('marble', w, 1.4, d, [x, y + 0.7, z], [0, rot, 0]);
  bag.box('wall', w - 0.2, 1.6, d - 0.2, [x, y + 2.2, z], [0, rot, 0]);
  bag.box('marble', w + 1.4, 0.35, d + 1.4, [x, y + 3.15, z], [0, rot, 0]);
  bag.box('marble', w + 2.2, 0.5, d + 2.2, [x, y + 3.55, z], [0, rot, 0]);
  if (w > 6) {
    const fy = y + 2.8, ex = (w - 0.2) / 2 + 0.17, ez = (d - 0.2) / 2 + 0.17;
    dentils(bag, w - 0.2, fy, ez, rot, x, z);
    dentils(bag, w - 0.2, fy, -ez, rot, x, z);
    dentils(bag, d - 0.2, fy, ex, rot + Math.PI / 2, x, z);
    dentils(bag, d - 0.2, fy, -ex, rot + Math.PI / 2, x, z);
  }
}

/** A portico on one side: rows of columns, entablature, pediment with figures, stairs. */
function portico(bag, P, { cols, rows, span, depth, face, rot }, H) {
  const { podium, colH } = H;
  // build in local space facing +z, then rotate the whole set of parts by `rot` about y
  const parts = new GeoBag();
  const step = span / (cols - 1);
  const z0 = face + depth;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      if (r > 0 && i > 0 && i < cols - 1 && rows === 3 && r === 2) continue;
      addColumn(parts, P, -span / 2 + i * step, podium, z0 - 1.6 - r * (depth - 3.2) / Math.max(1, rows - 1), colH);
    }
  }
  const top = podium + colH;
  entablature(parts, span + 4, depth + 0.5, 0, top, face + depth / 2);
  // the gilded inscription on the frieze (added as its own mesh after the merge)
  H.inscriptions.push(new THREE.Matrix4().makeRotationY(rot).multiply(new THREE.Matrix4().makeTranslation(0, top + 2.2, z0 + 0.17)));
  // great bronze doors with gilded panels in a marble frame
  parts.box('marble', 9.4, 14.6, 0.8, [0, podium + 7.3, face + 0.2]);
  parts.box('bronze', 7.4, 13, 0.6, [0, podium + 6.5, face + 0.5]);
  for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) parts.box('gold', 2.6, 2.4, 0.12, [sx * 1.85, podium + 1.8 + r * 3.1, face + 0.86]);
  parts.box('marble', 11, 1, 1.4, [0, podium + 14.6, face + 0.6]);
  const pedH = span * 0.2;
  // recessed tympanum inside a marble frame
  parts.add('marble', triPrism(span + 6.4, pedH, depth - 1.5), [0, top + 3.9, face], [0, 0, 0], [1.02, 1, 1]);
  parts.add('wall', triPrism(span + 5.6, pedH - 0.4, 0.6), [0, top + 4.0, z0 - 1.5]);
  // raking cornices
  const slope = Math.atan2(pedH, (span + 6.4) / 2);
  const rake = Math.hypot(pedH, (span + 6.4) / 2) + 1.2;
  for (const sx of [-1, 1]) {
    parts.box('marble', rake, 0.7, depth + 2.4, [sx * (span + 6.4) / 4, top + 4.0 + pedH / 2 + 0.35, face + depth / 2], [0, 0, -sx * slope]);
    // dentils following the slope
    const n = Math.floor(rake / 0.72) - 2;
    for (let i = 1; i < n; i++) {
      const k = i / n, px = sx * (span + 6.4) / 2 * (1 - k), py = top + 4.0 + pedH * k - 0.15;
      parts.add('marble', DENTIL, [px, py, z0 - 0.15], [0, 0, -sx * slope]);
    }
  }
  // acroteria: gilded pedestals on the apex and the corners of the pediment
  for (const [ax, ay] of [[0, top + 4.2 + pedH + 0.4], [-(span / 2 + 2.6), top + 4.2], [span / 2 + 2.6, top + 4.2]]) {
    parts.box('marble', 2, 1.4, 2, [ax, ay + 0.7, z0 - 1]);
    parts.add('gold', new THREE.SphereGeometry(0.7, 16, 12), [ax, ay + 2.1, z0 - 1]);
  }
  // stairs up the podium
  const n = 10;
  for (let i = 0; i < n; i++) parts.box('granite_dark', span + 6, podium / n, 1.2, [0, (podium / n) * (i + 0.5), z0 + (n - i) * 1.2]);
  parts.box('granite_dark', span + 6, podium, depth + 1.5, [0, podium / 2, face + depth / 2 - 0.2]);
  for (const [key, list] of parts.parts) for (const g of list) bag.addMatrix(key, g, new THREE.Matrix4().makeRotationY(rot));
}

function windowAt(bag, x, y, z, w, h, nx, nz) {
  const rot = Math.atan2(nx, nz);
  const m = (lx, ly, lz) => [x + Math.cos(rot) * lx + Math.sin(rot) * lz, y + ly, z - Math.sin(rot) * lx + Math.cos(rot) * lz];
  bag.box('glass', w, h, 0.2, m(0, h / 2, -0.15), [0, rot, 0]);
  bag.box('marble', w + 1, 0.45, 0.6, m(0, -0.2, 0.2), [0, rot, 0]);
  bag.box('marble', 0.5, h, 0.5, m(-w / 2 - 0.25, h / 2, 0.1), [0, rot, 0]);
  bag.box('marble', 0.5, h, 0.5, m(w / 2 + 0.25, h / 2, 0.1), [0, rot, 0]);
  bag.box('marble', w + 1.4, 0.5, 0.8, m(0, h + 0.3, 0.2), [0, rot, 0]);
  bag.add('marble', triPrism(w + 1.8, 1.1, 0.8), m(0, h + 0.55, -0.2), [0, rot, 0]);
}

export function buildCathedral(A) {
  const bag = new GeoBag();
  const P = columnParts();
  const H = { podium: 4.5, colH: 17, inscriptions: [] };
  const BX = 39, BZ = 30; // half sizes of the main cube
  const top = H.podium + H.colH; // top of the capitals
  const wallTop = top + 4 + 4; // entablature + attic

  // podium and the cube
  bag.box('granite_dark', BX * 2 + 6, H.podium, BZ * 2 + 6, [0, H.podium / 2, 0]);
  bag.box('wall', BX * 2, wallTop - H.podium, BZ * 2, [0, (wallTop + H.podium) / 2, 0]);
  bag.box('marble', BX * 2 + 0.8, 1.2, BZ * 2 + 0.8, [0, H.podium + 0.6, 0]); // plinth
  entablature(bag, BX * 2 + 0.4, BZ * 2 + 0.4, 0, top, 0);
  bag.box('wall', BX * 2 - 0.4, 3.6, BZ * 2 - 0.4, [0, top + 4 + 1.8, 0]); // attic
  bag.box('marble', BX * 2 + 0.8, 0.6, BZ * 2 + 0.8, [0, wallTop + 0.3, 0]);

  // rusticated podium: horizontal joints
  for (let k = 1; k < 4; k++) {
    bag.box('joint', BX * 2 + 6.1, 0.08, BZ * 2 + 6.1, [0, k * (H.podium / 4), 0]);
  }

  // the square: classic candelabra lamps and granite bollards linked by chains
  const lampPos = [];
  for (const sx of [-1, 1]) for (const k of [-1, -0.33, 0.33, 1]) {
    lampPos.push([sx * (BX + 26), k * (BZ + 34)], [k * (BX + 26), sx * (BZ + 34)]);
  }
  const globe = new THREE.SphereGeometry(0.42, 16, 12);
  for (const [x, z] of lampPos) {
    bag.box('granite_dark', 1.3, 1.1, 1.3, [x, 0.55, z]);
    bag.add('bronze', new THREE.CylinderGeometry(0.16, 0.26, 6.6, 12), [x, 4.4, z]);
    bag.add('bronze', new THREE.TorusGeometry(0.3, 0.06, 6, 16), [x, 2.4, z], [Math.PI / 2, 0, 0]);
    for (let a = 0; a < 3; a++) {
      const ang = (a / 3) * Math.PI * 2;
      const ax = x + Math.cos(ang) * 0.85, az = z + Math.sin(ang) * 0.85;
      bag.box('bronze', 1.7, 0.1, 0.1, [x + Math.cos(ang) * 0.42, 7.4, z + Math.sin(ang) * 0.42], [0, -ang, 0]);
      bag.add('lamp', globe, [ax, 7.9, az]);
    }
    bag.add('lamp', globe, [x, 8.4, z]);
  }
  const post = new THREE.CylinderGeometry(0.28, 0.34, 1.1, 10);
  const postCap = new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const ring = [];
  const RX = BX + 14 + 3, RZ = BZ + 14 + 13 + 3; // clear of the stairs on the long sides
  const per = (RX + RZ) * 4, nPost = Math.round(per / 5.5);
  for (let i = 0; i < nPost; i++) {
    let d = (i / nPost) * per, x, z;
    if (d < 2 * RX) [x, z] = [-RX + d, RZ];
    else if ((d -= 2 * RX) < 2 * RZ) [x, z] = [RX, RZ - d];
    else if ((d -= 2 * RZ) < 2 * RX) [x, z] = [RX - d, -RZ];
    else [x, z] = [-RX, -RZ + (d - 2 * RX)];
    const gap = (Math.abs(x) < 23 && Math.abs(z) > RZ - 1) || (Math.abs(z) < 23 && Math.abs(x) > RX - 1); // openings at the stairs
    ring.push({ x, z, gap });
    if (!gap) {
      bag.add('granite_dark', post, [x, 0.55, z]);
      bag.add('granite_dark', postCap, [x, 1.1, z]);
    }
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (a.gap || b.gap) continue;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, 0.95 - 0.35 * Math.sin(Math.PI * t), a.z + (b.z - a.z) * t));
    }
    bag.add('bronze', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.035, 4, false));
  }

  // pilasters and windows on the walls between the porticoes
  for (const [nx, nz, half, other] of [[0, 1, BX, BZ], [0, -1, BX, BZ], [1, 0, BZ, BX], [-1, 0, BZ, BX]]) {
    const ks = nz ? [-0.82, -0.58, 0.58, 0.82] : [-0.82, 0.82]; // the porticoes cover the middle of each wall
    for (const t of ks.map((k) => k * half)) {
      const x = nx ? nx * other : t, z = nz ? nz * other : t;
      windowAt(bag, x + nx * 0.2, H.podium + 3, z + nz * 0.2, 2.6, 6, nx, nz);
      windowAt(bag, x + nx * 0.2, H.podium + 12.5, z + nz * 0.2, 2.2, 3.6, nx, nz);
    }
    for (const t of [-0.95, -0.7, -0.46, 0.46, 0.7, 0.95].map((k) => k * half)) {
      const x = nx ? nx * (other + 0.4) : t, z = nz ? nz * (other + 0.4) : t;
      bag.box('marble', nx ? 0.8 : 1.6, H.colH, nz ? 0.8 : 1.6, [x, H.podium + H.colH / 2, z]);
    }
  }

  // porticoes: north & south with 16 columns (two rows of eight), east & west with eight
  portico(bag, P, { cols: 8, rows: 2, span: 36, depth: 14, face: BZ, rot: 0 }, H);
  portico(bag, P, { cols: 8, rows: 2, span: 36, depth: 14, face: BZ, rot: Math.PI }, H);
  portico(bag, P, { cols: 8, rows: 1, span: 36, depth: 9, face: BX, rot: Math.PI / 2 }, H);
  portico(bag, P, { cols: 8, rows: 1, span: 36, depth: 9, face: BX, rot: -Math.PI / 2 }, H);

  // four belfries on the corners of the roof
  const roof = wallTop + 0.6;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx * (BX - 7), z = sz * (BZ - 7);
    bag.box('wall', 9, 2, 9, [x, roof + 1, z]);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      for (const off of [-3.6, 3.6]) {
        const px = x + Math.sin(a) * 4.2 + Math.cos(a) * off, pz = z + Math.cos(a) * 4.2 - Math.sin(a) * off;
        addColumn(bag, P, px, roof + 2, pz, 8);
      }
      bag.add('marble', archFrame(2.4, 1.9, 0.6), [x + Math.sin(a) * 4.3, roof + 7.4, z + Math.cos(a) * 4.3], [0, a, 0]);
    }
    bag.box('wall', 7.4, 8, 7.4, [x, roof + 6, z]);
    entablature(bag, 9.2, 9.2, x, roof + 10, z);
    bag.add('wall', new THREE.CylinderGeometry(3.4, 3.6, 2, 24), [x, roof + 14.8, z]);
    bag.add('gold', new THREE.SphereGeometry(3.4, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), [x, roof + 15.8, z], [0, 0, 0], [1, 1.25, 1]);
    bag.add('gold', new THREE.CylinderGeometry(0.5, 0.7, 2.4, 12), [x, roof + 21, z]);
    bag.add('gold', new THREE.SphereGeometry(0.7, 12, 10), [x, roof + 22.6, z]);
    bag.box('gold', 0.25, 2.6, 0.25, [x, roof + 24.4, z]);
    bag.box('gold', 1.3, 0.25, 0.25, [x, roof + 24.9, z]);
  }

  // the great drum: plinth, a peristyle of 24 columns, balustrade with angels, attic drum
  const d0 = roof;
  bag.add('wall', new THREE.CylinderGeometry(19.5, 20, 4, 72), [0, d0 + 2, 0]);
  bag.add('marble', new THREE.CylinderGeometry(20.3, 20.3, 0.6, 72), [0, d0 + 4.3, 0]);
  const pc = d0 + 4.6, pcH = 14;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    addColumn(bag, P, Math.cos(a) * 18.8, pc, Math.sin(a) * 18.8, pcH);
  }
  bag.add('wall', new THREE.CylinderGeometry(15.8, 15.8, pcH + 1, 72, 1, true), [0, pc + pcH / 2, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 24;
    windowAt(bag, Math.cos(a) * 16, pc + 3.5, Math.sin(a) * 16, 2.2, 5.5, Math.cos(a), Math.sin(a));
  }
  const ent = pc + pcH;
  bag.add('marble', new THREE.CylinderGeometry(20, 20, 1.4, 72), [0, ent + 0.7, 0]);
  bag.add('wall', new THREE.CylinderGeometry(19.6, 19.6, 1.6, 72), [0, ent + 2.2, 0]);
  bag.add('marble', new THREE.CylinderGeometry(20.9, 20.9, 0.7, 72), [0, ent + 3.35, 0]);
  const bal = new THREE.LatheGeometry(v2([[0, 0], [0.22, 0], [0.22, 0.12], [0.13, 0.2], [0.24, 0.6], [0.13, 1], [0.18, 1.08], [0.22, 1.14], [0, 1.14]]), 8);
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    bag.add('marble', bal, [Math.cos(a) * 20.3, ent + 3.7, Math.sin(a) * 20.3]);
  }
  bag.add('marble', new THREE.TorusGeometry(20.3, 0.25, 6, 96), [0, ent + 5, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    bag.box('marble', 1.1, 1.6, 1.1, [Math.cos(a) * 20.3, ent + 5.6, Math.sin(a) * 20.3]); // balustrade piers
  }
  const at = ent + 3.7;
  bag.add('wall', new THREE.CylinderGeometry(15.4, 15.6, 7, 72), [0, at + 3.5, 0]);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    bag.box('marble', 1, 7, 0.6, [Math.cos(a) * 15.6, at + 3.5, Math.sin(a) * 15.6], [0, -a + Math.PI / 2, 0]);
    if (i % 2) bag.box('glass', 1.6, 3.2, 0.3, [Math.cos(a + 0.13) * 15.5, at + 3.6, Math.sin(a + 0.13) * 15.5], [0, -a - 0.13 + Math.PI / 2, 0]);
  }
  bag.add('marble', new THREE.CylinderGeometry(16.2, 16.2, 0.8, 72), [0, at + 7.3, 0]);

  // the gilded dome with ribs, the lantern and the cross
  const dm = at + 7.7;
  bag.add('gold', new THREE.SphereGeometry(15.2, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2), [0, dm, 0], [0, 0, 0], [1, 1.12, 1]);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    bag.add('gold', new THREE.TorusGeometry(15.25, 0.16, 4, 40, Math.PI / 2), [0, dm, 0], [0, -a, Math.PI / 2], [1, 1.12, 1]);
  }
  const ln = dm + 15.2 * 1.12 - 0.8;
  bag.add('wall', new THREE.CylinderGeometry(4.6, 4.8, 1.4, 32), [0, ln + 0.7, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addColumn(bag, P, Math.cos(a) * 4.2, ln + 1.4, Math.sin(a) * 4.2, 7);
  }
  bag.add('gold', new THREE.CylinderGeometry(3.2, 3.2, 7, 24, 1, true), [0, ln + 4.9, 0]);
  bag.add('marble', new THREE.CylinderGeometry(4.9, 4.9, 0.8, 32), [0, ln + 8.8, 0]);
  bag.add('gold', new THREE.SphereGeometry(4.2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), [0, ln + 9.2, 0], [0, 0, 0], [1, 1.2, 1]);
  bag.add('gold', new THREE.CylinderGeometry(0.5, 0.9, 3.4, 12), [0, ln + 15.5, 0]);
  bag.add('gold', new THREE.SphereGeometry(1, 16, 12), [0, ln + 17.6, 0]);
  bag.box('gold', 0.45, 6, 0.45, [0, ln + 21.2, 0]);
  bag.box('gold', 2.8, 0.45, 0.45, [0, ln + 22.6, 0]);
  const crossTop = ln + 24.2;

  // materials: grey marble cladding, red granite columns, gilded bronze, dark bronze statues
  const mats = {
    wall: A.pbr('marble_01', { color: 0x9d9fa2, normalScale: 0.5 }),
    marble: A.pbr('marble_01', { color: 0xc4c3bf, normalScale: 0.5 }),
    granite: A.pbr('marble_01', { color: 0x8a5a4a, normalScale: 0.6, roughness: 0.3 }), // polished monoliths
    granite_dark: A.pbr('concrete_wall_008', { color: 0x8a7d72 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0b15a, roughness: 0.28, metalness: 1, emissive: 0x3a2508, envMapIntensity: 1.3 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x3c3a33, roughness: 0.55, metalness: 0.8 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.15, metalness: 0.4, emissive: 0x2a1606 }),
    joint: new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.9 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc27a, emissiveIntensity: 4, roughness: 0.4 }),
  };
  for (const k of ['wall', 'marble', 'granite', 'granite_dark']) {
    mats[k].metalnessMap = null;
    mats[k].metalness = 0;
  }
  mats.gold.side = THREE.DoubleSide; // the thin acanthus leaves are seen from both sides
  const UV = { wall: 6, marble: 4, granite: 3, granite_dark: 5 };
  const group = bag.build(mats, UV);
  for (const m of group.children) if (m.name === 'lamp' || m.name === 'joint') m.castShadow = false;
  const words = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.2), inscriptionMaterial(mats.gold));
  for (const m of H.inscriptions) {
    const w = words.clone();
    w.applyMatrix4(m);
    group.add(w);
  }

  const pois = [
    new THREE.Vector3(-36 / 2 + 36 / 7 * 3, top - 0.6, BZ + 14 - 1.6), // a gilded capital of the south portico
    new THREE.Vector3(0, pc + pcH - 1, 18.8), // a column of the drum's peristyle
    new THREE.Vector3(0, dm + 6, 13.5), // the gilded dome
  ];
  return { group, pois, mats, size: { BX, BZ, top, roof, dome: dm, height: crossTop, ent, pc, pcH } };
}
