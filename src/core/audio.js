// All sound is synthesized with the Web Audio API: heartbeat, ambient drone and effect cues.
// Browsers only allow audio after a user gesture, so init() is called from the start button.

export class Sound {
  constructor() {
    this.ac = null;
    this.muted = false;
  }

  init() {
    if (this.ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ac = new AC();
    const comp = this.ac.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    this.master = this.ac.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(comp).connect(this.ac.destination);
    this.noiseBuf = this.makeNoise();
    this.pad();
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ac) return;
    this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ac.currentTime, 0.1);
  }

  get ok() {
    return this.ac && !this.muted;
  }

  makeNoise() {
    const len = this.ac.sampleRate * 2;
    const b = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  thump(t, f0, f1, peak) {
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + 0.14);
    this.env(g, t, 0.006, peak, 0.22);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.35);
  }

  /** "lub-dub" */
  heartbeat() {
    if (!this.ok) return;
    const t = this.ac.currentTime + 0.01;
    this.thump(t, 72, 38, 0.9);
    this.thump(t + 0.17, 64, 34, 0.55);
  }

  noise(t, dur, { type = 'bandpass', f0 = 400, f1 = 3000, q = 1, peak = 0.3, attack = 0.05 } = {}) {
    const s = this.ac.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ac.createGain();
    this.env(g, t, attack, peak, dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + attack + 0.05);
  }

  whoosh(dur = 0.9) {
    if (!this.ok) return;
    this.noise(this.ac.currentTime, dur, { f0: 250, f1: 2400, q: 0.8, peak: 0.18, attack: dur * 0.5 });
  }

  sparkle(n = 6) {
    if (!this.ok) return;
    const t = this.ac.currentTime;
    for (let i = 0; i < n; i++) {
      const o = this.ac.createOscillator();
      const g = this.ac.createGain();
      o.type = 'sine';
      o.frequency.value = 1800 + Math.random() * 2600;
      const ti = t + i * 0.07 + Math.random() * 0.05;
      this.env(g, ti, 0.005, 0.05, 0.4);
      o.connect(g).connect(this.master);
      o.start(ti);
      o.stop(ti + 0.5);
    }
  }

  /** Soft chord swell for reveals. */
  chime() {
    if (!this.ok) return;
    const t = this.ac.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = this.ac.createOscillator();
      const g = this.ac.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      this.env(g, t + i * 0.04, 0.02, 0.05, 1.6);
      o.connect(g).connect(this.master);
      o.start(t + i * 0.04);
      o.stop(t + 2);
    });
  }

  /** Very quiet evolving drone under everything. */
  pad() {
    const ac = this.ac;
    const out = ac.createGain();
    out.gain.value = 0.035;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const lfo = ac.createOscillator();
    const lfoG = ac.createGain();
    lfo.frequency.value = 0.07;
    lfoG.gain.value = 260;
    lfo.connect(lfoG).connect(lp.frequency);
    lfo.start();
    for (const [f, type] of [[55, 'sawtooth'], [82.41, 'sawtooth'], [110.3, 'triangle'], [164.8, 'sine']]) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      o.connect(lp);
      o.start();
    }
    lp.connect(out).connect(this.master);
  }
}
