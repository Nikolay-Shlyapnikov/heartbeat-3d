// Deformed (ribbed) reinforcing bars: a tube swept along a curve with two longitudinal ribs and
// slanted crescent ribs in a herringbone pattern, a flat cut at the tip, rust tinted by vertex colour.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function ribbedTube(curve, { radius = 0.02, pitch = 0.061, radial = 24, seed = 0 } = {}) {
  const len = curve.getLength();
  const rings = Math.max(24, Math.ceil(len / pitch) * 12);
  const frames = curve.computeFrenetFrames(rings, false);
  const pos = [], nrm = [], uv = [], col = [], idx = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3(), tmp = new THREE.Vector3();
  const rustA = new THREE.Color(0x473630), rustB = new THREE.Color(0xb65b29), scale = new THREE.Color(0x777470), c = new THREE.Color();
  const hash = (x) => {
    const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    curve.getPointAt(t, P);
    const s = t * len;
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      // longitudinal ribs at 0 and PI; crescent ribs between them, slanted opposite on each side
      const dLong = Math.min(Math.abs(th), Math.abs(th - Math.PI), Math.abs(th - Math.PI * 2));
      const longRib = Math.exp(-((dLong / 0.16) ** 2));
      const side = th < Math.PI ? 1 : -1;
      const ph = s / pitch + side * (th / (Math.PI * 2)) * 0.9;
      const f = ph - Math.floor(ph);
      const crescent = Math.exp(-(((f - 0.5) / 0.13) ** 2)) * Math.sqrt(Math.abs(Math.sin(th)));
      const r = radius * (1 + 0.22 * crescent + 0.13 * longRib) * (i === rings ? .91 : 1);
      N.copy(frames.normals[i]).multiplyScalar(Math.cos(th)).addScaledVector(frames.binormals[i], Math.sin(th));
      tmp.copy(P).addScaledVector(N, r);
      pos.push(tmp.x, tmp.y, tmp.z);
      nrm.push(N.x, N.y, N.z);
      uv.push(s * 6, j / radial);
      // rust: darker near the concrete, patchy orange towards the tip
      // patchy: dark mill scale, brown rust, orange blooms; the ribs catch more rust
      const patch = hash(Math.floor(s / 0.05) * 1.7 + Math.floor(j / 4) * 9.1);
      c.copy(rustA).lerp(rustB, Math.min(1, t * 0.6 + 0.3 * patch + 0.25 * crescent));
      if (patch < 0.25) c.lerp(scale, 0.6);
      c.lerp(scale, .85 * Math.max(crescent,longRib));
      col.push(c.r, c.g, c.b);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * row + j, b = a + row;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // Duplicate the rim so the sawn face has a hard edge.
  const T = frames.tangents[rings];
  const center = pos.length / 3;
  for (let j = -1; j <= radial; j++) {
    const offset = (rings * row + j) * 3;
    if (j < 0) pos.push(P.x,P.y,P.z);
    else pos.push(pos[offset],pos[offset+1],pos[offset+2]);
    nrm.push(T.x,T.y,T.z);
    const a = j * Math.PI * 2 / radial;
    const r = j < 0 ? 0 : .12;
    uv.push(.5+r*Math.cos(a),.5+r*Math.sin(a));
    col.push(.42,.37,.31);
    if (j >= 0 && j < radial) idx.push(center,center+j+1,center+j+2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // Smooth the UV seam while retaining the rib relief.
  g.computeVertexNormals();
  const n = g.attributes.normal.array;
  for (let i = 0; i <= rings; i++) {
    const a = i * row * 3, b = (i * row + radial) * 3;
    for (let k = 0; k < 3; k++) n[a + k] = n[b + k] = (n[a + k] + n[b + k]) / 2;
  }
  g.normalizeNormals();
  return g;
}

/**
 * bars: [{ p: exit point, d: direction out of the concrete, l: length, bend: 0..1 (angle factor),
 *          bendAt: 0..1, bendDir: unit vector }] -> one merged mesh.
 */
export function makeRebars(bars, material) {
  const geos = bars.map((b, i) => {
    const d = b.d.clone().normalize();
    const p0 = b.p.clone().addScaledVector(d, -0.08); // anchored inside the concrete
    const pts = [p0, b.p.clone(), b.p.clone().addScaledVector(d, b.l * 0.45)];
    const at = b.p.clone().addScaledVector(d, b.l * (b.bendAt ?? 0.75));
    pts.push(at);
    if (b.bend) {
      const nd = d.clone().lerp(b.bendDir, b.bend).normalize();
      pts.push(at.clone().addScaledVector(nd, b.l * (1 - (b.bendAt ?? 0.75)) * 0.6));
      pts.push(at.clone().addScaledVector(nd, b.l * (1 - (b.bendAt ?? 0.75))));
    } else {
      pts.push(b.p.clone().addScaledVector(d, b.l));
    }
    return ribbedTube(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), { radius: b.r ?? 0.02, seed: i + 1 });
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

