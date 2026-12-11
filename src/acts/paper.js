// The master-plan render rolls up like a sheet of paper; the roll ripples and unrolls on a wave
// into the "Дополнительные опции" text.
import * as THREE from 'three';
import { Act } from '../core/act.js';
import { canvas } from '../core/textures.js';
import { ease, seg } from '../core/util.js';

const VS = /* glsl */ `
  uniform float uRoll; uniform vec2 uSize; uniform float uRad; uniform float uWave; uniform float uT;
  varying vec2 vUv; varying float vShade;
  void main(){
    vUv = uv;
    vec3 p = vec3(position.x*uSize.x, position.y*uSize.y, 0.);
    float xr = mix(uSize.x*0.5, -uSize.x*0.5, uRoll);
    vShade = 1.;
    if (p.x > xr) {
      float s = p.x - xr;
      float rad = max(0.06, uRad - s*0.018);
      float ang = s/rad;
      p.x = xr + sin(ang)*rad;
      p.z = rad*(1. - cos(ang));
      vShade = 0.65 + 0.35*cos(ang);
    }
    float w = sin(p.x*1.1 - uT*5.)*uWave + sin(p.y*1.7 + uT*3.)*uWave*0.35;
    p.z += w;
    vShade *= 1. + w*0.6;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
  }`;
const FS = /* glsl */ `
  uniform sampler2D tMap; uniform float uGain; uniform vec2 uSize; uniform float uTexAspect; uniform float uContain;
  varying vec2 vUv; varying float vShade;
  void main(){
    // "cover" fit so the texture keeps its proportions on any screen
    vec2 uv = vUv;
    float pa = uSize.x/uSize.y;
    if ((pa < uTexAspect) != (uContain > 0.5)) uv.x = (uv.x - 0.5)*pa/uTexAspect + 0.5; else uv.y = (uv.y - 0.5)*uTexAspect/pa + 0.5;
    vec3 c = gl_FrontFacing ? texture2D(tMap, uv).rgb*uGain : vec3(0.75,0.72,0.66);
    gl_FragColor = vec4(c*vShade, 1.);
  }`;

function optionsTexture() {
  const c = canvas(2048, 1152);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 2048, 1152);
  g.addColorStop(0, '#10161f');
  g.addColorStop(1, '#1c1a16');
  x.fillStyle = g;
  x.fillRect(0, 0, 2048, 1152);
  x.strokeStyle = 'rgba(255,255,255,0.05)';
  x.lineWidth = 2;
  for (let i = 0; i < 2048; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1152); x.stroke(); }
  for (let i = 0; i < 1152; i += 64) { x.beginPath(); x.moveTo(0, i); x.lineTo(2048, i); x.stroke(); }
  x.fillStyle = '#e9dcc2';
  x.textAlign = 'center';
  x.font = '400 150px "Cormorant Garamond", "Times New Roman", serif';
  x.fillText('ДОПОЛНИТЕЛЬНЫЕ', 1024, 470);
  x.fillText('ОПЦИИ', 1024, 640);
  x.fillStyle = 'rgba(233,220,194,0.7)';
  x.font = '400 44px "Inter", "Segoe UI", sans-serif';
  x.fillText('паркинг  ·  коммерция  ·  благоустройство  ·  сервисы для жителей', 1024, 790);
  x.fillStyle = 'rgba(233,220,194,0.35)';
  x.font = 'italic 32px "Inter", "Segoe UI", sans-serif';
  x.fillText('фон и наполнение — в разработке', 1024, 1040);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class PaperAct extends Act {
  constructor(ctx, source) {
    super(ctx, { label: 'Дополнительные опции', beats: 5, transition: 'cut', thumbBeat: 3 });
    this.source = source;
    this.scene.background = new THREE.Color(0.01, 0.012, 0.02);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const geo = new THREE.PlaneGeometry(1, 1, 220, 2);
    const mk = (map, gain, aspect) => new THREE.ShaderMaterial({
      uniforms: { tMap: { value: map }, uRoll: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uRad: { value: 0.6 }, uWave: { value: 0 }, uT: { value: 0 }, uGain: { value: gain }, uTexAspect: { value: aspect }, uContain: { value: aspect > 1.5 ? 1 : 0 } },
      vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide,
    });
    this.sheet = new THREE.Mesh(geo, mk(this.rt.texture, 1, 1));
    this.text = new THREE.Mesh(geo, mk(optionsTexture(), 1.6, 2048 / 1152));
    this.text.position.z = 0.01;
    this.scene.add(this.sheet, this.text);
    this.cam.fov = 40;
    this.cam.position.set(0, 0, 10);
  }

  start() {
    const r = this.ctx.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    this.rt.setSize(size.x, size.y);
    if (!this.ctx.thumb) {
      r.setRenderTarget(this.rt);
      r.render(this.source.scene, this.source.camera);
      r.setRenderTarget(null);
    }
  }

  update(dt, bt) {
    const h = 2 * this.cam.position.z * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    const w = h * this.cam.aspect;
    for (const m of [this.sheet, this.text]) m.material.uniforms.uSize.value.set(w, h);
    this.sheet.material.uniforms.uTexAspect.value = w / h;
    const roll = ease.inOutCubic(seg(bt, 0.05, 1.3));
    const unroll = ease.inOutCubic(seg(bt, 1.7, 3.1));
    const su = this.sheet.material.uniforms, tu = this.text.material.uniforms;
    su.uRoll.value = roll;
    su.uWave.value = Math.sin(seg(bt, 1.0, 1.9) * Math.PI) * 0.35;
    su.uT.value = tu.uT.value = bt * this.ctx.beatDur;
    this.sheet.visible = bt < 1.75;
    tu.uRoll.value = 1 - unroll;
    tu.uWave.value = Math.sin(unroll * Math.PI) * 0.5 + Math.sin(seg(bt, 1.2, 1.8) * Math.PI) * 0.3;
    this.text.visible = bt >= 1.7 || this.ctx.thumb;
    if (this.ctx.thumb) tu.uRoll.value = 0;
    // the tube itself bobs on the wave between the two halves
    const bob = Math.sin(seg(bt, 1.0, 2.0) * Math.PI);
    this.sheet.position.y = this.text.position.y = bob * 0.4;
    this.cam.lookAt(0, 0, 0);
  }
}
