// DOM layer on top of the WebGL canvas: HUD with an ECG trace and the "раз-два-три" counter,
// the fake guiding cursor, the master-plan parameter panel and the footer cards.

const $ = (sel, root = document) => root.querySelector(sel);

export class Hud {
  constructor(director, ctx) {
    this.el = $('#hud');
    this.label = $('.act-label', this.el);
    this.count = [...this.el.querySelectorAll('.count span')];
    this.ecg = $('#ecg');
    this.e2d = this.ecg.getContext('2d');
    this.trace = new Float32Array(160);
    this.hintEl = $('#hint');
    this.progress = $('.progress', this.el);
    this.ctx = ctx;
    this.director = director;
    const acts = director.acts;
    acts.forEach((a, i) => {
      const b = document.createElement('button');
      b.title = a.label;
      b.addEventListener('click', () => director.jump(i));
      this.progress.appendChild(b);
    });
    this.dots = [...this.progress.children];
    director.on(({ act, global }) => {
      this.label.textContent = act.label;
      const k = (global - 1) % 4;
      this.count.forEach((s, i) => s.classList.toggle('on', i === k));
      const idx = acts.indexOf(act);
      this.dots.forEach((d, i) => d.classList.toggle('on', i === idx));
    });
    $('#sound').addEventListener('click', (e) => {
      const m = !ctx.sound.muted;
      ctx.sound.setMuted(m);
      e.currentTarget.classList.toggle('off', m);
      e.currentTarget.textContent = m ? 'звук выкл' : 'звук вкл';
    });
  }

  hint(text) {
    this.hintEl.textContent = text;
    this.hintEl.classList.toggle('on', !!text);
  }

  /** Scrolling ECG: P wave, QRS spike and T wave after every beat. */
  draw() {
    const d = this.director;
    const since = (d.t - d.lastBeatAt) / this.ctx.beatDur;
    const ph = since * 1.0;
    const bump = (c, w, h) => h * Math.exp(-Math.pow((ph - c) / w, 2));
    const v = d.paused ? 0 : bump(0.02, 0.025, -0.15) + bump(0.06, 0.015, 1) + bump(0.1, 0.02, -0.35) + bump(0.32, 0.07, 0.22) + bump(-0.08, 0.04, 0.1);
    this.trace.copyWithin(0, 1);
    this.trace[this.trace.length - 1] = v;
    const c = this.e2d, W = this.ecg.width, H = this.ecg.height;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 2;
    c.beginPath();
    this.trace.forEach((y, i) => {
      const x = (i / (this.trace.length - 1)) * W, yy = H * 0.62 - y * H * 0.5;
      if (i) c.lineTo(x, yy); else c.moveTo(x, yy);
    });
    c.stroke();
    const g = c.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.3, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }
}

export class FakeCursor {
  constructor() {
    this.el = $('#cursor');
  }

  show(on) {
    this.el.classList.toggle('on', on);
  }

  move(x, y) {
    this.el.style.transform = `translate(${x}px, ${y}px)`;
  }

  click() {
    this.el.classList.remove('click');
    void this.el.offsetWidth;
    this.el.classList.add('click');
  }
}

export class Params {
  constructor() {
    this.el = $('#params');
    this.nums = [...this.el.querySelectorAll('[data-to]')];
  }

  show(on) {
    this.el.classList.toggle('on', on);
    if (!on) return;
    const t0 = performance.now();
    const run = () => {
      const k = Math.min(1, (performance.now() - t0) / 1400);
      const e = 1 - Math.pow(1 - k, 3);
      for (const n of this.nums) {
        const to = parseFloat(n.dataset.to), dec = +(n.dataset.dec || 0);
        n.textContent = (to * e).toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      }
      if (k < 1 && this.el.classList.contains('on')) requestAnimationFrame(run);
    };
    run();
  }
}

export class Footer {
  constructor(director) {
    this.el = $('#footer');
    this.cards = [...this.el.querySelectorAll('.card')];
    this.dirInfo = $('.restart', this.el);
    this.director = director;
    this.hovered = false;
    this.focused = false;
    const hold = () => {
      this.director.hold = this.el.classList.contains('on') && (this.hovered || this.focused);
      this.el.classList.toggle('paused', this.director.hold);
    };
    this.el.addEventListener('pointerenter', () => { this.hovered = true; hold(); });
    this.el.addEventListener('pointerleave', () => { this.hovered = false; hold(); });
    this.el.addEventListener('focusin', () => { this.focused = true; hold(); });
    this.el.addEventListener('focusout', () => { this.focused = false; hold(); });
    this.cards.forEach((c, i) => c.addEventListener('click', () => this.card(i)));
    // dial pad: digits are typed into the number line, call button uses a tel: link
    const out = $('.dial-out', this.el);
    this.el.querySelectorAll('.pad button').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (out.textContent.length < 18) out.textContent += b.textContent;
    }));
    $('.dial-clear', this.el).addEventListener('click', (e) => { e.stopPropagation(); out.textContent = ''; });
    const form = $('form', this.el);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.classList.add('sent');
      form.querySelector('.sent-note').textContent = 'Спасибо! Это демо — сообщение никуда не отправлено.';
    });
    this.hold = hold;
  }

  show(on) {
    this.el.classList.toggle('on', on);
    if (on) {
      this.card(0);
      this.countdown(false);
    } else {
      this.hovered = this.focused = false;
      this.hold();
    }
  }

  card(i) {
    this.cards.forEach((c, k) => {
      c.dataset.pos = String(((k - i + 3) % 3) === 2 ? -1 : (k - i + 3) % 3);
    });
  }

  countdown(on) {
    this.dirInfo.classList.toggle('on', on);
  }
}
