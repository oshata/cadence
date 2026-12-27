import { normalizePc } from './theory';

export type HandFilter = 'both' | 'rh' | 'lh';

export interface SongNoteEvent {
  midi: number;
  startBeat: number;
  durationBeats: number;
  hand: 'rh' | 'lh';
  label?: string;
}

export interface SongPedalEvent {
  startBeat: number;
  endBeat: number;
}

export interface SongDef {
  id: string;
  title: string;
  composer: string;
  keyLabel: string;
  level: 'Beginner' | 'Intermediate';
  bpm: number;
  beatsPerBar?: number;
  category?: 'classic' | 'jrpg' | 'jazz' | 'vaporwave';
  totalBeats: number;
  notes: SongNoteEvent[];
  pedalEvents?: SongPedalEvent[];
}

export interface SongCheckpoint {
  beat: number;
  midis: number[];
  pitchClasses: Set<number>;
  chordLabel?: string;
}

function addChord(
  out: SongNoteEvent[],
  midis: number[],
  startBeat: number,
  durationBeats: number,
  hand: 'rh' | 'lh',
  label?: string,
): void {
  midis.forEach((midi, idx) => {
    out.push({
      midi,
      startBeat,
      durationBeats,
      hand,
      label: idx === 0 ? label : undefined,
    });
  });
}

const ODE_TO_JOY: SongNoteEvent[] = [
  // Measure 1-4 (beats 0..16)
  { midi: 64, startBeat: 0, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 1, durationBeats: 1, hand: 'rh' },
  { midi: 65, startBeat: 2, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 3, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 4, durationBeats: 1, hand: 'rh' },
  { midi: 65, startBeat: 5, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 6, durationBeats: 1, hand: 'rh' },
  { midi: 62, startBeat: 7, durationBeats: 1, hand: 'rh' },
  { midi: 60, startBeat: 8, durationBeats: 1, hand: 'rh' },
  { midi: 60, startBeat: 9, durationBeats: 1, hand: 'rh' },
  { midi: 62, startBeat: 10, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 11, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 12, durationBeats: 1.5, hand: 'rh' },
  { midi: 62, startBeat: 13.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 62, startBeat: 14, durationBeats: 2, hand: 'rh' },
  // Measure 5-8 (beats 16..32)
  { midi: 64, startBeat: 16, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 17, durationBeats: 1, hand: 'rh' },
  { midi: 65, startBeat: 18, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 19, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 20, durationBeats: 1, hand: 'rh' },
  { midi: 65, startBeat: 21, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 22, durationBeats: 1, hand: 'rh' },
  { midi: 62, startBeat: 23, durationBeats: 1, hand: 'rh' },
  { midi: 60, startBeat: 24, durationBeats: 1, hand: 'rh' },
  { midi: 60, startBeat: 25, durationBeats: 1, hand: 'rh' },
  { midi: 62, startBeat: 26, durationBeats: 1, hand: 'rh' },
  { midi: 64, startBeat: 27, durationBeats: 1, hand: 'rh' },
  { midi: 62, startBeat: 28, durationBeats: 1.5, hand: 'rh' },
  { midi: 60, startBeat: 29.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 60, startBeat: 30, durationBeats: 2, hand: 'rh' },
];
addChord(ODE_TO_JOY, [48, 52, 55], 0, 4, 'lh', 'C');
addChord(ODE_TO_JOY, [50, 55, 59], 4, 4, 'lh', 'G/D');
addChord(ODE_TO_JOY, [48, 52, 55], 8, 4, 'lh', 'C');
addChord(ODE_TO_JOY, [50, 55, 59], 12, 4, 'lh', 'G/D');
addChord(ODE_TO_JOY, [48, 52, 55], 16, 4, 'lh', 'C');
addChord(ODE_TO_JOY, [50, 55, 59], 20, 4, 'lh', 'G/D');
addChord(ODE_TO_JOY, [48, 53, 57], 24, 2, 'lh', 'F/C');
addChord(ODE_TO_JOY, [48, 52, 55], 26, 2, 'lh', 'C');
addChord(ODE_TO_JOY, [50, 55, 59], 28, 2, 'lh', 'G/D');
addChord(ODE_TO_JOY, [48, 52, 55], 30, 2, 'lh', 'C');

const CANON_ETUDE: SongNoteEvent[] = [];
const canonChords: { bass: number; rh: number[]; beat: number; label: string }[] = [
  { bass: 48, rh: [64, 67, 72], beat: 0, label: 'C' },
  { bass: 55, rh: [62, 67, 71], beat: 4, label: 'G' },
  { bass: 57, rh: [64, 69, 72], beat: 8, label: 'Am' },
  { bass: 52, rh: [64, 67, 71], beat: 12, label: 'Em' },
  { bass: 53, rh: [60, 65, 69], beat: 16, label: 'F' },
  { bass: 48, rh: [60, 64, 67], beat: 20, label: 'C' },
  { bass: 53, rh: [60, 65, 69], beat: 24, label: 'F' },
  { bass: 55, rh: [62, 67, 71], beat: 28, label: 'G' },
];
for (const c of canonChords) {
  CANON_ETUDE.push({ midi: c.bass, startBeat: c.beat, durationBeats: 3.8, hand: 'lh', label: c.label });
  addChord(CANON_ETUDE, c.rh, c.beat, 1.8, 'rh');
  CANON_ETUDE.push({ midi: c.rh[2], startBeat: c.beat + 2, durationBeats: 0.9, hand: 'rh' });
  CANON_ETUDE.push({ midi: c.rh[1], startBeat: c.beat + 3, durationBeats: 0.9, hand: 'rh' });
}

const MINUET_IN_G: SongNoteEvent[] = [
  { midi: 74, startBeat: 0, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 1, durationBeats: 0.5, hand: 'rh' },
  { midi: 69, startBeat: 1.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 71, startBeat: 2, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 2.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 3, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 4, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 5, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 6, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 7, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 7.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 76, startBeat: 8, durationBeats: 0.5, hand: 'rh' },
  { midi: 78, startBeat: 8.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 79, startBeat: 9, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 10, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 11, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 12, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 13, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 13.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 71, startBeat: 14, durationBeats: 0.5, hand: 'rh' },
  { midi: 69, startBeat: 14.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 71, startBeat: 15, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 16, durationBeats: 0.5, hand: 'rh' },
  { midi: 71, startBeat: 16.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 69, startBeat: 17, durationBeats: 0.5, hand: 'rh' },
  { midi: 67, startBeat: 17.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 66, startBeat: 18, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 19, durationBeats: 0.5, hand: 'rh' },
  { midi: 69, startBeat: 19.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 71, startBeat: 20, durationBeats: 0.5, hand: 'rh' },
  { midi: 67, startBeat: 20.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 69, startBeat: 21, durationBeats: 3, hand: 'rh' },
  // LH accompaniment
  { midi: 55, startBeat: 0, durationBeats: 3, hand: 'lh', label: 'G' },
  { midi: 59, startBeat: 3, durationBeats: 3, hand: 'lh', label: 'G/B' },
  { midi: 60, startBeat: 6, durationBeats: 3, hand: 'lh', label: 'C' },
  { midi: 59, startBeat: 9, durationBeats: 3, hand: 'lh', label: 'G/B' },
  { midi: 57, startBeat: 12, durationBeats: 3, hand: 'lh', label: 'Am' },
  { midi: 55, startBeat: 15, durationBeats: 3, hand: 'lh', label: 'G' },
  { midi: 50, startBeat: 18, durationBeats: 6, hand: 'lh', label: 'D' },
];

const GREENSLEEVES: SongNoteEvent[] = [
  { midi: 69, startBeat: 0, durationBeats: 1, hand: 'rh' as const },
  { midi: 72, startBeat: 1, durationBeats: 2, hand: 'rh' as const },
  { midi: 74, startBeat: 3, durationBeats: 1, hand: 'rh' as const },
  { midi: 76, startBeat: 4, durationBeats: 1.5, hand: 'rh' as const },
  { midi: 77, startBeat: 5.5, durationBeats: 0.5, hand: 'rh' as const },
  { midi: 76, startBeat: 6, durationBeats: 1, hand: 'rh' as const },
  { midi: 74, startBeat: 7, durationBeats: 2, hand: 'rh' as const },
  { midi: 71, startBeat: 9, durationBeats: 1, hand: 'rh' as const },
  { midi: 67, startBeat: 10, durationBeats: 1.5, hand: 'rh' as const },
  { midi: 69, startBeat: 11.5, durationBeats: 0.5, hand: 'rh' as const },
  { midi: 71, startBeat: 12, durationBeats: 1, hand: 'rh' as const },
  { midi: 72, startBeat: 13, durationBeats: 2, hand: 'rh' as const },
  { midi: 69, startBeat: 15, durationBeats: 1, hand: 'rh' as const },
  { midi: 69, startBeat: 16, durationBeats: 1.5, hand: 'rh' as const },
  { midi: 68, startBeat: 17.5, durationBeats: 0.5, hand: 'rh' as const },
  { midi: 69, startBeat: 18, durationBeats: 1, hand: 'rh' as const },
  { midi: 71, startBeat: 19, durationBeats: 2, hand: 'rh' as const },
  { midi: 68, startBeat: 21, durationBeats: 1, hand: 'rh' as const },
  { midi: 64, startBeat: 22, durationBeats: 2, hand: 'rh' as const },
  // LH chords
  ...addChordReturn(57, 60, 64, 1, 6, 'Am'),
  ...addChordReturn(55, 59, 62, 7, 6, 'G'),
  ...addChordReturn(53, 57, 60, 13, 6, 'F'),
  ...addChordReturn(52, 56, 59, 19, 5, 'E'),
];

