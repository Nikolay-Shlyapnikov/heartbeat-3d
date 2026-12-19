// Velvety cushion moss grown with shell texturing (fur shells): the surface is redrawn N times,
// each copy pushed a little further along the normal; a per-strand height field decides which
// fragments survive, so short dense strands form lumpy cushions with bright tips.
// The same coverage field weathers the concrete underneath (damp halo, green stain, rain streaks).
import * as THREE from 'three';

export const MOSS_GLSL = /* glsl */ `
uniform vec3 uShapeC;     // object -> shape coordinates offset (shape = p + uShapeC)
uniform vec4 uWin;        // front window grid: gapX, gapY, halfW, halfH
uniform vec4 uSideWin;    // side windows: firstAngle, stepAngle, halfAngle, halfH
uniform float uR;         // outer radius of the letter
uniform float uBar;       // height of the G's bar (shape coordinates)
uniform float uSeed;

float mh31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float mnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(mh31(i), mh31(i + vec3(1,0,0)), f.x), mix(mh31(i + vec3(0,1,0)), mh31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(mh31(i + vec3(0,0,1)), mh31(i + vec3(1,0,1)), f.x), mix(mh31(i + vec3(0,1,1)), mh31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float mfbm(vec3 p) { float a = 0.5, s = 0.; for (int i = 0; i < 5; i++) { s += a * mnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }

uniform vec4 uGShape;     // inner radius, start angle of the arc, bar x0, window margin
// inside the G outline (shape coordinates)
bool gInside(vec2 s) {
  float l = length(s), a = atan(s.y, s.x); if (a < 0.) a += 6.2831853;
  bool ring = l >= uGShape.x && l <= uR && a >= uGShape.y;
  bool bar = s.y >= 0. && s.y <= uBar && s.x >= uGShape.z && l <= uR;
  return ring || bar;
}
bool winExists(vec2 c) {
  vec2 h = vec2(uWin.z - 0.0225 + uGShape.w, uWin.w - 0.0225 + uGShape.w);
  return gInside(c + vec2(-h.x, -h.y)) && gInside(c + vec2(h.x, -h.y)) && gInside(c + vec2(-h.x, h.y)) && gInside(c + h);
}
// x: inside a window opening (no moss), y: rain streak under a sill
vec2 mWindows(vec3 p, vec3 n) {
  vec3 s = p + uShapeC;
  vec2 res = vec2(0.);
  if (abs(n.z) > 0.7) {
    float kx = floor((s.x + uR) / uWin.x + 0.5), ky = floor((s.y + uR) / uWin.y + 0.5);
    vec2 wc = vec2(-uR + kx * uWin.x, -uR + ky * uWin.y);
    if (!winExists(wc)) return res;
    float dx = abs(s.x - wc.x), dy = s.y - wc.y;
    res.x = step(dx, uWin.z + 0.004) * step(abs(dy), uWin.w + 0.004);
    // streak: below the sill, as wide as the window, fading downwards, broken by noise
    float below = -dy - uWin.w;
    res.y = step(dx, uWin.z * 0.9) * smoothstep(0.0, 0.02, below) * (1. - smoothstep(0.03, 0.26, below)) * mnoise(vec3(s.x * 60., s.y * 3., kx));
  } else if (abs(n.y) < 0.6 && length(s.xy) > uR - 0.02) {
    float a = atan(s.y, s.x); if (a < 0.) a += 6.2831853;
    float k = floor((a - uSideWin.x) / uSideWin.y + 0.5);
    float da = abs(a - (uSideWin.x + k * uSideWin.y));
    float dz = min(abs(s.z - 0.3), abs(s.z - 0.8));
    res.x = step(da, uSideWin.z + 0.002) * step(dz, uSideWin.w + 0.004) * step(-0.5, k);
  }
  return res;
}

// signed moss amount: > 0 grows moss, slightly below 0 is the damp halo around it
float mossRaw(vec3 p, vec3 n) {
  vec3 s = p + uShapeC;
  float f = mfbm(p * 1.1 + uSeed);
  float g = mfbm(p * 3.4 + uSeed * 2.);
  float edge = 0.;
  if (abs(n.z) > 0.7) {
    // on the faces moss creeps down from the upper rim and from the top of the bar, ragged
    float rim = exp(-max(uR - length(s.xy), 0.) / 0.3) * smoothstep(-0.25, 0.75, s.y / uR);
    float bar = exp(-max(uBar - s.y, 0.) / 0.2) * step(s.y, uBar + 0.02) * step(0.05, s.x);
    edge = max(rim, bar);
  }
  float c = max(n.y, 0.) * 0.95 + edge * 0.95 + (f - 0.5) * 1.3 + (g - 0.5) * 0.5 - 0.55;
  c -= step(n.y, -0.5) * 2.;         // nothing grows on the undersides
  return c;
}
`;

