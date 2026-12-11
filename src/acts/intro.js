// Title: a concrete letter G with rebar, windows and planted greenery grows on three heartbeats,
// turns around on the fourth and its back side melts into a sphere of images.
import * as THREE from 'three';
import { Act } from '../core/act.js';
import { clamp, ease, inPoly, lerp, rng, seg } from '../core/util.js';
import { makeBackplate } from '../world/backplate.js';
import { mossShells, weatherConcrete } from '../world/moss.js';
import { makeRebars } from '../world/rebar.js';

const PLATE_YAW = 1.5; // aligns the panorama crop with the camera's forward direction
import { GallerySphere } from './gallery.js';

const R = 2, r = 1.22, A0 = THREE.MathUtils.degToRad(48), BAR = 0.62, DEPTH = 1.1, BEV = 0.06;

export function gShape() {
  const s = new THREE.Shape();
  s.moveTo(R * Math.cos(A0), R * Math.sin(A0));
  s.absarc(0, 0, R, A0, Math.PI * 2, false);
  const bx = Math.sqrt(R * R - BAR * BAR);
  s.lineTo(bx, BAR);
  s.lineTo(0.12, BAR);
  s.lineTo(0.12, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, Math.PI * 2, A0, true);
  s.lineTo(R * Math.cos(A0), R * Math.sin(A0));
  return s;
}

