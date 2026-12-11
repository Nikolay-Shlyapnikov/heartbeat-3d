// The heart of the site: a beat clock that plays acts in sequence. Every act change happens on
// a beat, and the transition takes exactly one beat ("на четвёртый удар").
import { MODES } from './compositor.js';
import { ease } from './util.js';

export class Director {
  constructor(ctx, acts, compositor) {
    this.ctx = ctx;
    this.acts = acts;
    this.comp = compositor;
    this.t = 0;
    this.hold = false; // footer hover / typing
    this.userPause = false; // space bar
    this.trans = null;
    this.replay = null;
    this.listeners = [];
  }

  get paused() {
    return this.hold || this.userPause;
  }

  index(act) {
    return this.acts.indexOf(act);
  }

  begin(i = 0) {
    if (this.cur) this.cur.end();
    if (this.trans) this.trans.act.end();
    this.trans = null;
    this.replay = null;
    this.cur = this.acts[i];
    this.cur.start();
    this.curBeat = 0;
    this.beatStart = this.t;
    this.nextBeat = this.t + this.ctx.beatDur;
    this.globalBeat = 0;
    this.lastBeatAt = this.t;
    this.fire(0);
    this.cur.onBeat(0);
  }

  on(fn) {
    this.listeners.push(fn);
  }

  fire(beatInAct) {
    this.globalBeat++;
    this.lastBeatAt = this.t;
    this.ctx.sound.heartbeat();
    for (const fn of this.listeners) fn({ act: this.trans ? this.trans.act : this.cur, beat: beatInAct, global: this.globalBeat });
  }

  /** Index of the act that should follow the current one. */
  nextIndex() {
    const i = this.index(this.cur);
    if (this.replay) {
      if (i === this.replay.end) {
        const hub = this.replay.hub;
        this.replay = null;
        return hub;
      }
      return i + 1;
    }
    if (this.cur.nextIndex != null) return this.cur.nextIndex;
    return (i + 1) % this.acts.length;
  }

  startTransition(targetIndex) {
    const act = this.acts[targetIndex];
    this.ctx.sound.whoosh(this.ctx.beatDur * 0.9);
    act.wantNext = false;
    act.start();
    act.onBeat(0);
    this.trans = { act };
  }

  /** Jump to an act right now (keyboard skip / replay). Resets the beat phase. */
  jump(i, { replayEnd = null, hub = null } = {}) {
    if (this.trans) this.finishTransition();
    this.replay = replayEnd != null ? { end: replayEnd, hub } : null;
    this.beatStart = this.t;
    this.nextBeat = this.t + this.ctx.beatDur;
    this.startTransition(i);
    this.fire(0);
  }

  finishTransition() {
    this.cur.end();
    this.cur = this.trans.act;
    this.trans = null;
    this.curBeat = 0;
  }

  tick() {
    this.beatStart = this.nextBeat;
    this.nextBeat += this.ctx.beatDur;
    if (this.trans) this.finishTransition();
    this.curBeat++;
    this.cur.onBeat(this.curBeat);
    this.fire(this.curBeat);
    if (!this.trans && (this.curBeat >= this.cur.beats - 1 || this.cur.wantNext)) {
      this.startTransition(this.nextIndex());
    }
  }

  update(dt) {
    if (this.paused) dt = 0;
    this.t += dt;
    while (this.t >= this.nextBeat) this.tick();
    const frac = (this.t - this.beatStart) / this.ctx.beatDur;
    this.ctx.frame = (this.ctx.frame ?? 0) + 1;
    this.cur.update(dt, this.curBeat + frac);
    this.cur.applyParallax();
    if (this.trans) {
      this.trans.act.update(dt, frac);
      this.trans.act.applyParallax();
    }
    this.frac = frac;
  }

  render(time) {
    const beatPulse = Math.exp(-(this.t - this.lastBeatAt) * 7);
    const p = this.trans ? ease.inOutSine(Math.min(1, this.frac)) : 0;
    const mode = this.trans ? MODES[this.trans.act.transition] ?? 1 : 0;
    // per-act look (bloom strength / threshold / exposure), blended across the transition
    const la = this.cur.look ?? {}, lb = this.trans?.act.look ?? la;
    const L = (k, d) => (la[k] ?? d) + ((lb[k] ?? d) - (la[k] ?? d)) * p;
    const look = { bloom: L('bloom', 0.35), threshold: L('threshold', 1), exposure: L('exposure', 1) };
    this.comp.render(this.cur, this.trans?.act, p, mode, time, beatPulse, look);
  }
}