// Signed cross-section of a tapered fracture, with a chipped light-facing lip.
const fractures = /* glsl */ `
float splitFace(vec2 p, vec2 origin, vec2 end, float width) {
  vec2 axis = end - origin;
  float t = dot(p-origin,axis) / dot(axis,axis);
  vec2 lateral = vec2(-axis.y,axis.x) / length(axis);
  float d = dot(p-origin,lateral);
  float aa = max(.001, fwidth(d)*.55);
  if (t < 0. || t > 1. || abs(d) > .11) return 1.;
  float seed = origin.x*31. + end.y*17.;
  float jag = 0.;
  for (int i=0; i<4; i++) {
    float u = t * 7. * exp2(float(i));
    float a = mh31(vec3(floor(u),seed,float(i)));
    float b = mh31(vec3(floor(u)+1.,seed,float(i)));
    jag += (mix(a,b,fract(u))-.5)*.11/exp2(float(i));
  }
  d += jag * min(1.,t*12.) * min(1.,(1.-t)*9.) * min(1.,length(axis)*2.);
  float w = width * (1.-.94*t);
  float core = 1.-smoothstep(w-aa,w+aa,abs(d));
  float lip = 1.-smoothstep(0.,w+aa,abs(d-w*1.55));
  return 1. + min(1.,w/aa)*(.48*lip-.91*core);
}
`;

