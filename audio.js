/**
 * Procedural Web Audio synthesizer for tactile dice & tabletop sounds.
 * Works completely offline with zero external audio files.
 */
(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
    }

    /** Short wooden/acrylic dice rattle when launching */
    playShake(diceCount = 3) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const hits = Math.min(6, 2 + diceCount);
      for (let i = 0; i < hits; i++) {
        const delay = i * 0.038 + Math.random() * 0.018;
        this._playClack(ctx, ctx.currentTime + delay, 0.22 + Math.random() * 0.14, 900 + Math.random() * 550);
      }
    }

    /** Impact sound when a die hits the felt tabletop */
    playBounce(intensity = 0.7) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const vol = Math.max(0.06, Math.min(0.55, intensity * 0.45));
      const freq = 520 + Math.random() * 340;
      this._playClack(ctx, ctx.currentTime, vol, freq);
    }

    /** Subtle crisp pop when dice settle with action */
    playSettle(hasAction) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hasAction ? 523.25 : 659.25, now);
      osc.frequency.exponentialRampToValueAtTime(hasAction ? 659.25 : 880, now + 0.11);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    /** Celebratory chord arpeggio when a player wins the center pot */
    playWinFanfare() {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const notes = [523.25, 659.25, 783.99, 1046.5];
      const now = ctx.currentTime;
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.095;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.58);
      });
    }

    _playClack(ctx, time, volume, centerFreq) {
      // Filtered noise burst + short resonant wood knock
      const bufferSize = Math.floor(ctx.sampleRate * 0.045);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(centerFreq, time);
      filter.Q.setValueAtTime(2.6, time);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(time);

      // Add a low felt thud body
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(160 + Math.random() * 40, time);
      thud.frequency.exponentialRampToValueAtTime(65, time + 0.04);

      thudGain.gain.setValueAtTime(volume * 0.45, time);
      thudGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(time);
      thud.stop(time + 0.05);
    }
  }

  window.LRCSound = new SoundEngine();
})();
