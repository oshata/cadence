export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export type Accidental = -2 | -1 | 0 | 1 | 2;
export type SimpleAccidental = -1 | 0 | 1;
export type SpellingPreference = 'sharp' | 'flat' | 'auto';

export interface NoteSpelling {
  letter: Letter;
  accidental: SimpleAccidental;
  pitchClass: PitchClass;
  name: string;
}

export interface SpelledNote extends NoteSpelling {
  midi: number;
  octave: number;
  label: string;
  staffStep: number;
}

export interface ChordInterval {
  semitones: number;
  diatonicStep: number;
  label: string;
}

export type ChordCategory = 'triads' | 'sevenths' | 'extended';

export type ChordQualityId =
  | 'major'
  | 'minor'
  | 'dim'
  | 'aug'
  | 'sus2'
  | 'sus4'
  | 'maj7'
  | 'dom7'
  | 'min7'
  | 'm7b5'
  | 'dim7'
  | 'mMaj7'
  | 'add9'
  | 'maj6'
  | 'min6'
  | 'maj9'
  | 'dom9'
  | 'min9'
  | 'power';

export interface ChordQualityDef {
  id: ChordQualityId;
  name: string;
  symbol: string;
  category: ChordCategory;
  intervals: ChordInterval[];
  mood: string;
  formula: string;
}

export interface ChordVoicing {
  symbol: string;
  slashSymbol: string;
  fullName: string;
  root: NoteSpelling;
  quality: ChordQualityDef;
  inversion: number;
  inversionName: string;
  notes: SpelledNote[];
  intervalLabels: string[];
  rhFingering: number[];
  lhFingering: number[];
}

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export const LETTER_INDEX: Readonly<Record<Letter, number>> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

export const LETTER_TO_PC: Readonly<Record<Letter, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);

export function normalizePc(value: number): PitchClass {
  return (((value % 12) + 12) % 12) as PitchClass;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PCS.has(normalizePc(midi));
}

export function accidentalSymbol(acc: number): string {
  if (acc === 1) return '♯';
  if (acc === -1) return '♭';
  if (acc === 2) return '𝄪';
  if (acc === -2) return '𝄫';
  return '';
}

export function staffStepFromSpelling(letter: Letter, octave: number): number {
  return octave * 7 + LETTER_INDEX[letter];
}

export interface RootOption {
  pc: PitchClass;
  label: string;
  sharpName: string;
  flatName: string;
}

export const CHROMATIC_ROOTS: readonly RootOption[] = [
  { pc: 0, label: 'C', sharpName: 'C', flatName: 'C' },
  { pc: 1, label: 'C♯ / D♭', sharpName: 'C♯', flatName: 'D♭' },
  { pc: 2, label: 'D', sharpName: 'D', flatName: 'D' },
  { pc: 3, label: 'E♭', sharpName: 'D♯', flatName: 'E♭' },
  { pc: 4, label: 'E', sharpName: 'E', flatName: 'E' },
  { pc: 5, label: 'F', sharpName: 'F', flatName: 'F' },
  { pc: 6, label: 'F♯ / G♭', sharpName: 'F♯', flatName: 'G♭' },
  { pc: 7, label: 'G', sharpName: 'G', flatName: 'G' },
  { pc: 8, label: 'A♭', sharpName: 'G♯', flatName: 'A♭' },
  { pc: 9, label: 'A', sharpName: 'A', flatName: 'A' },
  { pc: 10, label: 'B♭', sharpName: 'A♯', flatName: 'B♭' },
  { pc: 11, label: 'B', sharpName: 'B', flatName: 'B' },
];

const SHARP_SPELLINGS: readonly { letter: Letter; accidental: SimpleAccidental }[] = [
  { letter: 'C', accidental: 0 },
  { letter: 'C', accidental: 1 },
  { letter: 'D', accidental: 0 },
  { letter: 'D', accidental: 1 },
  { letter: 'E', accidental: 0 },
  { letter: 'F', accidental: 0 },
  { letter: 'F', accidental: 1 },
  { letter: 'G', accidental: 0 },
  { letter: 'G', accidental: 1 },
  { letter: 'A', accidental: 0 },
  { letter: 'A', accidental: 1 },
  { letter: 'B', accidental: 0 },
];

