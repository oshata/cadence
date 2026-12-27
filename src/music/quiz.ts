import { PROGRESSIONS, resolveProgression } from './progressions';
import {
  CHORD_QUALITY_MAP,
  ChordQualityId,
  PitchClass,
  buildChordVoicing,
  formatMidiSimple,
  normalizePc,
} from './theory';

export type QuizMode =
  | 'play-chord'
  | 'read-staff'
  | 'ear-chord'
  | 'ear-interval'
  | 'ear-progression';
export type QuizDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface PlayChordQuestion {
  mode: 'play-chord';
  rootPc: PitchClass;
  qualityId: ChordQualityId;
  symbol: string;
  fullName: string;
  targetMidis: number[];
  targetPcs: Set<number>;
  inversion: number;
  strictInversion: boolean;
}

export interface ReadStaffQuestion {
  mode: 'read-staff';
  targetMidi: number;
  targetLabel: string;
  clef: 'treble' | 'bass';
}

export interface EarChordQuestion {
  mode: 'ear-chord';
  rootPc: PitchClass;
  qualityId: ChordQualityId;
  symbol: string;
  fullName: string;
  targetMidis: number[];
  options: { qualityId: ChordQualityId; label: string }[];
}

export interface EarIntervalQuestion {
  mode: 'ear-interval';
  rootMidi: number;
  secondMidi: number;
  semitones: number;
  direction: 'up' | 'down';
  intervalName: string;
  mnemonic: string;
  options: { semitones: number; label: string }[];
}

export interface EarProgressionQuestion {
  mode: 'ear-progression';
  progressionId: string;
  keyRootPc: PitchClass;
  keyName: string;
  romanLabel: string;
  progressionName: string;
  chordSymbols: string[];
  steps: { bassMidi: number; rhMidis: number[] }[];
  options: { progressionId: string; romanLabel: string; name: string }[];
}

export type QuizQuestion =
  | PlayChordQuestion
  | ReadStaffQuestion
  | EarChordQuestion
  | EarIntervalQuestion
  | EarProgressionQuestion;

const BEGINNER_ROOTS: readonly PitchClass[] = [0, 5, 7, 2, 9, 4];
const INTERMEDIATE_ROOTS: readonly PitchClass[] = [0, 2, 3, 4, 5, 7, 9, 10, 11];
const ALL_ROOTS: readonly PitchClass[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const QUALITIES_BY_DIFFICULTY: Readonly<Record<QuizDifficulty, ChordQualityId[]>> = {
  beginner: ['major', 'minor'],
  intermediate: ['major', 'minor', 'dim', 'sus4', 'maj7', 'dom7', 'min7'],
  advanced: [
    'major',
    'minor',
    'dim',
    'aug',
    'sus2',
    'sus4',
    'maj7',
    'dom7',
    'min7',
    'm7b5',
    'dim7',
    'add9',
  ],
};

const INTERVAL_DEFS: readonly { semitones: number; name: string; mnemonic: string }[] = [
  { semitones: 1, name: 'Minor 2nd', mnemonic: 'Jaws theme' },
  { semitones: 2, name: 'Major 2nd', mnemonic: 'Happy Birthday' },
  { semitones: 3, name: 'Minor 3rd', mnemonic: 'Greensleeves' },
  { semitones: 4, name: 'Major 3rd', mnemonic: 'When the Saints' },
  { semitones: 5, name: 'Perfect 4th', mnemonic: 'Here Comes the Bride' },
  { semitones: 6, name: 'Tritone', mnemonic: 'The Simpsons theme' },
  { semitones: 7, name: 'Perfect 5th', mnemonic: 'Twinkle Twinkle' },
  { semitones: 8, name: 'Minor 6th', mnemonic: 'The Entertainer' },
  { semitones: 9, name: 'Major 6th', mnemonic: 'My Bonnie Lies Over the Ocean' },
  { semitones: 10, name: 'Minor 7th', mnemonic: 'Somewhere (West Side Story)' },
  { semitones: 11, name: 'Major 7th', mnemonic: 'Take On Me' },
  { semitones: 12, name: 'Octave', mnemonic: 'Somewhere Over the Rainbow' },
];

const TREBLE_NATURALS = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
const BASS_NATURALS = [48, 50, 52, 53, 55, 57, 59, 60];
const TREBLE_WITH_ACC = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 74, 76, 77, 79];

