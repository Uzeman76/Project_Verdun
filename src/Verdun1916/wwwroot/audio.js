// ============================================================================
// VERDUN 1916 — Moteur Audio Procédural (Web Audio API, zéro dépendance externe)
// ============================================================================

class VerdunAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.enabled = true;
    this.volume = 0.65;
    this.currentMood = null;
    this.ambientNodes = [];
    this.loopTimers = [];
    this.noiseBuffer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? this.volume : 0;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.45;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.85;
    this.sfxGain.connect(this.masterGain);

    // Pre-generate 3 seconds of brown/pinkish noise for wind, rain, explosions
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 3.2;
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute() {
    this.enabled = !this.enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
    return this.enabled;
  }

  clearMood() {
    this.loopTimers.forEach((id) => clearInterval(id));
    this.loopTimers = [];
    const now = this.ctx ? this.ctx.currentTime : 0;
    this.ambientNodes.forEach((n) => {
      try {
        if (n.gain && n.gain.setTargetAtTime) {
          n.gain.setTargetAtTime(0.0001, now, 0.4);
        }
        if (n.stop) n.stop(now + 0.6);
      } catch (_) {}
    });
    this.ambientNodes = [];
  }

  setMood(mood) {
    if (!this.ctx) return;
    if (this.currentMood === mood && this.ambientNodes.length > 0) return;
    this.clearMood();
    this.currentMood = mood;

    // Wind / Room rumble layer
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = mood === "combat" ? 360 : mood === "mystery" ? 280 : 190;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.001;
    windGain.gain.setTargetAtTime(mood === "combat" ? 0.24 : 0.14, this.ctx.currentTime, 0.8);

    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.musicGain);
    noise.start();
    this.ambientNodes.push(noise, windGain);

    // Melancholic cello-like chords or tense drone
    const chordsByMood = {
      emotional: [
        [146.83, 220.0, 349.23], // Dm
        [116.54, 174.61, 293.66], // Bb
        [98.0, 146.83, 220.0], // Gm
        [110.0, 164.81, 277.18] // A
      ],
      romance: [
        [174.61, 261.63, 329.63], // Fmaj7
        [146.83, 220.0, 329.63],  // Dm9
        [130.81, 196.0, 293.66],  // Csus2
        [116.54, 174.61, 261.63]  // Bbmaj7
      ],
      tense: [
        [73.42, 146.83, 220.0],
        [69.3, 138.59, 207.65],
        [65.41, 130.81, 196.0]
      ],
      mystery: [
        [82.41, 123.47, 246.94],
        [77.78, 116.54, 233.08]
      ],
      combat: [
        [73.42, 110.0, 146.83],
        [77.78, 116.54, 155.56]
      ]
    };

    const chords = chordsByMood[mood] || chordsByMood.tense;
    let step = 0;

    const playPad = () => {
      if (!this.ctx || !this.enabled) return;
      const chord = chords[step % chords.length];
      step++;
      const now = this.ctx.currentTime;
      chord.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const padFilter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = (mood === "emotional" || mood === "romance") ? "triangle" : "sawtooth";
        osc.frequency.value = freq;

        padFilter.type = "lowpass";
        padFilter.frequency.value = mood === "romance" ? 740 : mood === "emotional" ? 620 : 340;

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(mood === "combat" ? 0.055 : 0.045, now + 1.4);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 5.6);

        osc.connect(padFilter);
        padFilter.connect(g);
        g.connect(this.musicGain);

        osc.start(now);
        osc.stop(now + 5.8);
      });

      // Distant artillery thud in tense/combat moods
      if (mood === "combat" || (mood === "tense" && Math.random() < 0.6)) {
        setTimeout(() => this.playSfx("rumble"), 1200 + Math.random() * 1800);
      }
    };

    playPad();
    const timer = setInterval(playPad, 5400);
    this.loopTimers.push(timer);
  }

  playSfx(type) {
    if (!this.ctx || !this.enabled) return;
    if (this.ctx.state === "suspended") this.ctx.resume();
    const now = this.ctx.currentTime;

    if (type === "choice_hover") {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (type === "choice_click") {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (type === "heart") {
      // Warm ascending harp-like interval for romance moments
      [329.63, 440.0, 523.25].forEach((freq, idx) => {
        const start = now + idx * 0.14;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.11, start + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, start + 1.4);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(start);
        osc.stop(start + 1.45);
      });
      return;
    }

    if (type === "memory") {
      // Iconic Telltale two-note resonant chime ("... s'en souviendra")
      [349.23, 277.18].forEach((freq, idx) => {
        const start = now + idx * 0.22;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.14, start + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, start + 1.3);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(start);
        osc.stop(start + 1.35);
      });
      return;
    }

    if (type === "tick") {
      // Heartbeat pulse for timed choices
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(72, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    if (type === "gunshot") {
      // Sharp Lebel rifle crack + low punch
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.18);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.26);

      const punch = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      punch.type = "triangle";
      punch.frequency.setValueAtTime(160, now);
      punch.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      pg.gain.setValueAtTime(0.32, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      punch.connect(pg);
      pg.connect(this.sfxGain);
      punch.start(now);
      punch.stop(now + 0.13);
      return;
    }

    if (type === "hit_target") {
      // Metallic helmet ping / impact
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (type === "reload") {
      // Two-step bolt action clack
      [0, 0.16].forEach((offset, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(i === 0 ? 520 : 680, now + offset);
        osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.05);
        g.gain.setValueAtTime(0.09, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.07);
      });
      return;
    }

    if (type === "empty_click") {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(840, now);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.04);
      return;
    }

    if (type === "enemy_shot") {
      // Sharp incoming bullet whiz + heavy thud
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    if (type === "rumble" || type === "explosion" || type === "whistle_explosion") {
      let delay = 0;
      if (type === "whistle_explosion") {
        // Trench assault brass whistle!
        const w1 = this.ctx.createOscillator();
        const w2 = this.ctx.createOscillator();
        const wg = this.ctx.createGain();
        w1.type = "sine";
        w2.type = "sine";
        w1.frequency.setValueAtTime(2780, now);
        w2.frequency.setValueAtTime(2835, now); // Pea-whistle trill beat!
        wg.gain.setValueAtTime(0.001, now);
        wg.gain.linearRampToValueAtTime(0.16, now + 0.05);
        wg.gain.setValueAtTime(0.15, now + 0.75);
        wg.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        w1.connect(wg);
        w2.connect(wg);
        wg.connect(this.sfxGain);
        w1.start(now);
        w2.start(now);
        w1.stop(now + 0.98);
        w2.stop(now + 0.98);
        delay = 0.75;
      }

      const start = now + delay;
      const isBig = type !== "rumble";
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(isBig ? 520 : 140, start);
      filter.frequency.exponentialRampToValueAtTime(55, start + (isBig ? 2.1 : 1.5));

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(isBig ? 0.55 : 0.16, start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, start + (isBig ? 2.3 : 1.7));

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(start);
      src.stop(start + 2.4);
    }
  }
}

window.verdunAudio = new VerdunAudioEngine();
