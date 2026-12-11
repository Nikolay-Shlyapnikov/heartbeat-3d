// Rotating sphere made of curved image panels (the "back side" of the G, and the final hub).
import * as THREE from 'three';
import { roundedAlpha, tex } from '../core/textures.js';

const ROWS = [
  { theta: 62, len: 25 },
  { theta: 90, len: 25 },
  { theta: 118, len: 25 },
];
const COLS = 9;

export class GallerySphere {
  constructor(thumbs, radius = 2) {
    this.group = new THREE.Group();
    this.rows = [];
    this.panels = [];
    this.thumbs = thumbs;
    const alpha = tex(roundedAlpha(), { srgb: false, aniso: 1 });
    const step = (Math.PI * 2) / COLS;
    const phiLen = step * 0.86;
    ROWS.forEach((row, ri) => {
      const g = new THREE.Group();
      const th = THREE.MathUtils.degToRad(row.theta);
      const tl = THREE.MathUtils.degToRad(row.len);
      for (let c = 0; c < COLS; c++) {
        const geo = new THREE.SphereGeometry(radius, 16, 8, c * step - phiLen / 2, phiLen, th - tl / 2, tl);
        const t = thumbs[(c + ri) % thumbs.length]; // a checkerboard: neighbours always differ
        const mat = new THREE.MeshBasicMaterial({
          map: t.texture,
          alphaMap: alpha,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          color: new THREE.Color(1, 1, 1),
        });
        const m = new THREE.Mesh(geo, mat);
        m.userData = { act: t.act, base: 1 };
        g.add(m);
        this.panels.push(m);
      }
      g.userData.dir = ri % 2 ? -1 : 1;
      this.rows.push(g);
      this.group.add(g);
    });
    this.hovered = null;
  }

  /** rot: global spin; shift: extra per-row slide (in slots); reveal 0..1 panels grow out of the core. */
  set(rot, shift, reveal) {
    const step = (Math.PI * 2) / COLS;
    this.rows.forEach((g, i) => {
      g.rotation.y = rot * (1 + i * 0.08) + g.userData.dir * shift * step;
      const s = 0.86 + 0.14 * reveal;
      g.scale.setScalar(s);
      g.visible = reveal > 0.001;
    });
    for (const p of this.panels) {
      const target = p === this.hovered ? 1.45 : 1;
      p.userData.base += (target - p.userData.base) * 0.15;
      p.material.color.setScalar(p.userData.base * reveal);
    }
  }

  pick(raycaster) {
    const hit = raycaster.intersectObjects(this.panels, false)[0];
    this.hovered = hit ? hit.object : null;
    return this.hovered;
  }
}