const FLAT_SPELLINGS: readonly { letter: Letter; accidental: SimpleAccidental }[] = [
  { letter: 'C', accidental: 0 },
  { letter: 'D', accidental: -1 },
  { letter: 'D', accidental: 0 },
  { letter: 'E', accidental: -1 },
  { letter: 'E', accidental: 0 },
  { letter: 'F', accidental: 0 },
  { letter: 'G', accidental: -1 },
  { letter: 'G', accidental: 0 },
  { letter: 'A', accidental: -1 },
  { letter: 'A', accidental: 0 },
  { letter: 'B', accidental: -1 },
  { letter: 'B', accidental: 0 },
];

const MINOR_STYLE_QUALITIES = new Set<ChordQualityId>([
  'minor',
  'dim',
  'min7',
  'm7b5',
  'dim7',
  'mMaj7',
  'min6',
  'min9',
]);

export function resolveRootSpelling(
  rootPc: number,
  qualityId: ChordQualityId = 'major',
  pref: SpellingPreference = 'auto',
): NoteSpelling {
  const pc = normalizePc(rootPc);
  let useFlat = false;

  if (pref === 'flat') {
    useFlat = true;
  } else if (pref === 'sharp') {
    useFlat = false;
  } else {
    const isMinorish = MINOR_STYLE_QUALITIES.has(qualityId);
    if (pc === 3 || pc === 10) {
      // Eb and Bb are standard in both major and minor
      useFlat = true;
    } else if (pc === 1) {
      // Db major, C# minor
      useFlat = !isMinorish;
    } else if (pc === 8) {
      // Ab major, G# minor
      useFlat = !isMinorish;
    } else if (pc === 6) {
      // F# preferred in most piano chord contexts
      useFlat = false;
    }
  }

  const pick = useFlat ? FLAT_SPELLINGS[pc] : SHARP_SPELLINGS[pc];
  return {
    letter: pick.letter,
    accidental: pick.accidental,
    pitchClass: pc,
    name: `${pick.letter}${accidentalSymbol(pick.accidental)}`,
  };
}

export function spellPitchClassSimple(
  pcInput: number,
  pref: SpellingPreference = 'sharp',
): NoteSpelling {
  const pc = normalizePc(pcInput);
  const pick = pref === 'flat' ? FLAT_SPELLINGS[pc] : SHARP_SPELLINGS[pc];
  return {
    letter: pick.letter,
    accidental: pick.accidental,
    pitchClass: pc,
    name: `${pick.letter}${accidentalSymbol(pick.accidental)}`,
  };
}

export function spellChordNote(
  root: NoteSpelling,
  diatonicStep: number,
  semitones: number,
): NoteSpelling {
  const targetPc = normalizePc(root.pitchClass + semitones);
  const rootLetterIdx = LETTER_INDEX[root.letter];
  const targetLetter = LETTERS[(rootLetterIdx + diatonicStep) % 7];
  const basePc = LETTER_TO_PC[targetLetter];

  // Shortest signed chromatic distance from natural letter to target pitch class
  let delta = (targetPc - basePc + 12) % 12;
  if (delta > 6) delta -= 12;

  if (delta >= -1 && delta <= 1) {
    const acc = delta as SimpleAccidental;
    return {
      letter: targetLetter,
      accidental: acc,
      pitchClass: targetPc,
      name: `${targetLetter}${accidentalSymbol(acc)}`,
    };
  }

  // Simplify double accidentals (e.g. bb7 in dim7 or E#/Fb edge cases) to readable spelling
  return spellPitchClassSimple(targetPc, delta < 0 ? 'flat' : 'sharp');
}

