import * as THREE from 'three';

/**
 * One "image" of the film. Every act owns a scene and a camera and is driven by the beat clock:
 * update(dt, bt) receives bt = beats since the act started (float). Beat 0 is the incoming
 * transition, beats 1-3 are "раз, два, три", and the last beat is the outgoing transition.
 * Acts compute their state from bt wherever possible, so they can be scrubbed (thumbnails, skips).
 */
export class Act {
  constructor(ctx, { label = '', beats = 5, transition = 'fade', thumbBeat = 2.5 } = {}) {
    this.ctx = ctx;
    this.label = label;
    this.beats = beats;
    this.transition = transition;
    this.thumbBeat = thumbBeat;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, ctx.aspect, 0.1, 400);
    this.wantNext = false;
  }

  get camera() {
    return this.cam;
  }

  /** Keeps the horizontal field of view on narrow / portrait screens so nothing gets cropped. */
  resize(aspect) {
    for (const c of this.cameras ?? [this.cam]) {
      c.userData.baseFov ??= c.fov;
      const minAspect = 1.35;
      const base = THREE.MathUtils.degToRad(c.userData.baseFov);
      c.fov = aspect >= minAspect ? c.userData.baseFov : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(base / 2) * (minAspect / aspect)));
      c.aspect = aspect;
      c.updateProjectionMatrix();
    }
  }

  /** HUD call-out anchored to a world point (skipped while rendering thumbnails). */
  callout(key, world, opts) {
    const C = this.ctx.callouts;
    if (!C || this.ctx.thumb) return;
    this.cam.updateMatrixWorld();
    const s = C.project(world, this.cam, this.ctx.width, this.ctx.height);
    if (s) C.set(`${this.label}:${key}`, { ...opts, ...s });
  }

  /**
   * Mouse parallax: once update() has placed the camera, orbit it a little around the point it
   * looks at (this.parallax = { amount: metres at the edge of the screen, dist: metres to that
   * point }). Smoothed on a soft spring in real time; applied once per frame.
   */
  applyParallax() {
    const p = this.parallax;
    if (!p || this.ctx.thumb || this._pxFrame === this.ctx.frame) return;
    this._pxFrame = this.ctx.frame;
    const now = performance.now();
    const h = Math.min((now - (this._pxT ?? now)) / 1000, 1 / 30);
    this._pxT = now;
    this._px ??= new THREE.Vector2();
    this._pv ??= new THREE.Vector2();
    const m = this.ctx.mouse ?? { x: 0, y: 0 };
    this._pv.x += ((m.x - this._px.x) * 20 - this._pv.x * 7.5) * h;
    this._pv.y += ((m.y - this._px.y) * 20 - this._pv.y * 7.5) * h;
    this._px.addScaledVector(this._pv, h);
    const c = this.cam;
    c.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    const fwd = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 2).negate();
    const target = c.position.clone().addScaledVector(fwd, p.dist);
    c.position.addScaledVector(right, -this._px.x * p.amount).addScaledVector(up, this._px.y * p.amount * 0.6);
    c.lookAt(target);
    c.updateMatrixWorld();
  }

  /** Called when the act becomes visible (its incoming transition starts). */
  start() {}
  /** Called once per beat with the integer beat index. Sounds / DOM go here. */
  onBeat() {}
  update() {}
  /** Called when the act is no longer visible. */
  end() {}
  onPointer() {}
}

/** Adds a soft sun with shadows plus a hemisphere fill. Returns the sun. */
export function addSun(scene, { color = 0xfff1dc, intensity = 2.6, pos = [10, 18, 12], size = 20, hemi = [0xdfe8ff, 0x8a7a66, 0.8], mapSize = 2048 } = {}) {
  const sun = new THREE.DirectionalLight(color, intensity);
  sun.position.set(...pos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  const s = sun.shadow.camera;
  s.left = s.bottom = -size;
  s.right = s.top = size;
  s.near = 0.5;
  s.far = 120;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  if (hemi) scene.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]));
  return sun;
}

export function shadowCatcher(size = 60, opacity = 0.25, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

export function castAll(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return obj;
}
