// The sphere becomes the Earth: a photographic planet (NASA Blue Marble / Black Marble) with a sun
// glint on the sea, drifting clouds and city lights turns to show Russia, then dives to Moscow.
import * as THREE from 'three';
import { feature } from 'topojson-client';
import countries from 'world-atlas/countries-110m.json';
import { Act } from '../core/act.js';
import { canvas } from '../core/textures.js';
import { ease, lerp, rng, seg } from '../core/util.js';

const MOSCOW = { lat: 55.75, lon: 37.62 };
const RUSSIA = { lat: 62, lon: 80 };
const RAD = 3;

function drawGeo(ctx, geom, W, H, stroke = false) {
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
  if (stroke) ctx.stroke();
  else ctx.fill('evenodd');
}

/** Russia mask for the highlight: R = soft fill, G = border line. */
function russiaTexture() {
  const W = 4096, H = 2048;
  const fc = feature(countries, countries.objects.countries);
  const ru = fc.features.find((f) => f.id === '643' || f.properties?.name === 'Russia');
  const out = canvas(W, H), c = out.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  c.filter = 'blur(10px)';
  c.fillStyle = '#ff0000';
  drawGeo(c, ru.geometry, W, H);
  c.filter = 'none';
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = '#00ff00';
  c.lineWidth = 3;
  c.lineJoin = 'round';
  drawGeo(c, ru.geometry, W, H, true);
  const t = new THREE.CanvasTexture(out);
  t.anisotropy = 8;
  return t;
}

