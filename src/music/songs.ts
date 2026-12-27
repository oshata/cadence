import { normalizePc } from './theory';

export type HandFilter = 'both' | 'rh' | 'lh';

export interface SongNoteEvent {
  midi: number;
  startBeat: number;
  durationBeats: number;
  hand: 'rh' | 'lh';
  label?: string;
}

export interface SongDef {
  id: string;
  title: string;
  composer: string;
  keyLabel: string;
  level: 'Beginner' | 'Intermediate';
  bpm: number;
  totalBeats: number;
  notes: SongNoteEvent[];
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

export const SONGS: readonly SongDef[] = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'L. van Beethoven',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 100,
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
    totalBeats: 32,
    notes: AUTUMN_JAZZ,
  },
  {
    id: 'crystal-prelude',
    title: 'Crystal Prelude (RPG)',
    composer: 'Original JRPG Etude',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: 92,
    totalBeats: 32,
    notes: CRYSTAL_PRELUDE,
  },
  {
    id: 'chrono-waltz',
    title: 'Chrono Waltz (3/4)',
    composer: 'Original JRPG Etude',
    keyLabel: 'D Dorian',
    level: 'Intermediate',
    bpm: 112,
    totalBeats: 24,
    notes: CHRONO_WALTZ,
  },
  {
    id: 'airship-overture',
    title: 'Airship Overture',
    composer: 'Original JRPG Etude',
    keyLabel: 'C Major (♭VI–♭VII–I)',
    level: 'Intermediate',
    bpm: 108,
    totalBeats: 20,
    notes: AIRSHIP_OVERTURE,
  },
];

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
