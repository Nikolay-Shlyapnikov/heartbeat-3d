// The spinning sphere returns; now every panel can be clicked to replay that image.
// If nobody touches the mouse for three beats, the sphere turns into the globe.
import * as THREE from 'three';
import { Act, addSun } from '../core/act.js';
import { concrete, tex } from '../core/textures.js';
import { ease, seg } from '../core/util.js';
import { GallerySphere } from './gallery.js';

export class HubAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Выберите образ', beats: Infinity, transition: 'zoom', thumbBeat: 2 });
    const s = this.scene;
    s.background = new THREE.Color(0.2, 0.19, 0.18);
    s.environment = ctx.envRoom;
    s.environmentIntensity = 0.3;
    addSun(s, { pos: [6, 10, 9], size: 6, intensity: 2.0, hemi: [0xffffff, 0x8a7a66, 0.8] });
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.88, 64, 32),
      new THREE.MeshStandardMaterial({ map: tex(concrete(1024), { repeat: [2, 1] }), roughness: 0.9, color: 0x777777 }),
    );
    this.holder = new THREE.Group();
    this.holder.add(core);
    this.holder.scale.setScalar(1.16);
    s.add(this.holder);
    this.cam.fov = 35;
    this.cam.position.set(0, 0.2, 10);
    this.cam.lookAt(0, 0, 0);
    this.ray = new THREE.Raycaster();
    this.idle = 0;
    this.spin = 0;
  }

  setThumbs(thumbs) {
    this.gallery = new GallerySphere(thumbs, 2.02);
    this.holder.add(this.gallery.group);
  }

  start() {
    this.idle = 0;
    this.ctx.hint(this.ctx.thumb ? '' : 'Нажмите на любой образ, чтобы посмотреть его снова');
  }

  end() {
    this.ctx.hint('');
    this.ctx.canvas.style.cursor = '';
    this.gallery.hovered = null;
  }

  onBeat(i) {
    if (i === 0) return;
    this.idle++;
    if (this.idle >= 4) this.wantNext = true;
  }

  onPointer(type, ndc) {
    this.idle = 0;
    if (!this.gallery) return;
    this.ray.setFromCamera(ndc, this.cam);
    const hit = this.gallery.pick(this.ray);
    this.ctx.canvas.style.cursor = hit ? 'pointer' : '';
    if (type === 'click' && hit) this.ctx.replay(hit.userData.act);
  }

  update(dt, bt) {
    this.spin += dt * (this.gallery?.hovered ? 0.08 : 0.35);
    const reveal = ease.outCubic(seg(bt, 0, 0.8));
    this.gallery?.set(this.spin, 0, reveal);
    this.holder.rotation.x = Math.sin(bt * 0.4) * 0.08;
  }
}
