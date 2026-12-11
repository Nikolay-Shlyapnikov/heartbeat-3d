// Image-based lighting generated from simple gradient skies (no HDR files to download).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gradient, tex } from './textures.js';

export function roomEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return t;
}

/** stops: [[0, top colour], ..., [1, ground colour]]; sun: [dir vec3, colour, intensity]. */
export function skyEnv(renderer, stops, sun = null) {
  const scene = new THREE.Scene();
  const t = tex(gradient(stops, 256), { aniso: 1 });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }));
  scene.add(sky);
  if (sun) {
    const [dir, color, k] = sun;
    const m = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }));
    m.position.copy(new THREE.Vector3(...dir).normalize().multiplyScalar(40));
    scene.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  return env;
}
