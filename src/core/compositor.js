// Post-processing chain:
//   1. both acts are rendered into HDR MSAA targets;
//   2. the "mix" pass blends them with one of the transition effects (linear HDR out);
//   3. dual-filter bloom (bright pass + 5-level down/up chain);
//   4. the final pass: transition energy (radial streaks, chromatic split, flash), bloom,
//      ACES, cinematic grade, vignette, grain.
import * as THREE from 'three';

export const MODES = { none: 0, fade: 1, sand: 2, tetris: 3, swirl: 4, ripple: 5, zoom: 6, pixel: 7, cut: 8, warp: 9, glitch: 10, dissolve: 11 };

const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const common = /* glsl */ `
float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 q){
  vec2 i = floor(q), f = fract(q);
  vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
float fbm(vec2 q){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(q); q*=2.03; a*=.5; } return s; }
`;

const mixFrag = /* glsl */ `
precision highp float;
uniform sampler2D tA;
uniform sampler2D tB;
uniform float p;
uniform int mode;
uniform float time;
uniform vec2 res;
varying vec2 vUv;
${common}
vec3 A(vec2 uv){ return texture2D(tA, clamp(uv, 0.001, 0.999)).rgb; }
vec3 B(vec2 uv){ return texture2D(tB, clamp(uv, 0.001, 0.999)).rgb; }

// sand: the old image crumbles from the top into falling, glowing grains
vec3 sandMode(vec2 uv){
  float asp = res.x/res.y;
  float n = fbm(uv*vec2(asp,1.)*6.)*0.6 + hash(floor(uv*res/2.))*0.12 + uv.y*0.4;
  float edge = mix(1.2, -0.1, p);
  float gone = smoothstep(edge-0.015, edge+0.015, n);
  float fall = clamp((n - edge)*1.6, 0., 1.);
  vec2 fuv = uv + vec2(sin(n*40.)*0.01*fall, fall*0.4);
  float grain = step(hash(floor(uv*res/1.5) + floor(fall*10.)), 0.5*(1.-fall));
  vec3 col = mix(A(uv), B(uv), gone);
  col = mix(col, A(fuv)*1.2, gone*grain*(1.-fall));
  float rim = smoothstep(0.03, 0., abs(n-edge));
  col += vec3(2.4,1.6,0.9)*rim*(0.4+0.6*hash(floor(uv*res/2.)+time));
  return col;
}

// tetris: heavy blocks of the new image drop in row by row, with motion smear and a lit bevel
vec3 tetrisMode(vec2 uv){
  vec2 grid = vec2(12., 7.);
  vec2 g = uv*grid;
  vec3 col = A(uv)*(1. - 0.6*smoothstep(0.,1.,p));
  for (int k=0; k<8; k++){
    vec2 cell = vec2(floor(g.x), floor(g.y) + float(k));
    if (cell.y >= grid.y) break;
    float d = (cell.y/grid.y)*0.6 + hash(cell)*0.2;
    float lp = clamp((p - d)/0.2, 0., 1.);
    if (lp <= 0.) continue;
    float off = (1. - lp*lp) * (grid.y + 1. - cell.y);
    float y0 = cell.y + off;
    if (g.y >= y0 && g.y < y0 + 1.){
      vec2 local = vec2(fract(g.x), g.y - y0);
      vec2 src = (cell + local)/grid;
      vec3 c = vec3(0.);
      float sm = (1.-lp)*0.06;           // vertical motion blur while falling
      for (int s=0;s<5;s++) c += B(src + vec2(0., float(s)*sm/grid.y));
      c /= 5.;
      float bev = min(min(local.x, 1.-local.x), min(local.y, 1.-local.y));
      c *= 0.75 + 0.25*smoothstep(0.0, 0.06, bev);
      c += vec3(1.6,1.4,1.2)*(1.-smoothstep(0.,0.03,bev))*(1.-lp)*0.6;
      col = c;
      break;
    }
  }
  return col;
}

vec3 swirlMode(vec2 uv){
  float asp = res.x/res.y;
  vec2 c = (uv-0.5)*vec2(asp,1.);
  float r = length(c);
  float s = sin(3.14159*p);
  vec3 acc = vec3(0.);
  for (int i=0;i<6;i++){
    float ang = s*(7.0 + float(i)*0.25)*exp(-r*2.);
    float cs = cos(ang), sn = sin(ang);
    vec2 cc = mat2(cs,-sn,sn,cs)*c * (1. - 0.4*s);
    vec2 q = cc/vec2(asp,1.) + 0.5;
    acc += mix(A(q), B(q), smoothstep(0.4, 0.6, p));
  }
  return acc/6.;
}

vec3 rippleMode(vec2 uv){
  float asp = res.x/res.y;
  vec2 c = (uv-0.5)*vec2(asp,1.);
  float r = length(c);
  float front = p*1.3;
  float w = sin((r-front)*60. - time*6.)*exp(-abs(r-front)*8.)*0.022*(1.-p*0.6);
  vec2 q = uv + normalize(c+1e-5)*w/vec2(asp,1.);
  float m = smoothstep(front-0.08, front+0.02, r);
  vec3 col = mix(B(q), A(q), m);
  col += vec3(0.8,1.1,1.5)*smoothstep(0.025,0.,abs(r-front))*0.8;
  return col;
}

// fly-through: the old image rushes past the camera, the new one arrives from the distance
vec3 zoomMode(vec2 uv){
  vec2 c = uv-0.5;
  float e = p*p*(3.-2.*p);
  vec3 a = vec3(0.), b = vec3(0.);
  for (int i=0;i<10;i++){
    float k = float(i)/10.;
    a += A(c/(1.+e*4.*(1.+k*0.2)) + 0.5);
    b += B(c*(0.3+0.7*e)*(1.-k*0.05*(1.-e)) + 0.5);
  }
  a/=10.; b/=10.;
  return mix(a, b, smoothstep(0.35,0.7,p));
}

vec3 pixelMode(vec2 uv){
  float s = sin(3.14159*p);
  float cells = mix(400., 24., s);
  vec2 grid = vec2(cells*res.x/res.y, cells);
  vec2 q = (floor(uv*grid)+0.5)/grid;
  float h = hash(floor(uv*grid));
  float m = step(h, smoothstep(0.2, 0.8, p));
  return mix(A(q), B(q), m);
}

// warp: hyperspace-like stretch of the old frame, the new frame decelerates into place
vec3 warpMode(vec2 uv){
  vec2 c = uv-0.5;
  float e = smoothstep(0.,1.,p);
  float sA = pow(e, 2.)*0.9;
  float sB = pow(1.-e, 2.)*0.9;
  vec3 a = vec3(0.), b = vec3(0.);
  for (int i=0;i<12;i++){
    float k = float(i)/11.;
    a += A(c*(1. - sA*k) + 0.5);
    b += B(c*(1. + sB*k*1.5) + 0.5);
  }
  a/=12.; b/=12.;
  return mix(a*(1.+sA*0.5), b, smoothstep(0.42, 0.58, p));
}

// glitch: horizontal slices tear and jump between the two frames
vec3 glitchMode(vec2 uv){
  float s = sin(3.14159*p);
  float row = floor(uv.y*mix(10., 60., hash(vec2(floor(time*12.), 1.))));
  float h = hash(vec2(row, floor(time*15.)));
  float shift = (h-0.5)*0.25*s*step(0.55, h);
  vec2 q = uv + vec2(shift, 0.);
  float pick = step(hash(vec2(row, 7.)), p*1.15 - 0.075);
  vec3 a = vec3(A(q+vec2(0.01*s,0.)).r, A(q).g, A(q-vec2(0.01*s,0.)).b);
  vec3 b = vec3(B(q+vec2(0.01*s,0.)).r, B(q).g, B(q-vec2(0.01*s,0.)).b);
  vec3 col = mix(a, b, pick);
  col *= 1. - 0.25*s*step(0.93, hash(vec2(row, floor(time*30.))));
  return col;
}

// dissolve: smoky noise eats the old frame with an incandescent edge
vec3 dissolveMode(vec2 uv){
  float asp = res.x/res.y;
  float n = fbm(uv*vec2(asp,1.)*3.5 + vec2(0., time*0.05));
  float t = mix(-0.15, 1.15, p);
  float m = smoothstep(t-0.04, t+0.04, n);
  vec3 col = mix(B(uv), A(uv), m);
  float edge = smoothstep(0.05, 0., abs(n - t));
  col += vec3(2.6,1.5,0.7)*edge*edge;
  return col;
}

void main(){
  vec2 uv = vUv;
  vec3 col;
  if (mode == 0) col = A(uv);
  else if (mode == 1) col = mix(A(uv), B(uv), smoothstep(0.,1.,p));
  else if (mode == 2) col = sandMode(uv);
  else if (mode == 3) col = tetrisMode(uv);
  else if (mode == 4) col = swirlMode(uv);
  else if (mode == 5) col = rippleMode(uv);
  else if (mode == 6) col = zoomMode(uv);
  else if (mode == 7) col = pixelMode(uv);
  else if (mode == 9) col = warpMode(uv);
  else if (mode == 10) col = glitchMode(uv);
  else if (mode == 11) col = dissolveMode(uv);
  else col = p < 0.02 ? A(uv) : B(uv);
  gl_FragColor = vec4(col, 1.);
}
`;