function addChordReturn(
  n1: number,
  n2: number,
  n3: number,
  startBeat: number,
  durationBeats: number,
  label: string,
): SongNoteEvent[] {
  return [
    { midi: n1, startBeat, durationBeats, hand: 'lh', label },
    { midi: n2, startBeat, durationBeats, hand: 'lh' },
    { midi: n3, startBeat, durationBeats, hand: 'lh' },
  ];
}

const AUTUMN_JAZZ: SongNoteEvent[] = [];
const jazzBars: { bass: number; rh: number[]; beat: number; label: string }[] = [
  { bass: 50, rh: [65, 69, 72, 76], beat: 0, label: 'Dm9' },
  { bass: 55, rh: [65, 69, 71, 76], beat: 4, label: 'G13' },
  { bass: 48, rh: [64, 67, 71, 74], beat: 8, label: 'Cmaj9' },
  { bass: 57, rh: [64, 67, 72, 74], beat: 12, label: 'Am7' },
  { bass: 50, rh: [65, 69, 72, 76], beat: 16, label: 'Dm9' },
  { bass: 55, rh: [65, 69, 71, 74], beat: 20, label: 'G9' },
  { bass: 48, rh: [64, 67, 71, 74], beat: 24, label: 'Cmaj9' },
  { bass: 48, rh: [64, 67, 71, 76], beat: 28, label: 'Cmaj7' },
];
for (const bar of jazzBars) {
  AUTUMN_JAZZ.push({ midi: bar.bass, startBeat: bar.beat, durationBeats: 3.6, hand: 'lh', label: bar.label });
  addChord(AUTUMN_JAZZ, bar.rh, bar.beat + 0.5, 1.4, 'rh');
  addChord(AUTUMN_JAZZ, bar.rh, bar.beat + 2.5, 1.2, 'rh');
}

const CRYSTAL_PRELUDE: SongNoteEvent[] = [];
const crystalChords: { bass: number; arp: number[]; beat: number; label: string }[] = [
  { bass: 48, arp: [60, 62, 64, 67], beat: 0, label: 'Cadd9' },
  { bass: 57, arp: [60, 64, 67, 71], beat: 4, label: 'Am9' },
  { bass: 53, arp: [60, 65, 67, 69], beat: 8, label: 'Fadd9' },
  { bass: 55, arp: [60, 62, 67, 72], beat: 12, label: 'Gsus4' },
  { bass: 48, arp: [60, 62, 64, 67], beat: 16, label: 'Cadd9' },
  { bass: 56, arp: [60, 63, 68, 72], beat: 20, label: 'A♭' },
  { bass: 58, arp: [62, 65, 70, 74], beat: 24, label: 'B♭' },
  { bass: 48, arp: [60, 64, 67, 74], beat: 28, label: 'Cadd9' },
];
for (const c of crystalChords) {
  CRYSTAL_PRELUDE.push({ midi: c.bass, startBeat: c.beat, durationBeats: 3.6, hand: 'lh', label: c.label });
  const pattern = [c.arp[0], c.arp[1], c.arp[2], c.arp[3], c.arp[2], c.arp[1], c.arp[3], c.arp[2]];
  pattern.forEach((m, i) => {
    CRYSTAL_PRELUDE.push({ midi: m, startBeat: c.beat + i * 0.5, durationBeats: 0.45, hand: 'rh' });
  });
}

const CHRONO_WALTZ: SongNoteEvent[] = [
  // Original D Dorian 3/4 waltz melody (RH)
  { midi: 69, startBeat: 0, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 1, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 2, durationBeats: 1, hand: 'rh' },
  { midi: 77, startBeat: 3, durationBeats: 2, hand: 'rh' },
  { midi: 76, startBeat: 5, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 6, durationBeats: 1.5, hand: 'rh' },
  { midi: 72, startBeat: 7.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 8, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 9, durationBeats: 2, hand: 'rh' },
  { midi: 69, startBeat: 11, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 12, durationBeats: 1, hand: 'rh' },
  { midi: 69, startBeat: 13, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 14, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 15, durationBeats: 2, hand: 'rh' },
  { midi: 72, startBeat: 17, durationBeats: 1, hand: 'rh' },
  { midi: 69, startBeat: 18, durationBeats: 3, hand: 'rh' },
  { midi: 69, startBeat: 21, durationBeats: 3, hand: 'rh' },
];
const chronoLh: { bass: number; chord: number[]; beat: number; label: string }[] = [
  { bass: 50, chord: [57, 62, 65], beat: 0, label: 'Dm' },
  { bass: 48, chord: [55, 60, 64], beat: 3, label: 'C' },
  { bass: 58, chord: [62, 65], beat: 6, label: 'B♭' },
  { bass: 55, chord: [59, 62, 65], beat: 9, label: 'G7' },
  { bass: 53, chord: [57, 60, 64], beat: 12, label: 'Fmaj7' },
  { bass: 48, chord: [55, 60, 64], beat: 15, label: 'C' },
  { bass: 50, chord: [57, 62, 65], beat: 18, label: 'Dm' },
  { bass: 50, chord: [57, 62, 65], beat: 21, label: 'Dm' },
];
for (const bar of chronoLh) {
  CHRONO_WALTZ.push({ midi: bar.bass, startBeat: bar.beat, durationBeats: 0.9, hand: 'lh', label: bar.label });
  addChord(CHRONO_WALTZ, bar.chord, bar.beat + 1, 0.7, 'lh');
  addChord(CHRONO_WALTZ, bar.chord, bar.beat + 2, 0.7, 'lh');
}

const AIRSHIP_OVERTURE: SongNoteEvent[] = [
  { midi: 60, startBeat: 0, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 1, durationBeats: 1.5, hand: 'rh' },
  { midi: 69, startBeat: 2.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 3, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 4, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 5, durationBeats: 1, hand: 'rh' },
  { midi: 69, startBeat: 6, durationBeats: 2, hand: 'rh' },
  { midi: 68, startBeat: 8, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 9, durationBeats: 1, hand: 'rh' },
  { midi: 75, startBeat: 10, durationBeats: 2, hand: 'rh' },
  { midi: 74, startBeat: 12, durationBeats: 1, hand: 'rh' },
  { midi: 77, startBeat: 13, durationBeats: 1, hand: 'rh' },
  { midi: 79, startBeat: 14, durationBeats: 2, hand: 'rh' },
  { midi: 76, startBeat: 16, durationBeats: 4, hand: 'rh' },
];
addChord(AIRSHIP_OVERTURE, [48, 52, 55], 0, 4, 'lh', 'C');
addChord(AIRSHIP_OVERTURE, [55, 59, 62], 4, 4, 'lh', 'G');
addChord(AIRSHIP_OVERTURE, [56, 60, 63], 8, 4, 'lh', 'A♭ (♭VI)');
addChord(AIRSHIP_OVERTURE, [58, 62, 65], 12, 4, 'lh', 'B♭ (♭VII)');
addChord(AIRSHIP_OVERTURE, [48, 52, 55, 60], 16, 4, 'lh', 'C (I)');

// --- 6 Additional Original FF, CT, and CC-Style Piano Etudes (all MIDI 48..84) ---

function addBrokenBar(
  out: SongNoteEvent[],
  midis: readonly number[],
  startBeat: number,
  stepBeats: number,
  hand: 'rh' | 'lh',
  label?: string,
): void {
  midis.forEach((midi, idx) => {
    out.push({
      midi,
      startBeat: startBeat + idx * stepBeats,
      durationBeats: stepBeats * 0.9,
      hand,
      label: idx === 0 ? label : undefined,
    });
  });
}

const STARLIGHT_BALLAD: SongNoteEvent[] = [
  // Lyrical RH melody (G Major, 4/4)
  { midi: 71, startBeat: 0, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 1.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 79, startBeat: 2, durationBeats: 1.5, hand: 'rh' },
  { midi: 78, startBeat: 3.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 76, startBeat: 4, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 5, durationBeats: 2, hand: 'rh' },
  { midi: 69, startBeat: 7, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 8, durationBeats: 1.5, hand: 'rh' },
  { midi: 67, startBeat: 9.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 10, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 11.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 78, startBeat: 12, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 13.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 14, durationBeats: 2, hand: 'rh' },
  { midi: 76, startBeat: 16, durationBeats: 1, hand: 'rh' },
  { midi: 79, startBeat: 17, durationBeats: 1, hand: 'rh' },
  { midi: 83, startBeat: 18, durationBeats: 1.5, hand: 'rh' },
  { midi: 81, startBeat: 19.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 79, startBeat: 20, durationBeats: 1, hand: 'rh' },
  { midi: 78, startBeat: 21, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 22, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 23.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 76, startBeat: 24, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 25.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 26, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 27, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 28, durationBeats: 1.5, hand: 'rh' },
  { midi: 69, startBeat: 29.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 67, startBeat: 30, durationBeats: 2, hand: 'rh' },
];
addBrokenBar(STARLIGHT_BALLAD, [55, 62, 67, 62, 55, 62, 67, 62], 0, 0.5, 'lh', 'G');
addBrokenBar(STARLIGHT_BALLAD, [54, 62, 66, 62, 54, 62, 66, 62], 4, 0.5, 'lh', 'D/F♯');
addBrokenBar(STARLIGHT_BALLAD, [52, 59, 62, 59, 52, 59, 62, 59], 8, 0.5, 'lh', 'Em7');
addBrokenBar(STARLIGHT_BALLAD, [50, 59, 62, 59, 50, 59, 62, 59], 12, 0.5, 'lh', 'Bm/D');
addBrokenBar(STARLIGHT_BALLAD, [48, 55, 59, 55, 48, 55, 59, 64], 16, 0.5, 'lh', 'Cmaj7');
addBrokenBar(STARLIGHT_BALLAD, [57, 60, 64, 60, 57, 60, 64, 60], 20, 0.5, 'lh', 'Am9');
addBrokenBar(STARLIGHT_BALLAD, [50, 57, 62, 57, 50, 57, 60, 54], 24, 0.5, 'lh', 'Dsus4');
addBrokenBar(STARLIGHT_BALLAD, [55, 62, 66, 62], 28, 0.5, 'lh', 'Gadd9');
STARLIGHT_BALLAD.push({ midi: 55, startBeat: 30, durationBeats: 2, hand: 'lh', label: 'G' });

