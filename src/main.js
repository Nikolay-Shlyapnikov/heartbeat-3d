import * as THREE from 'three';
import './style.css';
import { Assets } from './core/assets.js';
import { Sound } from './core/audio.js';
import { Compositor } from './core/compositor.js';
import { Director } from './core/director.js';
import { IntroAct } from './acts/intro.js';
import { Portfolio, pictures } from './acts/portfolio.js';
import { Hud } from './ui/ui.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('gl');
const startEl = document.getElementById('start');
const loadingEl = startEl.querySelector('.loading');
const frame = () => new Promise((r) => setTimeout(r, 0)); // lets the loading text repaint

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.NoToneMapping; // tone mapping happens in the compositor

const ctx = {
  renderer,
  canvas,
  beatDur: 60 / THREE.MathUtils.clamp(+params.get('bpm') || 60, 30, 140),
  sound: new Sound(),
  thumb: false,
  width: window.innerWidth,
  height: window.innerHeight,
  get aspect() {
    return this.width / this.height;
  },
};

async function main() {
  const [images] = await Promise.all([
    pictures(),
    new Assets(renderer).load(f => {
      loadingEl.textContent = `Загружаю материалы… ${Math.round(f*100)}%`;
    }).then(assets => { ctx.assets = assets; }),
  ]);
  const intro = new IntroAct(ctx);
  const acts = [intro, new Portfolio(ctx, images)];
  loadingEl.textContent = 'Компилирую шейдеры…';
  await frame();
  const comp = new Compositor(renderer);
  const director = new Director(ctx, acts, comp);
  ctx.director = director;
  if (import.meta.env.DEV) window.__hb = { ctx, director, acts };
  const hud = new Hud(director, ctx);
  ctx.hint = t => hud.hint(t);
  // warm up every program (incl. shadows) so the film doesn't stutter on first appearance
  ctx.thumb = true;
  for (const a of acts) {
    a.start();
    a.update(0, 0.5);
    renderer.compile(a.scene, a.camera);
    a.end();
  }
  ctx.thumb = false;

  const resize = () => {
    ctx.width = window.innerWidth;
    ctx.height = window.innerHeight;
    renderer.setSize(ctx.width, ctx.height);
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    comp.setSize(s.x, s.y);
    for (const a of acts) a.resize(ctx.aspect);
  };
  window.addEventListener('resize', resize);
  resize();

  // input → current act
  const ndc = new THREE.Vector2();
  const pointer = (type, e) => {
    ndc.set((e.clientX / ctx.width) * 2 - 1, -(e.clientY / ctx.height) * 2 + 1);
    director.cur.onPointer(type, ndc);
  };
  canvas.addEventListener('pointermove', (e) => pointer('move', e));
  // normalised mouse position for the camera parallax of the acts (see Act.applyParallax)
  ctx.mouse = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    ctx.mouse.x = (e.clientX / innerWidth) * 2 - 1;
    ctx.mouse.y = (e.clientY / innerHeight) * 2 - 1;
  });
  canvas.addEventListener('click', (e) => pointer('click', e));
  window.addEventListener('keydown', (e) => {
    if (e.target.closest('button') && e.key === ' ') return;
    if (director.cur.key?.(e.key)) return;
    const i = acts.indexOf(director.trans ? director.trans.act : director.cur);
    if (e.key === 'ArrowRight') director.jump((i + 1) % acts.length);
    if (e.key === 'ArrowLeft') director.jump((i - 1 + acts.length) % acts.length);
    if (e.key === ' ') {
      e.preventDefault();
      director.userPause = !director.userPause;
      hud.hint(director.userPause ? 'Пауза' : '');
    }
  });

  const startAt = Number(params.get('act')) === 1 ? 1 : 0;
  let last = performance.now(), elapsed = 0;
  let running = false;
  const loop = (now = performance.now()) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    elapsed += dt;
    if (running) director.update(dt);

    director.render(elapsed);
    hud.draw();
    requestAnimationFrame(loop);
  };

  startEl.classList.add('ready');
  const go = () => {
    ctx.sound.init();
    startEl.inert = true;
    startEl.classList.add('gone');
    director.begin(startAt);
    running = true;
    // debug: ?act=N&beat=B fast-forwards the act to beat B and pauses there
    if (params.has('beat')) {
      const target = THREE.MathUtils.clamp(+params.get("beat") || 0, 0, 16);
      ctx.sound.setMuted(true);
      while (director.curBeat + (director.frac || 0) < target && director.cur === acts[startAt]) director.update(1 / 60);
      director.userPause = true;
    }
  };
  document.getElementById('go').addEventListener('click', go, { once: true });
  director.begin(startAt); // plays silently behind the start screen
  if (params.has('autostart')) go();
  loop();
}

main().catch((err) => {
  console.error(err);
  loadingEl.textContent = 'Не удалось запустить WebGL: ' + err.message;
});