// dual-filter (Kawase) down / up sampling
const downFrag = /* glsl */ `
precision highp float;
uniform sampler2D src;
uniform vec2 texel;
uniform float threshold;   // > 0 only on the first level
varying vec2 vUv;
vec3 pre(vec3 c){
  if (threshold <= 0.) return c;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold, threshold*2.5, l);
  return min(c*k, vec3(40.));
}
void main(){
  vec2 h = texel*0.5;
  vec3 s = pre(texture2D(src, vUv).rgb)*4.;
  s += pre(texture2D(src, vUv - h).rgb);
  s += pre(texture2D(src, vUv + h).rgb);
  s += pre(texture2D(src, vUv + vec2(h.x,-h.y)).rgb);
  s += pre(texture2D(src, vUv - vec2(h.x,-h.y)).rgb);
  gl_FragColor = vec4(s/8., 1.);
}`;

const upFrag = /* glsl */ `
precision highp float;
uniform sampler2D src;
uniform sampler2D base;
uniform vec2 texel;
uniform float mixBase;
varying vec2 vUv;
void main(){
  vec2 h = texel*0.5;
  vec3 s = texture2D(src, vUv + vec2(-h.x*2., 0.)).rgb;
  s += texture2D(src, vUv + vec2(-h.x, h.y)).rgb*2.;
  s += texture2D(src, vUv + vec2(0., h.y*2.)).rgb;
  s += texture2D(src, vUv + vec2(h.x, h.y)).rgb*2.;
  s += texture2D(src, vUv + vec2(h.x*2., 0.)).rgb;
  s += texture2D(src, vUv + vec2(h.x, -h.y)).rgb*2.;
  s += texture2D(src, vUv + vec2(0., -h.y*2.)).rgb;
  s += texture2D(src, vUv + vec2(-h.x, -h.y)).rgb*2.;
  gl_FragColor = vec4(s/12. + texture2D(base, vUv).rgb*mixBase, 1.);
}`;