function pick<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * arr.length) % arr.length;
  return arr[Math.max(0, idx)];
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function generateQuizQuestion(
  mode: QuizMode,
  difficulty: QuizDifficulty,
  rng: () => number = Math.random,
): QuizQuestion {
  const roots =
    difficulty === 'beginner'
      ? BEGINNER_ROOTS
      : difficulty === 'intermediate'
        ? INTERMEDIATE_ROOTS
        : ALL_ROOTS;

  if (mode === 'ear-interval') {
    const pool =
      difficulty === 'beginner'
        ? INTERVAL_DEFS.filter((d) => [3, 4, 5, 7, 12].includes(d.semitones))
        : difficulty === 'intermediate'
          ? INTERVAL_DEFS.filter((d) => d.semitones !== 6)
          : INTERVAL_DEFS;
    const chosen = pick(pool, rng);
    const direction: 'up' | 'down' = difficulty === 'advanced' && rng() < 0.45 ? 'down' : 'up';
    const baseMidi = direction === 'up' ? 57 + Math.floor(rng() * 10) : 69 + Math.floor(rng() * 8);
    const secondMidi = direction === 'up' ? baseMidi + chosen.semitones : baseMidi - chosen.semitones;
    const distractors = shuffle(
      pool.filter((d) => d.semitones !== chosen.semitones),
      rng,
    ).slice(0, 3);
    const options = shuffle([chosen, ...distractors], rng).map((d) => ({
      semitones: d.semitones,
      label: d.name,
    }));

    return {
      mode: 'ear-interval',
      rootMidi: baseMidi,
      secondMidi,
      semitones: chosen.semitones,
      direction,
      intervalName: chosen.name,
      mnemonic: chosen.mnemonic,
      options,
    };
  }

  if (mode === 'ear-progression') {
    const pool =
      difficulty === 'beginner'
        ? PROGRESSIONS.filter((p) =>
            ['pop-classic', 'fifties-doowop', 'emotional-ballad', 'andalusian'].includes(p.id),
          )
        : PROGRESSIONS;
    const chosen = pick(pool, rng);
    const keyRootPc: PitchClass = difficulty === 'beginner' ? 0 : pick(roots, rng);
    const resolved = resolveProgression(chosen.id, keyRootPc, true);
    const distractors = shuffle(
      pool.filter((p) => p.id !== chosen.id),
      rng,
    ).slice(0, 3);
    const options = shuffle([chosen, ...distractors], rng).map((p) => ({
      progressionId: p.id,
      romanLabel: p.steps.slice(0, 4).map((s) => s.roman).join(' – '),
      name: p.name,
    }));

    return {
      mode: 'ear-progression',
      progressionId: chosen.id,
      keyRootPc,
      keyName: resolved.keyRootName,
      romanLabel: chosen.steps.map((s) => s.roman).join(' – '),
      progressionName: chosen.name,
      chordSymbols: resolved.steps.map((s) => s.symbol),
      steps: resolved.steps.map((s) => ({ bassMidi: s.bassMidi, rhMidis: s.rhMidis })),
      options,
    };
  }

  if (mode === 'read-staff') {
    let targetMidi: number;
    let clef: 'treble' | 'bass';
    if (difficulty === 'beginner') {
      targetMidi = pick(TREBLE_NATURALS.slice(0, 8), rng);
      clef = 'treble';
    } else if (difficulty === 'intermediate') {
      if (rng() < 0.65) {
        targetMidi = pick(TREBLE_NATURALS, rng);
        clef = 'treble';
      } else {
        targetMidi = pick(BASS_NATURALS, rng);
        clef = 'bass';
      }
    } else {
      if (rng() < 0.65) {
        targetMidi = pick(TREBLE_WITH_ACC, rng);
        clef = 'treble';
      } else {
        targetMidi = pick(BASS_NATURALS, rng);
        clef = 'bass';
      }
    }
    return {
      mode: 'read-staff',
      targetMidi,
      targetLabel: formatMidiSimple(targetMidi, 'sharp').label,
      clef,
    };
  }

  const qualities = QUALITIES_BY_DIFFICULTY[difficulty];
  const rootPc = pick(roots, rng);
  const qualityId = pick(qualities, rng);
  const voicing = buildChordVoicing(rootPc, qualityId, { baseOctave: 4 });

  if (mode === 'ear-chord') {
    const pool: ChordQualityId[] =
      difficulty === 'beginner' ? ['major', 'minor', 'dim', 'aug'] : qualities;
    const distractors = shuffle(
      pool.filter((q) => q !== qualityId),
      rng,
    ).slice(0, 3);
    const options = shuffle([qualityId, ...distractors], rng).map((q) => ({
      qualityId: q,
      label: CHORD_QUALITY_MAP[q].name,
    }));

    return {
      mode: 'ear-chord',
      rootPc,
      qualityId,
      symbol: voicing.symbol,
      fullName: voicing.fullName,
      targetMidis: voicing.notes.map((n) => n.midi),
      options,
    };
  }

  return {
    mode: 'play-chord',
    rootPc,
    qualityId,
    symbol: voicing.symbol,
    fullName: voicing.fullName,
    targetMidis: voicing.notes.map((n) => n.midi),
    targetPcs: new Set(voicing.notes.map((n) => n.pitchClass)),
    inversion: 0,
    strictInversion: false,
  };
}

export function evaluatePlayChordAnswer(
  question: PlayChordQuestion,
  activeMidis: ReadonlySet<number>,
): boolean {
  if (activeMidis.size < question.targetPcs.size) return false;
  const activePcs = new Set<number>();
  for (const m of activeMidis) {
    activePcs.add(normalizePc(m));
  }
  if (activePcs.size !== question.targetPcs.size) return false;
  for (const pc of question.targetPcs) {
    if (!activePcs.has(pc)) return false;
  }
  if (question.strictInversion) {
    const lowestMidi = Math.min(...activeMidis);
    if (normalizePc(lowestMidi) !== question.rootPc) return false;
  }
  return true;
}

export function evaluateStaffAnswer(
  question: ReadStaffQuestion,
  pressedMidi: number,
): 'exact' | 'wrong-octave' | 'wrong' {
  if (pressedMidi === question.targetMidi) return 'exact';
  if (normalizePc(pressedMidi) === normalizePc(question.targetMidi)) return 'wrong-octave';
  return 'wrong';
}

export function evaluateEarAnswer(
  question: EarChordQuestion,
  selectedQuality: ChordQualityId,
): boolean {
  return question.qualityId === selectedQuality;
}

export function evaluateIntervalAnswer(
  question: EarIntervalQuestion,
  selectedSemitones: number,
): boolean {
  return question.semitones === selectedSemitones;
}

export function evaluateProgressionAnswer(
  question: EarProgressionQuestion,
  selectedProgressionId: string,
): boolean {
  return question.progressionId === selectedProgressionId;
}
