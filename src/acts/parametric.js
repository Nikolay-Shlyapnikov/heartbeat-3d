// Image "Параметрика формы": an autumn park. A leaf drifts down from the trees, a swarm of
// ribbons swirls past and settles into the twisted fins of a small theatre, the leaf lands on its
// crown and a lattice dome of ~1250 unique triangular panels grows out of it in a wave, throwing
// a lace of shadows on the plaza. Background: an autumn-park panorama (Poly Haven, CC0) as a photo
// backplate; the same HDRI lights the metal and the glass.
import * as THREE from 'three';
import { Act, addSun } from '../core/act.js';
import { tex } from '../core/textures.js';
import { ease, lerp, rng, seg } from '../core/util.js';
import { makeBackplate } from '../world/backplate.js';

const YAW = 0.6;
const RIBBONS = 40, US = 40, VS = 5;
const PLAZA = 0.45; // top of the plaza steps
const FIN_R = 9.15, FIN_W = 1.5, FIN_H = 5; // fins: centre radius, radial width, height
const DOME_R = 9.9, DOME_H = 5.2, DOME_Y = PLAZA + FIN_H + 0.15;

/**
 * A lattice dome: a geodesic hemisphere whose every triangle is a panel frame with an opening.
 * The opening follows a parametric field (wider towards the crown, rippled around), so each panel
 * is unique. Attributes for the growth animation: aC (the panel's centre), aD (0 crown → 1 base).
 */
function latticeDome(R, H, detail = 10) {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  const src = ico.attributes.position;
  const pos = [], cen = [], del = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const P = [], I = [], Pb = [], Ib = [];
  const c = new THREE.Vector3(), n = new THREE.Vector3();
  let panels = 0;
  const push = (a, b, d, C, D) => {
    for (const p of [a, b, d]) {
      pos.push(p.x, p.y, p.z);
      cen.push(C.x, C.y, C.z);
      del.push(D);
    }
  };
  for (let t = 0; t < src.count; t += 3) {
    let below = 0;
    for (let k = 0; k < 3; k++) {
      v[k].fromBufferAttribute(src, t + k);
      if (v[k].y < 0.001) below++;
    }
    if (below === 3) continue;
    for (let k = 0; k < 3; k++) {
      // vertices under the equator are pulled onto it, so the dome sits on a clean ring
      if (v[k].y < 0) {
        v[k].y = 0;
        const l = Math.hypot(v[k].x, v[k].z);
        v[k].x /= l;
        v[k].z /= l;
      }
      P[k] = new THREE.Vector3(v[k].x * R, v[k].y * H, v[k].z * R);
    }
    c.copy(P[0]).add(P[1]).add(P[2]).divideScalar(3);
    if (c.y < 0.25) continue; // slivers on the base ring
    const theta = Math.acos(THREE.MathUtils.clamp(c.y / H, -1, 1)) / (Math.PI / 2); // 0 crown → 1 base
    const phi = Math.atan2(c.z, c.x);
    const open = THREE.MathUtils.clamp(0.66 - 0.36 * theta + 0.1 * Math.sin(5 * phi + 7 * theta) * Math.sin(theta * 3), 0.16, 0.74);
    n.set(c.x / (R * R), c.y / (H * H), c.z / (R * R)).normalize();
    for (let k = 0; k < 3; k++) {
      I[k] = c.clone().lerp(P[k], open);
      Pb[k] = P[k].clone().addScaledVector(n, -0.16);
      Ib[k] = I[k].clone().addScaledVector(n, -0.16);
    }
    for (let k = 0; k < 3; k++) {
      const k1 = (k + 1) % 3;
      push(P[k], P[k1], I[k1], c, theta); // top face of the frame
      push(P[k], I[k1], I[k], c, theta);
      push(Pb[k], Ib[k1], Pb[k1], c, theta); // underside
      push(Pb[k], Ib[k], Ib[k1], c, theta);
      push(I[k], I[k1], Ib[k1], c, theta); // the rim of the opening
      push(I[k], Ib[k1], Ib[k], c, theta);
    }
    panels++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(del, 1));
  g.computeVertexNormals();
  return { geometry: g, panels };
}

