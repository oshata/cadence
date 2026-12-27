import { pianoEngine } from './pianoEngine';

export type GroovePresetId =
  | 'off'
  | 'vaporwave'
  | 'synthwave'
  | 'jrpg-chime'
  | 'jazz-brush'
  | 'click';

export interface GroovePresetDef {
  id: GroovePresetId;
  label: string;
  feel: string;
  stepsPerBar: number;
  description: string;
}

export const GROOVE_PRESETS: readonly GroovePresetDef[] = [
  {
    id: 'off',
    label: 'Off',
    feel: '—',
    stepsPerBar: 16,
    description: 'No backing groove.',
  },
  {
    id: 'vaporwave',
    label: 'Lo-Fi Vaporwave',
    feel: '4/4 chill',
    stepsPerBar: 16,
    description: 'Warm nostalgic kick, soft gated snare, and relaxed 8th-note hats.',
  },
  {
    id: 'synthwave',
    label: '80s Synthwave',
    feel: '4/4 drive',
    stepsPerBar: 16,
    description: 'Four-on-the-floor kick, crisp retro clap-snare, and shimmering 16th hats.',
  },
  {
    id: 'jrpg-chime',
    label: 'JRPG 3/4 Chime',
    feel: '3/4 waltz',
    stepsPerBar: 12,
    description: 'Gentle crystal-bell pulse in 3/4 time for fantasy waltzes & ballads.',
  },
  {
    id: 'jazz-brush',
    label: 'Jazz Brush',
    feel: '4/4 swing',
    stepsPerBar: 16,
    description: 'Soft swung ride shimmer and subtle brush accent on beats 2 & 4.',
  },
  {
    id: 'click',
    label: 'Click Only',
    feel: '4/4 metro',
    stepsPerBar: 16,
    description: 'Clean accented studio metronome click.',
  },
];

class GrooveEngine {
  private timerId: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private preset: GroovePresetId = 'off';
  private bpm = 92;
  private step = 0;
  private playing = false;
  private volume = 0.55;
  private onBeatListener: ((beatIdx: number, totalBeats: number) => void) | null = null;

  private ensureNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private triggerKick(ctx: AudioContext, dest: AudioNode, time: number, level = 0.42): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    gain.gain.setValueAtTime(level * this.volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private triggerSnare(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    opts: { level?: number; decay?: number; toneFreq?: number; filterFreq?: number } = {},
  ): void {
    const level = (opts.level ?? 0.26) * this.volume;
    const decay = opts.decay ?? 0.17;
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = opts.filterFreq ?? 1800;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(time);
    noise.stop(time + decay + 0.02);

    if (opts.toneFreq) {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(opts.toneFreq, time);
      osc.frequency.exponentialRampToValueAtTime(opts.toneFreq * 0.55, time + 0.08);
      og.gain.setValueAtTime(level * 0.65, time);
      og.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
      osc.connect(og);
      og.connect(dest);
      osc.start(time);
      osc.stop(time + 0.12);
    }
  }

  private triggerHat(ctx: AudioContext, dest: AudioNode, time: number, level = 0.12, decay = 0.055): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * this.volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    noise.start(time);
    noise.stop(time + decay + 0.02);
  }

  private triggerChime(ctx: AudioContext, dest: AudioNode, time: number, freq: number, level = 0.16): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(level * this.volume, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private playStep(stepIdx: number): void {
    const destInfo = pianoEngine.getMasterOutput();
    if (!destInfo) return;
    const { ctx, destination } = destInfo;
    const now = ctx.currentTime;

    const preset = this.preset;
    const stepsPerBar = preset === 'jrpg-chime' ? 12 : 16;
    const s = stepIdx % stepsPerBar;

    if (s % 4 === 0) {
      this.onBeatListener?.(Math.floor(s / 4), stepsPerBar / 4);
    }

    if (preset === 'click') {
      if (s % 4 === 0) pianoEngine.playMetronomeClick(s === 0);
      return;
    }

    if (preset === 'vaporwave') {
      // Chill boom-bap / lo-fi synth pattern
      if (s === 0 || s === 7 || s === 10) this.triggerKick(ctx, destination, now, 0.44);
      if (s === 4 || s === 12) {
        this.triggerSnare(ctx, destination, now, {
          level: 0.28,
          decay: 0.22,
          toneFreq: 185,
          filterFreq: 1350,
        });
      }
      if (s % 2 === 0) {
        this.triggerHat(ctx, destination, now, s % 4 === 0 ? 0.11 : 0.075, 0.06);
      }
      return;
    }

    if (preset === 'synthwave') {
      // Driving 80s 4-on-the-floor
      if (s % 4 === 0) this.triggerKick(ctx, destination, now, 0.46);
      if (s === 4 || s === 12) {
        this.triggerSnare(ctx, destination, now, {
          level: 0.32,
          decay: 0.19,
          toneFreq: 220,
          filterFreq: 2100,
        });
      }
      this.triggerHat(ctx, destination, now, s % 2 === 0 ? 0.1 : 0.055, s % 4 === 2 ? 0.085 : 0.045);
      return;
    }

    if (preset === 'jrpg-chime') {
      // 3/4 gentle music-box / crystal percussion
      if (s === 0) {
        this.triggerKick(ctx, destination, now, 0.24);
        this.triggerChime(ctx, destination, now, 523.25, 0.15); // C5
      } else if (s === 4) {
        this.triggerChime(ctx, destination, now, 783.99, 0.11); // G5
      } else if (s === 8) {
        this.triggerChime(ctx, destination, now, 659.25, 0.11); // E5
      } else if (s % 2 === 0) {
        this.triggerHat(ctx, destination, now, 0.045, 0.04);
      }
      return;
    }

    if (preset === 'jazz-brush') {
      // Swung ride cymbal & soft brush snare
      if (s === 0 || s === 8) this.triggerKick(ctx, destination, now, 0.22);
      if (s === 4 || s === 12) {
        this.triggerSnare(ctx, destination, now, {
          level: 0.18,
          decay: 0.14,
          filterFreq: 3200,
        });
      }
      if (s === 0 || s === 4 || s === 7 || s === 8 || s === 12 || s === 15) {
        this.triggerHat(ctx, destination, now, s % 4 === 0 ? 0.13 : 0.09, 0.09);
      }
    }
  }

  public setBpm(bpm: number): void {
    this.bpm = Math.max(50, Math.min(180, Math.round(bpm)));
  }

  public setPreset(preset: GroovePresetId): void {
    this.preset = preset;
    if (preset === 'off' && this.playing) {
      this.stop();
    }
  }

  public setOnBeat(cb: ((beatIdx: number, totalBeats: number) => void) | null): void {
    this.onBeatListener = cb;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public start(preset?: GroovePresetId, bpm?: number): void {
    if (preset !== undefined) this.preset = preset;
    if (bpm !== undefined) this.setBpm(bpm);
    if (this.preset === 'off') {
      this.stop();
      return;
    }
    this.stop();
    this.playing = true;
    this.step = 0;

    const tick = () => {
      if (!this.playing || this.preset === 'off') return;
      this.playStep(this.step);
      this.step += 1;
      const stepMs = 60000 / this.bpm / 4; // 16th-note grid
      this.timerId = window.setTimeout(tick, stepMs);
    };
    tick();
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.step = 0;
  }
}

export const grooveEngine = new GrooveEngine();
