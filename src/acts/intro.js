// Title: a concrete letter G with rebar, windows and planted greenery grows on three heartbeats,
// then turns edge-on as the portfolio takes over.
import * as THREE from 'three';
import { Act } from '../core/act.js';
import { clamp, ease, inPoly, lerp, rng, seg } from '../core/util.js';
import { roofGarden } from '../world/roofGarden.js';
import { mossShells, weatherConcrete } from '../world/moss.js';
import { makeRebars } from '../world/rebar.js';


const R = 2, r = 1.22, A0 = THREE.MathUtils.degToRad(48), BAR = 0.62, DEPTH = 1.1, BEV = 0.038;

export function gShape() {
  const s = new THREE.Shape();
  s.moveTo(R * Math.cos(A0), R * Math.sin(A0));
  s.absarc(0, 0, R, A0, Math.PI * 2, false);
  const bx = Math.sqrt(R * R - BAR * BAR);
  // Broken casting edges, cut into the silhouette before extrusion.
  s.lineTo(1.967, .115);
  s.lineTo(1.898, .158);
  s.lineTo(1.927, .215);
  s.lineTo(1.951, .236);
  s.lineTo(1.929, .376);
  s.lineTo(1.851, .443);
  s.lineTo(1.899, .491);
  s.lineTo(bx, BAR);
  s.lineTo(0.12, BAR);
  s.lineTo(0.12, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, Math.PI * 2, A0, true);
  for (const [radius, chip] of [[1.32,.014],[1.39,.082],[1.46,.035],[1.56,.051],[1.63,.012],[1.73,.019],[1.82,.094],[1.91,.029]]) {
    s.lineTo(radius * Math.cos(A0) - chip * Math.sin(A0), radius * Math.sin(A0) + chip * Math.cos(A0));
  }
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

  const mat = assets.pbr('concrete_wall_008', { repeat: [0.49, 0.49], color: new THREE.Color(.86, .82, .74), physical: true, normalScale: 1.4, clearcoat: 0, clearcoatRoughness: 0.08 });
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
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x253438, roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.6 });
  const lit = new THREE.MeshStandardMaterial({ color: 0x332211, emissive: 0xffad59, emissiveIntensity: 1.65, roughness: 0.4 });
  // Vary the curtains and falloff inside the rooms independently of glass reflections.
  lit.onBeforeCompile = shader => {
    const varying = 'varying vec3 roomUV;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      roomUV = vec3(uv, fract(float(gl_InstanceID) * .618));
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float curtain = smoothstep(.15,.23,abs(roomUV.x - .3 - roomUV.z * .42));
      float folds = .42 + .17 * cos(roomUV.x * 36. + roomUV.z * 11.);
      float pool = max(.08,1. - length((roomUV.xy - vec2(.5,.71))*vec2(.95,1.25)));
      totalEmissiveRadiance *= mix(1.,folds,curtain) * pool * (1. + roomUV.z);
    `);
  };
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x473d30, roughness: 0.35, metalness: 0.9 });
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
  const frameIM = new THREE.InstancedMesh(winGeo, frameMat, wins.length * 7);
  let fi = 0, gi = 0, li = 0;
  const variation = rng(94);
  wins.forEach((w) => {
    const basis = new THREE.Matrix4();
    if (w.side) {
      const t = new THREE.Vector3(-w.n.y, w.n.x, 0);
      basis.makeBasis(t, new THREE.Vector3(0, 0, 1), w.n);
    } else if (w.n.z < 0) {
      basis.makeRotationY(Math.PI);
    }
    q.setFromRotationMatrix(basis);
    sc.set(w.w, w.h, 0.009);
    m4.compose(w.p, q, sc);
    const pane = rand() < .22 ? litIM : glassIM;
    const index = pane === litIM ? li++ : gi++;
    pane.setMatrixAt(index, m4);
    pane.setColorAt(index, new THREE.Color().setScalar(.35 + variation() * 1.3));
    const rail = (x,y,z,width,height,depth) => {
      const offset = new THREE.Vector3(x,y,z).applyQuaternion(q).add(w.p);
      frameIM.setMatrixAt(fi++, m4.compose(offset,q,sc.set(width,height,depth)));
    };
    for (const sign of [-1,1]) {
      rail(sign*(w.w+.014)/2,0,.009,.014,w.h+.026,.041);
      rail(0,sign*(w.h+.014)/2,.009,w.w,.014,.041);
    }
    rail(-w.w*.13,0,.01,.007,w.h,.016);
    rail(0,w.h*.22,.01,w.w,.007,.016);
    rail(0,-w.h/2-.016,.004,w.w+.047,.012,.047);
  });
  for (const part of [frameIM,glassIM,litIM]) part.receiveShadow = true;
  frameIM.castShadow = true;
  deco.add(roofGarden(c,R,r,BAR,DEPTH));
  glassIM.count = gi;
  litIM.count = li;
  deco.add(frameIM, glassIM, litIM);

  // --- rusty ribbed rebar sticking out of the cut ends, some bent by the break ------------------
  const rebarMat = assets.pbr('rusty_metal_02', { repeat: [3, 0.25], color: 0xffffff, normalScale: 0.6 });
  rebarMat.vertexColors = true;
  rebarMat.map = null;          // the texture's pink-violet cast fights the forest grade: rust comes from vertex colour
  rebarMat.metalness = 0.58;
  rebarMat.roughness = 0.54;
  rebarMat.envMapIntensity = 1.65;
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
  for (const b of bars) {
    b.l *= 1.35;
    b.r *= 1.48;
  }
  deco.add(makeRebars(bars, rebarMat));

  bars.forEach((b, i) => fieldU.uRust.value[i].copy(b.p).addScaledVector(b.d.clone().normalize(), BEV)); // on the (bevelled) face

  // --- moss: velvety cushions on the top and draping down the letter -------------------------
  const moss = mossShells(geo, fieldU, { layers: 32, height: 0.065, freq: 115 });
  group.add(moss);

  return { group, body, deco, moss };
}

export class IntroAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Титул', beats: 5, transition: 'dissolve', thumbBeat: 3 });
    const s = this.scene;
    const A = ctx.assets;
    this.look = { bloom: 0.3, threshold: 1.6, exposure: 1.0 };
    // Neutral cyclorama with a broad pool of light and a soft floating shadow.
    A.sky(s, 'mossy_forest', { background: false, intensity: .68, rotation: 1.5 });
    const studio = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { aspect: { value: 1 }, size: { value: 1 } },
      vertexShader: `
        varying vec2 coord;
        void main() {
          coord = position.xy * .5;
          gl_Position = vec4(position.xy, .99999, 1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        uniform float aspect, size;
        void main() {
          vec2 uv = coord * vec2(aspect,1.);
          vec2 d = uv + vec2(.23,-.19);
          float light = .12 + .59 * exp(-1.85 * dot(d,d)) + .07 * coord.y;
          vec2 p = (uv - vec2(.035,-.372 * min(1.,aspect))) / vec2(.26,.029) / min(1.,aspect);
          float shadow = exp(-dot(p,p)) * .39 + exp(-dot(p,p)*.25) * .17;
          gl_FragColor = vec4(vec3(1.,.98,.91)*light*(1.-shadow*size),1.);
        }`,
    });
    this.studio = studio.uniforms;
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2,2), studio);
    backdrop.frustumCulled = false;
    s.add(backdrop);
    const rim = new THREE.DirectionalLight(0xffedc4, 3.2);
    rim.position.set(3,4,-5);
    s.add(rim);
    const sun = new THREE.DirectionalLight(0xfff0d9, 3.6);
    sun.position.set(-7, 8, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
    sun.shadow.camera.right = sun.shadow.camera.top = 4;
    sun.shadow.bias = -0.000055;
    sun.shadow.normalBias = 0.005;
    sun.shadow.radius = 2;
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

  onBeat(i) {
    if (i === 4) this.ctx.sound.chime();
  }

  update(dt, bt) {
    // 0: appear, 1..3: grow on each beat, 4: turn into the portfolio
    const grow = [0.65, 0.81, 0.96, 1.1];
    const b = Math.min(3, Math.floor(bt));
    const f = ease.outCubic(clamp((bt - Math.floor(bt)) * 1.6));
    let scale = bt < 1 ? lerp(0.35, grow[0], ease.outBack(clamp(bt * 1.4))) : lerp(grow[Math.max(0, b - 1)], grow[b], b === 0 ? 1 : f);
    if (bt >= 4) scale = grow[3];
    const fit = Math.max(1, 1.35 / Math.max(1, this.cam.aspect));
    const turn = ease.inOutCubic(seg(bt, 4, 4.85));
    this.holder.scale.setScalar(scale * fit * (1 - .35 * turn));
    this.studio.aspect.value = this.cam.aspect;
    this.studio.size.value = scale ** 2 * (1 - turn);
    this.g.group.rotation.y = lerp(-.49 + .075 * bt, Math.PI / 2, turn);
    this.g.group.rotation.x = (.19 - .027 * bt) * (1 - turn);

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
    const hold = 1 - turn;
    this.holder.rotation.set(
      (this.tilt.y * 0.32 + Math.sin(this.time * 0.9) * 0.025) * hold,
      (this.tilt.x * 0.33 + Math.sin(this.time * 0.6) * 0.035) * hold,
      (-this.tilt.x * 0.06 - this.tiltV.x * 0.02) * hold,
    );
    this.holder.position.y = Math.sin(this.time * 1.1) * 0.06 * hold; // gentle floating
    this.look2.lerp(this.pointer, 1 - Math.exp(-h * 3));
    this.cam.position.set(this.look2.x * 0.5, 0.2 - this.look2.y * 0.3, 10);
    this.cam.lookAt(0, 0, 0);
  }
}