export function makeSpelledNote(midi: number, spelling: NoteSpelling): SpelledNote {
  // Adjust octave boundary if spelled B# (pc 0 in lower octave) or Cb (pc 11 in upper octave)
  let octave = Math.floor(midi / 12) - 1;
  if (spelling.letter === 'C' && spelling.accidental === -1 && normalizePc(midi) === 11) {
    octave += 1;
  } else if (spelling.letter === 'B' && spelling.accidental === 1 && normalizePc(midi) === 0) {
    octave -= 1;
  }

  return {
    ...spelling,
    midi,
    octave,
    label: `${spelling.name}${octave}`,
    staffStep: staffStepFromSpelling(spelling.letter, octave),
  };
}

export function formatMidiSimple(midi: number, pref: SpellingPreference = 'sharp'): SpelledNote {
  return makeSpelledNote(midi, spellPitchClassSimple(midi, pref));
}

export const CHORD_QUALITIES: readonly ChordQualityDef[] = [
  // Triads
  {
    id: 'major',
    name: 'Major',
    symbol: '',
    category: 'triads',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
    ],
    mood: 'Bright, stable, and resolved — the foundation of pop and classical harmony.',
    formula: '1 – 3 – 5',
  },
  {
    id: 'minor',
    name: 'Minor',
    symbol: 'm',
    category: 'triads',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
    ],
    mood: 'Warm, reflective, and expressive — created by lowering the major 3rd one semitone.',
    formula: '1 – ♭3 – 5',
  },
  {
    id: 'dim',
    name: 'Diminished',
    symbol: 'dim',
    category: 'triads',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 6, diatonicStep: 4, label: '♭5' },
    ],
    mood: 'Tense and dramatic — stacked minor thirds that pull strongly toward resolution.',
    formula: '1 – ♭3 – ♭5',
  },
  {
    id: 'aug',
    name: 'Augmented',
    symbol: 'aug',
    category: 'triads',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 8, diatonicStep: 4, label: '♯5' },
    ],
    mood: 'Dreamy and floating — symmetrical major thirds ideal for chromatic turnarounds.',
    formula: '1 – 3 – ♯5',
  },
  {
    id: 'sus2',
    name: 'Suspended 2nd',
    symbol: 'sus2',
    category: 'triads',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 2, diatonicStep: 1, label: '2' },
      { semitones: 7, diatonicStep: 4, label: '5' },
    ],
    mood: 'Open and airy — replaces the 3rd with a 2nd for a modern ambient feel.',
    formula: '1 – 2 – 5',
  },
  {
    id: 'sus4',
    name: 'Suspended 4th',
    symbol: 'sus4',
    category: 'triads',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 5, diatonicStep: 3, label: '4' },
      { semitones: 7, diatonicStep: 4, label: '5' },
    ],
    mood: 'Anticipatory and uplifting — wants to settle gracefully down to the major 3rd.',
    formula: '1 – 4 – 5',
  },
  // Sevenths
  {
    id: 'maj7',
    name: 'Major 7th',
    symbol: 'maj7',
    category: 'sevenths',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 11, diatonicStep: 6, label: '7' },
    ],
    mood: 'Lush, nostalgic, and serene — a signature voicing in jazz, neo-soul, and lo-fi.',
    formula: '1 – 3 – 5 – 7',
  },
  {
    id: 'dom7',
    name: 'Dominant 7th',
    symbol: '7',
    category: 'sevenths',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 10, diatonicStep: 6, label: '♭7' },
    ],
    mood: 'Bluesy and forward-moving — the tritone between 3 and ♭7 drives V → I cadences.',
    formula: '1 – 3 – 5 – ♭7',
  },
  {
    id: 'min7',
    name: 'Minor 7th',
    symbol: 'm7',
    category: 'sevenths',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 10, diatonicStep: 6, label: '♭7' },
    ],
    mood: 'Smooth, soulful, and mellow — softens the minor triad for R&B and jazz.',
    formula: '1 – ♭3 – 5 – ♭7',
  },
  {
    id: 'm7b5',
    name: 'Half-Diminished',
    symbol: 'm7♭5',
    category: 'sevenths',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 6, diatonicStep: 4, label: '♭5' },
      { semitones: 10, diatonicStep: 6, label: '♭7' },
    ],
    mood: 'Bittersweet and poised — serves as the ii chord in minor-key jazz turnarounds.',
    formula: '1 – ♭3 – ♭5 – ♭7',
  },
  {
    id: 'dim7',
    name: 'Diminished 7th',
    symbol: 'dim7',
    category: 'sevenths',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 6, diatonicStep: 4, label: '♭5' },
      { semitones: 9, diatonicStep: 6, label: '𝄫7' },
    ],
    mood: 'Classic cinematic suspense — symmetrical every minor 3rd across the keyboard.',
    formula: '1 – ♭3 – ♭5 – 𝄫7',
  },
  {
    id: 'mMaj7',
    name: 'Minor-Major 7th',
    symbol: 'm(maj7)',
    category: 'sevenths',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 11, diatonicStep: 6, label: '7' },
    ],
    mood: 'Noir and mysterious — iconic spy-film ending chord with poignant tension.',
    formula: '1 – ♭3 – 5 – 7',
  },
  // Extended & Color
  {
    id: 'add9',
    name: 'Add 9',
    symbol: 'add9',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 14, diatonicStep: 1, label: '9' },
    ],
    mood: 'Sparkling and heartfelt — adds warmth to a major triad without the 7th.',
    formula: '1 – 3 – 5 – 9',
  },
  {
    id: 'maj6',
    name: 'Major 6th',
    symbol: '6',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 9, diatonicStep: 5, label: '6' },
    ],
    mood: 'Vintage, buoyant, and sunny — popular in swing, bossa nova, and ballads.',
    formula: '1 – 3 – 5 – 6',
  },
  {
    id: 'min6',
    name: 'Minor 6th',
    symbol: 'm6',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 9, diatonicStep: 5, label: '6' },
    ],
    mood: 'Wistful and velvety — a hallmark Dorian color in film scores and jazz.',
    formula: '1 – ♭3 – 5 – 6',
  },
  {
    id: 'maj9',
    name: 'Major 9th',
    symbol: 'maj9',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 11, diatonicStep: 6, label: '7' },
      { semitones: 14, diatonicStep: 1, label: '9' },
    ],
    mood: 'Expansive and luminous — lush five-note chord for rich ballads and R&B.',
    formula: '1 – 3 – 5 – 7 – 9',
  },
  {
    id: 'dom9',
    name: 'Dominant 9th',
    symbol: '9',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 4, diatonicStep: 2, label: '3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 10, diatonicStep: 6, label: '♭7' },
      { semitones: 14, diatonicStep: 1, label: '9' },
    ],
    mood: 'Funky, energetic, and sophisticated — adds sparkle to blues and funk grooves.',
    formula: '1 – 3 – 5 – ♭7 – 9',
  },
  {
    id: 'min9',
    name: 'Minor 9th',
    symbol: 'm9',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 3, diatonicStep: 2, label: '♭3' },
      { semitones: 7, diatonicStep: 4, label: '5' },
      { semitones: 10, diatonicStep: 6, label: '♭7' },
      { semitones: 14, diatonicStep: 1, label: '9' },
    ],
    mood: 'Silky and hypnotic — quintessential modern neo-soul and jazz piano harmony.',
    formula: '1 – ♭3 – 5 – ♭7 – 9',
  },
  {
    id: 'power',
    name: 'Power Chord',
    symbol: '5',
    category: 'extended',
    intervals: [
      { semitones: 0, diatonicStep: 0, label: '1' },
      { semitones: 7, diatonicStep: 4, label: '5' },
    ],
    mood: 'Bold and neutral — no 3rd, so it fits cleanly over major or minor melodies.',
    formula: '1 – 5',
  },
];

