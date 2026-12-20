"use strict";
/* audio.js — every sound is synthesised with WebAudio: engine drone tied
   to throttle, wind rush tied to speed, chimes, thumps and the stall horn.
   No audio files, no network. Starts on the first user gesture. */

FG.Audio = {
  ctx: null, engineOsc: null, engineGain: null, windGain: null, muted: false,

  ensureEngineAudio: function ensureEngineAudio() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);

    /* Piston engine: two detuned saws through a lowpass, pitch = throttle. */
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = "square";
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 620;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(lp); this.engineOsc2.connect(lp);
    lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();

    /* Wind: looped filtered noise, gain follows airspeed. */
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  },

  updateEngineAndWind: function updateEngineAndWind(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + plane.throttle * 96;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying && !this.muted ? 0.10 + plane.throttle * 0.10 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(
      flying && !this.muted ? Math.max(0, (plane.speedKt - 60)) / 160 * 0.16 : 0, t, 0.15);
  },

  blip: function blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || "sine"; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  },

  ringChime: function ringChime() { this.blip(880, 0.28, "sine", 0.22); this.blip(1318, 0.4, "sine", 0.16); },
  dropWhistle: function dropWhistle() { this.blip(1500, 0.7, "sine", 0.10, 420); },
  thump: function thump() { this.blip(88, 0.35, "sine", 0.5, 44); },
  scrape: function scrape() { this.blip(210, 0.4, "sawtooth", 0.2, 90); },
  stallHorn: function stallHorn() { this.blip(620, 0.22, "square", 0.07); },
  fanfare: function fanfare() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.blip(f, 0.5, "triangle", 0.22), i * 150));
  },
  crashNoise: function crashNoise() { this.blip(140, 0.9, "sawtooth", 0.4, 34); this.thump(); }
};
