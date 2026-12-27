import type { GroovePresetId } from '../audio/grooveEngine';
import { buildScale, type ScaleId } from './scales';
import {
  buildChordVoicing,
  formatMidiSimple,
  normalizePc,
  type ChordQualityId,
  type SpelledNote,
} from './theory';

export interface JamChordStep {
  symbol: string;
  roman: string;
  rootPc: number;
  qualityId: ChordQualityId;
  beats: number;
  tip: string;
}

export interface JamVibeDef {
  id: string;
  name: string;
  genre: string;
  keyLabel: string;
  scaleRootPc: number;
  scaleId: ScaleId;
  scaleLabel: string;
  defaultBpm: number;
  recommendedGroove: GroovePresetId;
  description: string;
  steps: readonly JamChordStep[];
}

export const JAM_VIBES: readonly JamVibeDef[] = [
  {
    id: 'vaporwave-midnight',
    name: 'Vaporwave Midnight',
    genre: 'Vaporwave · D Minor',
    keyLabel: 'D Minor',
    scaleRootPc: 2,
    scaleId: 'natural_minor',
    scaleLabel: 'D Natural Minor',
    defaultBpm: 88,
    recommendedGroove: 'vaporwave',
    description: 'Lush late-night minor 9th groove — lean on the glowing magenta 3rds and 7ths.',
    steps: [
      { symbol: 'Dm9', roman: 'i9', rootPc: 2, qualityId: 'min9', beats: 4, tip: 'Land on F (♭3) or C (♭7) for velvet nostalgia.' },
      { symbol: 'B♭maj7', roman: '♭VImaj7', rootPc: 10, qualityId: 'maj7', beats: 4, tip: 'Float onto A (maj7) or D (3) as the harmony lifts.' },
      { symbol: 'Gm7', roman: 'iv7', rootPc: 7, qualityId: 'min7', beats: 4, tip: 'Echo F (♭7) and B♭ (♭3) for smooth soul phrasing.' },
      { symbol: 'A7', roman: 'V7', rootPc: 9, qualityId: 'dom7', beats: 4, tip: 'Highlight G (♭7) or C♯ (3) to pull cleanly back to D.' },
    ],
  },
  {
    id: 'ff-crystal-dorian',
    name: 'FF Crystal Dorian',
    genre: 'JRPG · E Dorian',
    keyLabel: 'E Dorian',
    scaleRootPc: 4,
    scaleId: 'dorian',
    scaleLabel: 'E Dorian',
    defaultBpm: 94,
    recommendedGroove: 'jrpg-chime',
    description: 'Mystical fantasy town progression featuring the bright Dorian natural 6th (C♯).',
    steps: [
      { symbol: 'Em7', roman: 'i7', rootPc: 4, qualityId: 'min7', beats: 4, tip: 'Start sparse on G (♭3) and D (♭7) like a crystal harp.' },
      { symbol: 'A7', roman: 'IV7', rootPc: 9, qualityId: 'dom7', beats: 4, tip: 'Spot the glowing C♯ (3rd of A7) — that is the Dorian sparkle!' },
      { symbol: 'Cmaj7', roman: '♭VImaj7', rootPc: 0, qualityId: 'maj7', beats: 4, tip: 'Soar up to B (maj7) or E (3) for an airship horizon lift.' },
      { symbol: 'Bm7', roman: 'v7', rootPc: 11, qualityId: 'min7', beats: 4, tip: 'Step gently through A (♭7) and D (♭3) back home to Em7.' },
    ],
  },
  {
    id: 'chrono-waltz',
    name: 'Chrono Time Waltz',
    genre: 'JRPG 3/4 · A Minor',
    keyLabel: 'A Minor',
    scaleRootPc: 9,
    scaleId: 'natural_minor',
    scaleLabel: 'A Natural Minor',
    defaultBpm: 104,
    recommendedGroove: 'jrpg-chime',
    description: 'Bittersweet 3/4 time-travel waltz — try 3-note lyrical motifs across each bar.',
    steps: [
      { symbol: 'Am', roman: 'i', rootPc: 9, qualityId: 'minor', beats: 3, tip: 'Anchor on C (♭3) or E (5) on beat 1.' },
      { symbol: 'Fmaj7', roman: '♭VImaj7', rootPc: 5, qualityId: 'maj7', beats: 3, tip: 'Let E (maj7) ring across the bar for poignant color.' },
      { symbol: 'Dm7', roman: 'iv7', rootPc: 2, qualityId: 'min7', beats: 3, tip: 'Connect F (♭3) → C (♭7) with gentle stepwise motion.' },
      { symbol: 'E7', roman: 'V7', rootPc: 4, qualityId: 'dom7', beats: 3, tip: 'Touch G♯ (3rd) to create classic dramatic tension into Am.' },
    ],
  },
  {
    id: 'city-pop-bounce',
    name: 'Tokyo City Pop',
    genre: 'City Pop · F Major',
    keyLabel: 'F Major',
    scaleRootPc: 5,
    scaleId: 'major',
    scaleLabel: 'F Major',
    defaultBpm: 112,
    recommendedGroove: 'synthwave',
    description: 'Upbeat 80s Japanese City Pop IV–III7–vi–II7 turnaround (Royal Road bounce).',
    steps: [
      { symbol: 'B♭maj7', roman: 'IVmaj7', rootPc: 10, qualityId: 'maj7', beats: 4, tip: 'Bounce off A (maj7) and D (3) with syncopated 8ths.' },
      { symbol: 'A7', roman: 'III7', rootPc: 9, qualityId: 'dom7', beats: 4, tip: 'Hit C♯ (3) for that unmistakable City Pop lift into Dm7.' },
      { symbol: 'Dm7', roman: 'vi7', rootPc: 2, qualityId: 'min7', beats: 4, tip: 'Relax into F (♭3) and C (♭7) on the groove pocket.' },
      { symbol: 'G7', roman: 'II7', rootPc: 7, qualityId: 'dom7', beats: 4, tip: 'Outline B (3) and F (♭7) to launch back to B♭maj7.' },
    ],
  },
  {
    id: 'lofi-two-five',
    name: 'Lo-Fi Neo-Soul ii–V–I',
    genre: 'Lo-Fi Jazz · C Major',
    keyLabel: 'C Major',
    scaleRootPc: 0,
    scaleId: 'major',
    scaleLabel: 'C Major',
    defaultBpm: 82,
    recommendedGroove: 'jazz-brush',
    description: 'Smooth coffee-shop ii9–V7–Imaj9–VI7 loop for practicing voice-led guide tones.',
    steps: [
      { symbol: 'Dm9', roman: 'ii9', rootPc: 2, qualityId: 'min9', beats: 4, tip: 'Guide tones: F (3) & C (7). Try a relaxed descending run.' },
      { symbol: 'G7', roman: 'V7', rootPc: 7, qualityId: 'dom7', beats: 4, tip: 'Notice C drops just one half-step to B (3rd of G7)!' },
      { symbol: 'Cmaj9', roman: 'Imaj9', rootPc: 0, qualityId: 'maj9', beats: 4, tip: 'Resolve F down to E (3rd of Cmaj9) for instant jazz polish.' },
      { symbol: 'A7', roman: 'VI7', rootPc: 9, qualityId: 'dom7', beats: 4, tip: 'Add C♯ (3) and G (♭7) to turn smoothly back to Dm9.' },
    ],
  },
];

