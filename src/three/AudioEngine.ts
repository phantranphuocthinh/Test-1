import { AircraftState } from '../core/AircraftState';

/**
 * Pure Web Audio API procedural sound synthesizer for the Lycoming IO-360-L2A,
 * starter motor whine, propeller airflow noise, and tactile cockpit switch clicks.
 * Zero external MP3/WAV fetches.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private starterOsc: OscillatorNode | null = null;
  private starterGain: GainNode | null = null;
  private propGain: GainNode | null = null;
  private propFilter: BiquadFilterNode | null = null;
  private initialized = false;

  public ensureInitialized(): void {
    if (this.initialized || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // 4-cylinder exhaust harmonic bank (firing freq = rpm / 60 * 2)
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.value = 24;
    oscMain.connect(engineFilter);
    oscMain.start();

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.value = 12;
    oscSub.connect(engineFilter);
    oscSub.start();

    this.engineOscMain = oscMain;
    this.engineOscSub = oscSub;
    this.engineGain = engineGain;

    // Starter motor whine
    const starterOsc = ctx.createOscillator();
    starterOsc.type = 'sawtooth';
    starterOsc.frequency.value = 185;
    const starterFilter = ctx.createBiquadFilter();
    starterFilter.type = 'bandpass';
    starterFilter.frequency.value = 420;
    const starterGain = ctx.createGain();
    starterGain.gain.value = 0;
    starterOsc.connect(starterFilter);
    starterFilter.connect(starterGain);
    starterGain.connect(masterGain);
    starterOsc.start();
    this.starterOsc = starterOsc;
    this.starterGain = starterGain;

    // Propeller slipstream filtered noise
    const bufSize = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const propFilter = ctx.createBiquadFilter();
    propFilter.type = 'bandpass';
    propFilter.frequency.value = 220;
    propFilter.Q.value = 0.9;
    const propGain = ctx.createGain();
    propGain.gain.value = 0;

    noiseSrc.connect(propFilter);
    propFilter.connect(propGain);
    propGain.connect(masterGain);
    noiseSrc.start();

    this.propFilter = propFilter;
    this.propGain = propGain;
    this.initialized = true;
  }

  public update(state: AircraftState): void {
    const enabled = state.settings.audioEnabled;
    if (!enabled) {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return;
    }

    this.ensureInitialized();
    if (!this.ctx || !this.masterGain || !this.engineOscMain || !this.engineOscSub || !this.engineGain || !this.starterGain || !this.propGain || !this.propFilter) {
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const vol = state.settings.audioVolume * 0.42;
    this.masterGain.gain.setTargetAtTime(vol, now, 0.05);

    const rpm = state.engine.rpm;
    // 4-cylinder 4-stroke firing frequency = (RPM / 60) * 2
    const firingHz = Math.max(8, (rpm / 60) * 2);
    this.engineOscMain.frequency.setTargetAtTime(firingHz, now, 0.04);
    this.engineOscSub.frequency.setTargetAtTime(firingHz * 0.5, now, 0.04);

    const engLevel = state.engine.combustionActive
      ? 0.22 + (rpm / 2600) * 0.42
      : rpm > 30
        ? 0.08 * (rpm / 500)
        : 0;
    this.engineGain.gain.setTargetAtTime(engLevel, now, 0.06);

    const cranking = state.engine.operatingState === 'CRANKING' || state.controls.starterEngaged;
    this.starterGain.gain.setTargetAtTime(cranking ? 0.14 : 0, now, 0.04);

    const propLevel = Math.min(0.32, (rpm / 2500) * 0.28 + (state.weather.effectiveWindKts / 40) * 0.08);
    this.propFilter.frequency.setTargetAtTime(140 + (rpm / 2500) * 480, now, 0.08);
    this.propGain.gain.setTargetAtTime(propLevel, now, 0.08);
  }

  public playSwitchClick(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
