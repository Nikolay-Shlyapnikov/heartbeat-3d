// The sphere becomes the Earth: a dotted globe turns to show Russia (highlighted), then zooms
// towards Moscow.
import * as THREE from 'three';
import { feature } from 'topojson-client';
import countries from 'world-atlas/countries-110m.json';
import { Act } from '../core/act.js';
import { canvas } from '../core/textures.js';
import { ease, lerp, rng, seg } from '../core/util.js';

const MOSCOW = { lat: 55.75, lon: 37.62 };
const RUSSIA = { lat: 62, lon: 80 };
const RAD = 3;

function drawGeo(ctx, geom, W, H) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  ctx.beginPath();
  for (const poly of polys) {
    for (const ring of poly) {
      let px = null;
      ring.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * W, y = ((90 - lat) / 180) * H;
        if (i === 0 || Math.abs(x - px) > W / 2) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        px = x;
      });
      ctx.closePath();
    }
  }
  ctx.fill('evenodd');
}

function globeTextures() {
  const W = 2048, H = 1024;
  const fc = feature(countries, countries.objects.countries);
  const land = canvas(W, H), lc = land.getContext('2d');
  lc.fillStyle = '#fff';
  const ru = canvas(W, H), rc = ru.getContext('2d');
  rc.fillStyle = '#fff';
  for (const f of fc.features) {
    if (!f.geometry) continue;
    drawGeo(lc, f.geometry, W, H);
    if (f.id === '643' || f.properties?.name === 'Russia') drawGeo(rc, f.geometry, W, H);
  }
  const ld = lc.getImageData(0, 0, W, H).data;
  const rd = rc.getImageData(0, 0, W, H).data;

  // dots: R = land dot, G = Russia dot, B = Russia soft fill
  const out = canvas(W, H), oc = out.getContext('2d');
  oc.fillStyle = '#000';
  oc.fillRect(0, 0, W, H);
  const step = 9;
  for (let y = step / 2; y < H; y += step) {
    const lat = 90 - (y / H) * 180;
    const sx = step / Math.max(0.15, Math.cos((lat * Math.PI) / 180));
    for (let x = 0; x < W; x += sx) {
      const i = (Math.floor(y) * W + Math.floor(x)) * 4;
      if (ld[i] < 128) continue;
      const isRu = rd[i] > 128;
      oc.fillStyle = isRu ? '#ffff00' : '#ff0000';
      oc.beginPath();
      oc.ellipse(x, y, 2.6 * (sx / step), 2.6, 0, 0, Math.PI * 2);
      oc.fill();
    }
  }
  oc.globalCompositeOperation = 'lighter';
  oc.filter = 'blur(6px)';
  const blue = canvas(W, H), bc = blue.getContext('2d');
  bc.drawImage(ru, 0, 0);
  bc.globalCompositeOperation = 'source-in';
  bc.fillStyle = '#0000ff';
  bc.fillRect(0, 0, W, H);
  oc.drawImage(blue, 0, 0);
  oc.filter = 'none';
  const t = new THREE.CanvasTexture(out);
  t.anisotropy = 8;
  return t;
}

const globeVS = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){ vUv = uv; vN = normalize(normalMatrix*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const globeFS = /* glsl */ `
  uniform sampler2D tMap; uniform float uHi; uniform float uT; uniform float uFade;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){
    vec4 m = texture2D(tMap, vUv);
    vec3 V = normalize(cameraPosition - vW);
    float facing = max(dot(normalize(vN), V), 0.);
    vec3 ocean = vec3(0.012, 0.03, 0.07) + vec3(0.02,0.05,0.1)*facing;
    vec3 dot = vec3(0.35, 0.55, 0.85)*m.r;
    vec3 ru = mix(vec3(0.35,0.55,0.85), vec3(2.2, 1.25, 0.45), uHi)*m.g;
    vec3 col = ocean + dot*(1. - m.g) + ru + vec3(1.0,0.55,0.2)*m.b*uHi*(0.35 + 0.1*sin(uT*3.));
    col += vec3(0.25,0.45,0.9)*pow(1. - facing, 4.)*0.5;
    gl_FragColor = vec4(col*uFade, 1.);
  }`;

export function latLonToVec(lat, lon, r = 1) {
  // matches THREE.SphereGeometry's UV layout
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)).multiplyScalar(r);
}

