// Photographic backplate: a crop of an equirectangular panorama, reprojected per pixel with the real
// camera (like a skybox), so it has correct perspective and reacts to camera moves with parallax.
// The same panorama's HDR lights the scene, so objects sit in it naturally.
import * as THREE from 'three';

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww; // on the far plane
}`;

const frag = /* glsl */ `
uniform sampler2D uPlate;
uniform vec4 uBox;     // crop in panorama pixels: x0, y0, x1, y1
uniform vec2 uPano;    // full panorama size in pixels
uniform mat3 uRot;     // yaw (same as scene.environmentRotation) and a pitch of the plate only
uniform float uBlur, uGain, uSat;
uniform vec2 uZoom;   // >1 pushes the photo away: azimuth (integer, the panorama repeats) and elevation
uniform vec3 uTint;
varying vec3 vDir;
void main() {
  vec3 d = uRot * normalize(vDir);
  // three.js equirect convention (equirectUv)
  float el = clamp(asin(clamp(d.y, -1., 1.)) * uZoom.y, -1.5707, 1.5707);
  vec2 uvP = vec2(fract(atan(d.z, d.x) * 0.15915494 * uZoom.x + 0.5), el * 0.31830989 + 0.5);
  vec2 px = vec2(uvP.x * uPano.x, (1. - uvP.y) * uPano.y);
  vec2 uv = (px - uBox.xy) / (uBox.zw - uBox.xy);
  uv.y = 1. - uv.y;
  // gradients without the jump where atan() wraps around (a full 360-degree plate has a seam there)
  vec2 gx = dFdx(uv), gy = dFdy(uv);
  gx.x -= sign(gx.x) * step(0.5, abs(gx.x));
  gy.x -= sign(gy.x) * step(0.5, abs(gy.x));
  float k = exp2(uBlur);
  vec2 uc = vec2(uv.x, clamp(uv.y, 0.0005, 0.9995));
  if (uBox.z - uBox.x < uPano.x - 1.) uc.x = clamp(uc.x, 0.0005, 0.9995);
  vec3 c = textureGrad(uPlate, uc, gx * k, gy * k).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat) * uTint * uGain;
  gl_FragColor = vec4(c, 1.);
}`;

export function makeBackplate(texture, { box, pano = [8192, 4096], yaw = 0, pitch = 0, blur = 0.6, gain = 1, sat = 1, tint = 0xffffff, zoom = [1, 1] } = {}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uPlate: { value: texture },
      uBox: { value: new THREE.Vector4(...box) },
      uPano: { value: new THREE.Vector2(...pano) },
      uRot: { value: new THREE.Matrix3() },
      uBlur: { value: blur },
      uGain: { value: gain },
      uSat: { value: sat },
      uTint: { value: new THREE.Color(tint) },
      uZoom: { value: new THREE.Vector2(...zoom) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.setView = (y, p) => mat.uniforms.uRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationY(-y).multiply(new THREE.Matrix4().makeRotationX(p)));
  mesh.setView(yaw, pitch);
  return mesh;
}