export const CHORD_QUALITY_MAP: Readonly<Record<ChordQualityId, ChordQualityDef>> =
  CHORD_QUALITIES.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<ChordQualityId, ChordQualityDef>,
  );

export function getInversionName(inversion: number): string {
  if (inversion === 0) return 'Root position';
  if (inversion === 1) return '1st inversion';
  if (inversion === 2) return '2nd inversion';
  if (inversion === 3) return '3rd inversion';
  return `${inversion}th inversion`;
}

export function getChordFingerings(
  noteCount: number,
  inversion: number,
): { rh: number[]; lh: number[] } {
  if (noteCount <= 1) return { rh: [1], lh: [1] };
  if (noteCount === 2) return { rh: [1, 5], lh: [5, 1] };
  if (noteCount === 3) {
    if (inversion === 1) return { rh: [1, 2, 5], lh: [5, 3, 1] };
    if (inversion === 2) return { rh: [1, 3, 5], lh: [5, 2, 1] };
    return { rh: [1, 3, 5], lh: [5, 3, 1] };
  }
  if (noteCount === 4) {
    if (inversion === 1) return { rh: [1, 2, 3, 5], lh: [5, 3, 2, 1] };
    if (inversion === 2) return { rh: [1, 2, 4, 5], lh: [5, 4, 2, 1] };
    if (inversion === 3) return { rh: [1, 2, 3, 5], lh: [5, 3, 2, 1] };
    return { rh: [1, 2, 3, 5], lh: [5, 3, 2, 1] };
  }
  // 5-note chords
  return { rh: [1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1] };
}

