/**
 * Subtle generative Web Audio synthesizer for the quasi-realtime block stream.
 * Muted by default; user activates with a single click.
 * Quiet empty blocks emit a soft horological tick; active Doginal blocks emit
 * warm pentatonic harmonic chimes scaled by block density (inscriptions/block).
 */

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

class BlockAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  setEnabled(next) {
    this.enabled = Boolean(next);
    if (this.enabled && typeof window !== 'undefined') {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  playBlock(count, blockHeight) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (count === 0) {
      // Soft horological escapement tick for empty Dogecoin block
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.045);
      gain.gain.setValueAtTime(0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    // Active block: warm marimba/bell chord proportional to inscription burst
    const voices = count >= 80 ? 3 : count >= 15 ? 2 : 1;
    const baseIdx = Math.abs(blockHeight) % (PENTATONIC_HZ.length - voices);

    for (let v = 0; v < voices; v++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const freq = PENTATONIC_HZ[baseIdx + v * 1] * (count >= 150 && v === 2 ? 1.5 : 1);
      osc.type = v === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + v * 0.032);

      const peak = Math.min(0.065, 0.024 + Math.log10(count + 1) * 0.015) / voices;
      gain.gain.setValueAtTime(0.0001, now + v * 0.032);
      gain.gain.linearRampToValueAtTime(peak, now + v * 0.032 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + v * 0.032 + 0.42);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + v * 0.032);
      osc.stop(now + v * 0.032 + 0.45);
    }
  }
}

export const blockAudio = new BlockAudioEngine();