/** Euler (x, y) that brings a lat/lon point to face +Z with north up. */
function facing(lat, lon) {
  const p = latLonToVec(lat, lon);
  const ry = Math.atan2(-p.x, p.z);
  return { x: (lat * Math.PI) / 180, y: ry };
}

export class GlobeAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Россия · Москва', beats: 4, transition: 'warp', thumbBeat: 1.6 });
    const s = this.scene;
    s.background = new THREE.Color(0.006, 0.01, 0.02);
    this.look = { bloom: 0.4, threshold: 1.3, exposure: 1 };
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: globeTextures() }, uHi: { value: 0 }, uT: { value: 0 }, uFade: { value: 1 } },
      vertexShader: globeVS,
      fragmentShader: globeFS,
    });
    this.globe = new THREE.Mesh(new THREE.SphereGeometry(RAD, 128, 64), this.mat);
    s.add(this.globe);
    // atmosphere
    const atm = new THREE.Mesh(
      new THREE.SphereGeometry(RAD * 1.12, 64, 32),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(normalMatrix*normal); vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'varying vec3 vN; varying vec3 vW; void main(){ float k = pow(max(0., 0.62 - dot(normalize(vN), normalize(cameraPosition - vW))), 3.); gl_FragColor = vec4(vec3(0.3,0.55,1.2)*k*0.9, 1.); }',
        side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      }),
    );
    s.add(atm);
    // Moscow pin
    this.pin = new THREE.Group();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 0.8) }));
    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.5, 0.6), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    this.ringM = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 40), this.ringMat);
    this.pin.add(dot, this.ringM);
    const mp = latLonToVec(MOSCOW.lat, MOSCOW.lon, RAD * 1.002);
    this.pin.position.copy(mp);
    this.pin.lookAt(mp.clone().multiplyScalar(2));
    this.globe.add(this.pin);
    this.ruPoint = latLonToVec(62, 95, RAD);

    // stars
    const r = rng(77);
    const sp = new Float32Array(3000 * 3);
    for (let i = 0; i < 3000; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(80 + r() * 40);
      sp.set(v.toArray(), i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xaabbee, size: 0.25 })));

    this.cam.fov = 35;
    this.from = facing(20, -30);
    this.ru = facing(RUSSIA.lat, RUSSIA.lon);
    this.mos = facing(MOSCOW.lat, MOSCOW.lon);
  }

  onBeat(i) {
    if (i === 1) this.ctx.sound.chime();
  }

  update(dt, bt) {
    // 0: globe arrives spinning, 1: turns to Russia and lights it, 2..3: dives to Moscow
    const toRu = ease.inOutCubic(seg(bt, 0.3, 1.5));
    const toMos = ease.inOutCubic(seg(bt, 1.8, 3.0));
    const spin = (1 - toRu) * (1 - bt) * 1.2;
    let ry = lerp(this.from.y + spin, this.ru.y, toRu);
    let rx = lerp(this.from.x, this.ru.x, toRu);
    ry = lerp(ry, this.mos.y, toMos);
    rx = lerp(rx, this.mos.x, toMos);
    this.globe.rotation.set(rx, ry, 0);
    this.mat.uniforms.uHi.value = ease.outCubic(seg(bt, 0.8, 1.6));
    this.mat.uniforms.uT.value = bt;
    const zoom = ease.inCubic(seg(bt, 2.2, 4.0));
    const z = lerp(lerp(15, 12.5, toRu), RAD + 0.35, zoom);
    this.cam.position.set(0, 0, z);
    this.cam.lookAt(0, 0, 0);
    const k = (bt * 0.8) % 1;
    this.ringM.scale.setScalar(1 + k * 3);
    this.ringMat.opacity = (1 - k) * seg(bt, 1.6, 2.0);

    this.globe.updateMatrixWorld();
    const ru = seg(bt, 0.9, 1.2) * (1 - seg(bt, 1.8, 2.0));
    if (ru > 0) this.callout('ru', this.ruPoint.clone().applyMatrix4(this.globe.matrixWorld), { title: 'Россия', sub: '17,1 млн км² · 11 часовых поясов', side: -1, alpha: ru });
    const mo = seg(bt, 1.9, 2.2) * (1 - seg(bt, 3.2, 3.5));
    if (mo > 0) this.callout('mos', this.pin.getWorldPosition(new THREE.Vector3()), { title: 'Москва', sub: '55.7558° N · 37.6173° E', alpha: mo });
  }
}