const finalFrag = /* glsl */ `
precision highp float;
uniform sampler2D tMix;
uniform sampler2D tBloom;
uniform float energy;     // 0..1, peaks in the middle of a transition
uniform float beat;       // heartbeat kick
uniform float time;
uniform float bloom;
uniform float exposure;
uniform vec2 res;
varying vec2 vUv;
${common}
vec3 S(vec2 uv){ return texture2D(tMix, clamp(uv, 0.001, 0.999)).rgb; }
vec3 aces(vec3 x){ const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0., 1.); }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - 0.055, step(0.0031308, c)); }

void main(){
  vec2 uv = vUv;
  vec2 c = uv - 0.5;
  float e = energy;
  // chromatic split grows towards the edges and with the transition energy / heartbeat
  float ca = 0.0012 + e*0.018 + beat*0.004;
  vec3 col;
  if (e > 0.01) {
    // radial streaks: average along the ray to the centre
    vec3 acc = vec3(0.);
    for (int i=0;i<10;i++){
      float k = float(i)/9.;
      vec2 q = 0.5 + c*(1. - e*0.22*k);
      vec2 d = c*ca*(1.+k);
      acc += vec3(S(q + d).r, S(q).g, S(q - d).b);
    }
    col = acc/10.;
  } else {
    vec2 d = c*ca;
    col = vec3(S(uv + d).r, S(uv).g, S(uv - d).b);
  }
  col += texture2D(tBloom, uv).rgb*(bloom + e*0.2);
  // flash at the cut point of a transition
  col += vec3(1.,0.95,0.9)*pow(e, 8.)*0.1;
  col *= exposure*(1.0 + beat*0.07);

  col = aces(col);
  // grade: gentle desaturation, cool shadows, warm highlights, lifted blacks
  float l = dot(col, vec3(0.2126,0.7152,0.0722));
  col = mix(vec3(l), col, 0.88);
  col = mix(col*vec3(0.94,0.98,1.05), col*vec3(1.04,1.0,0.94), smoothstep(0.2,0.8,l));
  col = col*0.97 + 0.012;
  // vignette
  col *= 1. - dot(c*vec2(1.1,1.), c*vec2(1.1,1.))*0.75;
  col = toSRGB(col);
  // film grain + subtle scanline shimmer during transitions
  col += (hash(uv*res + fract(time)*100.) - 0.5)*(0.04 + e*0.02);
  col *= 1. - e*0.03*step(0.5, fract(uv.y*res.y*0.5));
  gl_FragColor = vec4(col, 1.);
}`;

