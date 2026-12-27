import { midiToFreq } from '../music/theory';
import { startDx7LiveVoice, type LiveDx7VoiceHandle } from './dx7PreviewSynth';
import { STARTER_DX7_PATCHES, type Dx7Voice } from './dx7Sysex';
import {
  DEFAULT_FX_SETTINGS,
  warmthToCutoffHz,
  type FxSettings,
} from './fxPresets';
import { pianoSampler, type SamplerProgress } from './pianoSampler';
import { PracticeAudioRecorder, type RecordedTake } from './wavRecorder';

export type PianoPreset = 'grand' | 'sampled' | 'electric' | 'felt' | 'dx7';

export interface MidiOutputSink {
  noteOn(midi: number, velocity: number): void;
  noteOff(midi: number): void;
  allNotesOff(): void;
}

export interface NoteTriggerOptions {
  fromExternalMidi?: boolean;
}

interface ActiveVoice {
  midi: number;
  outputGain: GainNode;
  oscillators: OscillatorNode[];
  bufferSource?: AudioBufferSourceNode;
  noiseSource?: AudioBufferSourceNode;
  dx7Handle?: LiveDx7VoiceHandle;
  releaseTimer?: number;
  released: boolean;
}

class PianoEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private chorusGain: GainNode | null = null;
  private echoGain: GainNode | null = null;
  private fxSettings: FxSettings = { ...DEFAULT_FX_SETTINGS };
  private noiseBuffer: AudioBuffer | null = null;

  private activeVoices = new Map<number, ActiveVoice[]>();
  private sustainedMidis = new Set<number>();
  private sustainDown = false;
  private volume = 0.72;
  private muted = false;
  private preset: PianoPreset = 'grand';
  private activeDx7Voice: Dx7Voice = STARTER_DX7_PATCHES[9] ?? STARTER_DX7_PATCHES[0];
  private synthEnabled = true;
  private midiOutputSink: MidiOutputSink | null = null;
  private sequenceToken = 0;
  private scheduledTimers = new Set<number>();
  private recorder = new PracticeAudioRecorder();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(this.ctx, 1.65, 2.5);

      // Vaporwave FX chain: Lo-Fi Warmth LP filter + Stereo Chorus + Tape Echo
      this.warmthFilter = this.ctx.createBiquadFilter();
      this.warmthFilter.type = 'lowpass';
      this.warmthFilter.frequency.value = warmthToCutoffHz(this.fxSettings.warmth);
      this.warmthFilter.Q.value = 0.7;

      const chorusDelay = this.ctx.createDelay(0.1);
      chorusDelay.delayTime.value = 0.016;
      const chorusLfo = this.ctx.createOscillator();
      const chorusDepth = this.ctx.createGain();
      chorusLfo.frequency.value = 0.65;
      chorusDepth.gain.value = 0.0038;
      chorusLfo.connect(chorusDepth);
      chorusDepth.connect(chorusDelay.delayTime);
      chorusLfo.start();
      this.chorusGain = this.ctx.createGain();
      this.chorusGain.gain.value = 0;

      const echoDelay = this.ctx.createDelay(1.0);
      echoDelay.delayTime.value = 0.34;
      const echoTone = this.ctx.createBiquadFilter();
      echoTone.type = 'lowpass';
      echoTone.frequency.value = 2600;
      const echoFeedback = this.ctx.createGain();
      echoFeedback.gain.value = 0.32;
      this.echoGain = this.ctx.createGain();
      this.echoGain.gain.value = 0;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.analyser = this.ctx.createAnalyser ? this.ctx.createAnalyser() : null;
      if (this.analyser) {
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.8;
      }

      this.compressor.connect(this.warmthFilter);
      this.warmthFilter.connect(this.dryGain);
      this.warmthFilter.connect(this.reverbNode);
      this.reverbNode.connect(this.wetGain);

      this.warmthFilter.connect(chorusDelay);
      chorusDelay.connect(this.chorusGain);
      this.chorusGain.connect(this.masterGain);

      this.warmthFilter.connect(echoDelay);
      echoDelay.connect(echoTone);
      echoTone.connect(echoFeedback);
      echoFeedback.connect(echoDelay);
      echoTone.connect(this.echoGain);
      this.echoGain.connect(this.masterGain);

      this.dryGain.connect(this.masterGain);
      this.wetGain.connect(this.masterGain);
      if (this.analyser) {
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }

      this.noiseBuffer = this.createHammerNoiseBuffer(this.ctx);
      this.applyPresetMix();
      this.applyFxNodes();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private applyFxNodes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const { chorus, delay, reverb, warmth } = this.fxSettings;
    if (this.warmthFilter) {
      this.warmthFilter.frequency.setTargetAtTime(warmthToCutoffHz(warmth), now, 0.03);
    }
    if (this.chorusGain) {
      this.chorusGain.gain.setTargetAtTime(chorus * 0.48, now, 0.03);
    }
    if (this.echoGain) {
      this.echoGain.gain.setTargetAtTime(delay * 0.44, now, 0.03);
    }
    if (this.wetGain && this.dryGain) {
      const wet = 0.08 + reverb * 0.72;
      const dry = Math.max(0.55, 0.92 - reverb * 0.25);
      this.wetGain.gain.setTargetAtTime(wet, now, 0.03);
      this.dryGain.gain.setTargetAtTime(dry, now, 0.03);
    }
  }

  public setFxSettings(next: FxSettings): void {
    this.fxSettings = {
      presetId: next.presetId,
      chorus: Math.max(0, Math.min(1, next.chorus)),
      delay: Math.max(0, Math.min(1, next.delay)),
      reverb: Math.max(0, Math.min(1, next.reverb)),
      warmth: Math.max(0, Math.min(1, next.warmth)),
    };
    this.applyFxNodes();
  }

  public getFxSettings(): FxSettings {
    return { ...this.fxSettings };
  }

  private applyPresetMix(): void {
    if (this.fxSettings.presetId !== 'studio') {
      this.applyFxNodes();
      return;
    }
    if (!this.dryGain || !this.wetGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.preset === 'felt') {
      this.dryGain.gain.setTargetAtTime(0.76, now, 0.03);
      this.wetGain.gain.setTargetAtTime(0.36, now, 0.03);
    } else if (this.preset === 'sampled') {
      this.dryGain.gain.setTargetAtTime(0.88, now, 0.03);
      this.wetGain.gain.setTargetAtTime(0.2, now, 0.03);
    } else if (this.preset === 'electric') {
      this.dryGain.gain.setTargetAtTime(0.84, now, 0.03);
      this.wetGain.gain.setTargetAtTime(0.24, now, 0.03);
    } else {
      this.dryGain.gain.setTargetAtTime(0.85, now, 0.03);
      this.wetGain.gain.setTargetAtTime(0.22, now, 0.03);
    }
  }

  private createImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Gentle early damping to simulate warm wood studio hall
        channelData[i] = (Math.random() * 2 - 1) * env * 0.6;
      }
    }
    return impulse;
  }

  private createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.04);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public setPreset(preset: PianoPreset): void {
    this.preset = preset;
    this.applyPresetMix();
    if (preset === 'sampled' && this.ctx) {
      void pianoSampler.load(this.ctx);
    }
  }

  public setActiveDx7Voice(voice: Dx7Voice): void {
    this.activeDx7Voice = voice;
  }

  public getActiveDx7Voice(): Dx7Voice {
    return this.activeDx7Voice;
  }

  public preloadSampled(): void {
    const ctx = this.ensureContext();
    if (ctx) {
      void pianoSampler.load(ctx);
    }
  }

  public getSamplerProgress(): SamplerProgress {
    return pianoSampler.getProgress();
  }

  public subscribeSampler(listener: (p: SamplerProgress) => void): () => void {
    return pianoSampler.subscribe(listener);
  }

  public startRecording(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    this.recorder.start(ctx, this.masterGain);
    return true;
  }

  public stopRecording(): RecordedTake | null {
    return this.recorder.stop(this.masterGain);
  }

  public isRecording(): boolean {
    return this.recorder.isRecording();
  }

  public getMasterOutput(): { ctx: AudioContext; destination: GainNode } | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;
    return { ctx, destination: this.masterGain };
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public setSynthEnabled(enabled: boolean): void {
    this.synthEnabled = enabled;
    if (!enabled) {
      for (const midi of Array.from(this.activeVoices.keys())) {
        this.stopVoiceNow(midi, 0.06);
      }
    }
  }

  public setMidiOutputSink(sink: MidiOutputSink | null): void {
    this.midiOutputSink = sink;
  }

  public playMetronomeClick(accent: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1120 : 780, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 640 : 480, now + 0.032);
    g.gain.setValueAtTime(accent ? 0.34 : 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public setSustain(down: boolean): void {
    this.sustainDown = down;
    if (!down) {
      const toRelease = Array.from(this.sustainedMidis);
      this.sustainedMidis.clear();
      for (const midi of toRelease) {
        this.stopVoiceNow(midi);
      }
    }
  }

  public noteOn(midi: number, velocity = 0.78, opts?: NoteTriggerOptions): void {
    const vel = Math.max(0.08, Math.min(1, velocity));

    // Forward to hardware MIDI Out only for non-MIDI-originated triggers (prevents FM-1 feedback loops)
    if (!opts?.fromExternalMidi && this.midiOutputSink) {
      this.midiOutputSink.noteOn(midi, vel);
    }

    if (!this.synthEnabled) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    this.sustainedMidis.delete(midi);
    // Keep voice count crisp if retriggering same key rapidly
    this.stopVoiceNow(midi, 0.035);

    const now = ctx.currentTime;

    if (this.preset === 'dx7') {
      const dummyGain = ctx.createGain();
      const dx7Handle = startDx7LiveVoice(ctx, this.compressor, this.activeDx7Voice, midi, vel);
      const voice: ActiveVoice = {
        midi,
        outputGain: dummyGain,
        oscillators: [],
        dx7Handle,
        released: false,
      };
      const existing = this.activeVoices.get(midi) ?? [];
      existing.push(voice);
      this.activeVoices.set(midi, existing);
      return;
    }

    if (this.preset === 'sampled') {
      const progress = pianoSampler.getProgress();
      if (progress.status === 'idle' || progress.status === 'fallback') {
        void pianoSampler.load(ctx);
      }
      const sample = pianoSampler.getSampleForMidi(midi);
      if (sample) {
        const outputGain = ctx.createGain();
        const peakGain = 0.92 * Math.pow(vel, 1.3);
        const tailSec = Math.max(
          0.4,
          Math.min(8, sample.buffer.duration / sample.playbackRate),
        );
        outputGain.gain.setValueAtTime(0.0001, now);
        outputGain.gain.linearRampToValueAtTime(peakGain, now + 0.004);

        const bufferSource = ctx.createBufferSource();
        bufferSource.buffer = sample.buffer;
        bufferSource.playbackRate.value = sample.playbackRate;
        bufferSource.connect(outputGain);

        const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (panner) {
          const normalized = (midi - 60) / 36;
          panner.pan.value = Math.max(-0.35, Math.min(0.35, normalized * 0.35));
          outputGain.connect(panner);
          panner.connect(this.compressor);
        } else {
          outputGain.connect(this.compressor);
        }

        bufferSource.start(now);

        const voice: ActiveVoice = {
          midi,
          outputGain,
          oscillators: [],
          bufferSource,
          released: false,
        };
        const existing = this.activeVoices.get(midi) ?? [];
        existing.push(voice);
        this.activeVoices.set(midi, existing);

        voice.releaseTimer = window.setTimeout(() => {
          this.cleanupVoice(voice);
        }, (tailSec + 0.2) * 1000);
        return;
      }
      // If samples are still loading or offline, fall through to zero-latency Grand synth
    }

    const freq = midiToFreq(midi);

    const outputGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      const normalized = (midi - 60) / 36;
      panner.pan.value = Math.max(-0.35, Math.min(0.35, normalized * 0.35));
    }

    const pitchFactor = Math.max(0.45, Math.min(1.6, 1 - (midi - 60) * 0.016));
    const decaySec =
      this.preset === 'electric'
        ? 2.8 * pitchFactor
        : this.preset === 'felt'
          ? 2.4 * pitchFactor
          : 3.1 * pitchFactor;

    const peakGain = (this.preset === 'felt' ? 0.32 : 0.28) * vel;
    const attackSec = this.preset === 'felt' ? 0.016 : this.preset === 'electric' ? 0.008 : 0.006;

    outputGain.gain.setValueAtTime(0.0001, now);
    outputGain.gain.linearRampToValueAtTime(peakGain, now + attackSec);
    outputGain.gain.exponentialRampToValueAtTime(peakGain * 0.32, now + Math.min(0.45, decaySec * 0.25));
    outputGain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);

    if (this.preset === 'felt') {
      filter.frequency.setValueAtTime(Math.min(2400, freq * (3.2 + vel * 2.1)), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), now + 0.9);
      filter.Q.value = 0.7;
    } else if (this.preset === 'electric') {
      filter.frequency.setValueAtTime(Math.min(5200, freq * (4.5 + vel * 2.5)), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 2.0), now + 1.2);
      filter.Q.value = 1.1;
    } else {
      filter.frequency.setValueAtTime(Math.min(7200, freq * (5.2 + vel * 4.5)), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(550, freq * 1.8), now + decaySec * 0.55);
      filter.Q.value = 0.6;
    }

    const oscillators: OscillatorNode[] = [];
    let noiseSource: AudioBufferSourceNode | undefined;

    if (this.preset === 'electric') {
      const partials: { ratio: number; type: OscillatorType; gain: number; decayMul: number }[] = [
        { ratio: 1, type: 'sine', gain: 0.9, decayMul: 1 },
        { ratio: 2, type: 'sine', gain: 0.28, decayMul: 0.7 },
        { ratio: 7, type: 'sine', gain: 0.08 * vel, decayMul: 0.14 }, // Bell tine attack
        { ratio: 3, type: 'triangle', gain: 0.09, decayMul: 0.45 },
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.ratio, now);
        g.gain.setValueAtTime(p.gain, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + decaySec * p.decayMul);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + decaySec + 0.15);
        oscillators.push(osc);
      }

      // Gentle tremolo LFO
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.frequency.value = 4.2;
      lfoDepth.gain.value = 0.06 * peakGain;
      lfo.connect(lfoDepth);
      lfoDepth.connect(outputGain.gain);
      lfo.start(now);
      lfo.stop(now + decaySec + 0.15);
      oscillators.push(lfo);
    } else {
      // Acoustic Grand / Felt: slight string inharmonicity B * n^2
      const B = 0.00028;
      const partials =
        this.preset === 'felt'
          ? [
              { n: 1, amp: 1.0, type: 'triangle' as OscillatorType, detune: -1.5 },
              { n: 2, amp: 0.34, type: 'sine' as OscillatorType, detune: 1.5 },
              { n: 3, amp: 0.11, type: 'sine' as OscillatorType, detune: 0 },
              { n: 4, amp: 0.04, type: 'sine' as OscillatorType, detune: 0 },
            ]
          : [
              { n: 1, amp: 0.92, type: 'triangle' as OscillatorType, detune: -2 },
              { n: 1, amp: 0.48, type: 'sine' as OscillatorType, detune: 2 },
              { n: 2, amp: 0.42, type: 'sine' as OscillatorType, detune: 1 },
              { n: 3, amp: 0.2, type: 'sine' as OscillatorType, detune: -1 },
              { n: 4, amp: 0.11, type: 'sine' as OscillatorType, detune: 2 },
              { n: 5, amp: 0.055, type: 'sine' as OscillatorType, detune: 0 },
            ];

      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        const partialFreq = freq * p.n * Math.sqrt(1 + B * p.n * p.n);
        if (partialFreq > ctx.sampleRate * 0.45) continue;
        osc.frequency.setValueAtTime(partialFreq, now);
        osc.detune.setValueAtTime(p.detune, now);
        g.gain.setValueAtTime(p.amp, now);
        if (p.n > 1) {
          g.gain.exponentialRampToValueAtTime(0.0001, now + decaySec / (0.65 + p.n * 0.42));
        }
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + decaySec + 0.15);
        oscillators.push(osc);
      }

      // Subtle hammer attack noise burst
      if (this.noiseBuffer) {
        noiseSource = ctx.createBufferSource();
        noiseSource.buffer = this.noiseBuffer;
        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.value = Math.min(3600, freq * 2.5 + 900);
        noiseFilter.Q.value = 1.4;
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime((this.preset === 'felt' ? 0.045 : 0.095) * vel, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(outputGain);
        noiseSource.start(now);
      }
    }

    filter.connect(outputGain);
    if (panner) {
      outputGain.connect(panner);
      panner.connect(this.compressor);
    } else {
      outputGain.connect(this.compressor);
    }

    const voice: ActiveVoice = {
      midi,
      outputGain,
      oscillators,
      noiseSource,
      released: false,
    };

    const existing = this.activeVoices.get(midi) ?? [];
    existing.push(voice);
    this.activeVoices.set(midi, existing);

    voice.releaseTimer = window.setTimeout(() => {
      this.cleanupVoice(voice);
    }, (decaySec + 0.25) * 1000);
  }

  public noteOff(midi: number, opts?: NoteTriggerOptions): void {
    if (!opts?.fromExternalMidi && this.midiOutputSink) {
      this.midiOutputSink.noteOff(midi);
    }
    if (this.sustainDown) {
      this.sustainedMidis.add(midi);
      return;
    }
    this.stopVoiceNow(midi, 0.22);
  }

  private stopVoiceNow(midi: number, releaseSec = 0.2): void {
    const list = this.activeVoices.get(midi);
    if (!list || !this.ctx) return;
    const now = this.ctx.currentTime;

    for (const voice of list) {
      if (voice.released) continue;
      voice.released = true;
      if (voice.dx7Handle) {
        voice.dx7Handle.stop(releaseSec);
        if (voice.releaseTimer !== undefined) {
          window.clearTimeout(voice.releaseTimer);
        }
        voice.releaseTimer = window.setTimeout(() => {
          this.cleanupVoice(voice);
        }, (releaseSec + 0.12) * 1000);
        continue;
      }
      const g = voice.outputGain.gain;
      // Avoid cancelAndHoldAtTime for cross-browser compatibility
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.linearRampToValueAtTime(0.0001, now + releaseSec);

      for (const osc of voice.oscillators) {
        try {
          osc.stop(now + releaseSec + 0.03);
        } catch {
          // Already stopped
        }
      }
      if (voice.bufferSource) {
        try {
          voice.bufferSource.stop(now + releaseSec + 0.03);
        } catch {
          // Already stopped
        }
      }
      if (voice.releaseTimer !== undefined) {
        window.clearTimeout(voice.releaseTimer);
      }
      voice.releaseTimer = window.setTimeout(() => {
        this.cleanupVoice(voice);
      }, (releaseSec + 0.08) * 1000);
    }
  }

  private cleanupVoice(voice: ActiveVoice): void {
    const list = this.activeVoices.get(voice.midi);
    if (list) {
      const filtered = list.filter((v) => v !== voice);
      if (filtered.length > 0) {
        this.activeVoices.set(voice.midi, filtered);
      } else {
        this.activeVoices.delete(voice.midi);
      }
    }
    try {
      voice.outputGain.disconnect();
    } catch {
      // ignore
    }
  }

  public cancelScheduled(): void {
    this.sequenceToken += 1;
    for (const id of this.scheduledTimers) {
      window.clearTimeout(id);
    }
    this.scheduledTimers.clear();
  }

  public releaseAll(): void {
    this.cancelScheduled();
    this.sustainedMidis.clear();
    this.midiOutputSink?.allNotesOff();
    for (const midi of Array.from(this.activeVoices.keys())) {
      this.stopVoiceNow(midi, 0.09);
    }
  }

  private schedule(fn: () => void, delayMs: number, token: number): void {
    const id = window.setTimeout(() => {
      this.scheduledTimers.delete(id);
      if (token !== this.sequenceToken) return;
      fn();
    }, delayMs);
    this.scheduledTimers.add(id);
  }

  public playChord(
    midis: readonly number[],
    durationMs = 1150,
    staggerMs = 24,
    onVisualChange?: (active: number[]) => void,
  ): void {
    this.cancelScheduled();
    const token = this.sequenceToken;
    const unique = Array.from(new Set(midis)).sort((a, b) => a - b);
    const active: number[] = [];

    unique.forEach((midi, idx) => {
      this.schedule(
        () => {
          this.noteOn(midi, idx === 0 ? 0.82 : 0.72);
          active.push(midi);
          onVisualChange?.([...active]);
        },
        idx * staggerMs,
        token,
      );
    });

    this.schedule(
      () => {
        for (const midi of unique) {
          this.noteOff(midi);
        }
        onVisualChange?.([]);
      },
      durationMs + unique.length * staggerMs,
      token,
    );
  }

  public playArpeggio(
    midis: readonly number[],
    stepMs = 185,
    noteDurationMs = 520,
    onVisualChange?: (active: number[]) => void,
  ): void {
    this.cancelScheduled();
    const token = this.sequenceToken;
    const sorted = Array.from(new Set(midis)).sort((a, b) => a - b);

    sorted.forEach((midi, idx) => {
      this.schedule(
        () => {
          this.noteOn(midi, 0.78);
          onVisualChange?.([midi]);
        },
        idx * stepMs,
        token,
      );

      this.schedule(
        () => {
          this.noteOff(midi);
          if (idx === sorted.length - 1) {
            onVisualChange?.([]);
          }
        },
        idx * stepMs + noteDurationMs,
        token,
      );
    });
  }

  public playScale(
    midis: readonly number[],
    upAndDown: boolean,
    stepMs = 230,
    onVisualChange?: (active: number[]) => void,
  ): void {
    this.cancelScheduled();
    const token = this.sequenceToken;
    const sequence = upAndDown ? [...midis, ...midis.slice(0, -1).reverse()] : [...midis];

    sequence.forEach((midi, idx) => {
      this.schedule(
        () => {
          this.noteOn(midi, 0.75);
          onVisualChange?.([midi]);
        },
        idx * stepMs,
        token,
      );

      this.schedule(
        () => {
          this.noteOff(midi);
          if (idx === sequence.length - 1) {
            onVisualChange?.([]);
          }
        },
        idx * stepMs + stepMs * 0.92,
        token,
      );
    });
  }

  /** Soft celebratory bell arpeggio played when a beginner finishes a step, lesson, or song. */
  public playSuccessChime(): void {
    if (!this.synthEnabled || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = [72, 76, 79, 84]; // C5, E5, G5, C6
    notes.forEach((midi, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }
}

export const pianoEngine = new PianoEngine();
