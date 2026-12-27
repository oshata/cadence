import { buildScale } from './scales';
import { makeSpelledNote, staffStepFromSpelling, type SpelledNote } from './theory';

export type SightPhraseKeyId = 'C' | 'G' | 'F' | 'D' | 'Bb' | 'A' | 'Eb' | 'Am' | 'Em' | 'Dm';
export type SightClefMode = 'treble' | 'bass' | 'grand';
export type SightTierId = 'landmarks' | 'intervals' | 'triads' | 'jrpg';

export interface SightTierDef {
  id: SightTierId;
  label: string;
  description: string;
}

export const SIGHT_TIERS: readonly SightTierDef[] = [
  {
    id: 'landmarks',
    label: '1. Landmarks',
    description: 'Anchor notes (C, G, F) and gentle steps within a 5-finger position.',
  },
  {
    id: 'intervals',
    label: '2. Intervals',
    description: 'Stepwise motion mixed with 3rds, 4ths, and 5ths across one octave.',
  },
  {
    id: 'triads',
    label: '3. Triad Arpeggios',
    description: 'Broken tonic, subdominant, and dominant triads in the selected key.',
  },
  {
    id: 'jrpg',
    label: '4. JRPG Melodies',
    description: 'Expressive fantasy leaps (6ths, 7ths, and soaring octaves).',
  },
];

export interface SightPhraseKeyDef {
  id: SightPhraseKeyId;
  label: string;
  rootPc: number;
  scaleId: 'major' | 'natural_minor';
  accidentals: number; // +sharps, -flats
  accidentalType: 'sharp' | 'flat' | 'none';
  trebleAccSteps: number[]; // Staff steps for key signature symbols
  bassAccSteps: number[];
}

export const SIGHT_PHRASE_KEYS: readonly SightPhraseKeyDef[] = [
  {
    id: 'C',
    label: 'C Major (0♯/♭)',
    rootPc: 0,
    scaleId: 'major',
    accidentals: 0,
    accidentalType: 'none',
    trebleAccSteps: [],
    bassAccSteps: [],
  },
  {
    id: 'G',
    label: 'G Major (1♯)',
    rootPc: 7,
    scaleId: 'major',
    accidentals: 1,
    accidentalType: 'sharp',
    trebleAccSteps: [staffStepFromSpelling('F', 5)],
    bassAccSteps: [staffStepFromSpelling('F', 3)],
  },
  {
    id: 'F',
    label: 'F Major (1♭)',
    rootPc: 5,
    scaleId: 'major',
    accidentals: -1,
    accidentalType: 'flat',
    trebleAccSteps: [staffStepFromSpelling('B', 4)],
    bassAccSteps: [staffStepFromSpelling('B', 2)],
  },
  {
    id: 'D',
    label: 'D Major (2♯)',
    rootPc: 2,
    scaleId: 'major',
    accidentals: 2,
    accidentalType: 'sharp',
    trebleAccSteps: [staffStepFromSpelling('F', 5), staffStepFromSpelling('C', 5)],
    bassAccSteps: [staffStepFromSpelling('F', 3), staffStepFromSpelling('C', 3)],
  },
  {
    id: 'Bb',
    label: 'B♭ Major (2♭)',
    rootPc: 10,
    scaleId: 'major',
    accidentals: -2,
    accidentalType: 'flat',
    trebleAccSteps: [staffStepFromSpelling('B', 4), staffStepFromSpelling('E', 5)],
    bassAccSteps: [staffStepFromSpelling('B', 2), staffStepFromSpelling('E', 3)],
  },
  {
    id: 'A',
    label: 'A Major (3♯)',
    rootPc: 9,
    scaleId: 'major',
    accidentals: 3,
    accidentalType: 'sharp',
    trebleAccSteps: [
      staffStepFromSpelling('F', 5),
      staffStepFromSpelling('C', 5),
      staffStepFromSpelling('G', 5),
    ],
    bassAccSteps: [
      staffStepFromSpelling('F', 3),
      staffStepFromSpelling('C', 3),
      staffStepFromSpelling('G', 3),
    ],
  },
  {
    id: 'Eb',
    label: 'E♭ Major (3♭)',
    rootPc: 3,
    scaleId: 'major',
    accidentals: -3,
    accidentalType: 'flat',
    trebleAccSteps: [
      staffStepFromSpelling('B', 4),
      staffStepFromSpelling('E', 5),
      staffStepFromSpelling('A', 4),
    ],
    bassAccSteps: [
      staffStepFromSpelling('B', 2),
      staffStepFromSpelling('E', 3),
      staffStepFromSpelling('A', 2),
    ],
  },
  {
    id: 'Am',
    label: 'A Minor (0♯/♭)',
    rootPc: 9,
    scaleId: 'natural_minor',
    accidentals: 0,
    accidentalType: 'none',
    trebleAccSteps: [],
    bassAccSteps: [],
  },
  {
    id: 'Em',
    label: 'E Minor (1♯)',
    rootPc: 4,
    scaleId: 'natural_minor',
    accidentals: 1,
    accidentalType: 'sharp',
    trebleAccSteps: [staffStepFromSpelling('F', 5)],
    bassAccSteps: [staffStepFromSpelling('F', 3)],
  },
  {
    id: 'Dm',
    label: 'D Minor (1♭)',
    rootPc: 2,
    scaleId: 'natural_minor',
    accidentals: -1,
    accidentalType: 'flat',
    trebleAccSteps: [staffStepFromSpelling('B', 4)],
    bassAccSteps: [staffStepFromSpelling('B', 2)],
  },
];

