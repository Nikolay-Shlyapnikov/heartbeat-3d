import * as THREE from 'three';
import { rng } from '../core/util.js';

// Folded leaves, tapering stems and grass share one draw call and shadow pass.
export function roofGarden(center, radius, inner, bar, depth) {
  const random = rng(198);
  const V = THREE.Vector3;
  const positions = [], colors = [], indices = [];
  function blade(root, delta, width, tint, stem = false) {
    const side = new V(random() - .5, random() - .5, random() - .5)
      .cross(delta).normalize().multiplyScalar(width);
    const mid = root.clone().addScaledVector(delta, .46);
    const tip = root.clone().add(delta);
    const start = positions.length / 3;
    const color = new THREE.Color(tint).multiplyScalar(.55 + random() * .85);
    function point(p, light) {
      positions.push(p.x - center.x, p.y - center.y, p.z - center.z);
      colors.push(color.r * light, color.g * light, color.b * light);
    }
    point(root.clone().addScaledVector(side, stem ? -1 : -.08), .38);
    point(root.clone().addScaledVector(side, stem ? 1 : .08), .38);
    point(mid.clone().sub(side), .86);
    point(mid.clone().add(side), .86);
    mid.y += stem ? 0 : width * .55;
    point(mid, 1.12);
    point(tip, 1.32);
    for (const i of [0,1,4, 0,4,2, 1,3,4, 2,4,5, 4,3,5]) indices.push(start + i);
  }
  const greens = [0x526925, 0x829336, 0x334d19, 0x95a940, 0x486124];
  const green = () => greens[Math.floor(random() * greens.length)];
  function plant(p, size) {
    for (let j = 0; j < 11; j++) {
      const a = random() * Math.PI * 2;
      const d = new V(Math.cos(a) * .55, .4 + random(), Math.sin(a) * .55).multiplyScalar(size);
      blade(p, d, size * .046, 0x65582a, true);
      for (let k = 0; k < 18; k++) {
        const angle = k * 2.4 + a;
        const leaf = new V(Math.cos(angle), random() - .15, Math.sin(angle)).multiplyScalar(size * (.14 + random() * .21));
        blade(p.clone().addScaledVector(d, .26 + k * .042), leaf, size * .092, green());
      }
    }
  }
  const beds = [
    x => Math.sqrt((radius + .055) ** 2 - x*x),
    x => -Math.sqrt((inner - .055) ** 2 - x*x),
    () => bar + .055,
  ];
  for (const [bed, left, right, count] of [[0,-1.45,1.18,62],[1,-.95,.58,30],[2,.18,1.65,26]]) {
    for (let i = 0; i < count; i++) {
      const x = left + random() * (right - left);
      const p = new V(x, beds[bed](x) - .018, random() * depth);
      const size = (.07 + random() ** 2 * .21) * (bed === 0 ? 1 : .68);
      if (i % 3 === 0) plant(p, size);
      for (let j = 0; j < 45; j++) {
        blade(p, new V(random() - .5, .25 + random(), random() - .5).multiplyScalar(size), .006, green());
      }
    }
    // Trailing vines spill over the front lip in uneven clusters.
    for (let i = 0; i < count / 2; i++) {
      const x = left + (right-left) * (.5 + .39 * Math.sin(i * 1.6)) + random() * .09;
      let p = new V(x, beds[bed](x), depth + .045);
      const length = 6 + Math.floor(random() ** 2 * 22);
      for (let k = 0; k < length; k++) {
        const d = new V((random()-.5)*.032, -.026, k < 3 ? .022 : (random()-.5)*.009);
        blade(p,d,.004,0x535423,true);
        p = p.clone().add(d);
        const size = .065 * (1 - .55 * k / length);
        blade(p,new V(k%2 ? .72 : -.72,-random(),random()-.3).multiplyScalar(size),size*.44,green());
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, vertexColors: true, roughness: .8,
  }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