export function buildG(assets) {
  const group = new THREE.Group();
  const shape = gShape();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 3, curveSegments: 72,
  });
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -c.y, -c.z);

  // back side of the G is a sphere: morph every vertex onto it
  const pos = geo.attributes.position;
  const target = new Float32Array(pos.count * 3);
  const nTarget = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.z *= 0.6;
    v.normalize();
    nTarget.set([v.x, v.y, v.z], i * 3);
    v.multiplyScalar(1.88);
    target.set([v.x, v.y, v.z], i * 3);
  }
  geo.morphAttributes.position = [new THREE.Float32BufferAttribute(target, 3)];
  geo.morphAttributes.normal = [new THREE.Float32BufferAttribute(nTarget, 3)];

  // real concrete (Poly Haven CC0); clearcoat is animated when the G melts into a polished sphere
  const mat = assets.pbr('concrete_wall_008', { repeat: [0.3, 0.3], color: 0x9a9893, physical: true, normalScale: 1.4, clearcoat: 0, clearcoatRoughness: 0.08 });
  geo.setAttribute('uv1', geo.attributes.uv);
  // shared fields for the moss and the weathering of the concrete (see world/moss.js)
  const ww = 0.13, wh = 0.19, gap = 0.27, gapY = 0.34, margin = 0.1;
  const fieldU = {
    uShapeC: { value: c.clone() },
    uRust: { value: [] }, // rebar exit points, filled in below
    uWin: { value: new THREE.Vector4(gap, gapY, ww / 2 + 0.0225, wh / 2 + 0.0225) },
    uSideWin: { value: new THREE.Vector4(A0 + 0.16, 0.15, (0.16 / 2 + 0.0225) / R, 0.15 / 2 + 0.0225) },
    uR: { value: R },
    uBar: { value: BAR },
    uGShape: { value: new THREE.Vector4(r, A0, 0.12, 0.1) },
    uSeed: { value: 4.7 },
  };
  weatherConcrete(mat, { ...fieldU });
  const body = new THREE.Mesh(geo, mat);
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  const deco = new THREE.Group();
  group.add(deco);
  const pts = shape.extractPoints(40).shape;
  const toLocal = (x, y, z) => new THREE.Vector3(x - c.x, y - c.y, z - c.z);
  const rand = rng(12);

  // --- windows on the front face, laid out like floors of a building ----------------------
  const winGeo = new THREE.BoxGeometry(1, 1, 1);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1418, roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.6 });
  const lit = new THREE.MeshStandardMaterial({ color: 0x332211, emissive: 0xffb36b, emissiveIntensity: 2.2, roughness: 0.4 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x8d8a86, roughness: 0.35, metalness: 0.9 });
  const wins = [];
  for (let y = -R; y <= R; y += gapY) {
    for (let x = -R; x <= R; x += gap) {
      const ok = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([sx, sy]) => inPoly(pts, x + sx * (ww / 2 + margin), y + sy * (wh / 2 + margin)));
      if (ok) for (const zf of [1, -1]) wins.push({ p: toLocal(x, y, zf > 0 ? DEPTH + BEV + 0.012 : -BEV - 0.012), n: new THREE.Vector3(0, 0, zf), w: ww, h: wh });
    }
  }
  // windows along the outer cylindrical wall
  for (let a = A0 + 0.16; a < Math.PI * 2 - 0.12; a += 0.15) {
    for (const z of [0.3, 0.8]) {
      const n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      wins.push({ p: toLocal(n.x * (R + BEV + 0.012), n.y * (R + BEV + 0.012), z), n, w: 0.16, h: 0.15, side: true });
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const glassIM = new THREE.InstancedMesh(winGeo, glass, wins.length);
  const litIM = new THREE.InstancedMesh(winGeo, lit, wins.length);
  const frameIM = new THREE.InstancedMesh(winGeo, frameMat, wins.length);
  let gi = 0, li = 0;
  wins.forEach((w, i) => {
    const basis = new THREE.Matrix4();
    if (w.side) {
      const t = new THREE.Vector3(-w.n.y, w.n.x, 0);
      basis.makeBasis(t, new THREE.Vector3(0, 0, 1), w.n);
    } else if (w.n.z < 0) {
      basis.makeRotationY(Math.PI);
    }
    q.setFromRotationMatrix(basis);
    sc.set(w.w, w.h, 0.03);
    m4.compose(w.p, q, sc);
    if (rand() < 0.1) litIM.setMatrixAt(li++, m4); else glassIM.setMatrixAt(gi++, m4);
    sc.set(w.w + 0.045, w.h + 0.045, 0.018);
    m4.compose(w.p, q, sc);
    frameIM.setMatrixAt(i, m4);
  });
  glassIM.count = gi;
  litIM.count = li;
  deco.add(frameIM, glassIM, litIM);

  // --- rusty ribbed rebar sticking out of the cut ends, some bent by the break ------------------
  const rebarMat = assets.pbr('rusty_metal_02', { repeat: [3, 0.25], color: 0xffffff, normalScale: 0.6 });
  rebarMat.vertexColors = true;
  rebarMat.map = null;          // the texture's pink-violet cast fights the forest grade: rust comes from vertex colour
  rebarMat.metalness = 0.35;
  rebarMat.roughness = 0.8;
  const endDir = new THREE.Vector3(Math.sin(A0), -Math.cos(A0), 0); // normal of the arc's start face
  const radial = new THREE.Vector3(Math.cos(A0), Math.sin(A0), 0);
  const jitter = () => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.22);
  const bars = [];
  // two layers of reinforcement (near the outer and inner skin), as in a real cast section
  [
    [0.12, 0.2, 0.55, 0.5, radial.clone().negate()], [0.15, 0.85, 0.42, 0],
    [0.5, 0.5, 0.3, 0.9, new THREE.Vector3(0, 0, 1)], [0.86, 0.22, 0.48, 0],
    [0.88, 0.82, 0.34, 0.6, new THREE.Vector3(0, -1, 0)], [0.55, 0.12, 0.16, 0],
  ].forEach(([fr, zf, l, bend, bendDir]) => {
    const rad = lerp(r + 0.1, R - 0.1, fr);
    bars.push({ p: toLocal(Math.cos(A0) * rad, Math.sin(A0) * rad, lerp(0.12, DEPTH - 0.12, zf)), d: endDir.clone().add(jitter()), l, bend, bendDir, bendAt: 0.55, r: 0.019 + rand() * 0.004 });
  });
  const barX = Math.sqrt(R * R - BAR * BAR);
  [[0.25, 0.18, 0.36, 0.7, new THREE.Vector3(0, -1, 0.3)], [0.25, 0.82, 0.22, 0], [0.75, 0.5, 0.3, 0]].forEach(([yf, zf, l, bend, bendDir]) => {
    bars.push({ p: toLocal(barX, lerp(0.08, BAR - 0.08, yf), lerp(0.12, DEPTH - 0.12, zf)), d: new THREE.Vector3(1, 0, 0).add(jitter()), l, bend, bendDir: bendDir?.normalize(), bendAt: 0.5, r: 0.018 + rand() * 0.004 });
  });
  bars.forEach((b) => (b.l *= 1.35)); // long enough to read in the wide shot
  deco.add(makeRebars(bars, rebarMat));

  bars.forEach((b, i) => fieldU.uRust.value[i].copy(b.p).addScaledVector(b.d.clone().normalize(), BEV)); // on the (bevelled) face

  // --- moss: velvety cushions on the top and draping down the letter -------------------------
  const moss = mossShells(geo, fieldU, { layers: 32, height: 0.065, freq: 115 });
  group.add(moss);

  return { group, body, deco, moss };
}

