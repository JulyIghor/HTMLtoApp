import { makeMusic } from "./music.js";

const SCALE = [523.25, 587.33, 659.25, 784, 880, 1046.5];
const MAX_VOICES = 24;
const COST = { horn: 4, catch: 2, rescue: 8, bump: 4, finish: 10, tap: 1, start: 6 };
const LEVEL = 0.55;

export class Sounds {
  constructor() {
    this.enabled = true;
    this.awake = false;
    this.voices = new Set();
    this.offset = 0;
  }

  // Call directly from the gesture, before awaiting anything on iOS.
  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try {
      if (!this.ctx || this.ctx.state === "closed") {
        const ctx = this.ctx = new Context();
        this.song = null;
        this.voices.clear();
        this.bus = ctx.createGain();
        this.bus.gain.value = this.enabled ? LEVEL : 0;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;
        this.bus.connect(limiter);
        limiter.connect(ctx.destination);
        this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        this.awake = false;
      }
      const ctx = this.ctx;
      if (this.awake && ctx.state === "running") return;
      ctx.resume().catch(() => {});
      if (!this.awake) {
        const prime = ctx.createBufferSource();
        prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        prime.connect(this.bus);
        this.voices.add(prime);
        prime.onended = () => this.voices.delete(prime);
        prime.start();
      }
      this.awake = true;
    } catch {
      this.awake = false;
    }
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (!this.bus) return;
    const now = this.ctx.currentTime;
    const gain = this.bus.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(this.enabled ? LEVEL : 0, now, 0.004);
    if (!this.enabled) {
      this.music(false);
      for (const voice of this.voices) voice.stop(now + 0.02);
    }
  }

  music(active) {
    const ctx = this.ctx;
    if (!ctx || ctx.state === "closed") return;
    if (active && this.awake && this.enabled) {
      if (this.song) return;
      this.track ??= makeMusic(ctx);
      const source = ctx.createBufferSource();
      const fade = ctx.createGain();
      source.buffer = this.track;
      source.loop = true;
      source.connect(fade);
      fade.connect(this.bus);
      source.onended = () => fade.disconnect();
      const start = ctx.currentTime;
      fade.gain.setValueAtTime(0, start);
      fade.gain.linearRampToValueAtTime(1, start + .35);
      source.start(start, this.offset);
      this.song = { source, fade, start };
    } else if (this.song) {
      const { source, fade, start } = this.song;
      const now = ctx.currentTime;
      this.offset = (this.offset + now - start) % this.track.duration;
      fade.gain.cancelScheduledValues(now);
      fade.gain.setValueAtTime(Math.min(1, (now - start) / .35), now);
      fade.gain.linearRampToValueAtTime(0, now + .06);
      source.stop(now + .06);
      this.song = null;
    }
  }

  suspend() {
    if (!this.ctx || !this.awake) return;
    this.music(false);
    this.awake = false;
    for (const voice of this.voices) voice.stop();
    this.voices.clear();
    this.ctx.suspend().catch(() => {});
  }

  play(key, count = 1) {
    const ctx = this.ctx;
    if (!this.enabled || !this.awake || ctx.state === "closed") return;
    // Admit whole cues and leave room for the final flourish in a crowd.
    const limit = key === "finish" ? MAX_VOICES : MAX_VOICES - COST.finish;
    if (!COST[key] || this.voices.size + COST[key] > limit) return;
    const now = ctx.currentTime;

    // Pitch is [initial Hz, seconds, Hz, ...]. Noise sweeps a band of air.
    const voice = (type, delay, length, volume, attack, pitch) => {
      const start = now + delay;
      const noise = type === "noise";
      const source = noise ? ctx.createBufferSource() : ctx.createOscillator();
      const env = ctx.createGain();
      let output = source;
      if (noise) {
        source.buffer = this.noise;
        output = ctx.createBiquadFilter();
        output.type = "bandpass";
        output.Q.value = 0.85;
        source.connect(output);
      } else {
        source.type = type;
        if (type === "sawtooth") {
          // A resonant rubber reed softens the buzz and shapes the vowel.
          output = ctx.createBiquadFilter();
          output.Q.value = 6;
          output.frequency.setValueAtTime(950, start);
          output.frequency.linearRampToValueAtTime(1760, start + 0.04);
          output.frequency.exponentialRampToValueAtTime(780, start + length);
          source.connect(output);
        }
      }
      const freq = noise ? output.frequency : source.frequency;
      freq.setValueAtTime(pitch[0], start);
      for (let i = 1; i < pitch.length; i += 2) {
        freq.exponentialRampToValueAtTime(pitch[i + 1], start + pitch[i]);
      }
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(volume, start + attack);
      env.gain.linearRampToValueAtTime(volume * 0.68, start + length * 0.42);
      env.gain.exponentialRampToValueAtTime(0.0001, start + length);
      output.connect(env);
      env.connect(this.bus);
      this.voices.add(source);
      source.onended = () => {
        this.voices.delete(source);
        env.disconnect();
      };
      if (noise) source.start(start, Math.random() * 0.1);
      else source.start(start);
      source.stop(start + length);
    };

    const bell = (delay, hz, length) => {
      voice("sine", delay, length, 0.15, 0.009, [hz]);
      voice("sine", delay, length * 0.55, 0.035, 0.005, [hz * 2.01]);
    };
    switch (key) {
      case "horn":
        for (const [at, hz, len] of [[0, 545, 0.19], [0.185, 476, 0.29]]) {
          voice("noise", at, 0.085, 0.065, 0.009, [1900, 0.08, 880]);
          voice("sawtooth", at, len, 0.17, 0.024,
            [hz * 0.57, 0.035, hz, 0.066, hz * 0.93, 0.087, hz, len * 0.86, hz * 0.52]);
        }
        break;
      case "catch": {
        const hz = SCALE[Math.max(0, Math.floor(count) - 1) % SCALE.length] || SCALE[0];
        voice("sine", 0, 0.115, 0.21, 0.006, [205, 0.065, hz, 0.11, hz * 1.1]);
        voice("triangle", 0.065, 0.15, 0.09, 0.012, [hz, 0.04, hz * 1.5, 0.14, hz * 1.26]);
        break;
      }
      case "rescue":
        [392, 523.25, 659.25, 784].forEach((hz, i) => bell(i * 0.09, hz, i === 3 ? 0.52 : 0.29));
        break;
      case "bump":
        voice("noise", 0, 0.33, 0.28, 0.012, [520, 0.049, 2700, 0.31, 640]);
        voice("sine", 0, 0.16, 0.22, 0.008, [230, 0.12, 88]);
        voice("sine", 0.068, 0.09, 0.105, 0.006, [370, 0.08, 710]);
        voice("sine", 0.15, 0.11, 0.075, 0.007, [570, 0.09, 1120]);
        break;
      case "finish":
        [523.25, 659.25, 784, 1174.66, 1046.5].forEach((hz, i) =>
          bell([0, 0.1, 0.2, 0.34, 0.52][i], hz, i === 4 ? 1.08 : 0.63));
        break;
      case "tap":
        voice("sine", 0, 0.072, 0.115, 0.004, [830, 0.06, 530]);
        break;
      case "start":
        for (const [at, hz, len] of [[0, 392, 0.18], [0.17, 523.25, 0.43]]) {
          voice("noise", at, 0.15, 0.062, 0.015, [1600, 0.13, 2700]);
          voice("triangle", at, len, 0.17, 0.035, [hz * 0.78, 0.045, hz, len, hz * 0.94]);
          voice("sine", at, len, 0.075, 0.04, [hz * 1.45, 0.04, hz * 1.51, len, hz * 1.42]);
        }
        break;
    }
  }
}
