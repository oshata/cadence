import {
  ChordQualityId,
  NoteSpelling,
  PitchClass,
  SpelledNote,
  makeSpelledNote,
  normalizePc,
  resolveRootSpelling,
  spellChordNote,
} from './theory';

export type ScaleId =
  | 'major'
  | 'natural_minor'
  | 'harmonic_minor'
  | 'major_pentatonic'
  | 'minor_pentatonic'
  | 'blues'
  | 'dorian'
  | 'mixolydian';

export interface ScaleDef {
  id: ScaleId;
  name: string;
  intervals: number[];
  diatonicSteps: number[];
  degreeLabels: string[];
  description: string;
  pattern: string;
  rhFingering?: number[];
  lhFingering?: number[];
  diatonicQualities?: {
    roman: string;
    triad: ChordQualityId;
    seventh: ChordQualityId;
  }[];
}

export interface DiatonicChord {
  degree: number;
  roman: string;
  rootPc: PitchClass;
  rootName: string;
  qualityId: ChordQualityId;
  seventhQualityId: ChordQualityId;
  symbol: string;
  seventhSymbol: string;
}

export interface BuiltScale {
  root: NoteSpelling;
  scale: ScaleDef;
  notes: SpelledNote[];
  pitchClasses: Set<number>;
  diatonicChords: DiatonicChord[];
}

export const SCALES: readonly ScaleDef[] = [
  {
    id: 'major',
    name: 'Major (Ionian)',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    diatonicSteps: [0, 1, 2, 3, 4, 5, 6],
    degreeLabels: ['1', '2', '3', '4', '5', '6', '7'],
    description: 'Bright, balanced parent scale behind most Western melodies and chords.',
    pattern: 'W – W – H – W – W – W – H',
    rhFingering: [1, 2, 3, 1, 2, 3, 4, 5],
    lhFingering: [5, 4, 3, 2, 1, 3, 2, 1],
    diatonicQualities: [
      { roman: 'I', triad: 'major', seventh: 'maj7' },
      { roman: 'ii', triad: 'minor', seventh: 'min7' },
      { roman: 'iii', triad: 'minor', seventh: 'min7' },
      { roman: 'IV', triad: 'major', seventh: 'maj7' },
      { roman: 'V', triad: 'major', seventh: 'dom7' },
      { roman: 'vi', triad: 'minor', seventh: 'min7' },
      { roman: 'vii°', triad: 'dim', seventh: 'm7b5' },
    ],
  },
  {
    id: 'natural_minor',
    name: 'Natural Minor (Aeolian)',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    diatonicSteps: [0, 1, 2, 3, 4, 5, 6],
    degreeLabels: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
    description: 'Poignant, expressive minor scale sharing notes with its relative major.',
    pattern: 'W – H – W – W – H – W – W',
    rhFingering: [1, 2, 3, 1, 2, 3, 4, 5],
    lhFingering: [5, 4, 3, 2, 1, 3, 2, 1],
    diatonicQualities: [
      { roman: 'i', triad: 'minor', seventh: 'min7' },
      { roman: 'ii°', triad: 'dim', seventh: 'm7b5' },
      { roman: '♭III', triad: 'major', seventh: 'maj7' },
      { roman: 'iv', triad: 'minor', seventh: 'min7' },
      { roman: 'v', triad: 'minor', seventh: 'min7' },
      { roman: '♭VI', triad: 'major', seventh: 'maj7' },
      { roman: '♭VII', triad: 'major', seventh: 'dom7' },
    ],
  },
  {
    id: 'harmonic_minor',
    name: 'Harmonic Minor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    diatonicSteps: [0, 1, 2, 3, 4, 5, 6],
    degreeLabels: ['1', '2', '♭3', '4', '5', '♭6', '7'],
    description: 'Raises the 7th degree to create a powerful V7 dominant chord resolving to i.',
    pattern: 'W – H – W – W – H – A2 – H',
    rhFingering: [1, 2, 3, 1, 2, 3, 4, 5],
    lhFingering: [5, 4, 3, 2, 1, 3, 2, 1],
    diatonicQualities: [
      { roman: 'i', triad: 'minor', seventh: 'mMaj7' },
      { roman: 'ii°', triad: 'dim', seventh: 'm7b5' },
      { roman: '♭III+', triad: 'aug', seventh: 'maj7' },
      { roman: 'iv', triad: 'minor', seventh: 'min7' },
      { roman: 'V', triad: 'major', seventh: 'dom7' },
      { roman: '♭VI', triad: 'major', seventh: 'maj7' },
      { roman: 'vii°', triad: 'dim', seventh: 'dim7' },
    ],
  },
  {
    id: 'major_pentatonic',
    name: 'Major Pentatonic',
    intervals: [0, 2, 4, 7, 9],
    diatonicSteps: [0, 1, 2, 4, 5],
    degreeLabels: ['1', '2', '3', '5', '6'],
    description: 'Five-note joyful scale with no dissonant semitones — great for improvisation.',
    pattern: 'W – W – m3 – W – m3',
    rhFingering: [1, 2, 3, 1, 2, 3],
    lhFingering: [5, 3, 2, 1, 3, 1],
  },
  {
    id: 'minor_pentatonic',
    name: 'Minor Pentatonic',
    intervals: [0, 3, 5, 7, 10],
    diatonicSteps: [0, 2, 3, 4, 6],
    degreeLabels: ['1', '♭3', '4', '5', '♭7'],
    description: 'Essential five-note scale for rock, blues, soul, and pop soloing.',
    pattern: 'm3 – W – W – m3 – W',
    rhFingering: [1, 2, 3, 1, 2, 3],
    lhFingering: [5, 4, 2, 1, 2, 1],
  },
  {
    id: 'blues',
    name: 'Blues Scale',
    intervals: [0, 3, 5, 6, 7, 10],
    diatonicSteps: [0, 2, 3, 3, 4, 6],
    degreeLabels: ['1', '♭3', '4', '♭5', '5', '♭7'],
    description: 'Minor pentatonic plus the gritty "blue note" (♭5) for expressive bends.',
    pattern: 'm3 – W – H – H – m3 – W',
    rhFingering: [1, 2, 3, 4, 1, 2, 3],
    lhFingering: [5, 4, 3, 2, 1, 2, 1],
  },
  {
    id: 'dorian',
    name: 'Dorian Mode',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    diatonicSteps: [0, 1, 2, 3, 4, 5, 6],
    degreeLabels: ['1', '2', '♭3', '4', '5', '6', '♭7'],
    description: 'Cool, soulful minor mode with a raised natural 6th — loved in jazz and funk.',
    pattern: 'W – H – W – W – W – H – W',
    rhFingering: [1, 2, 3, 1, 2, 3, 4, 5],
    lhFingering: [5, 4, 3, 2, 1, 3, 2, 1],
    diatonicQualities: [
      { roman: 'i', triad: 'minor', seventh: 'min7' },
      { roman: 'ii', triad: 'minor', seventh: 'min7' },
      { roman: '♭III', triad: 'major', seventh: 'maj7' },
      { roman: 'IV', triad: 'major', seventh: 'dom7' },
      { roman: 'v', triad: 'minor', seventh: 'min7' },
      { roman: 'vi°', triad: 'dim', seventh: 'm7b5' },
      { roman: '♭VII', triad: 'major', seventh: 'maj7' },
    ],
  },
  {
    id: 'mixolydian',
    name: 'Mixolydian Mode',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    diatonicSteps: [0, 1, 2, 3, 4, 5, 6],
    degreeLabels: ['1', '2', '3', '4', '5', '6', '♭7'],
    description: 'Major scale with a relaxed ♭7 — classic for rock anthems and dominant vamps.',
    pattern: 'W – W – H – W – W – H – W',
    rhFingering: [1, 2, 3, 1, 2, 3, 4, 5],
    lhFingering: [5, 4, 3, 2, 1, 3, 2, 1],
    diatonicQualities: [
      { roman: 'I', triad: 'major', seventh: 'dom7' },
      { roman: 'ii', triad: 'minor', seventh: 'min7' },
      { roman: 'iii°', triad: 'dim', seventh: 'm7b5' },
      { roman: 'IV', triad: 'major', seventh: 'maj7' },
      { roman: 'v', triad: 'minor', seventh: 'min7' },
      { roman: 'vi', triad: 'minor', seventh: 'min7' },
      { roman: '♭VII', triad: 'major', seventh: 'maj7' },
    ],
  },
];

