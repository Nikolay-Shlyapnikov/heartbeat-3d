// Reflective ocean surface (three.js Water addon + its MIT normal map).
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

export function makeOcean(assets, { size = 600, sun = [0.4, 0.6, 0.5], sunColor = 0xffffff, color = 0x0d3350, distortion = 3.2, rt = 512 } = {}) {
  const water = new Water(new THREE.PlaneGeometry(size, size), {
    textureWidth: rt,
    textureHeight: rt,
    waterNormals: assets.waterNormals,
    sunDirection: new THREE.Vector3(...sun).normalize(),
    sunColor,
    waterColor: color,
    distortionScale: distortion,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 2.5;
  return water;
}