/** Panels shrink to their centres until the growth wave (from the crown down) reaches them. */
function growable(mat, uGrow, glow) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrow = uGrow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aC;\nattribute float aD;\nuniform float uGrow;\nvarying float vEdge;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float gk = clamp((uGrow * 1.3 - aD) * 3.5, 0.0, 1.0);
        gk = gk * gk * (3.0 - 2.0 * gk);
        transformed = aC + (transformed - aC) * gk;
        vEdge = gk * (1.0 - gk) * 4.0;`);
    if (glow) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vEdge;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * vEdge * 4.0;');
    } else {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEdge;');
    }
  };
  mat.customProgramCacheKey = () => (glow ? 'lattice-grow' : 'lattice-grow-depth');
  return mat;
}

/** A maple leaf drawn on canvas: five serrated lobes, veins, red → orange → yellow. */
function mapleCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const S = size / 2;
  g.translate(S, S * 1.12);
  g.scale(S * 0.95, -S * 0.95);
  // outline: five lobes (angles from the stem, lengths), each with a few teeth
  const lobes = [[-2.2, 0.62], [-1.25, 0.88], [0, 1.0], [1.25, 0.88], [2.2, 0.62]];
  const sinus = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  // polar outline: broad lobes, deep sinuses between them, a fine serration along the edge
  const pts = [];
  for (let k = 0; k <= 480; k++) {
    const th = -2.75 + (k / 480) * 5.5;
    let r = 0.3;
    for (const [a, L] of lobes) {
      const d = (th - a) / 0.62;
      if (Math.abs(d) < 1) r = Math.max(r, 0.3 + (L - 0.3) * Math.cos(d * Math.PI / 2) ** 1.1);
    }
    r *= 1 - 0.05 * Math.abs(Math.sin(th * 26));
    pts.push(sinus(th, r));
  }
  const grad = g.createLinearGradient(0, -0.1, 0, 1);
  grad.addColorStop(0, '#b3240f');
  grad.addColorStop(0.45, '#de5a12');
  grad.addColorStop(0.85, '#f0a521');
  g.fillStyle = grad;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  // blotches and veins
  g.save();
  g.clip();
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${120 + Math.random() * 80}, ${30 + Math.random() * 40}, 10, 0.12)`;
    g.beginPath();
    g.arc(Math.random() * 2 - 1, Math.random(), 0.05 + Math.random() * 0.12, 0, 7);
    g.fill();
  }
  g.strokeStyle = 'rgba(255, 196, 120, 0.38)';
  g.lineCap = 'round';
  for (const [a, L] of lobes) {
    g.lineWidth = 0.022;
    g.beginPath();
    g.moveTo(0, 0);
    const [x, y] = sinus(a, L * 0.92);
    g.lineTo(x, y);
    g.stroke();
    g.lineWidth = 0.009;
    for (let k = 1; k < 5; k++) {
      const f = k / 5.5;
      for (const sd of [-1, 1]) {
        const [bx, by] = sinus(a, L * f);
        const [ex, ey] = sinus(a + sd * 0.5, L * (f + 0.18));
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(ex, ey);
        g.stroke();
      }
    }
  }
  g.restore();
  // stem
  g.strokeStyle = '#7a2a0c';
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0.02, -0.16);
  g.stroke();
  return c;
}

function leafGeometry() {
  // a gently cupped card, the silhouette comes from the texture's alpha
  const g = new THREE.PlaneGeometry(2, 2, 12, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 0.22 - p.getY(i) * 0.1);
  g.computeVertexNormals();
  return g;
}