export interface ImprovBarGuide {
  vibe: JamVibeDef;
  step: JamChordStep;
  stepIndex: number;
  bassMidi: number;
  rhMidis: number[];
  scalePcs: Set<number>;
  guideTonePcs: Set<number>; // 3rd & 7th pitch classes of active chord
  chordRootPc: number;
  staffNotes: SpelledNote[];
}

export function resolveImprovBarGuide(vibe: JamVibeDef, stepIndex: number): ImprovBarGuide {
  const safeIdx = ((stepIndex % vibe.steps.length) + vibe.steps.length) % vibe.steps.length;
  const step = vibe.steps[safeIdx];
  const scale = buildScale(vibe.scaleRootPc, vibe.scaleId, 4);
  const voicing = buildChordVoicing(step.rootPc, step.qualityId, { baseOctave: 4 });

  const bassMidi = 48 + normalizePc(step.rootPc);
  const rhMidis = voicing.notes.map((n) => n.midi);
  const guideTonePcs = new Set<number>();

  // Extract 3rd (index 1) and 7th (index 3 when 4+ notes, else 5th at index 2) as sweet-spot guide tones
  if (voicing.notes[1]) guideTonePcs.add(voicing.notes[1].pitchClass);
  if (voicing.notes[3]) guideTonePcs.add(voicing.notes[3].pitchClass);
  else if (voicing.notes[2]) guideTonePcs.add(voicing.notes[2].pitchClass);

  // Include active chord's guide tones in safe pitch-class set (handles secondary dominants like A7/E7)
  const scalePcs = new Set<number>(scale.pitchClasses);
  for (const pc of guideTonePcs) scalePcs.add(pc);

  const staffNotes = [formatMidiSimple(bassMidi), ...voicing.notes];

  return {
    vibe,
    step,
    stepIndex: safeIdx,
    bassMidi,
    rhMidis,
    scalePcs,
    guideTonePcs,
    chordRootPc: step.rootPc,
    staffNotes,
  };
}

export interface ImprovSoloMetrics {
  totalNotes: number;
  inScaleNotes: number;
  guideToneHits: number;
  inScalePct: number;
}

export function evaluateImprovNote(
  midi: number,
  guide: ImprovBarGuide,
): 'guide' | 'scale' | 'outside' {
  const pc = normalizePc(midi);
  if (guide.guideTonePcs.has(pc)) return 'guide';
  if (guide.scalePcs.has(pc)) return 'scale';
  return 'outside';
}
