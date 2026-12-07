import type { ChoreographyPrimitive } from '../types/simulation';

/**
 * 100% Procedural Web Audio API Synthesizer for MAXTAC // OVERWATCH.
 * Zero external .mp3/.wav files — generates subtle NCPD radio squelch bursts,
 * low-frequency cyberpunk dispatch chimes, and tactical field telemetry SFX.
 */
class TacticalAudioSynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastSquelchAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Subtle NCPD police radio squelch burst + high carrier click on incoming comms.
   */
  playRadioSquelch(muted: boolean): void {
    if (muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSquelchAt < 350) return;
    this.lastSquelchAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    // Bandpass-filtered white noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.Q.setValueAtTime(3.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.09);

    // Crisp radio squelch tail beep
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1680, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.08);
    oscGain.gain.setValueAtTime(0.001, now + 0.04);
    oscGain.gain.linearRampToValueAtTime(0.02, now + 0.05);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now + 0.04);
    osc.stop(now + 0.1);
  }

  /**
   * Deep cyberpunk dual-oscillator dispatch alert chime on crisis escalations.
   */
  playDispatchChime(muted: boolean, urgent = false): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freqs = urgent ? [110, 220, 440] : [130.81, 196.0];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      const start = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, start);
      if (urgent) {
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, start + 0.24);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.055 / (idx + 1), start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.42);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  /**
   * Subtle tactical telemetry SFX synced to Field Engagement Choreography Primitives.
   */
  playTacticalFx(muted: boolean, primitive: ChoreographyPrimitive): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    if (primitive === 'QUICKHACK_BREACH' || primitive === 'CYBERWARE_MELTDOWN') {
      // Digital netrunner frequency sweep chirp
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1880, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.028, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    if (
      primitive === 'FIREFIGHT_EXCHANGE' ||
      primitive === 'HEAVY_BREACH' ||
      primitive === 'ROGUE_ACTION'
    ) {
      // Muffled tactical burst thumps (3 rapid low-pass pulses)
      for (let i = 0; i < 3; i++) {
        const start = now + i * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(145, start);
        osc.frequency.exponentialRampToValueAtTime(42, start + 0.08);

        gain.gain.setValueAtTime(0.06, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.1);
      }
      return;
    }

    // Calm harmonic bio-chime for de-escalation, surrender, or trauma care
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.linearRampToValueAtTime(660, now + 0.2);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }
}

export const tacticalAudio = new TacticalAudioSynth();
