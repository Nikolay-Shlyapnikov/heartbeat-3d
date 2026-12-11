import * as THREE from 'three';
import './style.css';
import { Assets } from './core/assets.js';
import { Sound } from './core/audio.js';
import { Compositor } from './core/compositor.js';
import { Director } from './core/director.js';
import { roomEnv } from './core/env.js';
import { FooterAct } from './acts/footer.js';
import { GlobeAct } from './acts/globe.js';
import { HubAct } from './acts/hub.js';
import { IntroAct } from './acts/intro.js';
import { CathedralDetailAct, CathedralWideAct } from './acts/cathedral.js';
import { MapAct } from './acts/map.js';
import { PaperAct } from './acts/paper.js';
import { ParametricAct } from './acts/parametric.js';
import { Callouts } from './ui/callouts.js';
import { FakeCursor, Footer, Hud, Params } from './ui/ui.js';

const params = new URLSearchParams(location.search);
// order of the film: 0 title, 1–2 cathedral, 3 parametric, 4 sphere, 5 globe, 6 map, 7 paper, 8 footer
const HUB = 4, MAP = 6;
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
  cursor: new FakeCursor(),
  params: new Params(),
  thumb: false,
  width: window.innerWidth,
  height: window.innerHeight,
  get aspect() {
    return this.width / this.height;
  },
};
ctx.envRoom = roomEnv(renderer);

async function build() {
  ctx.assets = await new Assets(renderer).load((f) => {
    loadingEl.textContent = `Загружаю материалы… ${Math.round(f * 100)}%`;
  });
  const steps = [
    ['Буква G', () => new IntroAct(ctx)],
    ['Собор', () => new CathedralDetailAct(ctx)],
    ['Площадь', () => new CathedralWideAct(ctx)],
    ['Параметрика', () => new ParametricAct(ctx)],
    ['Сфера', () => new HubAct(ctx)],
    ['Глобус', () => new GlobeAct(ctx)],
    ['Карта', () => new MapAct(ctx)],
  ];
  const acts = [];
  for (const [name, make] of steps) {
    loadingEl.textContent = `Собираю сцены… ${name}`;
    await frame();
    const t0 = performance.now();
    acts.push(make());
    console.debug(`[build] ${name}: ${(performance.now() - t0).toFixed(0)} ms`);
  }
  acts.push(new PaperAct(ctx, acts[MAP]));
  acts.push(new FooterAct(ctx));
  return acts;
}

/** Renders each image once into a small texture: these become the panels of the sphere. */
function makeThumbs(acts, list) {
  ctx.thumb = true;
  const thumbs = [];
  for (const i of list) {
    const act = acts[i];
    const rt = new THREE.WebGLRenderTarget(512, 384, { type: THREE.HalfFloatType, samples: 4 });
    act.resize(512 / 384);
    act.start();
    act.update(0, act.thumbBeat);
    renderer.setRenderTarget(rt);
    renderer.render(act.scene, act.camera);
    act.end();
    thumbs.push({ texture: rt.texture, act: i });
  }
  renderer.setRenderTarget(null);
  for (const a of acts) a.resize(ctx.aspect);
  ctx.thumb = false;
  return thumbs;
}

async function main() {
  const acts = await build();
  loadingEl.textContent = 'Компилирую шейдеры…';
  await frame();
  const comp = new Compositor(renderer);
  const director = new Director(ctx, acts, comp);
  ctx.director = director;
  if (import.meta.env.DEV) window.__hb = { ctx, director, acts };
  const hud = new Hud(director, ctx);
  ctx.callouts = new Callouts();
  ctx.hint = (t) => hud.hint(t);
  ctx.footer = new Footer(director);
  ctx.replay = (i) => director.jump(i, { replayEnd: i === 1 ? 2 : i, hub: HUB });


  const tThumb = performance.now();
  const thumbs = makeThumbs(acts, [2, 3, HUB + 1]); // cathedral, parametric, planet
  thumbs[0].act = 1; // the cathedral panel replays the close-up and the wide shot
  acts[0].setThumbs(thumbs);
  acts[HUB].setThumbs(thumbs);
  // warm up every program (incl. shadows) so the film doesn't stutter on first appearance
  ctx.thumb = true;
  for (const a of acts) {
    a.start();
    a.update(0, 0.5);
    renderer.compile(a.scene, a.camera);
    a.end();
  }
  ctx.thumb = false;
  console.debug(`[build] thumbnails + shader warm-up: ${(performance.now() - tThumb).toFixed(0)} ms`);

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
    if (e.target.closest('input, textarea')) return;
    const i = acts.indexOf(director.trans ? director.trans.act : director.cur);
    if (e.key === 'ArrowRight') director.jump((i + 1) % acts.length);
    if (e.key === 'ArrowLeft') director.jump((i - 1 + acts.length) % acts.length);
    if (e.key === ' ') {
      e.preventDefault();
      director.userPause = !director.userPause;
      hud.hint(director.userPause ? 'Пауза' : '');
    }
  });

  const startAt = THREE.MathUtils.clamp(+params.get('act') || 0, 0, acts.length - 1);
  let last = performance.now(), elapsed = 0;
  let running = false;
  const loop = (now = performance.now()) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    elapsed += dt;
    if (running) director.update(dt);
    ctx.callouts.sweep();
    director.render(elapsed);
    hud.draw();
    requestAnimationFrame(loop);
  };

  startEl.classList.add('ready');
  const go = () => {
    ctx.sound.init();
    startEl.classList.add('gone');
    director.begin(startAt);
    running = true;
    // debug: ?act=N&beat=B fast-forwards the act to beat B and pauses there
    if (params.has('beat')) {
      const target = +params.get('beat');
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
