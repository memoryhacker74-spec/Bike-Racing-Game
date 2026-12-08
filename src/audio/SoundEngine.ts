export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private engineRunning = false;

  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private brakeGain: GainNode | null = null;
  private brakeSource: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private baseToneHz = 64;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.5 : 0, this.ctx.currentTime, 0.04);
    }
    if (!enabled) {
      this.stopEngine();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.5 : 0;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public startEngine(baseToneHz: number): void {
    this.baseToneHz = baseToneHz;
    if (!this.enabled || this.engineRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.001;

    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = baseToneHz;

    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = baseToneHz * 2.01;

    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'sine';
    this.engineSub.frequency.value = baseToneHz * 0.5;

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.45;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.65;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(osc2Gain);
    osc2Gain.connect(this.engineFilter);
    this.engineSub.connect(subGain);
    subGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineSub.start();

    // Brake tire scrub loop
    if (this.noiseBuffer) {
      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 1450;
      brakeFilter.Q.value = 3.2;

      this.brakeGain = ctx.createGain();
      this.brakeGain.gain.value = 0;

      this.brakeSource = ctx.createBufferSource();
      this.brakeSource.buffer = this.noiseBuffer;
      this.brakeSource.loop = true;
      this.brakeSource.connect(brakeFilter);
      brakeFilter.connect(this.brakeGain);
      this.brakeGain.connect(this.masterGain);
      this.brakeSource.start();
    }

    this.engineRunning = true;
  }

  public updateEngine(speedRatio: number, accelerating: boolean, braking: boolean): void {
    if (!this.enabled || !this.engineRunning || !this.ctx) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.2, speedRatio));
    const rpmFactor = 0.85 + clamped * 2.25 + (accelerating ? 0.25 : 0);
    const freq = this.baseToneHz * rpmFactor;

    this.engineOsc1?.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineOsc2?.frequency.setTargetAtTime(freq * 2.02, now, 0.06);
    this.engineSub?.frequency.setTargetAtTime(freq * 0.5, now, 0.06);

    const cutoff = 240 + clamped * 950 + (accelerating ? 420 : 0);
    this.engineFilter?.frequency.setTargetAtTime(cutoff, now, 0.08);

    const vol = 0.14 + clamped * 0.14 + (accelerating ? 0.07 : 0);
    this.engineGain?.gain.setTargetAtTime(vol, now, 0.06);

    if (this.brakeGain) {
      const brakeVol = braking && clamped > 0.12 ? 0.16 * Math.min(1, clamped * 1.4) : 0;
      this.brakeGain.gain.setTargetAtTime(brakeVol, now, 0.04);
    }
  }

  public stopEngine(): void {
    if (!this.engineRunning) return;
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSub?.stop();
      this.brakeSource?.stop();
    } catch {
      // Ignore already stopped oscillators
    }
    this.engineOsc1?.disconnect();
    this.engineOsc2?.disconnect();
    this.engineSub?.disconnect();
    this.brakeSource?.disconnect();
    this.engineGain?.disconnect();
    this.brakeGain?.disconnect();

    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineSub = null;
    this.brakeSource = null;
    this.engineGain = null;
    this.brakeGain = null;
    this.engineRunning = false;
  }

  public playClick(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playCoin(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.setValueAtTime(1318.5, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playCloseOvertake(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    // Doppler whoosh
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.22);
      filter.Q.value = 1.6;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.25);
    }

    // Crisp double chime
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1318.5, now + 0.07);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playCrash(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.stopEngine();
    const now = ctx.currentTime;

    // Low impact thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);

    // Metallic scrape noise burst
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.55);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.62);
    }
  }

  public dispose(): void {
    this.stopEngine();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