export interface SightPhrase {
  keyDef: SightPhraseKeyDef;
  clef: SightClefMode;
  tier: SightTierId;
  notes: SpelledNote[];
}

export interface SightReadingSessionStats {
  notesPlayed: number;
  mistakes: number;
  avgReactionMs: number | null;
  accuracyPct: number;
}

export function computeSightReadingStats(
  reactionMsList: readonly number[],
  mistakes: number,
): SightReadingSessionStats {
  const notesPlayed = reactionMsList.length;
  const totalAttempts = notesPlayed + Math.max(0, mistakes);
  const avgReactionMs =
    notesPlayed > 0
      ? Math.round(reactionMsList.reduce((sum, v) => sum + v, 0) / notesPlayed)
      : null;
  const accuracyPct =
    totalAttempts > 0 ? Math.max(0, Math.min(100, Math.round((notesPlayed / totalAttempts) * 100))) : 100;
  return {
    notesPlayed,
    mistakes: Math.max(0, mistakes),
    avgReactionMs,
    accuracyPct,
  };
}

function buildPoolForClef(keyDef: SightPhraseKeyDef, clef: SightClefMode): SpelledNote[] {
  const pool: SpelledNote[] = [];

  const addOctave = (oct: number, minMidi: number, maxMidi: number) => {
    const scale = buildScale(keyDef.rootPc, keyDef.scaleId, oct);
    for (const n of scale.notes) {
      let adj = n;
      if (adj.midi > maxMidi) adj = makeSpelledNote(adj.midi - 12, adj);
      if (adj.midi < minMidi) adj = makeSpelledNote(adj.midi + 12, adj);
      if (adj.midi >= minMidi && adj.midi <= maxMidi) {
        pool.push(adj);
      }
    }
  };

  if (clef === 'treble') {
    addOctave(4, 60, 79);
  } else if (clef === 'bass') {
    addOctave(3, 45, 62);
  } else {
    // Grand staff spans Bass (G2..B3) + Treble (C4..G5)
    addOctave(3, 45, 59);
    addOctave(4, 60, 77);
  }

  pool.sort((a, b) => a.midi - b.midi);
  const uniquePool: SpelledNote[] = [];
  for (const n of pool) {
    if (!uniquePool.some((u) => u.midi === n.midi)) uniquePool.push(n);
  }
  return uniquePool;
}