export class IntroAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Титул', beats: 9, transition: 'dissolve', thumbBeat: 3 });
    const s = this.scene;
    const A = ctx.assets;
    this.look = { bloom: 0.3, threshold: 1.6, exposure: 1.0 };
    // photographic forest (Poly Haven "Mossy Forest", CC0): the backplate and the lighting come
    // from the same panorama, so the mossy concrete sits in it like the trunk on the LV site
    this.yaw = PLATE_YAW;
    this.plate = makeBackplate(A.plates.mossy_forest, { box: [2300, 1100, 5900, 3300], yaw: this.yaw, pitch: -0.28, blur: 2.2, gain: 1.0, sat: 0.85 });
    s.add(this.plate);
    s.background = null;
    A.sky(s, 'mossy_forest', { background: false, intensity: 1.0, rotation: this.yaw });
    // soft sun through the canopy (upper left in the photo) for shape and a contact of light on the moss
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.25);
    sun.position.set(-6, 9, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
    sun.shadow.camera.right = sun.shadow.camera.top = 4;
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    s.add(sun, sun.target);
    this.pointer = new THREE.Vector2();
    this.look2 = new THREE.Vector2();
    // tilt towards the pointer on a soft spring (overshoots a little, like the LV trunk)
    this.tilt = new THREE.Vector2();
    this.tiltV = new THREE.Vector2();
    this.time = 0;
    window.addEventListener('pointermove', (e) => this.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));

    const g = buildG(A);
    this.g = g;
    this.holder = new THREE.Group();
    this.holder.add(g.group);
    s.add(this.holder);
    this.cam.fov = 35;
    this.cam.position.set(0, 0.2, 10);
    this.cam.lookAt(0, 0, 0);
  }

  setThumbs(thumbs) {
    this.gallery = new GallerySphere(thumbs, 2.02);
    this.holder.add(this.gallery.group);
  }

  onBeat(i) {
    if (i === 5) this.ctx.sound.chime();
  }

  update(dt, bt) {
    // 0: appear, 1..3: grow on each beat, 4: turn around & melt into a sphere
    const grow = [0.62, 0.8, 0.98, 1.16];
    const b = Math.min(3, Math.floor(bt));
    const f = ease.outElastic(clamp((bt - Math.floor(bt)) * 1.6));
    let scale = bt < 1 ? lerp(0.35, grow[0], ease.outBack(clamp(bt * 1.4))) : lerp(grow[Math.max(0, b - 1)], grow[b], b === 0 ? 1 : f);
    if (bt >= 4) scale = grow[3];
    this.holder.scale.setScalar(scale);

    const turn = ease.inOutCubic(seg(bt, 4, 4.9));
    const melt = ease.inOutCubic(seg(bt, 4.15, 4.95));
    const spin = Math.max(0, bt - 4.9) * 0.55;
    this.g.group.rotation.y = turn * Math.PI + Math.sin(bt * 0.9) * 0.12 * (1 - turn);
    this.g.group.rotation.x = Math.sin(bt * 0.7) * 0.05 * (1 - turn);
    this.g.body.morphTargetInfluences[0] = melt;
    this.g.deco.scale.setScalar(Math.max(0.001, 1 - melt * 1.2));
    this.g.deco.visible = melt < 0.83;
    this.g.moss.userData.uniforms.uGrow.value = 1 - clamp(melt * 6);
    this.g.moss.visible = melt < 0.17;
    this.g.body.material.userData.weather.uClean.value = melt;

    // sphere phase: panels grow out of the core, rows slide on beats 6 and 7
    const reveal = ease.outCubic(seg(bt, 4.8, 5.6));
    const shift = ease.inOutCubic(seg(bt, 6, 6.6)) + ease.inOutCubic(seg(bt, 7, 7.6));
    if (this.gallery) this.gallery.set(spin + turn * Math.PI, shift, reveal);
    const mat = this.g.body.material;
    mat.color.setScalar(1 - melt * 0.82);
    mat.roughness = 1 - melt * 0.7;
    mat.clearcoat = melt;
    mat.normalScale.setScalar(1.4 - melt * 1.1);
    mat.envMapIntensity = 1 + melt * 1.5;

    // colour of the room deepens as the sphere appears; then the camera dives into a panel
    
    const dive = ease.inCubic(seg(bt, 8, 9));
    // spring: stiffness k, damping c (slightly under-damped)
    // real time, not film time: the letter keeps following the pointer when the film is paused
    const now = performance.now();
    const h = Math.min((now - (this.lastT ?? now)) / 1000, 1 / 30);
    this.lastT = now;
    const k = 38, c = 9;
    this.time += h;
    const target = this.ctx.thumb ? new THREE.Vector2() : this.pointer;
    this.tiltV.x += ((target.x - this.tilt.x) * k - this.tiltV.x * c) * h;
    this.tiltV.y += ((target.y - this.tilt.y) * k - this.tiltV.y * c) * h;
    this.tilt.addScaledVector(this.tiltV, h);
    const hold = 1 - dive;
    this.holder.rotation.set(
      (this.tilt.y * 0.32 + Math.sin(this.time * 0.9) * 0.025) * hold,
      (this.tilt.x * 0.5 + Math.sin(this.time * 0.6) * 0.035) * hold,
      (-this.tilt.x * 0.06 - this.tiltV.x * 0.02) * hold,
    );
    this.holder.position.y = Math.sin(this.time * 1.1) * 0.06 * hold; // gentle floating
    this.look2.lerp(this.pointer, 1 - Math.exp(-h * 3));
    this.cam.position.set(this.look2.x * 0.5, 0.2 - dive * 0.2 - this.look2.y * 0.3, 10 - dive * 6.5);
    this.cam.lookAt(0, 0, 0);
  }
}
