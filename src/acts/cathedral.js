// Image 1: a cathedral on an evening square (in the manner of St Isaac's, St Petersburg).
// The detail act glides a cursor over a gilded capital, the pediment and the dome; the wide act
// circles the whole building. Background: a night city panorama (Poly Haven, CC0) as a photo
// backplate, its HDR lights the gold; warm floodlights from the ground light the facades.
import * as THREE from 'three';
import { Act } from '../core/act.js';
import { ease, lerp, seg } from '../core/util.js';
import { buildCathedral } from '../world/cathedral.js';
import { makeBackplate } from '../world/backplate.js';

const YAW = 2.23; // turns the panorama so that the lit palace front lies behind the cathedral

let shared = null;
function world(ctx) {
  if (shared) return shared;
  const c = buildCathedral(ctx.assets);
  // the square: wet granite paving that picks up the lights
  const pave = ctx.assets.pbr('concrete_floor_02', { repeat: [160, 160], color: 0x6a6058, normalScale: 0.8 });
  pave.metalnessMap = null;
  pave.metalness = 0;
  pave.roughnessMap = null;
  pave.roughness = 0.42;
  // the paving fades out far away, so the square of the photo takes over without a seam
  pave.transparent = true;
  pave.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1. - smoothstep(230., 440., length(vGW));');
  };
  pave.customProgramCacheKey = () => 'square-paving';
  const ground = new THREE.Mesh(new THREE.CircleGeometry(450, 96), pave);
  ground.geometry.setAttribute('uv1', ground.geometry.attributes.uv);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  shared = { ...c, ground };
  return shared;
}

/** Architectural floodlighting: spots on the ground aimed at the porticoes, on the roof at the dome. */
function floodlights(scene, w) {
  const { BX, BZ, top, roof, dome } = w.size;
  const warm = 0xffcf96;
  const spot = (pos, target, { intensity = 3, angle = 0.5, shadow = false, color = warm } = {}) => {
    const s = new THREE.SpotLight(color, intensity, 0, angle, 0.7, 0);
    s.position.set(...pos);
    s.target.position.set(...target);
    if (shadow) {
      s.castShadow = true;
      s.shadow.mapSize.set(1024, 1024);
      s.shadow.bias = -0.0004;
      s.shadow.camera.near = 5;
      s.shadow.camera.far = 160;
    }
    scene.add(s, s.target);
    return s;
  };
  // porticoes: from the square in front of each, raking up the columns onto the pediment
  for (const [dx, dz, face, deep] of [[0, 1, BZ, 14], [0, -1, BZ, 14], [1, 0, BX, 9], [-1, 0, BX, 9]]) {
    const d = face + deep + 26;
    spot([dx * d, 1, dz * d], [dx * (face + 2), top + 4, dz * (face + 2)], { intensity: 7, angle: 0.62, shadow: dz === 1 });
    for (const side of [-1, 1]) {
      const sx = dz ? side * 30 : dx * (face + 10), sz = dx ? side * 26 : dz * (face + 10);
      spot([sx, 0.5, sz], [dz ? side * 30 : dx * face, top - 4, dx ? side * 26 : dz * face], { intensity: 4, angle: 0.55 });
    }
  }
  // drum and dome: from the four corners of the roof, a little colder white on the gold
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    spot([sx * 26, roof + 1, sz * 20], [0, dome + 2, 0], { intensity: 3.2, angle: 0.55, color: 0xfff0d8 });
  }
  // a faint cool sky fill
  scene.add(new THREE.HemisphereLight(0x3a4560, 0x2a2016, 0.25));
}

/**
 * The photo is "infinitely far": from a raised camera its horizon would stay at eye level and the
 * palaces would climb up the cathedral. Tilt it down as if they stood ~450 m away on the ground
 * (where the paving of the square ends).
 */
function settlePlate(act) {
  act.plate.setView(YAW, Math.atan2(act.cam.position.y, 450));
}

function dressScene(act, w) {
  const s = act.scene;
  const A = act.ctx.assets;
  const plate = A.plates.zwinger_night;
  plate.wrapS = THREE.RepeatWrapping;
  act.plate = makeBackplate(plate, { box: [0, 500, 8192, 2300], yaw: YAW, blur: 0.3, gain: 0.72, sat: 0.95, zoom: [2, 2] });
  // zoom 2: the palace ring of the photo reads as a far-away embankment at the cathedral's scale
  s.add(act.plate);
  A.sky(s, 'zwinger_night', { background: false, intensity: 0.28, rotation: YAW });
  s.background = null;
  s.fog = new THREE.FogExp2(0x5a4934, 0.0016);
  act.look = { bloom: 0.55, threshold: 1.1, exposure: 1.0 };
  floodlights(s, w);
}