function pass(frag, uniforms) {
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false });
  return mat;
}

export class Compositor {
  constructor(renderer) {
    this.renderer = renderer;
    const opts = { type: THREE.HalfFloatType, samples: 4, depthBuffer: true };
    this.rtA = new THREE.WebGLRenderTarget(4, 4, opts);
    this.rtB = new THREE.WebGLRenderTarget(4, 4, opts);
    const flat = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtMix = new THREE.WebGLRenderTarget(4, 4, flat);
    this.down = [];
    this.up = [];
    for (let i = 0; i < 6; i++) {
      this.down.push(new THREE.WebGLRenderTarget(4, 4, flat));
      this.up.push(new THREE.WebGLRenderTarget(4, 4, flat));
    }
    this.mixMat = pass(mixFrag, {
      tA: { value: this.rtA.texture },
      tB: { value: this.rtB.texture },
      p: { value: 0 },
      mode: { value: 0 },
      time: { value: 0 },
      res: { value: new THREE.Vector2(4, 4) },
    });
    this.downMat = pass(downFrag, { src: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 0 } });
    this.upMat = pass(upFrag, { src: { value: null }, base: { value: null }, texel: { value: new THREE.Vector2() }, mixBase: { value: 1 } });
    this.finalMat = pass(finalFrag, {
      tMix: { value: this.rtMix.texture },
      tBloom: { value: null },
      energy: { value: 0 },
      beat: { value: 0 },
      time: { value: 0 },
      bloom: { value: 0.35 },
      exposure: { value: 1 },
      res: { value: new THREE.Vector2(4, 4) },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mixMat);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.bloomThreshold = 1.0;
  }

  setSize(w, h) {
    this.rtA.setSize(w, h);
    this.rtB.setSize(w, h);
    this.rtMix.setSize(w, h);
    let bw = w, bh = h;
    for (let i = 0; i < this.down.length; i++) {
      bw = Math.max(1, bw >> 1);
      bh = Math.max(1, bh >> 1);
      this.down[i].setSize(bw, bh);
      this.up[i].setSize(bw, bh);
    }
    this.mixMat.uniforms.res.value.set(w, h);
    this.finalMat.uniforms.res.value.set(w, h);
  }

  blit(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  bloomPass(src) {
    const d = this.downMat.uniforms;
    let input = src;
    for (let i = 0; i < this.down.length; i++) {
      d.src.value = input.texture;
      d.texel.value.set(1 / input.width, 1 / input.height);
      d.threshold.value = i === 0 ? this.bloomThreshold : 0;
      this.blit(this.downMat, this.down[i]);
      input = this.down[i];
    }
    const u = this.upMat.uniforms;
    let low = this.down[this.down.length - 1];
    for (let i = this.down.length - 2; i >= 0; i--) {
      u.src.value = low.texture;
      u.base.value = this.down[i].texture;
      u.texel.value.set(1 / low.width, 1 / low.height);
      u.mixBase.value = 1;
      this.blit(this.upMat, this.up[i]);
      low = this.up[i];
    }
    return low.texture;
  }

  /** look: optional { bloom, threshold, exposure } from the current act. */
  render(a, b, p, mode, time, beat, look = {}) {
    const r = this.renderer;
    r.setRenderTarget(this.rtA);
    r.render(a.scene, a.camera);
    if (b) {
      r.setRenderTarget(this.rtB);
      r.render(b.scene, b.camera);
    }
    const m = this.mixMat.uniforms;
    m.p.value = p;
    m.mode.value = b ? mode : 0;
    m.time.value = time;
    this.blit(this.mixMat, this.rtMix);

    this.bloomThreshold = look.threshold ?? 1.0;
    const bloomTex = this.bloomPass(this.rtMix);

    const f = this.finalMat.uniforms;
    f.tBloom.value = bloomTex;
    f.energy.value = b && mode !== MODES.cut ? Math.sin(Math.PI * Math.min(Math.max(p, 0), 1)) : 0;
    f.beat.value = beat;
    f.time.value = time;
    f.bloom.value = look.bloom ?? 0.35;
    f.exposure.value = look.exposure ?? 1;
    this.blit(this.finalMat, null);
  }
}