const earthVS = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vE; varying vec3 vNo; varying vec3 vW;
  void main(){
    vUv = uv;
    vec3 no = normalize(position);
    vec3 e = normalize(vec3(no.z, 0., -no.x) + vec3(1e-5, 0., 0.));
    mat3 m = mat3(modelMatrix);
    vN = normalize(m*no); vE = normalize(m*e); vNo = no;
    vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w;
  }`;

const earthFS = /* glsl */ `
  uniform sampler2D tDay, tNight, tBrc, tWater, tRu;
  uniform vec3 uSun; uniform float uHi, uT, uFade, uCloud;
  varying vec2 vUv; varying vec3 vN; varying vec3 vE; varying vec3 vNo; varying vec3 vW;
  const float PI = 3.14159265;
  void main(){
    vec3 N = normalize(vN), E = normalize(vE), Nn = normalize(cross(N, E));
    vec3 V = normalize(cameraPosition - vW), L = normalize(uSun);
    vec4 brc = texture2D(tBrc, vUv);
    float water = 1. - smoothstep(0.12, 0.35, brc.g);

    // relief from the bump channel
    float px = 1. / 4096.;
    float h = brc.r, hx = texture2D(tBrc, vUv + vec2(px, 0.)).r, hy = texture2D(tBrc, vUv + vec2(0., px)).r;
    vec3 Nb = normalize(N - 2.2*(1. - water)*((hx - h)*E + (hy - h)*Nn));

    // small waves on the sea for the sun glint
    vec2 wuv = vUv*vec2(64., 32.);
    vec3 w1 = texture2D(tWater, wuv + vec2(uT*0.004, uT*0.002)).xyz*2. - 1.;
    vec3 w2 = texture2D(tWater, wuv*1.7 - vec2(uT*0.003, -uT*0.004)).xyz*2. - 1.;
    vec2 wn = (w1.xy + w2.xy)*0.07;
    vec3 Nw = normalize(N + wn.x*E + wn.y*Nn);
    vec3 Ns = normalize(mix(Nb, Nw, water));

    float mu = dot(N, L);
    float lit = smoothstep(-0.08, 0.22, mu);
    // the sunlight reddens near the terminator
    vec3 sun = mix(vec3(1.0, 0.45, 0.2), vec3(1.0, 0.96, 0.9), smoothstep(0.0, 0.35, mu))*2.3;

    vec3 albedo = texture2D(tDay, vUv).rgb;
    // the Blue Marble ocean is bright and flat: deepen it towards real ocean colour
    albedo = mix(albedo, vec3(0.006, 0.016, 0.036) + albedo*vec3(0.03, 0.05, 0.07), water);
    // cloud shadows
    vec2 cuv = vec2(vUv.x - uCloud, vUv.y);
    float cs = texture2D(tBrc, cuv + vec2(L.x, L.y)*0.0015).b;
    float shade = 1. - 0.45*smoothstep(0.2, 0.9, cs);

    float ndl = max(dot(Nb, L), 0.)*lit;
    vec3 col = albedo*sun*ndl*shade + albedo*0.006;

    // sea: GGX sun glint + a faint sky reflection
    vec3 H = normalize(L + V);
    float nh = max(dot(Ns, H), 0.), nv = max(dot(Ns, V), 1e-3);
    float a = 0.16, a2 = a*a;
    float d = nh*nh*(a2 - 1.) + 1.;
    float D = a2/(PI*d*d);
    float F = 0.02 + 0.98*pow(1. - max(dot(H, V), 0.), 5.);
    float G = 0.5/(nv*(1. - a*0.5) + a*0.5);
    vec3 spec = sun*D*F*G*max(dot(Ns, L), 0.)*shade;
    float fr = 0.02 + 0.98*pow(1. - nv, 5.);
    col += water*(spec*4.5 + vec3(0.05, 0.065, 0.08)*fr*lit);

    // city lights on the night side
    vec3 night = texture2D(tNight, vUv).rgb;
    col += night*vec3(1.0, 0.78, 0.5)*1.6*(1. - smoothstep(-0.2, 0.05, mu))*shade;

    // Russia: warm wash and a gold border
    vec4 ru = texture2D(tRu, vUv);
    col = mix(col, col*vec3(1.2, 1.05, 0.82), ru.r*uHi*0.6);
    col += vec3(2.4, 1.4, 0.5)*ru.g*uHi*(0.75 + 0.25*sin(uT*3.))*(0.3 + 0.7*lit);

    gl_FragColor = vec4(col*uFade, 1.);
  }`;

const cloudFS = /* glsl */ `
  uniform sampler2D tBrc; uniform vec3 uSun; uniform float uCloud, uFade;
  varying vec2 vUv; varying vec3 vN; varying vec3 vE; varying vec3 vNo; varying vec3 vW;
  void main(){
    float c = texture2D(tBrc, vec2(vUv.x - uCloud, vUv.y)).b;
    c = smoothstep(0.28, 1.0, c);
    vec3 N = normalize(vN), L = normalize(uSun);
    float mu = dot(N, L);
    float lit = smoothstep(-0.1, 0.3, mu);
    vec3 sun = mix(vec3(1.0, 0.5, 0.25), vec3(1.0, 0.97, 0.93), smoothstep(0.0, 0.35, mu))*2.3;
    vec3 col = vec3(0.5)*sun*(0.2 + 0.8*max(mu, 0.))*lit;
    gl_FragColor = vec4(col*uFade, c*0.85*uFade);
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
    s.background = new THREE.Color(0, 0, 0);
    this.look = { bloom: 0.45, threshold: 1.4, exposure: 1 };
    const E = ctx.assets.earth;
    this.sun = new THREE.Vector3(-0.8, 0.3, 0.48).normalize();
    const common = { uSun: { value: this.sun }, uFade: { value: 1 }, uCloud: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...common,
        tDay: { value: E.day }, tNight: { value: E.night }, tBrc: { value: E.brc },
        tWater: { value: ctx.assets.waterNormals }, tRu: { value: russiaTexture() },
        uHi: { value: 0 }, uT: { value: 0 },
      },
      vertexShader: earthVS,
      fragmentShader: earthFS,
    });
    this.globe = new THREE.Mesh(new THREE.SphereGeometry(RAD, 192, 96), this.mat);
    s.add(this.globe);
    this.cloudMat = new THREE.ShaderMaterial({
      uniforms: { ...common, tBrc: { value: E.brc } },
      vertexShader: earthVS,
      fragmentShader: cloudFS,
      transparent: true,
      depthWrite: false,
    });
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(RAD * 1.006, 192, 96), this.cloudMat);
    this.globe.add(this.clouds);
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
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x9aa4b8, size: 0.16, sizeAttenuation: true })));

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
    this.mat.uniforms.uCloud.value = bt * 0.006;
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
