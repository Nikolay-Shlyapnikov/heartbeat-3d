// Collects many transformed geometries and merges them per material, so a building made of
// thousands of mouldings renders in a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export class GeoBag {
  constructor() {
    this.parts = new Map();
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
  }

  add(key, geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    this.e.set(rot[0], rot[1], rot[2]);
    this.q.setFromEuler(this.e);
    this.m.compose(new THREE.Vector3(...pos), this.q, new THREE.Vector3(...scale));
    return this.addMatrix(key, geo, this.m);
  }

  addMatrix(key, geo, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(matrix);
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }

  box(key, w, h, d, pos, rot) {
    return this.add(key, new THREE.BoxGeometry(w, h, d), pos, rot);
  }

  /** Returns a Group with one mesh per material key. worldUV: { key: metres per texture tile }. */
  build(materials, worldUV = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      if (worldUV[key]) boxUV(merged, 1 / worldUV[key]);
      merged.setAttribute('uv1', merged.attributes.uv);
      const mesh = new THREE.Mesh(merged, materials[key]);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = key;
      group.add(mesh);
    }
    return group;
  }
}

/** World-space box projection: every face takes UVs from the plane its normal faces most. */
export function boxUV(geo, k = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) [u, v] = [p.getZ(i), p.getY(i)];
    else if (ay >= az) [u, v] = [p.getX(i), p.getZ(i)];
    else [u, v] = [p.getX(i), p.getY(i)];
    uv[i * 2] = u * k;
    uv[i * 2 + 1] = v * k;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
