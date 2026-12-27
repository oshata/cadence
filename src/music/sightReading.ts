import { buildScale } from './scales';
import { makeSpelledNote, staffStepFromSpelling, type SpelledNote } from './theory';

export type SightPhraseKeyId = 'C' | 'G' | 'F' | 'D' | 'Am';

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
    id: 'Am',
    label: 'A Minor (0♯/♭)',
    rootPc: 9,
    scaleId: 'natural_minor',
    accidentals: 0,
    accidentalType: 'none',
    trebleAccSteps: [],
    bassAccSteps: [],
  },
];

export interface SightPhrase {
  keyDef: SightPhraseKeyDef;
  clef: 'treble' | 'bass';
  notes: SpelledNote[];
}

export function generateSightReadingPhrase(
  keyId: SightPhraseKeyId,
  clef: 'treble' | 'bass',
  length = 6,
  rng: () => number = Math.random,
): SightPhrase {
  const keyDef = SIGHT_PHRASE_KEYS.find((k) => k.id === keyId) ?? SIGHT_PHRASE_KEYS[0];
  const baseOctave = clef === 'treble' ? 4 : 3;
  const scale = buildScale(keyDef.rootPc, keyDef.scaleId, baseOctave);

  // Build singable 1-octave pool (including octave tonic)
  const pool: SpelledNote[] = [];
  for (const n of scale.notes) {
    const adjusted = n.midi > (clef === 'treble' ? 79 : 62) ? makeSpelledNote(n.midi - 12, n) : n;
    if (adjusted.midi >= 48 && adjusted.midi <= 84) {
      pool.push(adjusted);
    }
  }
  pool.sort((a, b) => a.midi - b.midi);

  // Dedupe by MIDI
  const uniquePool: SpelledNote[] = [];
  for (const n of pool) {
    if (!uniquePool.some((u) => u.midi === n.midi)) uniquePool.push(n);
  }

  const safeLen = Math.max(4, Math.min(8, Math.round(length)));
  const notes: SpelledNote[] = [];
  let idx = Math.min(uniquePool.length - 1, Math.max(0, Math.floor(rng() * 3)));

  for (let i = 0; i < safeLen; i++) {
    notes.push(uniquePool[idx]);
    if (i === safeLen - 2) {
      // Gently pull final note toward stable chord tone (degree 0, 2, or 4)
      const targets = [0, 2, 4].filter((t) => t < uniquePool.length);
      idx = targets[Math.floor(rng() * targets.length) % targets.length];
    } else {
      const r = rng();
      const step = r < 0.35 ? -1 : r < 0.7 ? 1 : r < 0.85 ? -2 : 2;
      idx = Math.max(0, Math.min(uniquePool.length - 1, idx + step));
    }
  }

  return { keyDef, clef, notes };
}