/** Weathers a concrete material: green stain and damp halo around the moss, rain streaks, mottling. */
export function weatherConcrete(mat, uniforms) {
  mat.userData.weather = uniforms;
  uniforms.uClean ??= { value: 0 };
  uniforms.uRust ??= { value: [] };
  const RUST_N = 10;
  const pts = uniforms.uRust.value;
  while (pts.length < RUST_N) pts.push(new THREE.Vector3(0, 99, 0));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.defines = { ...(sh.defines || {}), RUST_N };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMP; varying vec3 vMN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMP = position; vMN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMP; varying vec3 vMN;\nuniform float uClean;\nuniform vec3 uRust[RUST_N];\n${MOSS_GLSL}`)
      .replace('void main() {', fractures + '\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {
          vec3 n = normalize(vMN);
          vec2 w = mWindows(vMP, n);
          float raw = mossRaw(vMP, n) - w.x * 3.;
          float stain = smoothstep(-0.05, 0.12, raw);
          float damp = smoothstep(-0.32, 0.0, raw);
          float mottle = mfbm(vMP * 2.3 + 5.) - 0.5;
          // board-formed concrete: planks of the formwork leave seams, tone steps and wood grain;
          // tie-rod holes sit in a regular grid
          vec3 sc = vMP + uShapeC;
          bool front = abs(n.z) > 0.7;
          float along = front ? sc.x : atan(sc.y, sc.x) * uR;   // along the plank
          float across = front ? sc.y : sc.z;                   // across the planks
          float PW = 0.155;
          float plank = floor(across / PW);
          float fa = fract(across / PW);
          float seam = 1. - smoothstep(0.0, 0.045, min(fa, 1. - fa));
          float plankTone = mh31(vec3(plank, front ? 1. : 2., 3.)) - 0.5;
          float grain = mnoise(vec3(along * 3. + plank * 7.1, across * 70., plank)) - 0.5;
          vec2 tie = vec2(fract(along / 0.6 + 0.5) - 0.5, fract(across / (PW * 3.) ) - 0.5) * vec2(0.6, PW * 3.);
          float hole = 1. - smoothstep(0.012, 0.02, length(tie));
          float board = (abs(n.y) < 0.6) ? 1. : 0.;
          float streaks = mnoise(vec3(vMP.x * 26., vMP.y * 1.6, vMP.z * 26.));
          vec3 c = diffuseColor.rgb * (1. + mottle * 0.35);
          c *= 1. + board * (plankTone * 0.14 + grain * 0.1 - seam * 0.32 - hole * 0.55);
          c *= mix(0.62, 1.05, smoothstep(-2.3, 1.9, sc.y));   // canopy light from above, damp and shaded below
          c *= 1. - 0.18 * smoothstep(0.55, 0.9, streaks) * smoothstep(0.4, -1.6, vMP.y); // grime washed down
          c *= 1. - 0.3 * w.y;                                    // dark streaks under the sills
          // water runs off the moss and leaves long dark-green streaks below it
          float above = max(smoothstep(-0.1, 0.15, mossRaw(vMP + vec3(0., 0.22, 0.), n)), smoothstep(-0.1, 0.15, mossRaw(vMP + vec3(0., 0.5, 0.), n)) * 0.6);
          float runs = smoothstep(0.35, 0.85, mnoise(vec3(vMP.x * 34., vMP.y * 1.2, vMP.z * 34.)));
          c = mix(c, c * vec3(0.55, 0.6, 0.45), above * runs * (1. - stain) * step(0.5, abs(n.z) + step(n.y, 0.5) * 0.6));
          // rust bleeding from the rebar: a halo at the exit point and drips running down the face
          float nearestBar = 10.;
          for (int i = 0; i < RUST_N; i++) {
            vec3 d = vMP - uRust[i];
            nearestBar = min(nearestBar,length(d));
            float below = -d.y;
            float h = length(d.xz);
            float wdt = 0.014 + 0.05 * max(below, 0.);
            float drip = exp(-h * h / (wdt * wdt)) * exp(-max(below, 0.) / 0.4) * smoothstep(-0.04, 0.0, below);
            float halo = exp(-length(d) / 0.04);
            float br = mnoise(vec3(h * 70., d.y * 5., float(i) * 3.1));
            float rust = clamp(halo * 1.3 + drip * (0.35 + 0.8 * br), 0., 1.);
            c = mix(c, c * vec3(0.78, 0.43, 0.22), rust * 0.8);
          }
          float damage = nearestBar + .105*(mnoise(vMP*39.)-.5);
          float spall = 1.-smoothstep(.068,.095,damage);
          float stone = mh31(floor(vMP*110.));
          c *= mix(1.,(.29 + stone*.87)*smoothstep(.017,.056,damage),spall);
          c *= 1.+.45*spall*smoothstep(.058,.088,damage);
          float cracks = splitFace(sc.xy,vec2(1.98,.42),vec2(1.52,.23),.014);
          cracks *= splitFace(sc.xy,vec2(1.52,.23),vec2(1.34,-.41),.009);
          cracks *= splitFace(sc.xy,vec2(1.52,.23),vec2(1.12,.39),.006);
          cracks *= splitFace(sc.xy,vec2(1.23,1.32),vec2(.79,1.52),.013);
          cracks *= splitFace(sc.xy,vec2(.79,1.52),vec2(.59,1.26),.007);
          cracks *= splitFace(sc.xy,vec2(.79,1.52),vec2(.29,1.71),.008);
          cracks *= splitFace(sc.xy,vec2(-1.9,-.85),vec2(-1.47,-.72),.009);
          cracks *= splitFace(sc.xy,vec2(-1.47,-.72),vec2(-1.19,-1.19),.006);
          c *= mix(1.,cracks,smoothstep(.52,.6,abs(vMP.z)));
          c *= 1. - 0.38 * damp;                                   // wet concrete around the moss
          c = mix(c, vec3(0.025, 0.04, 0.008), stain * 0.85);      // green-black stain under the cushions
          diffuseColor.rgb = mix(c, diffuseColor.rgb, uClean);
          roughnessFactor = mix(roughnessFactor * (1. - 0.35 * damp), roughnessFactor, uClean);
        }`);
  };
  mat.customProgramCacheKey = () => 'weathered-concrete';
  mat.needsUpdate = true;
  return mat;
}

/**
 * Moss shells over `geometry` (object space, no morph targets).
 * Returns an InstancedMesh: one instance per shell layer.
 */