export function buildChordVoicing(
  rootPcInput: number,
  qualityId: ChordQualityId,
  options?: {
    inversion?: number;
    baseOctave?: number;
    spellingPref?: SpellingPreference;
    maxMidi?: number;
  },
): ChordVoicing {
  const rootPc = normalizePc(rootPcInput);
  const quality = CHORD_QUALITY_MAP[qualityId];
  const root = resolveRootSpelling(rootPc, qualityId, options?.spellingPref ?? 'auto');
  const maxInv = Math.max(0, quality.intervals.length - 1);
  const inversion = Math.max(0, Math.min(options?.inversion ?? 0, maxInv));
  const baseOctave = options?.baseOctave ?? 4;
  const maxMidi = options?.maxMidi ?? 84;

  const rootMidi = (baseOctave + 1) * 12 + rootPc;

  const rawEntries = quality.intervals.map((interval, idx) => {
    const rotated = idx < inversion;
    const midi = rootMidi + interval.semitones + (rotated ? 12 : 0);
    const spelling = spellChordNote(root, interval.diatonicStep, interval.semitones);
    return { midi, spelling, intervalLabel: interval.label };
  });

  rawEntries.sort((a, b) => a.midi - b.midi);

  // Keep highest note comfortably inside the visible keyboard range
  while (rawEntries[rawEntries.length - 1].midi > maxMidi && rawEntries[0].midi - 12 >= 36) {
    for (const entry of rawEntries) {
      entry.midi -= 12;
    }
  }

  const notes = rawEntries.map((e) => makeSpelledNote(e.midi, e.spelling));
  const intervalLabels = rawEntries.map((e) => e.intervalLabel);
  const symbol = `${root.name}${quality.symbol}`;
  const bassNote = notes[0];
  const slashSymbol = inversion > 0 ? `${symbol}/${bassNote.name}` : symbol;
  const inversionName = getInversionName(inversion);
  const { rh, lh } = getChordFingerings(notes.length, inversion);

  return {
    symbol,
    slashSymbol,
    fullName: `${root.name} ${quality.name}`,
    root,
    quality,
    inversion,
    inversionName,
    notes,
    intervalLabels,
    rhFingering: rh.slice(0, notes.length),
    lhFingering: lh.slice(0, notes.length),
  };
}