/** A transparent-edged material: fades to the photo between r0 and r1 metres from the centre. */
function fadeOut(mat, r0, r1, key) {
  mat.transparent = true;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a *= 1. - smoothstep(${r0.toFixed(1)}, ${r1.toFixed(1)}, length(vGW));`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

export class ParametricAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Параметрика формы', beats: 7, transition: 'warp', thumbBeat: 5.5 });
    const s = this.scene;
    const A = ctx.assets;

    // the park: photo backplate + its HDRI, a low warm sun from the bright side of the sky
    const plate = A.plates.eilenriede_park;
    plate.wrapS = THREE.RepeatWrapping;
    this.plate = makeBackplate(plate, { box: [0, 600, 8192, 2600], yaw: YAW, blur: 0.35, gain: 1.0, sat: 1.05 });
    s.add(this.plate);
    A.sky(s, 'eilenriede_park', { background: false, intensity: 0.9, rotation: YAW });
    s.fog = new THREE.FogExp2(0xb9bdb2, 0.0018);
    this.look = { bloom: 0.35, threshold: 1.6, exposure: 1.0 };
    const th = (0 - 2048 - YAW * 1304) / 8192 * Math.PI * 2; // azimuth of the bright sky in the photo
    this.sunDir = new THREE.Vector3(Math.sin(th), 0, -Math.cos(th));
    this.sun = addSun(s, { color: 0xffd6a6, intensity: 2.4, pos: [0, 10, 0], size: 16, mapSize: 4096, hemi: null });
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.04;

    // an autumn meadow fading into the photo, a white stepped plaza in the middle
    const grass = fadeOut(A.pbr('leafy_grass', { repeat: [95, 95], color: 0xb4c48e, normalScale: 1 }), 40, 95, 'meadow-fade');
    grass.metalnessMap = null;
    grass.metalness = 0;
    const meadow = new THREE.Mesh(new THREE.CircleGeometry(140, 96), grass);
    meadow.geometry.setAttribute('uv1', meadow.geometry.attributes.uv);
    meadow.rotation.x = -Math.PI / 2;
    meadow.receiveShadow = true;
    s.add(meadow);
    const stone = A.pbr('marble_01', { repeat: [5, 5], color: 0xf1ede6, normalScale: 0.3 });
    stone.metalnessMap = null;
    stone.metalness = 0;
    for (const [r, y] of [[16, 0.15], [14.6, 0.3], [13.2, PLAZA]]) {
      const step = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.05, y, 128), stone);
      step.geometry.setAttribute('uv1', step.geometry.attributes.uv);
      step.position.y = y / 2;
      step.castShadow = step.receiveShadow = true;
      s.add(step);
    }

    // the theatre: a glass drum with white mullions under a flat roof
    const white = new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x23313a, roughness: 0.04, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.6, emissive: 0x2a1a0c });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.4, FIN_H, 96, 1, true), glass);
    drum.position.y = PLAZA + FIN_H / 2;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(7.9, 7.9, 0.35, 96), white);
    roof.position.y = PLAZA + FIN_H + 0.17;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.3, 96), white);
    base.position.y = PLAZA + 0.15;
    for (const m of [drum, roof, base]) { m.castShadow = m.receiveShadow = true; s.add(m); }
    const mull = new THREE.BoxGeometry(0.12, FIN_H, 0.18);
    const mullions = new THREE.InstancedMesh(mull, white, 36);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      mullions.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 7.45, PLAZA + FIN_H / 2, Math.sin(a) * 7.45), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, 1)));
    }
    mullions.castShadow = true;
    s.add(mullions);

    // the lattice dome and the ring beam it rests on
    this.uGrow = { value: 0 };
    const { geometry, panels } = latticeDome(DOME_R, DOME_H);
    this.panels = panels;
    const metal = growable(new THREE.MeshStandardMaterial({ color: 0xeadfca, metalness: 0.9, roughness: 0.28, side: THREE.DoubleSide, envMapIntensity: 1.2 }), this.uGrow, true);
    this.dome = new THREE.Mesh(geometry, metal);
    this.dome.customDepthMaterial = growable(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.uGrow, false);
    this.dome.position.y = DOME_Y;
    this.dome.castShadow = this.dome.receiveShadow = true;
    this.dome.frustumCulled = false;
    s.add(this.dome);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(DOME_R, 0.22, 10, 128), white);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = DOME_Y;
    this.ring.castShadow = true;
    s.add(this.ring);

    // ribbons that swirl in the air and settle into the twisted fins of the theatre
    this.ribbons = [];
    this.ribMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.3, clearcoat: 0.6, iridescence: 0.8, iridescenceIOR: 1.5, side: THREE.DoubleSide });
    const r = rng(44);
    for (let i = 0; i < RIBBONS; i++) {
      const geo = new THREE.PlaneGeometry(1, 1, VS - 1, US - 1);
      const mesh = new THREE.Mesh(geo, this.ribMat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const a = (i / RIBBONS) * Math.PI * 2;
      this.ribbons.push({
        mesh, a,
        F: new THREE.Vector3(-14 + r() * 28, 5 + r() * 8, -10 + r() * 20),
        ph: r() * 6.28, tw: 1.5 + r() * 2.5, delay: r() * 0.6,
      });
      s.add(mesh);
    }

    // the leaf: a maple leaf in rust and ochre
    const leafMap = tex(mapleCanvas());
    this.leaf = new THREE.Mesh(leafGeometry(), new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, emissive: 0xff6a20, emissiveMap: leafMap, emissiveIntensity: 0.25 }));
    this.leaf.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.5 });
    this.leaf.castShadow = true;
    this.leaf.scale.setScalar(0.45);
    s.add(this.leaf);
    const top = DOME_Y + DOME_H + 0.1;
    this.leafPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-22, 13, -14), new THREE.Vector3(-15, 11, -6), new THREE.Vector3(-8, 12.5, 2), new THREE.Vector3(-2, 11.5, 4), new THREE.Vector3(1.5, 11, 1.5), new THREE.Vector3(0, top, 0),
    ]);
    this.cam.fov = 36;
    this.cam.far = 1000;
    this.parallax = { amount: 1.0, dist: 22 };
    this.v = new THREE.Vector3();
    this.tmp = new THREE.Vector3();
  }

  onBeat(i) {
    if (i === 3) this.ctx.sound.chime();
    if (i === 4) this.ctx.sound.sparkle(8);
  }

  ribbonPoint(rb, u, v, m, t, out) {
    // free form: a twisting band floating in the air
    const c = this.tmp.set(
      rb.F.x + Math.sin(u * 3 + rb.ph + t * 0.6) * 2,
      rb.F.y + (u - 0.5) * 6,
      rb.F.z + Math.cos(u * 2.2 + rb.ph + t * 0.5) * 2,
    );
    const ang = u * rb.tw * Math.PI + t * 0.8 + rb.ph;
    const fx = c.x + Math.cos(ang) * (v - 0.5) * 1.1, fy = c.y, fz = c.z + Math.sin(ang) * (v - 0.5) * 1.1;
    // final: a fin that bulges out at mid-height and twists with a phase that runs round the ring
    const tw = 0.38 * Math.sin(rb.a * 3 + u * Math.PI * 0.8);
    const rc = FIN_R + 0.55 * Math.sin(u * Math.PI);
    const w = (v - 0.5) * FIN_W * (0.8 + 0.35 * Math.sin(u * Math.PI));
    const gx = Math.cos(rb.a) * rc + Math.cos(rb.a + tw) * w;
    const gz = Math.sin(rb.a) * rc + Math.sin(rb.a + tw) * w;
    const gy = PLAZA + u * FIN_H;
    return out.set(lerp(fx, gx, m), lerp(fy, gy, m), lerp(fz, gz, m));
  }

  update(dt, bt) {
    const t = bt * this.ctx.beatDur;
    // ribbons
    let msum = 0;
    for (const rb of this.ribbons) {
      const m = ease.inOutCubic(seg(bt, 1.2 + rb.delay, 2.9 + rb.delay));
      msum += m;
      const p = rb.mesh.geometry.attributes.position;
      for (let iu = 0; iu < US; iu++) {
        for (let iv = 0; iv < VS; iv++) {
          this.ribbonPoint(rb, 1 - iu / (US - 1), iv / (VS - 1), m, t, this.v);
          p.setXYZ(iu * VS + iv, this.v.x, this.v.y, this.v.z);
        }
      }
      p.needsUpdate = true;
      rb.mesh.geometry.computeVertexNormals();
      rb.mesh.visible = bt > 0.5 || this.ctx.thumb;
    }
    this.ribMat.iridescence = 0.8 * (1 - msum / RIBBONS); // oil-film colours while free, white once they settle

    // leaf: drifts down with a flutter and lands on the crown of the theatre
    const fall = seg(bt, 0.2, 3.0);
    const lp = this.leafPath.getPointAt(ease.inOutSine(fall));
    this.leaf.position.copy(lp);
    this.leaf.position.x += Math.sin(fall * 16) * 0.5 * (1 - fall);
    const fl = 1 - fall;
    this.leaf.rotation.set(Math.sin(t * 2.3) * 1.1 * fl - (1 - fl) * Math.PI / 2, t * 1.4 * fl, Math.cos(t * 1.7) * 0.7 * fl);
    // ...and dissolves into the dome that grows out of it
    const grow = seg(bt, 3.0, 4.6);
    this.uGrow.value = ease.inOutSine(grow);
    const lg = seg(bt, 3.0, 3.5);
    this.leaf.scale.setScalar(0.45 * (1 + lg * 2));
    this.leaf.material.opacity = 1 - lg;
    this.leaf.material.transparent = lg > 0;
    this.leaf.visible = lg < 0.99;
    const rg = ease.outBack ? ease.outBack(seg(bt, 3.9, 4.6)) : ease.inOutCubic(seg(bt, 3.9, 4.6));
    this.ring.scale.setScalar(Math.max(0.001, rg));
    this.ring.visible = rg > 0.001;
    if (this.ctx.thumb) {
      this.uGrow.value = 1;
      this.ring.scale.setScalar(1);
      this.ring.visible = true;
    }

    // the sun drifts a little so the lace of shadows crawls over the plaza
    const sa = t * 0.035;
    const d = this.sunDir;
    this.sun.position.set((d.x * Math.cos(sa) - d.z * Math.sin(sa)) * 30, 16, (d.x * Math.sin(sa) + d.z * Math.cos(sa)) * 30);

    // camera: close on the leaf, pulls back as the ribbons settle, then circles the theatre
    const follow = this.tmp.set(lp.x + 1.4, lp.y + 0.3, lp.z + 3.6);
    const orbit = ease.inOutSine(seg(bt, 2.4, 7));
    const a = lerp(0.35, 1.25, orbit);
    const rad = lerp(38, 33, orbit);
    const circle = new THREE.Vector3(Math.sin(a) * rad, lerp(11, 6, orbit), Math.cos(a) * rad);
    this.cam.position.lerpVectors(follow, circle, ease.inOutCubic(seg(bt, 1.6, 3.4)));
    const look = new THREE.Vector3().lerpVectors(lp, new THREE.Vector3(0, 5.5, 0), ease.inOutCubic(seg(bt, 2.2, 3.8)));
    this.cam.lookAt(look);
    this.applyParallax();
    this.plate.setView(YAW, Math.atan2(this.cam.position.y, 110));

    const da = seg(bt, 4.6, 4.9) * (1 - seg(bt, 6.3, 6.7));
    if (da > 0) this.callout('dome', new THREE.Vector3(DOME_R * 0.45, DOME_Y + DOME_H * 0.75, DOME_R * 0.45), { title: 'Параметрический купол', sub: `${this.panels.toLocaleString('ru-RU')} уникальных панелей`, alpha: da });
  }
}
