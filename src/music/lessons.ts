import { normalizePc } from './theory';

export type LessonMatchMode = 'exact_midis' | 'pitch_classes' | 'sequence';

export interface LessonStep {
  id: string;
  prompt: string;
  instruction: string;
  tip: string;
  targetMidis: number[];
  matchMode: LessonMatchMode;
  noteLabels?: string[];
}

export interface LessonDef {
  id: string;
  title: string;
  subtitle: string;
  level: 'Beginner' | 'Intermediate';
  steps: LessonStep[];
}

export const LESSONS: readonly LessonDef[] = [
  {
    id: 'keyboard-geography',
    title: 'Keyboard Geography & Middle C',
    subtitle: 'Find landmarks quickly using groups of two and three black keys.',
    level: 'Beginner',
    steps: [
      {
        id: 'kg-1',
        prompt: 'Find Middle C (C4)',
        instruction: 'C sits just to the left of every group of two black keys. Press C4 (key A on your computer).',
        tip: 'Look for the two-black-key island in the middle of the keyboard.',
        targetMidis: [60],
        matchMode: 'exact_midis',
      },
      {
        id: 'kg-2',
        prompt: 'Find F4',
        instruction: 'F sits just to the left of every group of three black keys. Press F4 (key F on your computer).',
        tip: 'Two black keys → C. Three black keys → F.',
        targetMidis: [65],
        matchMode: 'exact_midis',
      },
      {
        id: 'kg-3',
        prompt: 'Walk up the 5-finger C position',
        instruction: 'Play C4 → D4 → E4 → F4 → G4 one note at a time.',
        tip: 'Right hand fingers: 1 (thumb) on C through 5 (pinky) on G.',
        targetMidis: [60, 62, 64, 65, 67],
        matchMode: 'sequence',
      },
    ],
  },
  {
    id: 'intervals-thirds',
    title: 'Intervals: Major vs. Minor 3rds',
    subtitle: 'Hear the emotional difference between a 4-semitone and 3-semitone leap.',
    level: 'Beginner',
    steps: [
      {
        id: 'int-1',
        prompt: 'Play a Major 3rd (C4 + E4)',
        instruction: 'Press C4 and E4 together. Notice the bright, open harmony across 4 semitones.',
        tip: 'Count up 4 keys from C (including black keys): C♯, D, D♯, E.',
        targetMidis: [60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'int-2',
        prompt: 'Play a Minor 3rd (C4 + E♭4)',
        instruction: 'Lower the top note one key left to E♭4 (3 semitones). Hear how the mood shifts.',
        tip: 'That single semitone drop creates minor harmony.',
        targetMidis: [60, 63],
        matchMode: 'pitch_classes',
      },
      {
        id: 'int-3',
        prompt: 'Play a Perfect 5th (C4 + G4)',
        instruction: 'Press C4 and G4 together (7 semitones apart). Strong and hollow like a power chord.',
        tip: 'Together with a 3rd, this outer frame builds every triad.',
        targetMidis: [60, 67],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'major-triads',
    title: 'Major Triads (The 4 + 3 Rule)',
    subtitle: 'Build any major chord anywhere on the piano by counting semitones.',
    level: 'Beginner',
    steps: [
      {
        id: 'maj-1',
        prompt: 'Play C Major (C – E – G)',
        instruction: 'Hold C4, E4, and G4 together using thumb, middle, and pinky (1–3–5).',
        tip: 'From C, go up 4 semitones (E), then 3 more semitones (G).',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'maj-2',
        prompt: 'Play F Major (F – A – C)',
        instruction: 'Shift the same white-key triad shape up to F (F4, A4, C5).',
        tip: 'C, F, and G are the three all-white-key major triads.',
        targetMidis: [65, 69, 72],
        matchMode: 'pitch_classes',
      },
      {
        id: 'maj-3',
        prompt: 'Play G Major (G – B – D)',
        instruction: 'Hold G, B, and D together in any comfortable octave.',
        tip: 'Remember 4 + 3: G +4 = B, B +3 = D.',
        targetMidis: [67, 71, 74],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'minor-triads',
    title: 'Minor Triads (Lowering the 3rd)',
    subtitle: 'Flip any major chord into minor with one finger shift (3 + 4 rule).',
    level: 'Beginner',
    steps: [
      {
        id: 'min-1',
        prompt: 'Play C Minor (C – E♭ – G)',
        instruction: 'Take C Major and slide E down to the black key E♭.',
        tip: 'Minor formula: 3 semitones up, then 4 semitones up.',
        targetMidis: [60, 63, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'min-2',
        prompt: 'Play A Minor (A – C – E)',
        instruction: 'Play A, C, and E together — all white keys, C Major’s relative minor.',
        tip: 'Same keys as C Major scale, just starting from A.',
        targetMidis: [57, 60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'min-3',
        prompt: 'Play D Minor (D – F – A)',
        instruction: 'Play D, F, and A together. Notice how dark and expressive it feels.',
        tip: 'D, E, and A are the three all-white-key minor triads.',
        targetMidis: [62, 65, 69],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'inversions-voice-leading',
    title: 'Inversions & Smooth Voice Leading',
    subtitle: 'Play chord progressions without jumping wildly across the keyboard.',
    level: 'Intermediate',
    steps: [
      {
        id: 'inv-1',
        prompt: 'C Major Root Position (C4–E4–G4)',
        instruction: 'Anchor your hand right on C4, E4, and G4.',
        tip: 'Watch your thumb stay on C4 for the next chord.',
        targetMidis: [60, 64, 67],
        matchMode: 'exact_midis',
      },
      {
        id: 'inv-2',
        prompt: 'F Major 2nd Inversion (C4–F4–A4)',
        instruction: 'Keep your thumb on C4 and only move fingers 3 and 5 up one white key to F4 and A4.',
        tip: 'This puts C in the bottom voice: F/C.',
        targetMidis: [60, 65, 69],
        matchMode: 'exact_midis',
      },
      {
        id: 'inv-3',
        prompt: 'G Major 1st Inversion (B3–D4–G4)',
        instruction: 'Move your thumb down half a step to B3, play D4 and G4 above it.',
        tip: 'Minimal movement gives piano playing its singing, connected sound.',
        targetMidis: [59, 62, 67],
        matchMode: 'exact_midis',
      },
    ],
  },
  {
    id: 'seventh-chords',
    title: 'Seventh Chords for Color',
    subtitle: 'Add a fourth note on top for jazz warmth, tension, and soul.',
    level: 'Intermediate',
    steps: [
      {
        id: 'sev-1',
        prompt: 'Play Cmaj7 (C – E – G – B)',
        instruction: 'Play a C Major triad and add B right underneath the top C.',
        tip: 'White keys only — sounds like a dreamy rooftop sunset.',
        targetMidis: [60, 64, 67, 71],
        matchMode: 'pitch_classes',
      },
      {
        id: 'sev-2',
        prompt: 'Play Dm7 (D – F – A – C)',
        instruction: 'Build D Minor and stack C on top (1–♭3–5–♭7).',
        tip: 'The smooth "ii7" chord leading into G7.',
        targetMidis: [62, 65, 69, 72],
        matchMode: 'pitch_classes',
      },
      {
        id: 'sev-3',
        prompt: 'Play G7 (G – B – D – F)',
        instruction: 'Build G Major and add F (the flat 7th). Listen for the pull back to C.',
        tip: 'All white keys starting on G.',
        targetMidis: [55, 59, 62, 65],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'first-progression',
    title: 'Your First Progression (I–V–vi–IV)',
    subtitle: 'Chain four chords into the most famous progression in modern music.',
    level: 'Intermediate',
    steps: [
      {
        id: 'pr-1',
        prompt: 'Chord 1 of 4: C Major (I)',
        instruction: 'Play C – E – G to establish home key.',
        tip: 'Try holding sustain (Space) if your keyboard supports it.',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'pr-2',
        prompt: 'Chord 2 of 4: G Major (V)',
        instruction: 'Move to G – B – D (in any inversion).',
        tip: 'Keep G right where it is if you want smooth voice leading.',
        targetMidis: [67, 71, 74],
        matchMode: 'pitch_classes',
      },
      {
        id: 'pr-3',
        prompt: 'Chord 3 of 4: A Minor (vi)',
        instruction: 'Play A – C – E to bring in the emotional contrast.',
        tip: 'Just one white key up from G.',
        targetMidis: [57, 60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'pr-4',
        prompt: 'Chord 4 of 4: F Major (IV)',
        instruction: 'Finish with F – A – C — notice how naturally it pulls back to C.',
        tip: 'You just played the I–V–vi–IV progression!',
        targetMidis: [65, 69, 72],
        matchMode: 'pitch_classes',
      },
    ],
  },
];

export interface LessonStepCheckResult {
  matched: boolean;
  nextSequenceIndex: number;
}

export function checkLessonStep(
  step: LessonStep,
  activeMidis: ReadonlySet<number>,
  sequenceIndex = 0,
): LessonStepCheckResult {
  if (step.matchMode === 'sequence') {
    const expectedMidi = step.targetMidis[sequenceIndex];
    if (expectedMidi === undefined) {
      return { matched: true, nextSequenceIndex: step.targetMidis.length };
    }
    if (activeMidis.has(expectedMidi)) {
      const next = sequenceIndex + 1;
      return {
        matched: next >= step.targetMidis.length,
        nextSequenceIndex: next,
      };
    }
    return { matched: false, nextSequenceIndex: sequenceIndex };
  }

  if (step.matchMode === 'exact_midis') {
    if (activeMidis.size < step.targetMidis.length) {
      return { matched: false, nextSequenceIndex: 0 };
    }
    const allPresent = step.targetMidis.every((m) => activeMidis.has(m));
    return { matched: allPresent, nextSequenceIndex: 0 };
  }

  // pitch_classes match: allow any octave / inversion, disallow extra wrong pitch classes
  const targetPcs = new Set(step.targetMidis.map((m) => normalizePc(m)));
  const activePcs = new Set<number>();
  for (const m of activeMidis) {
    activePcs.add(normalizePc(m));
  }
  if (activePcs.size !== targetPcs.size) {
    return { matched: false, nextSequenceIndex: 0 };
  }
  for (const pc of targetPcs) {
    if (!activePcs.has(pc)) {
      return { matched: false, nextSequenceIndex: 0 };
    }
  }
  return { matched: true, nextSequenceIndex: 0 };
}