export class CathedralDetailAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Образ 1 · Исаакиевский собор', beats: 5, transition: 'zoom', thumbBeat: 1.5 });
    const w = world(ctx);
    this.w = w;
    this.scene.add(w.group.clone(), w.ground.clone());
    dressScene(this, w);
    this.cam.fov = 30;
    this.cam.far = 2000;
    this.parallax = { amount: 1.6, dist: 25 };
    this.tmp = new THREE.Vector3();
    this.cursorPos = { x: 0.5, y: 0.5 };
  }

  shot(i) {
    const poi = this.w.pois[i];
    const off = [new THREE.Vector3(15, -7, 28), new THREE.Vector3(-14, -8, 24), new THREE.Vector3(26, -14, 50)][i];
    return { target: poi, pos: poi.clone().add(off) };
  }

  start() {
    if (!this.ctx.thumb) this.ctx.cursor.show(true);
  }

  end() {
    this.ctx.cursor.show(false);
  }

  onBeat(i) {
    if (i >= 1 && i <= 3) this.ctx.cursor.click();
  }

  update(dt, bt) {
    // the camera glides between the three details; each move lands on a beat
    const k = Math.min(2, Math.max(0, bt - 1));
    const i0 = Math.floor(k), i1 = Math.min(2, i0 + 1);
    const f = ease.inOutCubic(Math.min(1, (k - i0) * 1.4));
    const a = this.shot(i0), b = this.shot(i1);
    const drift = new THREE.Vector3(Math.sin(bt * 0.8) * 0.8, Math.cos(bt * 0.6) * 0.4, 0);
    this.cam.position.lerpVectors(a.pos, b.pos, f).add(drift);
    const tgt = this.tmp.lerpVectors(a.target, b.target, f);
    this.cam.lookAt(tgt);
    if (bt < 1) {
      const intro = ease.outCubic(bt);
      this.cam.position.add(new THREE.Vector3(0, 0, (1 - intro) * 14));
    }
    this.applyParallax(); // before the call-outs and the cursor are projected
    settlePlate(this);

    // the fake cursor follows the detail it is "pointing" at
    const next = this.w.pois[Math.min(2, Math.round(k + 0.2))].clone().project(this.cam);
    const x = (next.x * 0.5 + 0.5) * this.ctx.width, y = (-next.y * 0.5 + 0.5) * this.ctx.height;
    this.cursorPos.x = lerp(this.cursorPos.x, x, Math.min(1, dt * 5));
    this.cursorPos.y = lerp(this.cursorPos.y, y, Math.min(1, dt * 5));
    if (!this.ctx.thumb) this.ctx.cursor.move(this.cursorPos.x, this.cursorPos.y);

    const labels = [
      ['Коринфская капитель', 'золочёная бронза · колонна-монолит 17 м'],
      ['Колоннада барабана', '24 гранитные колонны · серый мрамор'],
      ['Купол', 'огневое золочение · 101,5 м до креста'],
    ];
    const ci = Math.min(2, Math.round(k));
    const ca = seg(bt, 1.1 + ci, 1.35 + ci) * (1 - seg(bt, 1.85 + ci, 2.0 + ci)) || (ci === 2 && bt > 3.1 ? seg(bt, 3.1, 3.35) * (1 - seg(bt, 4.6, 4.9)) : 0);
    if (ca > 0) this.callout(`poi${ci}`, this.w.pois[ci], { title: labels[ci][0], sub: labels[ci][1], side: ci === 1 ? -1 : 1, alpha: ca });
  }
}

export class CathedralWideAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Образ 1 · Вечерняя площадь', beats: 5, transition: 'sand', thumbBeat: 2.5 });
    const w = world(ctx);
    this.scene.add(w.group.clone(), w.ground.clone());
    dressScene(this, w);
    this.cam.fov = 38;
    this.cam.far = 2000;
    this.parallax = { amount: 10, dist: 190 };
  }

  update(dt, bt) {
    const t = seg(bt, 0, 5);
    const a = lerp(-0.5, 0.35, ease.inOutSine(t));
    const rad = lerp(205, 180, t);
    this.cam.position.set(Math.sin(a) * rad, lerp(8, 30, ease.inOutSine(t)), Math.cos(a) * rad);
    this.cam.lookAt(0, 44, 0);
    this.applyParallax();
    settlePlate(this);
  }
}