const SCALE_MAP: Readonly<Record<ScaleId, ScaleDef>> = SCALES.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<ScaleId, ScaleDef>,
);

const QUALITY_SYMBOLS: Readonly<Record<ChordQualityId, string>> = {
  major: '',
  minor: 'm',
  dim: 'dim',
  aug: 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  maj7: 'maj7',
  dom7: '7',
  min7: 'm7',
  m7b5: 'm7♭5',
  dim7: 'dim7',
  mMaj7: 'm(maj7)',
  add9: 'add9',
  maj6: '6',
  min6: 'm6',
  maj9: 'maj9',
  dom9: '9',
  min9: 'm9',
  power: '5',
};

export function buildScale(rootPcInput: number, scaleId: ScaleId, baseOctave = 4): BuiltScale {
  const rootPc = normalizePc(rootPcInput);
  const scale = SCALE_MAP[scaleId];
  const isMinorish =
    scaleId === 'natural_minor' ||
    scaleId === 'harmonic_minor' ||
    scaleId === 'minor_pentatonic' ||
    scaleId === 'blues' ||
    scaleId === 'dorian';
  const root = resolveRootSpelling(rootPc, isMinorish ? 'minor' : 'major', 'auto');
  const baseMidi = (baseOctave + 1) * 12 + rootPc;

  const notes = scale.intervals.map((semitones, i) => {
    const spelling = spellChordNote(root, scale.diatonicSteps[i], semitones);
    return makeSpelledNote(baseMidi + semitones, spelling);
  });

  // Add octave tonic at top for playback completeness
  const topTonic = makeSpelledNote(baseMidi + 12, root);
  const notesWithOctave = [...notes, topTonic];
  const pitchClasses = new Set(notes.map((n) => n.pitchClass));

  const diatonicChords: DiatonicChord[] = scale.diatonicQualities
    ? scale.diatonicQualities.map((dq, i) => ({
        degree: i + 1,
        roman: dq.roman,
        rootPc: notes[i].pitchClass,
        rootName: notes[i].name,
        qualityId: dq.triad,
        seventhQualityId: dq.seventh,
        symbol: `${notes[i].name}${QUALITY_SYMBOLS[dq.triad]}`,
        seventhSymbol: `${notes[i].name}${QUALITY_SYMBOLS[dq.seventh]}`,
      }))
    : [];

  return {
    root,
    scale,
    notes: notesWithOctave,
    pitchClasses,
    diatonicChords,
  };
}
