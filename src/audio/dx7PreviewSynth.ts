import { midiToFreq } from '../music/theory';
import { getDx7AlgorithmInfo, readDx7Operator, type Dx7Voice } from './dx7Sysex';
import { pianoEngine } from './pianoEngine';

function dx7RatioFromParams(fc: number, ff: number): number {
  const coarse = fc === 0 ? 0.5 : fc;
  return coarse * (1 + ff / 100);
}

function dx7RateToSeconds(rate: number, minSec: number, maxSec: number): number {
  const norm = Math.max(0, Math.min(99, rate)) / 99;
  return maxSec * Math.pow(minSec / maxSec, norm);
}

/**
 * Plays a single real-time 6-operator Web Audio FM approximation of a DX7 voice
 * so users can audition patches & live slider tweaks without hardware attached.
 */
export function playDx7PreviewNote(
  voice: Dx7Voice,
  midi: number,
  durationMs = 900,
  velocity = 0.8,
): void {
  const out = pianoEngine.getMasterOutput();
  if (!out) return;
  const { ctx, destination } = out;
  const now = ctx.currentTime;
  const durSec = Math.max(0.25, durationMs / 1000);
  const baseFreq = midiToFreq(midi);

  const algInfo = getDx7AlgorithmInfo(voice.algorithm);
  const carrierSet = new Set(algInfo.carriers); // 1..6

  const noteBus = ctx.createGain();
  noteBus.gain.value = (0.34 / Math.max(1, Math.sqrt(algInfo.carriers.length))) * velocity;
  noteBus.connect(destination);

  // Build operators OP6 (idx 0) .. OP1 (idx 5)
  const ops: { opNum: number; osc: OscillatorNode; gain: GainNode; isCarrier: boolean }[] = [];

  for (let idx = 0; idx < 6; idx++) {
    const opNum = 6 - idx;
    const params = readDx7Operator(voice.unpacked155, idx);
    const isCarrier = carrierSet.has(opNum);
    const levelNorm = Math.pow(Math.max(0, Math.min(99, params.ol)) / 99, 2.2);
    if (levelNorm < 0.005) continue;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const ratio = dx7RatioFromParams(params.fc, params.ff);
    const freq = Math.min(ctx.sampleRate * 0.42, baseFreq * ratio);
    osc.frequency.setValueAtTime(freq, now);
    osc.detune.setValueAtTime((params.det - 7) * 2.2, now);

    const envGain = ctx.createGain();
    const atkSec = dx7RateToSeconds(params.r1, 0.004, 0.9);
    const decSec = dx7RateToSeconds(params.r2, 0.08, 2.4);
    const relSec = dx7RateToSeconds(params.r4, 0.08, 1.4);
    const sustainFrac = Math.max(0.08, params.l2 / 99);

    // Modulators scale frequency in Hz; carriers scale amplitude 0..1
    const peakVal = isCarrier
      ? levelNorm
      : levelNorm * baseFreq * (2.6 + voice.feedback * 0.28);

    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(Math.max(0.001, peakVal), now + atkSec);
    envGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0005, peakVal * sustainFrac),
      now + atkSec + decSec,
    );
    envGain.gain.setTargetAtTime(0.0001, now + durSec, Math.max(0.04, relSec * 0.35));

    osc.connect(envGain);
    osc.start(now);
    osc.stop(now + durSec + relSec + 0.25);
    ops.push({ opNum, osc, gain: envGain, isCarrier });
  }

  // Connect carriers to output, and route each modulator to the nearest lower-numbered carrier
  const carrierOps = ops.filter((o) => o.isCarrier);
  for (const op of ops) {
    if (op.isCarrier) {
      op.gain.connect(noteBus);
    } else if (carrierOps.length > 0) {
      // Find closest carrier with opNum < mod.opNum (standard DX7 downward modulation flow)
      const target =
        carrierOps.find((c) => c.opNum < op.opNum) ?? carrierOps[carrierOps.length - 1];
      op.gain.connect(target.osc.frequency);
    }
  }
}

let activeAuditionTimers: number[] = [];

export function stopDx7Audition(): void {
  for (const id of activeAuditionTimers) window.clearTimeout(id);
  activeAuditionTimers = [];
}

/**
 * Auditions a DX7 voice with a lush Vaporwave/JRPG Cmaj9 arpeggio chord swell.
 */
export function auditionDx7Voice(
  voice: Dx7Voice,
  onVisualNotes?: (midis: number[]) => void,
): void {
  stopDx7Audition();
  const isBass = voice.name.includes('BASS') || voice.algorithm === 16;
  const chord = isBass ? [36, 43, 48, 43] : [60, 64, 67, 71, 74];
  const stepMs = isBass ? 240 : 110;
  const durMs = isBass ? 420 : 1100;
  const lit: number[] = [];

  chord.forEach((midi, idx) => {
    const t = window.setTimeout(() => {
      playDx7PreviewNote(voice, midi, durMs, idx === 0 ? 0.85 : 0.72);
      if (isBass) {
        onVisualNotes?.([midi]);
      } else {
        lit.push(midi);
        onVisualNotes?.([...lit]);
      }
    }, idx * stepMs);
    activeAuditionTimers.push(t);
  });

  const endTimer = window.setTimeout(() => {
    onVisualNotes?.([]);
  }, chord.length * stepMs + durMs);
  activeAuditionTimers.push(endTimer);
}