export function mossShells(geometry, uniforms, { layers = 28, height = 0.07, freq = 70 } = {}) {
  const geo = geometry.clone();
  geo.morphAttributes = {};
  const layer = new Float32Array(layers);
  for (let i = 0; i < layers; i++) layer[i] = (i + 0.5) / layers;
  geo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(layer, 1));

  const u = { ...uniforms, uMossH: { value: height }, uFreq: { value: freq }, uGrow: { value: 1 } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLayer; uniform float uMossH; uniform float uGrow;\nvarying vec3 vMP; varying vec3 vMN; varying float vLayer;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMP = position; vMN = normal; vLayer = aLayer;
        transformed += normal * (0.003 + aLayer * uMossH * uGrow);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMP; varying vec3 vMN; varying float vLayer;\nuniform float uFreq; uniform float uGrow; uniform mat3 normalMatrix;\n${MOSS_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 mn = normalize(vMN);
        vec2 mw = mWindows(vMP, mn);
        float cover = smoothstep(0.0, 0.42, mossRaw(vMP, mn)) * (1. - mw.x);
        // lumpy cushions: a strong low-frequency swell, finer bumps, then individual strands
        float swell = mfbm(vMP * 5.5 + 3.);
        // cushion normal from the swell gradient along the surface (finite differences)
        vec3 ta = normalize(abs(mn.y) < 0.9 ? cross(mn, vec3(0., 1., 0.)) : cross(mn, vec3(1., 0., 0.)));
        vec3 tb = cross(mn, ta);
        float e = 0.025;
        float sa = mfbm((vMP + ta * e) * 5.5 + 3.), sb = mfbm((vMP + tb * e) * 5.5 + 3.);
        vec3 cushionN = normalize(mn - (ta * (sa - swell) + tb * (sb - swell)) / e * 0.09 * cover);
        float clump = 0.25 + 1.1 * swell * swell + 0.25 * mnoise(vMP * 26.);
        // strands lean in patches, more towards their tips
        vec3 lean = (vec3(mnoise(vMP * 9. + 1.), mnoise(vMP * 9. + 7.), mnoise(vMP * 9. + 13.)) - 0.5);
        lean -= dot(lean, mn) * mn;
        vec3 q = (vMP + lean * vLayer * vLayer * 0.09) * uFreq;
        vec3 cell = floor(q);
        float rnd = mh31(cell + 0.37);
        vec3 fr = fract(q) - 0.5 - (vec3(mh31(cell + 5.1), mh31(cell + 6.3), mh31(cell + 7.9)) - 0.5) * 0.45;
        fr -= dot(fr, mn) * mn;
        float hgt = min(cover * clump * (0.7 + 0.3 * rnd), 1.);
        if (vLayer > hgt || hgt < 0.05) discard;
        float t = vLayer / hgt;                       // 0 at the root, 1 at the tip of this strand
        float fray = mh31(floor(q * 3.) + 0.7);            // tiny leaves: the crown breaks up into specks
        if (vLayer > 0.15 && length(fr) > 0.78 * (1. - t * 0.55) * (t > 0.6 ? 0.6 + 0.7 * fray : 1.)) discard;
        // colour: near-black roots, olive body, lime tips catching the light; yellower and darker patches
        float hue = mnoise(vMP * 3.5 + 9.);
        vec3 tip = mix(vec3(0.16, 0.34, 0.012), vec3(0.42, 0.58, 0.05), hue * hue);
        vec3 mid = vec3(0.04, 0.10, 0.006);
        vec3 root = vec3(0.004, 0.008, 0.002);
        // brightness follows the absolute height: crowns of the cushions are lime, hollows dark
        vec3 mc = mix(root, mid, smoothstep(0.0, 0.3, vLayer));
        mc = mix(mc, tip, smoothstep(0.2, 0.9, vLayer) * smoothstep(0.5, 1.0, t));
        mc *= 0.7 + 0.6 * rnd;
        float dead = smoothstep(0.62, 0.8, mnoise(vMP * 2.2 + 21.));
        mc = mix(mc, mc.ggg * vec3(1.15, 0.9, 0.35), dead * 0.6);
        diffuseColor.rgb = mc;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // strands lean randomly: perturb the shading normal per strand
        normal = normalize(normalMatrix * cushionN + (vec3(mh31(cell + 1.3), mh31(cell + 2.1), mh31(cell + 3.7)) - 0.5) * 0.8 * vLayer);`);
  };
  mat.customProgramCacheKey = () => 'moss-shells';
  const im = new THREE.InstancedMesh(geo, mat, layers);
  for (let i = 0; i < layers; i++) im.setMatrixAt(i, new THREE.Matrix4());
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.userData.uniforms = u;
  return im;
}