const BOSS_BATTLE_OSTINATO: SongNoteEvent[] = [
  // Heroic syncopated RH melody (E Minor, 4/4)
  { midi: 76, startBeat: 0, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 0.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 1, durationBeats: 0.9, hand: 'rh' },
  { midi: 78, startBeat: 2, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 2.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 71, startBeat: 3, durationBeats: 0.9, hand: 'rh' },
  { midi: 72, startBeat: 4, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 4.5, durationBeats: 0.95, hand: 'rh' },
  { midi: 79, startBeat: 5.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 78, startBeat: 6, durationBeats: 0.9, hand: 'rh' },
  { midi: 76, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
  { midi: 74, startBeat: 8, durationBeats: 0.45, hand: 'rh' },
  { midi: 78, startBeat: 8.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 9, durationBeats: 0.9, hand: 'rh' },
  { midi: 79, startBeat: 10, durationBeats: 0.45, hand: 'rh' },
  { midi: 78, startBeat: 10.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 11, durationBeats: 0.9, hand: 'rh' },
  { midi: 75, startBeat: 12, durationBeats: 0.9, hand: 'rh' },
  { midi: 78, startBeat: 13, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 13.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 83, startBeat: 14, durationBeats: 1.9, hand: 'rh' },
  { midi: 83, startBeat: 16, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 16.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 17, durationBeats: 0.9, hand: 'rh' },
  { midi: 76, startBeat: 18, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 18.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 83, startBeat: 19, durationBeats: 0.9, hand: 'rh' },
  { midi: 84, startBeat: 20, durationBeats: 0.9, hand: 'rh' },
  { midi: 83, startBeat: 21, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 21.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 22, durationBeats: 0.9, hand: 'rh' },
  { midi: 76, startBeat: 23, durationBeats: 0.9, hand: 'rh' },
  { midi: 81, startBeat: 24, durationBeats: 0.9, hand: 'rh' },
  { midi: 79, startBeat: 25, durationBeats: 0.45, hand: 'rh' },
  { midi: 78, startBeat: 25.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 26, durationBeats: 0.9, hand: 'rh' },
  { midi: 74, startBeat: 27, durationBeats: 0.9, hand: 'rh' },
  { midi: 78, startBeat: 28, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 28.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 78, startBeat: 29, durationBeats: 0.45, hand: 'rh' },
  { midi: 75, startBeat: 29.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 30, durationBeats: 1.9, hand: 'rh' },
];
addBrokenBar(BOSS_BATTLE_OSTINATO, [52, 59, 52, 59, 52, 64, 59, 52], 0, 0.5, 'lh', 'Em');
addBrokenBar(BOSS_BATTLE_OSTINATO, [48, 55, 48, 55, 48, 60, 55, 48], 4, 0.5, 'lh', 'C');
addBrokenBar(BOSS_BATTLE_OSTINATO, [50, 57, 50, 57, 50, 62, 57, 50], 8, 0.5, 'lh', 'D');
addBrokenBar(BOSS_BATTLE_OSTINATO, [59, 54, 51, 57, 59, 63, 57, 54], 12, 0.5, 'lh', 'B7');
addBrokenBar(BOSS_BATTLE_OSTINATO, [52, 59, 52, 59, 52, 64, 59, 52], 16, 0.5, 'lh', 'Em');
addBrokenBar(BOSS_BATTLE_OSTINATO, [48, 55, 48, 55, 48, 60, 55, 48], 20, 0.5, 'lh', 'C');
addBrokenBar(BOSS_BATTLE_OSTINATO, [50, 57, 50, 57, 50, 62, 57, 50], 24, 0.5, 'lh', 'D');
addBrokenBar(BOSS_BATTLE_OSTINATO, [59, 54, 51, 57], 28, 0.5, 'lh', 'B7');
addChord(BOSS_BATTLE_OSTINATO, [52, 59, 64], 30, 2, 'lh', 'Em');

const WIND_ACROSS_ERAS: SongNoteEvent[] = [
  // Soaring nostalgic overworld RH melody (A Minor, 4/4)
  { midi: 76, startBeat: 0, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 1.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 2, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 3, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 4, durationBeats: 2, hand: 'rh' },
  { midi: 79, startBeat: 6, durationBeats: 1.5, hand: 'rh' },
  { midi: 77, startBeat: 7.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 76, startBeat: 8, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 9, durationBeats: 1, hand: 'rh' },
  { midi: 69, startBeat: 10, durationBeats: 1.5, hand: 'rh' },
  { midi: 71, startBeat: 11.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 12, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 13, durationBeats: 2, hand: 'rh' },
  { midi: 71, startBeat: 15, durationBeats: 1, hand: 'rh' },
  { midi: 77, startBeat: 16, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 17.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 18, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 19, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 20, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 21.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 71, startBeat: 22, durationBeats: 2, hand: 'rh' },
  { midi: 72, startBeat: 24, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 25, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 26, durationBeats: 1, hand: 'rh' },
  { midi: 81, startBeat: 27, durationBeats: 1, hand: 'rh' },
  { midi: 80, startBeat: 28, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 29.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 81, startBeat: 30, durationBeats: 2, hand: 'rh' },
];
addBrokenBar(WIND_ACROSS_ERAS, [57, 64, 60, 64, 57, 64, 60, 64], 0, 0.5, 'lh', 'Am');
addBrokenBar(WIND_ACROSS_ERAS, [55, 62, 59, 62, 55, 62, 59, 62], 4, 0.5, 'lh', 'G');
addBrokenBar(WIND_ACROSS_ERAS, [53, 60, 57, 60, 53, 60, 57, 64], 8, 0.5, 'lh', 'Fmaj7');
addBrokenBar(WIND_ACROSS_ERAS, [55, 62, 59, 62, 55, 62, 67, 62], 12, 0.5, 'lh', 'G');
addBrokenBar(WIND_ACROSS_ERAS, [50, 57, 53, 60, 50, 57, 53, 60], 16, 0.5, 'lh', 'Dm7');
addBrokenBar(WIND_ACROSS_ERAS, [52, 59, 55, 62, 52, 59, 55, 62], 20, 0.5, 'lh', 'Em7');
addBrokenBar(WIND_ACROSS_ERAS, [53, 60, 57, 64, 53, 60, 57, 64], 24, 0.5, 'lh', 'Fmaj7');
addBrokenBar(WIND_ACROSS_ERAS, [52, 59, 56, 62], 28, 0.5, 'lh', 'E7');
addChord(WIND_ACROSS_ERAS, [57, 60, 64], 30, 2, 'lh', 'Am');

const MILLENNIAL_FAIR_RAG: SongNoteEvent[] = [
  // Cheerful syncopated festival RH melody (C Major, 4/4)
  { midi: 67, startBeat: 0, durationBeats: 0.45, hand: 'rh' },
  { midi: 72, startBeat: 0.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 1, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 1.5, durationBeats: 0.9, hand: 'rh' },
  { midi: 76, startBeat: 2.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 3, durationBeats: 0.45, hand: 'rh' },
  { midi: 72, startBeat: 3.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 77, startBeat: 4, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 4.5, durationBeats: 0.9, hand: 'rh' },
  { midi: 77, startBeat: 5.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 6, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 6.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 72, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
  { midi: 71, startBeat: 8, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 8.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 77, startBeat: 9, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 9.5, durationBeats: 0.9, hand: 'rh' },
  { midi: 79, startBeat: 10.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 77, startBeat: 11, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 11.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 12, durationBeats: 0.9, hand: 'rh' },
  { midi: 79, startBeat: 13, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 13.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 72, startBeat: 14, durationBeats: 1.9, hand: 'rh' },
  { midi: 72, startBeat: 16, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 16.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 17, durationBeats: 0.9, hand: 'rh' },
  { midi: 79, startBeat: 18, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 18.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 72, startBeat: 19, durationBeats: 0.9, hand: 'rh' },
  { midi: 74, startBeat: 20, durationBeats: 0.45, hand: 'rh' },
  { midi: 78, startBeat: 20.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 21, durationBeats: 0.9, hand: 'rh' },
  { midi: 84, startBeat: 22, durationBeats: 0.45, hand: 'rh' },
  { midi: 83, startBeat: 22.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 81, startBeat: 23, durationBeats: 0.9, hand: 'rh' },
  { midi: 79, startBeat: 24, durationBeats: 0.45, hand: 'rh' },
  { midi: 77, startBeat: 24.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 25, durationBeats: 0.45, hand: 'rh' },
  { midi: 71, startBeat: 25.5, durationBeats: 0.9, hand: 'rh' },
  { midi: 74, startBeat: 26.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 77, startBeat: 27, durationBeats: 0.45, hand: 'rh' },
  { midi: 74, startBeat: 27.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 76, startBeat: 28, durationBeats: 0.45, hand: 'rh' },
  { midi: 79, startBeat: 28.5, durationBeats: 0.45, hand: 'rh' },
  { midi: 84, startBeat: 29, durationBeats: 0.9, hand: 'rh' },
  { midi: 72, startBeat: 30, durationBeats: 1.8, hand: 'rh' },
];
const fairStride: { b1: number; b2: number; ch: number[]; beat: number; label: string }[] = [
  { b1: 48, b2: 55, ch: [52, 55], beat: 0, label: 'C' },
  { b1: 53, b2: 48, ch: [57, 60], beat: 4, label: 'F' },
  { b1: 55, b2: 50, ch: [59, 62, 65], beat: 8, label: 'G7' },
  { b1: 48, b2: 55, ch: [52, 55], beat: 12, label: 'C' },
  { b1: 57, b2: 52, ch: [60, 64], beat: 16, label: 'Am' },
  { b1: 50, b2: 57, ch: [54, 57, 60], beat: 20, label: 'D7' },
  { b1: 55, b2: 50, ch: [59, 62, 65], beat: 24, label: 'G7' },
];
for (const bar of fairStride) {
  MILLENNIAL_FAIR_RAG.push({ midi: bar.b1, startBeat: bar.beat, durationBeats: 0.85, hand: 'lh', label: bar.label });
  addChord(MILLENNIAL_FAIR_RAG, bar.ch, bar.beat + 1, 0.7, 'lh');
  MILLENNIAL_FAIR_RAG.push({ midi: bar.b2, startBeat: bar.beat + 2, durationBeats: 0.85, hand: 'lh' });
  addChord(MILLENNIAL_FAIR_RAG, bar.ch, bar.beat + 3, 0.7, 'lh');
}
MILLENNIAL_FAIR_RAG.push({ midi: 48, startBeat: 28, durationBeats: 0.85, hand: 'lh', label: 'C' });
addChord(MILLENNIAL_FAIR_RAG, [55, 60], 29, 0.7, 'lh');
addChord(MILLENNIAL_FAIR_RAG, [48, 52, 55], 30, 1.8, 'lh', 'C');

const SHORELINE_CELTIC_WALTZ: SongNoteEvent[] = [
  // Lilting E Dorian 6/8 acoustic harp/piano melody (raised 6th C#5 = 73)
  { midi: 71, startBeat: 0, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 1, durationBeats: 0.5, hand: 'rh' },
  { midi: 78, startBeat: 1.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 79, startBeat: 2, durationBeats: 1, hand: 'rh' },
  { midi: 78, startBeat: 3, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 4.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 5, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 6, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 7, durationBeats: 0.5, hand: 'rh' },
  { midi: 73, startBeat: 7.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 8, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 9, durationBeats: 2, hand: 'rh' },
  { midi: 69, startBeat: 11, durationBeats: 1, hand: 'rh' },
  { midi: 73, startBeat: 12, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 13, durationBeats: 0.5, hand: 'rh' },
  { midi: 76, startBeat: 13.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 79, startBeat: 14, durationBeats: 1, hand: 'rh' },
  { midi: 78, startBeat: 15, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 16.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 69, startBeat: 17, durationBeats: 1, hand: 'rh' },
  { midi: 71, startBeat: 18, durationBeats: 1, hand: 'rh' },
  { midi: 79, startBeat: 19, durationBeats: 1, hand: 'rh' },
  { midi: 78, startBeat: 20, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 21, durationBeats: 3, hand: 'rh' },
];
addBrokenBar(SHORELINE_CELTIC_WALTZ, [52, 59, 64, 59, 55, 59], 0, 0.5, 'lh', 'Em');
addBrokenBar(SHORELINE_CELTIC_WALTZ, [50, 57, 62, 57, 54, 57], 3, 0.5, 'lh', 'D');
addBrokenBar(SHORELINE_CELTIC_WALTZ, [48, 55, 59, 55, 52, 55], 6, 0.5, 'lh', 'Cmaj7');
addBrokenBar(SHORELINE_CELTIC_WALTZ, [59, 54, 62, 54, 50, 54], 9, 0.5, 'lh', 'Bm7');
addBrokenBar(SHORELINE_CELTIC_WALTZ, [57, 52, 60, 52, 55, 52], 12, 0.5, 'lh', 'Am7');
addBrokenBar(SHORELINE_CELTIC_WALTZ, [50, 57, 62, 57, 54, 57], 15, 0.5, 'lh', 'D');
addBrokenBar(SHORELINE_CELTIC_WALTZ, [48, 55, 64, 59, 55, 59], 18, 0.5, 'lh', 'Cmaj7');
SHORELINE_CELTIC_WALTZ.push({ midi: 52, startBeat: 21, durationBeats: 0.5, hand: 'lh', label: 'Em' });
SHORELINE_CELTIC_WALTZ.push({ midi: 59, startBeat: 21.5, durationBeats: 0.5, hand: 'lh' });
SHORELINE_CELTIC_WALTZ.push({ midi: 64, startBeat: 22, durationBeats: 2, hand: 'lh' });

const ANOTHER_WORLD_LULLABY: SongNoteEvent[] = [
  // Bittersweet modal ballad with suspended add9 voicings (D Minor, 4/4)
  { midi: 69, startBeat: 0, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 1.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 77, startBeat: 2, durationBeats: 2, hand: 'rh' },
  { midi: 74, startBeat: 4, durationBeats: 1.5, hand: 'rh' },
  { midi: 69, startBeat: 5.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 72, startBeat: 6, durationBeats: 2, hand: 'rh' },
  { midi: 79, startBeat: 8, durationBeats: 1, hand: 'rh' },
  { midi: 77, startBeat: 9, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 10, durationBeats: 1.5, hand: 'rh' },
  { midi: 69, startBeat: 11.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 12, durationBeats: 1, hand: 'rh' },
  { midi: 72, startBeat: 13, durationBeats: 1, hand: 'rh' },
  { midi: 67, startBeat: 14, durationBeats: 2, hand: 'rh' },
  { midi: 70, startBeat: 16, durationBeats: 1.5, hand: 'rh' },
  { midi: 74, startBeat: 17.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 77, startBeat: 18, durationBeats: 1, hand: 'rh' },
  { midi: 79, startBeat: 19, durationBeats: 1, hand: 'rh' },
  { midi: 77, startBeat: 20, durationBeats: 1.5, hand: 'rh' },
  { midi: 76, startBeat: 21.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 22, durationBeats: 2, hand: 'rh' },
  { midi: 79, startBeat: 24, durationBeats: 1.5, hand: 'rh' },
  { midi: 77, startBeat: 25.5, durationBeats: 0.5, hand: 'rh' },
  { midi: 74, startBeat: 26, durationBeats: 1, hand: 'rh' },
  { midi: 70, startBeat: 27, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 28, durationBeats: 1, hand: 'rh' },
  { midi: 74, startBeat: 29, durationBeats: 1, hand: 'rh' },
  { midi: 76, startBeat: 30, durationBeats: 2, hand: 'rh' },
];
addBrokenBar(ANOTHER_WORLD_LULLABY, [50, 57, 62, 64], 0, 1, 'lh', 'Dm9');
addBrokenBar(ANOTHER_WORLD_LULLABY, [58, 62, 65, 69], 4, 1, 'lh', 'B♭maj7');
addBrokenBar(ANOTHER_WORLD_LULLABY, [53, 60, 67, 65], 8, 1, 'lh', 'Fadd9');
addBrokenBar(ANOTHER_WORLD_LULLABY, [48, 55, 60, 65], 12, 1, 'lh', 'Csus4');
addBrokenBar(ANOTHER_WORLD_LULLABY, [55, 62, 65, 58], 16, 1, 'lh', 'Gm7');
addBrokenBar(ANOTHER_WORLD_LULLABY, [53, 57, 62, 65], 20, 1, 'lh', 'Dm/F');
addBrokenBar(ANOTHER_WORLD_LULLABY, [51, 58, 62, 67], 24, 1, 'lh', 'E♭maj7');
addBrokenBar(ANOTHER_WORLD_LULLABY, [57, 62], 28, 1, 'lh', 'A7sus4');
addChord(ANOTHER_WORLD_LULLABY, [50, 57, 62], 30, 2, 'lh', 'Dm9');

function buildMidnightMall1989(): SongNoteEvent[] {
  const n: SongNoteEvent[] = [];
  const bars: { label: string; bass: number; lh: number[]; rh: [number, number, number][] }[] = [
    { label: 'Bbmaj7', bass: 58, lh: [62, 65], rh: [[69, 0, 1.5], [72, 1.5, 1], [74, 2.5, 1.5]] },
    { label: 'Am7', bass: 57, lh: [60, 64], rh: [[72, 0, 1.5], [69, 1.5, 1], [67, 2.5, 1.5]] },
    { label: 'Gm7', bass: 55, lh: [58, 62], rh: [[65, 0, 1.5], [69, 1.5, 1], [70, 2.5, 1.5]] },
    { label: 'Fmaj7', bass: 53, lh: [57, 60], rh: [[69, 0, 2], [67, 2, 1], [65, 3, 1]] },
    { label: 'Bbmaj7', bass: 58, lh: [62, 65], rh: [[74, 0, 1.5], [72, 1.5, 1], [69, 2.5, 1.5]] },
    { label: 'Am7', bass: 57, lh: [60, 64], rh: [[72, 0, 1.5], [76, 1.5, 1], [72, 2.5, 1.5]] },
    { label: 'Gm7', bass: 55, lh: [58, 62], rh: [[70, 0, 1.5], [69, 1.5, 1], [67, 2.5, 1.5]] },
    { label: 'Fmaj7', bass: 53, lh: [57, 60], rh: [[69, 0, 3.5]] },
  ];
  bars.forEach((bar, i) => {
    const b = i * 4;
    n.push({ midi: bar.bass, startBeat: b, durationBeats: 3.8, hand: 'lh', label: bar.label });
    addChord(n, bar.lh, b + 1, 1.2, 'lh');
    addChord(n, bar.lh, b + 2.5, 1.2, 'lh');
    bar.rh.forEach(([midi, off, dur]) => n.push({ midi, startBeat: b + off, durationBeats: dur, hand: 'rh' }));
  });
  return n.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

function buildNeonRainCityPop(): SongNoteEvent[] {
  const n: SongNoteEvent[] = [];
  const bars: { label: string; bass: number; chord: number[]; mel: [number, number, number][] }[] = [
    { label: 'Dm9', bass: 50, chord: [57, 60, 64], mel: [[69, 0, 0.75], [72, 1, 0.75], [74, 2, 1.5]] },
    { label: 'Gm7', bass: 55, chord: [58, 62, 65], mel: [[74, 0, 0.75], [72, 1, 0.75], [70, 2, 1.5]] },
    { label: 'C9', bass: 48, chord: [55, 58, 62], mel: [[67, 0, 0.75], [70, 1, 0.75], [72, 2, 1.5]] },
    { label: 'Fmaj7', bass: 53, chord: [57, 60, 64], mel: [[69, 0, 2], [72, 2, 1.5]] },
    { label: 'Bbmaj7', bass: 58, chord: [62, 65, 69], mel: [[74, 0, 1], [72, 1, 1], [69, 2, 1.5]] },
    { label: 'Em7b5', bass: 52, chord: [55, 58, 62], mel: [[70, 0, 1], [69, 1, 1], [67, 2, 1.5]] },
    { label: 'A7', bass: 57, chord: [61, 64, 67], mel: [[69, 0, 1], [67, 1, 1], [64, 2, 1.5]] },
    { label: 'Dm9', bass: 50, chord: [57, 60, 64], mel: [[65, 0, 1], [69, 1, 2.8]] },
  ];
  bars.forEach((bar, i) => {
    const b = i * 4;
    n.push({ midi: bar.bass, startBeat: b, durationBeats: 1.5, hand: 'lh', label: bar.label });
    n.push({ midi: bar.bass + 7 <= 64 ? bar.bass + 7 : bar.bass, startBeat: b + 2, durationBeats: 1.5, hand: 'lh' });
    addChord(n, bar.chord, b + 1.5, 0.8, 'lh');
    bar.mel.forEach(([midi, off, dur]) => n.push({ midi, startBeat: b + off, durationBeats: dur, hand: 'rh' }));
  });
  return n.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

function buildMelancholyRuinsNocturne(): SongNoteEvent[] {
  const n: SongNoteEvent[] = [];
  const bars: { label: string; lh: [number, number][]; rh: [number, number, number][] }[] = [
    { label: 'Em', lh: [[52, 0], [59, 1], [64, 2], [59, 3]], rh: [[71, 0, 2], [67, 2, 1], [64, 3, 1]] },
    { label: 'D/F#', lh: [[54, 0], [62, 1], [66, 2], [62, 3]], rh: [[66, 0, 2], [69, 2, 2]] },
    { label: 'G', lh: [[55, 0], [62, 1], [67, 2], [62, 3]], rh: [[71, 0, 1.5], [74, 1.5, 1.5], [71, 3, 1]] },
    { label: 'Cmaj7', lh: [[48, 0], [55, 1], [59, 2], [55, 3]], rh: [[71, 0, 3.5]] },
    { label: 'Am7', lh: [[57, 0], [64, 1], [67, 2], [64, 3]], rh: [[72, 0, 1.5], [71, 1.5, 1], [69, 2.5, 1.5]] },
    { label: 'Em/G', lh: [[55, 0], [59, 1], [64, 2], [59, 3]], rh: [[67, 0, 2], [64, 2, 2]] },
    { label: 'B7', lh: [[59, 0], [66, 1], [69, 2], [66, 3]], rh: [[66, 0, 2], [63, 2, 2]] },
    { label: 'Em', lh: [[52, 0], [59, 1], [64, 2]], rh: [[64, 0, 3.8]] },
  ];
  bars.forEach((bar, i) => {
    const b = i * 4;
    bar.lh.forEach(([midi, off], idx) =>
      n.push({ midi, startBeat: b + off, durationBeats: 0.9, hand: 'lh', ...(idx === 0 ? { label: bar.label } : {}) }),
    );
    bar.rh.forEach(([midi, off, dur]) => n.push({ midi, startBeat: b + off, durationBeats: dur, hand: 'rh' }));
  });
  return n.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

function buildWind600AdBallad(): SongNoteEvent[] {
  const n: SongNoteEvent[] = [];
  const bars: { label: string; lh: [number, number][]; rh: [number, number, number][] }[] = [
    { label: 'Gm', lh: [[55, 0], [62, 1], [67, 2], [62, 3]], rh: [[67, 0, 1.5], [70, 1.5, 1], [74, 2.5, 1.5]] },
    { label: 'F', lh: [[53, 0], [60, 1], [65, 2], [60, 3]], rh: [[72, 0, 2], [69, 2, 2]] },
    { label: 'Eb', lh: [[51, 0], [58, 1], [63, 2], [58, 3]], rh: [[70, 0, 1.5], [67, 1.5, 1], [65, 2.5, 1.5]] },
    { label: 'Dm', lh: [[50, 0], [57, 1], [53, 2], [57, 3]], rh: [[62, 0, 3.5]] },
    { label: 'Cm', lh: [[48, 0], [55, 1], [51, 2], [55, 3]], rh: [[67, 0, 1.5], [70, 1.5, 1], [72, 2.5, 1.5]] },
    { label: 'Gm', lh: [[55, 0], [62, 1], [67, 2], [62, 3]], rh: [[74, 0, 2], [70, 2, 2]] },
    { label: 'F', lh: [[53, 0], [60, 1], [65, 2], [60, 3]], rh: [[69, 0, 1.5], [67, 1.5, 1], [65, 2.5, 1.5]] },
    { label: 'Gm', lh: [[55, 0], [62, 1], [67, 2]], rh: [[67, 0, 3.8]] },
  ];
  bars.forEach((bar, i) => {
    const b = i * 4;
    bar.lh.forEach(([midi, off], idx) =>
      n.push({ midi, startBeat: b + off, durationBeats: 0.9, hand: 'lh', ...(idx === 0 ? { label: bar.label } : {}) }),
    );
    bar.rh.forEach(([midi, off, dur]) => n.push({ midi, startBeat: b + off, durationBeats: dur, hand: 'rh' }));
  });
  return n.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

function buildCrossroadsArpeggio(): SongNoteEvent[] {
  const n: SongNoteEvent[] = [];
  const bars: { label: string; bass: number; arp: number[] }[] = [
    { label: 'Cadd9', bass: 48, arp: [60, 64, 67, 74, 72, 67, 64, 62] },
    { label: 'G/B', bass: 59, arp: [59, 62, 67, 74, 71, 67, 62, 59] },
    { label: 'Am7', bass: 57, arp: [60, 64, 67, 72, 71, 67, 64, 60] },
    { label: 'Em7', bass: 52, arp: [59, 64, 67, 71, 74, 71, 67, 64] },
    { label: 'Fmaj7', bass: 53, arp: [60, 64, 69, 72, 76, 72, 69, 64] },
    { label: 'C/E', bass: 52, arp: [60, 64, 67, 72, 74, 72, 67, 64] },
    { label: 'Dm7', bass: 50, arp: [60, 65, 69, 72, 74, 72, 69, 65] },
    { label: 'G7', bass: 55, arp: [59, 62, 65, 67, 71, 74, 72, 71] },
  ];
  bars.forEach((bar, i) => {
    const b = i * 4;
    n.push({ midi: bar.bass, startBeat: b, durationBeats: 3.8, hand: 'lh', label: bar.label });
    n.push({ midi: bar.bass + 7 <= 67 ? bar.bass + 7 : bar.bass + 5, startBeat: b + 2, durationBeats: 1.8, hand: 'lh' });
    bar.arp.forEach((midi, idx) => n.push({ midi, startBeat: b + idx * 0.5, durationBeats: 0.46, hand: 'rh' }));
  });
  return n.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

const MIDNIGHT_MALL_1989: SongNoteEvent[] = buildMidnightMall1989();
const NEON_RAIN_CITY_POP: SongNoteEvent[] = buildNeonRainCityPop();
const MELANCHOLY_RUINS_NOCTURNE: SongNoteEvent[] = buildMelancholyRuinsNocturne();
const WIND_600AD_BALLAD: SongNoteEvent[] = buildWind600AdBallad();
const CROSSROADS_ARPEGGIO: SongNoteEvent[] = buildCrossroadsArpeggio();

export const SONGS: readonly SongDef[] = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'L. van Beethoven',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 100,
    beatsPerBar: 4,
    category: 'classic',
    totalBeats: 32,
    notes: ODE_TO_JOY,
  },
  {
    id: 'canon-etude',
    title: 'Canon Chord Etude',
    composer: 'after J. Pachelbel',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 84,
    beatsPerBar: 4,
    category: 'classic',
    totalBeats: 32,
    notes: CANON_ETUDE,
  },
  {
    id: 'minuet-in-g',
    title: 'Minuet in G',
    composer: 'C. Petzold (J.S. Bach)',
    keyLabel: 'G Major',
    level: 'Intermediate',
    bpm: 104,
    beatsPerBar: 3,
    category: 'classic',
    totalBeats: 24,
    notes: MINUET_IN_G,
  },
  {
    id: 'greensleeves',
    title: 'Greensleeves',
    composer: 'Traditional',
    keyLabel: 'A Minor',
    level: 'Intermediate',
    bpm: 92,
    beatsPerBar: 3,
    category: 'classic',
    totalBeats: 24,
    notes: GREENSLEEVES,
  },
  {
    id: 'autumn-jazz',
    title: 'Autumn Jazz Voicings',
    composer: 'Cadence Etude',
    keyLabel: 'C Major',
    level: 'Intermediate',
    bpm: 90,
    beatsPerBar: 4,
    category: 'jazz',
    totalBeats: 32,
    notes: AUTUMN_JAZZ,
  },
  {
    id: 'crystal-prelude',
    title: 'Crystal Prelude (RPG)',
    composer: 'Original FF-Style Etude',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 92,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: CRYSTAL_PRELUDE,
  },
  {
    id: 'starlight-ballad',
    title: 'Starlight Piano Ballad (FF-Style)',
    composer: 'Original FF-Style Etude',
    keyLabel: 'G Major',
    level: 'Beginner',
    bpm: 76,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: STARLIGHT_BALLAD,
  },
  {
    id: 'boss-battle-ostinato',
    title: 'Boss Battle Ostinato (FF-Style)',
    composer: 'Original FF-Style Etude',
    keyLabel: 'E Minor',
    level: 'Intermediate',
    bpm: 136,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: BOSS_BATTLE_OSTINATO,
  },
  {
    id: 'airship-overture',
    title: 'Airship Overture',
    composer: 'Original FF-Style Etude',
    keyLabel: 'C Major (♭VI–♭VII–I)',
    level: 'Intermediate',
    bpm: 108,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 20,
    notes: AIRSHIP_OVERTURE,
  },
  {
    id: 'chrono-waltz',
    title: 'Chrono Waltz (3/4)',
    composer: 'Original CT-Style Etude',
    keyLabel: 'D Dorian',
    level: 'Intermediate',
    bpm: 112,
    beatsPerBar: 3,
    category: 'jrpg',
    totalBeats: 24,
    notes: CHRONO_WALTZ,
  },
  {
    id: 'wind-across-eras',
    title: 'Wind Across Eras (CT-Style)',
    composer: 'Original CT-Style Etude',
    keyLabel: 'A Minor',
    level: 'Beginner',
    bpm: 96,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: WIND_ACROSS_ERAS,
  },
  {
    id: 'millennial-fair-rag',
    title: 'Millennial Fair Rag (CT-Style)',
    composer: 'Original CT-Style Etude',
    keyLabel: 'C Major',
    level: 'Intermediate',
    bpm: 124,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: MILLENNIAL_FAIR_RAG,
  },
  {
    id: 'shoreline-celtic-waltz',
    title: 'Shoreline Celtic Waltz (CC-Style 6/8)',
    composer: 'Original CC-Style Etude',
    keyLabel: 'E Dorian',
    level: 'Intermediate',
    bpm: 108,
    beatsPerBar: 3,
    category: 'jrpg',
    totalBeats: 24,
    notes: SHORELINE_CELTIC_WALTZ,
  },
  {
    id: 'another-world-lullaby',
    title: 'Another World Lullaby (CC-Style)',
    composer: 'Original CC-Style Etude',
    keyLabel: 'D Minor',
    level: 'Beginner',
    bpm: 82,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: ANOTHER_WORLD_LULLABY,
  },
  {
    id: 'midnight-mall-1989',
    title: 'Midnight Mall 1989',
    composer: 'Original Vaporwave Etude',
    keyLabel: 'F Major',
    level: 'Beginner',
    bpm: 86,
    beatsPerBar: 4,
    category: 'vaporwave',
    totalBeats: 32,
    notes: MIDNIGHT_MALL_1989,
  },
  {
    id: 'neon-rain-city-pop',
    title: 'Neon Rain City Pop',
    composer: 'Original City Pop Etude',
    keyLabel: 'D Minor',
    level: 'Intermediate',
    bpm: 108,
    beatsPerBar: 4,
    category: 'vaporwave',
    totalBeats: 32,
    notes: NEON_RAIN_CITY_POP,
  },
  {
    id: 'melancholy-ruins-nocturne',
    title: 'Melancholy Ruins Nocturne (FF-Style)',
    composer: 'Original FF-Style Etude',
    keyLabel: 'E Minor',
    level: 'Beginner',
    bpm: 76,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: MELANCHOLY_RUINS_NOCTURNE,
  },
  {
    id: 'wind-600ad-ballad',
    title: '600 AD Wind Ballad (CT-Style)',
    composer: 'Original CT-Style Etude',
    keyLabel: 'G Minor',
    level: 'Beginner',
    bpm: 84,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: WIND_600AD_BALLAD,
  },
  {
    id: 'crossroads-arpeggio',
    title: 'Crossroads Arpeggio (CC-Style)',
    composer: 'Original CC-Style Etude',
    keyLabel: 'C Major',
    level: 'Intermediate',
    bpm: 100,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: CROSSROADS_ARPEGGIO,
  },
  {
    id: 'starlight-fountain',
    title: 'Starlight Fountain',
    composer: 'Original Fantasy Arpeggio',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 88,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: [
      // Bar 1: Fmaj7 shimmering arpeggio
      { midi: 53, startBeat: 0, durationBeats: 3.8, hand: 'lh', label: 'Fmaj7' },
      { midi: 72, startBeat: 0, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 1, durationBeats: 0.9, hand: 'rh' },
      { midi: 65, startBeat: 2, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 3, durationBeats: 0.9, hand: 'rh' },
      // Bar 2: Em7
      { midi: 52, startBeat: 4, durationBeats: 3.8, hand: 'lh', label: 'Em7' },
      { midi: 71, startBeat: 4, durationBeats: 0.9, hand: 'rh' },
      { midi: 67, startBeat: 5, durationBeats: 0.9, hand: 'rh' },
      { midi: 64, startBeat: 6, durationBeats: 0.9, hand: 'rh' },
      { midi: 67, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
      // Bar 3: Dm7
      { midi: 50, startBeat: 8, durationBeats: 3.8, hand: 'lh', label: 'Dm7' },
      { midi: 69, startBeat: 8, durationBeats: 0.9, hand: 'rh' },
      { midi: 65, startBeat: 9, durationBeats: 0.9, hand: 'rh' },
      { midi: 62, startBeat: 10, durationBeats: 0.9, hand: 'rh' },
      { midi: 65, startBeat: 11, durationBeats: 0.9, hand: 'rh' },
      // Bar 4: Cmaj7
      { midi: 48, startBeat: 12, durationBeats: 3.8, hand: 'lh', label: 'Cmaj7' },
      { midi: 67, startBeat: 12, durationBeats: 0.9, hand: 'rh' },
      { midi: 64, startBeat: 13, durationBeats: 0.9, hand: 'rh' },
      { midi: 60, startBeat: 14, durationBeats: 1.9, hand: 'rh' },
      // Bar 5: F
      { midi: 53, startBeat: 16, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 65, startBeat: 16, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 17, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 18, durationBeats: 0.9, hand: 'rh' },
      { midi: 76, startBeat: 19, durationBeats: 0.9, hand: 'rh' },
      // Bar 6: G
      { midi: 55, startBeat: 20, durationBeats: 3.8, hand: 'lh', label: 'G' },
      { midi: 74, startBeat: 20, durationBeats: 0.9, hand: 'rh' },
      { midi: 71, startBeat: 21, durationBeats: 0.9, hand: 'rh' },
      { midi: 67, startBeat: 22, durationBeats: 0.9, hand: 'rh' },
      { midi: 71, startBeat: 23, durationBeats: 0.9, hand: 'rh' },
      // Bar 7: Am
      { midi: 57, startBeat: 24, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 72, startBeat: 24, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 25, durationBeats: 0.9, hand: 'rh' },
      { midi: 64, startBeat: 26, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 27, durationBeats: 0.9, hand: 'rh' },
      // Bar 8: C resolve
      { midi: 48, startBeat: 28, durationBeats: 3.8, hand: 'lh', label: 'C' },
      { midi: 67, startBeat: 28, durationBeats: 1.4, hand: 'rh' },
      { midi: 72, startBeat: 29.5, durationBeats: 2.3, hand: 'rh' },
    ],
  },
  {
    id: 'windmill-meadow-waltz',
    title: 'Windmill Meadow Waltz',
    composer: 'Original Studio Waltz',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 102,
    beatsPerBar: 3,
    category: 'classic',
    totalBeats: 24,
    notes: [
      // Bar 1: Fmaj7 (3/4)
      { midi: 53, startBeat: 0, durationBeats: 2.8, hand: 'lh', label: 'Fmaj7' },
      { midi: 69, startBeat: 0, durationBeats: 1.8, hand: 'rh' },
      { midi: 72, startBeat: 2, durationBeats: 0.9, hand: 'rh' },
      // Bar 2: G
      { midi: 55, startBeat: 3, durationBeats: 2.8, hand: 'lh', label: 'G' },
      { midi: 71, startBeat: 3, durationBeats: 1.8, hand: 'rh' },
      { midi: 67, startBeat: 5, durationBeats: 0.9, hand: 'rh' },
      // Bar 3: Em
      { midi: 52, startBeat: 6, durationBeats: 2.8, hand: 'lh', label: 'Em' },
      { midi: 67, startBeat: 6, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
      { midi: 71, startBeat: 8, durationBeats: 0.9, hand: 'rh' },
      // Bar 4: Am
      { midi: 57, startBeat: 9, durationBeats: 2.8, hand: 'lh', label: 'Am' },
      { midi: 72, startBeat: 9, durationBeats: 2.7, hand: 'rh' },
      // Bar 5: Dm
      { midi: 50, startBeat: 12, durationBeats: 2.8, hand: 'lh', label: 'Dm' },
      { midi: 69, startBeat: 12, durationBeats: 0.9, hand: 'rh' },
      { midi: 67, startBeat: 13, durationBeats: 0.9, hand: 'rh' },
      { midi: 65, startBeat: 14, durationBeats: 0.9, hand: 'rh' },
      // Bar 6: G
      { midi: 55, startBeat: 15, durationBeats: 2.8, hand: 'lh', label: 'G' },
      { midi: 67, startBeat: 15, durationBeats: 1.8, hand: 'rh' },
      { midi: 64, startBeat: 17, durationBeats: 0.9, hand: 'rh' },
      // Bar 7: C
      { midi: 48, startBeat: 18, durationBeats: 2.8, hand: 'lh', label: 'C' },
      { midi: 62, startBeat: 18, durationBeats: 0.9, hand: 'rh' },
      { midi: 64, startBeat: 19, durationBeats: 0.9, hand: 'rh' },
      { midi: 67, startBeat: 20, durationBeats: 0.9, hand: 'rh' },
      // Bar 8: C resolve
      { midi: 48, startBeat: 21, durationBeats: 2.8, hand: 'lh', label: 'C' },
      { midi: 60, startBeat: 21, durationBeats: 2.7, hand: 'rh' },
    ],
  },
  {
    id: 'rainy-window-lofi',
    title: 'Rainy Window Lo-Fi',
    composer: 'Original Chill Study Etude',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 78,
    beatsPerBar: 4,
    category: 'vaporwave',
    totalBeats: 32,
    notes: [
      // Bar 1: Dm7
      { midi: 50, startBeat: 0, durationBeats: 3.8, hand: 'lh', label: 'Dm7' },
      { midi: 65, startBeat: 0, durationBeats: 1.4, hand: 'rh' },
      { midi: 69, startBeat: 1.5, durationBeats: 1.4, hand: 'rh' },
      { midi: 67, startBeat: 3, durationBeats: 0.9, hand: 'rh' },
      // Bar 2: G7
      { midi: 55, startBeat: 4, durationBeats: 3.8, hand: 'lh', label: 'G7' },
      { midi: 67, startBeat: 4, durationBeats: 1.8, hand: 'rh' },
      { midi: 65, startBeat: 6, durationBeats: 0.9, hand: 'rh' },
      { midi: 62, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
      // Bar 3: Cmaj7
      { midi: 48, startBeat: 8, durationBeats: 3.8, hand: 'lh', label: 'Cmaj7' },
      { midi: 64, startBeat: 8, durationBeats: 1.8, hand: 'rh' },
      { midi: 67, startBeat: 10, durationBeats: 1.8, hand: 'rh' },
      // Bar 4: Am7
      { midi: 57, startBeat: 12, durationBeats: 3.8, hand: 'lh', label: 'Am7' },
      { midi: 71, startBeat: 12, durationBeats: 1.4, hand: 'rh' },
      { midi: 69, startBeat: 13.5, durationBeats: 2.3, hand: 'rh' },
      // Bar 5: Dm7
      { midi: 50, startBeat: 16, durationBeats: 3.8, hand: 'lh', label: 'Dm7' },
      { midi: 69, startBeat: 16, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 17, durationBeats: 1.4, hand: 'rh' },
      { midi: 69, startBeat: 18.5, durationBeats: 1.3, hand: 'rh' },
      // Bar 6: G7
      { midi: 55, startBeat: 20, durationBeats: 3.8, hand: 'lh', label: 'G7' },
      { midi: 67, startBeat: 20, durationBeats: 1.4, hand: 'rh' },
      { midi: 64, startBeat: 21.5, durationBeats: 1.4, hand: 'rh' },
      { midi: 62, startBeat: 23, durationBeats: 0.9, hand: 'rh' },
      // Bar 7: Fmaj7
      { midi: 53, startBeat: 24, durationBeats: 3.8, hand: 'lh', label: 'Fmaj7' },
      { midi: 64, startBeat: 24, durationBeats: 1.8, hand: 'rh' },
      { midi: 62, startBeat: 26, durationBeats: 1.8, hand: 'rh' },
      // Bar 8: Cmaj7 resolve
      { midi: 48, startBeat: 28, durationBeats: 3.8, hand: 'lh', label: 'Cmaj7' },
      { midi: 60, startBeat: 28, durationBeats: 3.6, hand: 'rh' },
    ],
  },
  {
    id: 'moonlight-castle-nocturne',
    title: 'Moonlight Castle Nocturne',
    composer: 'Original Gothic RPG Etude',
    keyLabel: 'A Minor',
    level: 'Beginner',
    bpm: 92,
    beatsPerBar: 4,
    category: 'jrpg',
    totalBeats: 32,
    notes: [
      // Bar 1: Am
      { midi: 57, startBeat: 0, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 69, startBeat: 0, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 1, durationBeats: 0.9, hand: 'rh' },
      { midi: 76, startBeat: 2, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 3, durationBeats: 0.9, hand: 'rh' },
      // Bar 2: F
      { midi: 53, startBeat: 4, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 69, startBeat: 4, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 5, durationBeats: 0.9, hand: 'rh' },
      { midi: 77, startBeat: 6, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
      // Bar 3: Dm
      { midi: 50, startBeat: 8, durationBeats: 3.8, hand: 'lh', label: 'Dm' },
      { midi: 74, startBeat: 8, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 9, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 10, durationBeats: 0.9, hand: 'rh' },
      { midi: 65, startBeat: 11, durationBeats: 0.9, hand: 'rh' },
      // Bar 4: E
      { midi: 52, startBeat: 12, durationBeats: 3.8, hand: 'lh', label: 'E' },
      { midi: 64, startBeat: 12, durationBeats: 0.9, hand: 'rh' },
      { midi: 68, startBeat: 13, durationBeats: 0.9, hand: 'rh' },
      { midi: 71, startBeat: 14, durationBeats: 1.9, hand: 'rh' },
      // Bar 5: Am
      { midi: 57, startBeat: 16, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 76, startBeat: 16, durationBeats: 1.4, hand: 'rh' },
      { midi: 74, startBeat: 17.5, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 18.5, durationBeats: 1.3, hand: 'rh' },
      // Bar 6: G
      { midi: 55, startBeat: 20, durationBeats: 3.8, hand: 'lh', label: 'G' },
      { midi: 74, startBeat: 20, durationBeats: 1.4, hand: 'rh' },
      { midi: 72, startBeat: 21.5, durationBeats: 0.9, hand: 'rh' },
      { midi: 71, startBeat: 22.5, durationBeats: 1.3, hand: 'rh' },
      // Bar 7: F
      { midi: 53, startBeat: 24, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 72, startBeat: 24, durationBeats: 1.4, hand: 'rh' },
      { midi: 71, startBeat: 25.5, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 26.5, durationBeats: 1.3, hand: 'rh' },
      // Bar 8: Am resolve
      { midi: 57, startBeat: 28, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 68, startBeat: 28, durationBeats: 1.4, hand: 'rh' },
      { midi: 69, startBeat: 29.5, durationBeats: 2.3, hand: 'rh' },
    ],
  },
  {
    id: 'sakura-breeze-lullaby',
    title: 'Sakura Breeze Lullaby',
    composer: 'Original Pentatonic Ballad',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 76,
    beatsPerBar: 4,
    category: 'classic',
    totalBeats: 32,
    notes: [
      // Bar 1: F
      { midi: 53, startBeat: 0, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 69, startBeat: 0, durationBeats: 1.8, hand: 'rh' },
      { midi: 67, startBeat: 2, durationBeats: 0.9, hand: 'rh' },
      { midi: 64, startBeat: 3, durationBeats: 0.9, hand: 'rh' },
      // Bar 2: G
      { midi: 55, startBeat: 4, durationBeats: 3.8, hand: 'lh', label: 'G' },
      { midi: 62, startBeat: 4, durationBeats: 1.8, hand: 'rh' },
      { midi: 64, startBeat: 6, durationBeats: 0.9, hand: 'rh' },
      { midi: 67, startBeat: 7, durationBeats: 0.9, hand: 'rh' },
      // Bar 3: Am
      { midi: 57, startBeat: 8, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 69, startBeat: 8, durationBeats: 1.8, hand: 'rh' },
      { midi: 72, startBeat: 10, durationBeats: 1.8, hand: 'rh' },
      // Bar 4: C
      { midi: 48, startBeat: 12, durationBeats: 3.8, hand: 'lh', label: 'C' },
      { midi: 67, startBeat: 12, durationBeats: 3.6, hand: 'rh' },
      // Bar 5: Dm
      { midi: 50, startBeat: 16, durationBeats: 3.8, hand: 'lh', label: 'Dm' },
      { midi: 69, startBeat: 16, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 17, durationBeats: 0.9, hand: 'rh' },
      { midi: 74, startBeat: 18, durationBeats: 1.8, hand: 'rh' },
      // Bar 6: Em
      { midi: 52, startBeat: 20, durationBeats: 3.8, hand: 'lh', label: 'Em' },
      { midi: 72, startBeat: 20, durationBeats: 1.4, hand: 'rh' },
      { midi: 69, startBeat: 21.5, durationBeats: 1.4, hand: 'rh' },
      { midi: 67, startBeat: 23, durationBeats: 0.9, hand: 'rh' },
      // Bar 7: F
      { midi: 53, startBeat: 24, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 64, startBeat: 24, durationBeats: 1.8, hand: 'rh' },
      { midi: 62, startBeat: 26, durationBeats: 1.8, hand: 'rh' },
      // Bar 8: C resolve
      { midi: 48, startBeat: 28, durationBeats: 3.8, hand: 'lh', label: 'C' },
      { midi: 60, startBeat: 28, durationBeats: 3.6, hand: 'rh' },
    ],
  },
  {
    id: 'sunset-highway-synth',
    title: 'Sunset Highway Synth',
    composer: 'Original Outrun Etude',
    keyLabel: 'A Minor',
    level: 'Beginner',
    bpm: 108,
    beatsPerBar: 4,
    category: 'vaporwave',
    totalBeats: 32,
    notes: [
      // Bar 1: Am
      { midi: 57, startBeat: 0, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 69, startBeat: 0, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 1, durationBeats: 0.9, hand: 'rh' },
      { midi: 76, startBeat: 2, durationBeats: 1.8, hand: 'rh' },
      // Bar 2: F
      { midi: 53, startBeat: 4, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 65, startBeat: 4, durationBeats: 0.9, hand: 'rh' },
      { midi: 69, startBeat: 5, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 6, durationBeats: 1.8, hand: 'rh' },
      // Bar 3: C
      { midi: 48, startBeat: 8, durationBeats: 3.8, hand: 'lh', label: 'C' },
      { midi: 67, startBeat: 8, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 9, durationBeats: 0.9, hand: 'rh' },
      { midi: 76, startBeat: 10, durationBeats: 1.8, hand: 'rh' },
      // Bar 4: G
      { midi: 55, startBeat: 12, durationBeats: 3.8, hand: 'lh', label: 'G' },
      { midi: 74, startBeat: 12, durationBeats: 1.8, hand: 'rh' },
      { midi: 71, startBeat: 14, durationBeats: 1.8, hand: 'rh' },
      // Bar 5: Am
      { midi: 57, startBeat: 16, durationBeats: 3.8, hand: 'lh', label: 'Am' },
      { midi: 72, startBeat: 16, durationBeats: 0.9, hand: 'rh' },
      { midi: 76, startBeat: 17, durationBeats: 0.9, hand: 'rh' },
      { midi: 79, startBeat: 18, durationBeats: 1.8, hand: 'rh' },
      // Bar 6: F
      { midi: 53, startBeat: 20, durationBeats: 3.8, hand: 'lh', label: 'F' },
      { midi: 77, startBeat: 20, durationBeats: 1.4, hand: 'rh' },
      { midi: 76, startBeat: 21.5, durationBeats: 0.9, hand: 'rh' },
      { midi: 72, startBeat: 22.5, durationBeats: 1.3, hand: 'rh' },
      // Bar 7: C
      { midi: 48, startBeat: 24, durationBeats: 3.8, hand: 'lh', label: 'C' },
      { midi: 74, startBeat: 24, durationBeats: 1.8, hand: 'rh' },
      { midi: 72, startBeat: 26, durationBeats: 1.8, hand: 'rh' },
      // Bar 8: G -> Am cadence
      { midi: 55, startBeat: 28, durationBeats: 3.8, hand: 'lh', label: 'G' },
      { midi: 71, startBeat: 28, durationBeats: 1.8, hand: 'rh' },
      { midi: 69, startBeat: 30, durationBeats: 1.8, hand: 'rh' },
    ],
  },
];

export type SongArrangementMode = 'full' | 'easy';

/**
 * Simplifies dense left-hand patterns into a clean 1-note bass anchor per bar
 * so beginners can master melody + harmonic foundation before switching to Full.
 */
export function simplifySongArrangement(
  song: SongDef,
  arrangement: SongArrangementMode,
): SongDef {
  if (arrangement === 'full') return song;
  const bpb = getSongBeatsPerBar(song);
  const rhNotes = song.notes.filter((n) => n.hand === 'rh');
  const lhByBar = new Map<number, SongNoteEvent[]>();

  for (const n of song.notes) {
    if (n.hand !== 'lh') continue;
    const bar = Math.floor(n.startBeat / bpb);
    const list = lhByBar.get(bar) ?? [];
    list.push(n);
    lhByBar.set(bar, list);
  }

  const easyLh: SongNoteEvent[] = [];
  for (const [bar, list] of lhByBar.entries()) {
    list.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    const anchor = list[0];
    const barLabel = list.find((ev) => ev.label)?.label;
    const remaining = Math.max(0.5, song.totalBeats - bar * bpb);
    easyLh.push({
      midi: anchor.midi,
      startBeat: bar * bpb,
      durationBeats: Math.min(bpb * 0.9, remaining),
      hand: 'lh',
      ...(barLabel ? { label: barLabel } : {}),
    });
  }

  return {
    ...song,
    notes: [...rhNotes, ...easyLh].sort(
      (a, b) => a.startBeat - b.startBeat || a.midi - b.midi,
    ),
  };
}

export function getSongBeatsPerBar(song: SongDef): number {
  return song.beatsPerBar && song.beatsPerBar > 0 ? song.beatsPerBar : 4;
}

export function getSongTotalBars(song: SongDef): number {
  return Math.max(1, Math.ceil(song.totalBeats / getSongBeatsPerBar(song)));
}

export function computeLoopBeatBounds(
  song: SongDef,
  startBar: number,
  endBar: number,
): { startBar: number; endBar: number; startBeat: number; endBeat: number } {
  const bpb = getSongBeatsPerBar(song);
  const totalBars = getSongTotalBars(song);
  const safeStart = Math.max(1, Math.min(totalBars, Math.round(startBar)));
  const safeEnd = Math.max(safeStart, Math.min(totalBars, Math.round(endBar)));
  return {
    startBar: safeStart,
    endBar: safeEnd,
    startBeat: (safeStart - 1) * bpb,
    endBeat: Math.min(song.totalBeats, safeEnd * bpb),
  };
}

export function computeNextAutoSpeed(
  currentScale: number,
  step = 0.05,
  maxScale = 1.0,
): number {
  if (currentScale >= maxScale) return currentScale;
  return Math.min(maxScale, Math.round((currentScale + step) * 100) / 100);
}

export function filterSongNotes(song: SongDef, handFilter: HandFilter): SongNoteEvent[] {
  if (handFilter === 'both') return song.notes;
  return song.notes.filter((n) => n.hand === handFilter);
}

export function groupSongCheckpoints(notes: readonly SongNoteEvent[]): SongCheckpoint[] {
  const byBeat = new Map<number, { midis: Set<number>; label?: string }>();
  for (const n of notes) {
    const key = Math.round(n.startBeat * 100) / 100;
    const entry = byBeat.get(key) ?? { midis: new Set<number>() };
    entry.midis.add(n.midi);
    if (n.label && !entry.label) entry.label = n.label;
    byBeat.set(key, entry);
  }

  return Array.from(byBeat.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([beat, val]) => {
      const midis = Array.from(val.midis).sort((a, b) => a - b);
      return {
        beat,
        midis,
        pitchClasses: new Set(midis.map((m) => normalizePc(m))),
        chordLabel: val.label,
      };
    });
}

export function checkSongCheckpoint(
  checkpoint: SongCheckpoint,
  activeMidis: ReadonlySet<number>,
  matchByPitchClass = false,
): boolean {
  if (matchByPitchClass) {
    const activePcs = new Set<number>();
    for (const m of activeMidis) activePcs.add(normalizePc(m));
    for (const pc of checkpoint.pitchClasses) {
      if (!activePcs.has(pc)) return false;
    }
    return true;
  }
  return checkpoint.midis.every((m) => activeMidis.has(m));
}