export function generateSightReadingPhrase(
  keyId: SightPhraseKeyId,
  clef: SightClefMode,
  length = 6,
  rng: () => number = Math.random,
  tier: SightTierId = 'intervals',
): SightPhrase {
  const keyDef = SIGHT_PHRASE_KEYS.find((k) => k.id === keyId) ?? SIGHT_PHRASE_KEYS[0];
  const uniquePool = buildPoolForClef(keyDef, clef);
  const safeLen = Math.max(4, Math.min(8, Math.round(length)));
  const notes: SpelledNote[] = [];

  if (uniquePool.length === 0) {
    return { keyDef, clef, tier, notes };
  }

  if (tier === 'landmarks') {
    // Keep within first 5 notes of pool (or middle 5 for grand staff)
    const startOffset = clef === 'grand' ? Math.max(0, Math.floor(uniquePool.length / 2) - 2) : 0;
    const sub = uniquePool.slice(startOffset, Math.min(uniquePool.length, startOffset + 5));
    let idx = Math.floor(rng() * Math.min(3, sub.length));
    for (let i = 0; i < safeLen; i++) {
      notes.push(sub[idx]);
      const step = rng() < 0.48 ? 1 : -1;
      idx = Math.max(0, Math.min(sub.length - 1, idx + step));
    }
    return { keyDef, clef, tier, notes };
  }

  if (tier === 'triads') {
    // Broken triad arpeggio figures (root-3rd-5th)
    const maxBase = Math.max(0, uniquePool.length - 5);
    const bases = [0, Math.min(3, maxBase), Math.min(4, maxBase)];
    let chordIdx = Math.floor(rng() * bases.length);
    for (let i = 0; i < safeLen; i++) {
      if (i > 0 && i % 3 === 0) {
        chordIdx = (chordIdx + 1) % bases.length;
      }
      const base = bases[chordIdx];
      const degOffset = (i % 3) * 2;
      const idx = Math.min(uniquePool.length - 1, base + degOffset);
      notes.push(uniquePool[idx]);
    }
    return { keyDef, clef, tier, notes };
  }

  if (tier === 'jrpg') {
    // Expressive fantasy melodic contour with wider leaps (up to 5th/6th) + resolving steps
    let idx = clef === 'grand' ? Math.floor(uniquePool.length * 0.45) : 0;
    const leapChoices = [-4, -2, -1, 1, 2, 3, 4, 5];
    for (let i = 0; i < safeLen; i++) {
      notes.push(uniquePool[idx]);
      if (i === safeLen - 2) {
        const targets = [0, 2, 4].filter((t) => t < uniquePool.length);
        idx = targets[Math.floor(rng() * targets.length) % targets.length];
      } else {
        const delta = leapChoices[Math.floor(rng() * leapChoices.length) % leapChoices.length];
        idx = Math.max(0, Math.min(uniquePool.length - 1, idx + delta));
      }
    }
    return { keyDef, clef, tier, notes };
  }

  // Default: 'intervals' tier
  let idx =
    clef === 'grand'
      ? Math.max(0, Math.min(uniquePool.length - 1, Math.floor(uniquePool.length / 2) - 1))
      : Math.min(uniquePool.length - 1, Math.max(0, Math.floor(rng() * 3)));

  for (let i = 0; i < safeLen; i++) {
    notes.push(uniquePool[idx]);
    if (i === safeLen - 2) {
      const targets = [0, 2, 4].filter((t) => t < uniquePool.length);
      idx = targets[Math.floor(rng() * targets.length) % targets.length];
    } else {
      const r = rng();
      const step = r < 0.3 ? -1 : r < 0.6 ? 1 : r < 0.78 ? -2 : r < 0.92 ? 2 : r < 0.96 ? -3 : 3;
      idx = Math.max(0, Math.min(uniquePool.length - 1, idx + step));
    }
  }

  return { keyDef, clef, tier, notes };
}
