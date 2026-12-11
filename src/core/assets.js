// Preloads the downloaded CC0 assets (Poly Haven) and the animated three.js sample models,
// so acts can build synchronously from ctx.assets.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const BASE = `${import.meta.env.BASE_URL}media/`;

const TEXTURES = ['rusty_metal_02', 'marble_01', 'concrete_wall_008', 'concrete_floor_02', 'leafy_grass'];
const PLATES = ['mossy_forest', 'zwinger_night', 'eilenriede_park'];
const HDRIS = ['mossy_forest', 'zwinger_night', 'eilenriede_park'];
const MODELS = {};

export class Assets {
  constructor(renderer) {
    this.renderer = renderer;
    this.maps = {};
    this.env = {};
    this.bg = {};
    this.gltf = {};
    this.plates = {};
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
  }

  async load(onProgress = () => {}) {
    const tl = new THREE.TextureLoader();
    const hl = new HDRLoader().setDataType(THREE.HalfFloatType);
    const gl = new GLTFLoader();
    const pm = new THREE.PMREMGenerator(this.renderer);
    const jobs = [];
    let done = 0;
    const total = TEXTURES.length * 3 + HDRIS.length + Object.keys(MODELS).length + PLATES.length;
    const tick = (r) => {
      onProgress(++done / total);
      return r;
    };

    for (const id of TEXTURES) {
      this.maps[id] = {};
      for (const k of ['diff', 'nor_gl', 'arm']) {
        jobs.push(
          tl.loadAsync(`${BASE}textures/${id}/${k}.jpg`).then((t) => {
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = Math.min(8, this.maxAniso);
            if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace;
            this.maps[id][k] = t;
            tick();
          }),
        );
      }
    }
    for (const id of HDRIS) {
      jobs.push(
        hl.loadAsync(`${BASE}hdri/${id}.hdr`).then((t) => {
          t.mapping = THREE.EquirectangularReflectionMapping;
          this.bg[id] = t;
          this.env[id] = pm.fromEquirectangular(t).texture;
          tick();
        }),
      );
    }
    for (const id of PLATES) {
      jobs.push(
        tl.loadAsync(`${BASE}plates/${id}.jpg`).then((t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = Math.min(8, this.maxAniso);
          t.minFilter = THREE.LinearMipmapLinearFilter;
          this.plates[id] = t;
          tick();
        }),
      );
    }
    for (const [k, path] of Object.entries(MODELS)) {
      jobs.push(
        gl.loadAsync(BASE + path).then((g) => {
          this.gltf[k] = g;
          tick();
        }),
      );
    }
    jobs.push(
      tl.loadAsync(`${BASE}textures/water/waternormals.jpg`).then((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        this.waterNormals = t;
      }),
    );
    this.earth = {};
    for (const k of ['day', 'night', 'brc']) {
      jobs.push(
        tl.loadAsync(`${BASE}textures/earth/${k}.jpg`).then((t) => {
          if (k !== 'brc') t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = Math.min(16, this.maxAniso);
          this.earth[k] = t;
        }),
      );
    }
    await Promise.all(jobs);
    pm.dispose();
    return this;
  }

  /** Meshes of a loaded glTF as [{ name, geometry, material }] in node-local space (for instancing). */
  parts(key, { alphaTest = 0 } = {}) {
    const out = [];
    this.gltf[key].scene.traverse((o) => {
      if (!o.isMesh) return;
      const material = o.material;
      if (alphaTest) {
        material.transparent = false;
        material.alphaTest = alphaTest;
        material.side = THREE.DoubleSide;
      }
      out.push({ name: o.name, geometry: o.geometry, material });
    });
    return out;
  }

  /** A PBR material from one of the texture sets. repeat: [u, v]. */
  pbr(id, { repeat = [1, 1], color = 0xffffff, normalScale = 1, physical = false, ...rest } = {}) {
    const src = this.maps[id];
    const clone = (t) => {
      const c = t.clone();
      c.repeat.set(repeat[0], repeat[1]);
      c.needsUpdate = true;
      return c;
    };
    const arm = clone(src.arm);
    const M = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    return new M({
      map: clone(src.diff),
      normalMap: clone(src.nor_gl),
      normalScale: new THREE.Vector2(normalScale, normalScale),
      aoMap: arm,
      roughnessMap: arm,
      metalnessMap: arm,
      roughness: 1,
      metalness: 1,
      color,
      ...rest,
    });
  }

  /** Applies an HDRI as lighting (and optionally as a blurred background) to a scene. */
  sky(scene, id, { background = true, blur = 0, intensity = 1, bgIntensity = 1, rotation = 0 } = {}) {
    scene.environment = this.env[id];
    scene.environmentIntensity = intensity;
    scene.environmentRotation.y = rotation;
    if (background) {
      scene.background = blur > 0 ? this.env[id] : this.bg[id];
      scene.backgroundBlurriness = blur;
      scene.backgroundIntensity = bgIntensity;
      scene.backgroundRotation.y = rotation;
    }
  }
}
