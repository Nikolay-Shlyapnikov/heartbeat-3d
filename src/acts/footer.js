// Footer: the screen dims, information cards move on their own every three beats; hovering or
// typing pauses the clock. Then the film restarts from the title.
import * as THREE from 'three';
import { Act } from '../core/act.js';
import { rng } from '../core/util.js';

export class FooterAct extends Act {
  constructor(ctx) {
    super(ctx, { label: 'Контакты', beats: 14, transition: 'dissolve', thumbBeat: 2 });
    const s = this.scene;
    s.background = new THREE.Color(0.012, 0.012, 0.016);
    const r = rng(9);
    const N = 1200;
    const p = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) p.set([(r() - 0.5) * 40, (r() - 0.5) * 24, -r() * 30], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc9b48a, size: 0.06, transparent: true, opacity: 0.6 }));
    s.add(this.dust);
    this.cam.position.set(0, 0, 10);
  }

  start() {
    if (!this.ctx.thumb) this.ctx.footer.show(true);
  }

  end() {
    this.ctx.footer.show(false);
  }

  onBeat(i) {
    if (this.ctx.thumb) return;
    if (i === 1) this.ctx.footer.card(0);
    if (i === 4) this.ctx.footer.card(1);
    if (i === 7) this.ctx.footer.card(2);
    if (i === 10) this.ctx.footer.countdown(true);
  }

  update(dt, bt) {
    this.dust.rotation.y = bt * 0.02;
    this.dust.position.y = Math.sin(bt * 0.3) * 0.3;
  }
}
