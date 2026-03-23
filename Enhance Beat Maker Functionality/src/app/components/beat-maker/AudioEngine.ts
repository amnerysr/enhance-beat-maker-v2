// Web Audio API Drum Synthesizer — noise buffers are pre-allocated to avoid per-hit allocations during playback.
export class DrumSynth {
  private ctx: AudioContext;
  private masterGain: GainNode;
  /** Reusable white-noise buffers (length matches typical envelope durations). */
  private readonly noiseTiny: AudioBuffer;
  private readonly noiseShort: AudioBuffer;
  private readonly noiseMed: AudioBuffer;
  private readonly noiseLong: AudioBuffer;

  constructor(ctx: AudioContext, masterGain: GainNode) {
    this.ctx = ctx;
    this.masterGain = masterGain;
    const sr = ctx.sampleRate;
    this.noiseTiny = DrumSynth.makeNoiseBuffer(ctx, Math.floor(sr * 0.04));
    this.noiseShort = DrumSynth.makeNoiseBuffer(ctx, Math.floor(sr * 0.05));
    this.noiseMed = DrumSynth.makeNoiseBuffer(ctx, Math.floor(sr * 0.2));
    this.noiseLong = DrumSynth.makeNoiseBuffer(ctx, Math.floor(sr * 0.4));
  }

  private static makeNoiseBuffer(ctx: AudioContext, length: number): AudioBuffer {
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  kick(time: number, velocity = 1) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.frequency.setValueAtTime(160, time);
    osc.frequency.exponentialRampToValueAtTime(0.001, time + 0.5);
    gain.gain.setValueAtTime(velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
    osc.start(time);
    osc.stop(time + 0.5);
  }

  snare(time: number, velocity = 1) {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.frequency.value = 180;
    osc.connect(oscGain);
    oscGain.gain.setValueAtTime(velocity * 0.6, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    oscGain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.15);

    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseMed;
    const noiseGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1000;
    source.connect(filter);
    filter.connect(noiseGain);
    noiseGain.gain.setValueAtTime(velocity * 0.8, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
    noiseGain.connect(this.masterGain);
    source.start(time);
    source.stop(time + 0.2);
  }

  closedHiHat(time: number, velocity = 1) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseShort;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const gain = this.ctx.createGain();
    source.connect(filter);
    filter.connect(gain);
    gain.gain.setValueAtTime(velocity * 0.6, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    gain.connect(this.masterGain);
    source.start(time);
    source.stop(time + 0.05);
  }

  openHiHat(time: number, velocity = 1) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseLong;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 6000;
    const gain = this.ctx.createGain();
    source.connect(filter);
    filter.connect(gain);
    gain.gain.setValueAtTime(velocity * 0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
    gain.connect(this.masterGain);
    source.start(time);
    source.stop(time + 0.4);
  }

  clap(time: number, velocity = 1) {
    for (let i = 0; i < 3; i++) {
      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseTiny;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1200;
      filter.Q.value = 0.5;
      const gain = this.ctx.createGain();
      const offset = i * 0.012;
      source.connect(filter);
      filter.connect(gain);
      gain.gain.setValueAtTime(velocity * 0.7, time + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, time + offset + 0.08);
      gain.connect(this.masterGain);
      source.start(time + offset);
      source.stop(time + offset + 0.1);
    }
  }

  tomHigh(time: number, velocity = 1) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.frequency.setValueAtTime(300, time);
    osc.frequency.exponentialRampToValueAtTime(100, time + 0.3);
    gain.gain.setValueAtTime(velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  tomLow(time: number, velocity = 1) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.frequency.setValueAtTime(180, time);
    osc.frequency.exponentialRampToValueAtTime(60, time + 0.4);
    gain.gain.setValueAtTime(velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
    osc.start(time);
    osc.stop(time + 0.4);
  }

  cowbell(time: number, velocity = 1) {
    const freqs = [562, 845];
    freqs.forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 800;
      osc.connect(filter);
      filter.connect(gain);
      gain.gain.setValueAtTime(velocity * 0.4, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.4);
    });
  }
}

export type TrackId = 'kick' | 'snare' | 'closedHH' | 'openHH' | 'clap' | 'tomHigh' | 'tomLow' | 'cowbell';

export interface Track {
  id: TrackId;
  label: string;
  color: string;
  steps: boolean[];
  muted: boolean;
  volume: number; // 0..1
}

export const DEFAULT_TRACKS: Track[] = [
  { id: 'kick',    label: 'Kick',     color: '#8200db', steps: Array(16).fill(false), muted: false, volume: 0.8 },
  { id: 'snare',   label: 'Snare',    color: '#a855f7', steps: Array(16).fill(false), muted: false, volume: 0.8 },
  { id: 'closedHH',label: 'Hi-Hat ●', color: '#6366f1', steps: Array(16).fill(false), muted: false, volume: 0.7 },
  { id: 'openHH', label: 'Hi-Hat ○',  color: '#0ea5e9', steps: Array(16).fill(false), muted: false, volume: 0.6 },
  { id: 'clap',   label: 'Clap',      color: '#ec4899', steps: Array(16).fill(false), muted: false, volume: 0.7 },
  { id: 'tomHigh',label: 'Tom Hi',    color: '#f97316', steps: Array(16).fill(false), muted: false, volume: 0.8 },
  { id: 'tomLow', label: 'Tom Lo',    color: '#eab308', steps: Array(16).fill(false), muted: false, volume: 0.8 },
  { id: 'cowbell',label: 'Cowbell',   color: '#22c55e', steps: Array(16).fill(false), muted: false, volume: 0.5 },
];

export const PRESET_BEATS: { name: string; tracks: Record<TrackId, boolean[]> }[] = [
  {
    name: 'Classic Rock',
    tracks: {
      kick:     [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false],
      snare:    [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      closedHH: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
      openHH:   [false, false, false, false, false, false, false, true, false, false, false, false, false, false, false, true],
      clap:     [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      tomHigh:  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      tomLow:   [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      cowbell:  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
    },
  },
  {
    name: 'Trap Beat',
    tracks: {
      kick:     [true, false, false, false, false, false, true, false, false, true, false, false, false, false, false, false],
      snare:    [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      closedHH: [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true],
      openHH:   [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      clap:     [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      tomHigh:  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      tomLow:   [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      cowbell:  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
    },
  },
  {
    name: 'Boom Bap',
    tracks: {
      kick:     [true, false, false, false, false, false, false, false, false, false, true, false, false, false, false, false],
      snare:    [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      closedHH: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
      openHH:   [false, false, false, false, false, false, false, true, false, false, false, false, false, false, false, false],
      clap:     [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      tomHigh:  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      tomLow:   [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
      cowbell:  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
    },
  },
];
