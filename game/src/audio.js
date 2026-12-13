'use strict';
/* All sound is synthesised with WebAudio — no audio files ship with the game.
   A low harbour drone under everything, soft footsteps, brass chimes for the
   key, a heavy clank for the gate, and a cold shiver when a wisp touches you. */

class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.droneNodes = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startDrone();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  startDrone() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    for (const freq of [55, 82.5, 110.3]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    filter.connect(gain);
    gain.connect(this.master);
    this.droneNodes = { gain, filter };
  }

  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, delay) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 800;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.1;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  footstep(hurrying) { this.noise(0.07, hurrying ? 0.05 : 0.035, hurrying ? 520 : 380); }
  bump() { this.noise(0.09, 0.07, 180); }
  keyChime() { this.tone(1318, 0.35, 'triangle', 0.16); this.tone(1975, 0.5, 'triangle', 0.12, null, 0.09); }
  oilGlug() { this.tone(320, 0.22, 'sine', 0.14, 640); }
  gateClank() {
    this.noise(0.25, 0.2, 240);
    this.tone(98, 0.6, 'square', 0.08, 65);
    this.tone(1244, 0.4, 'triangle', 0.06, null, 0.05);
  }
  wispTouch() { this.tone(880, 0.45, 'sine', 0.16, 220); this.noise(0.3, 0.08, 2400); }
  lockedRattle() { this.noise(0.08, 0.12, 900); this.noise(0.08, 0.12, 700, 0.11); }
  vaultClear() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.15, null, i * 0.13));
  }
  descentComplete() {
    const notes = [392, 523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.15, null, i * 0.16));
  }
}
