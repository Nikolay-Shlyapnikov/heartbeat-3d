// HUD call-outs: a dot anchored to a 3D point, a leader line and a label whose text "decrypts"
// from random glyphs. Acts call set(key, …) every frame while a call-out is visible.
import * as THREE from 'three';

const GLYPHS = '▮▯░▒▓/\\|<>[]{}#%&*+=0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export class Callouts {
  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'callouts';
    document.body.appendChild(this.root);
    this.items = new Map();
    this.v = new THREE.Vector3();
    this.seen = new Set();
  }

  /** Projects a world point with the act camera; returns null when it is behind the camera. */
  project(p, cam, w, h) {
    this.v.copy(p).project(cam);
    if (this.v.z > 1) return null;
    return { x: (this.v.x * 0.5 + 0.5) * w, y: (-this.v.y * 0.5 + 0.5) * h };
  }

  /** opts: { x, y, title, sub, side = 1, dx = 90, dy = -60, alpha = 1 } (screen px). */
  set(key, o) {
    this.seen.add(key);
    let it = this.items.get(key);
    if (!it) {
      const el = document.createElement('div');
      el.className = 'callout';
      el.innerHTML = '<i class="dot"></i><svg class="lead"><polyline /></svg><div class="lbl"><b></b><span></span></div>';
      this.root.appendChild(el);
      it = { el, t0: performance.now(), title: '', sub: '' };
      this.items.set(key, it);
    }
    const side = o.side ?? 1, dx = (o.dx ?? 110) * side, dy = o.dy ?? -80;
    it.el.style.transform = `translate(${o.x}px, ${o.y}px)`;
    it.el.style.opacity = o.alpha ?? 1;
    it.el.classList.toggle('left', side < 0);
    const lx = dx, ly = dy, ex = dx + 190 * side;
    const svg = it.el.querySelector('svg');
    const minX = Math.min(0, lx, ex), minY = Math.min(0, ly);
    svg.setAttribute('style', `left:${minX}px; top:${minY}px; width:${Math.abs(ex - minX) + 2}px; height:${Math.abs(minY) + 2}px`);
    svg.querySelector('polyline').setAttribute('points', `${-minX},${-minY} ${lx - minX},${ly - minY} ${ex - minX},${ly - minY}`);
    const lbl = it.el.querySelector('.lbl');
    lbl.style.transform = `translate(${side > 0 ? lx + 4 : ex}px, ${ly - 42}px)`;
    lbl.style.width = '190px';
    // decrypt animation
    const k = Math.min(1, (performance.now() - it.t0) / 700);
    const scramble = (s) => s.split('').map((ch, i) => (ch === ' ' || i / s.length < k ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
    lbl.querySelector('b').textContent = k < 1 ? scramble(o.title ?? '') : o.title ?? '';
    lbl.querySelector('span').textContent = k < 1 ? scramble(o.sub ?? '') : o.sub ?? '';
  }

  /** Call once per frame after all acts updated: removes call-outs nobody set this frame. */
  sweep() {
    for (const [key, it] of this.items) {
      if (!this.seen.has(key)) {
        it.el.remove();
        this.items.delete(key);
      }
    }
    this.seen.clear();
  }
}
