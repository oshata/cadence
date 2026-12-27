export interface IndependenceStep {
  subdivision: number; // 0 .. totalSubdivisions - 1
  lhMidi?: number;
  rhMidi?: number;
  label?: string;
}

export interface IndependenceDrillDef {
  id: string;
  name: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  feel: string;
  defaultBpm: number;
  totalSubdivisions: number; // e.g., 8 (8th notes in 4/4), 6 (3/4 or 2v3)
  subdivisionsPerBeat: number; // 2 for 8ths, 3 for triplets
  splitMidi: number; // Notes < splitMidi evaluated as LH; >= splitMidi as RH
  description: string;
  tip: string;
  steps: readonly IndependenceStep[];
}

export const INDEPENDENCE_DRILLS: readonly IndependenceDrillDef[] = [
  {
    id: 'steady-lh-sync-rh',
    name: 'Steady LH Pulse + Syncopated RH',
    level: 'Beginner',
    feel: '4/4 · 8th grid',
    defaultBpm: 76,
    totalSubdivisions: 8,
    subdivisionsPerBeat: 2,
    splitMidi: 60,
    description: 'Lock your left hand onto solid quarter notes (C3–G3) while your right hand plays offbeat melody hits.',
    tip: 'Count "1 & 2 & 3 & 4 &" — LH lands only on numbers; RH catches the "&" of beats 2 and 4.',
    steps: [
      { subdivision: 0, lhMidi: 48, rhMidi: 64, label: '1' },
      { subdivision: 1, label: '&' },
      { subdivision: 2, lhMidi: 55, label: '2' },
      { subdivision: 3, rhMidi: 67, label: '&' },
      { subdivision: 4, lhMidi: 48, rhMidi: 69, label: '3' },
      { subdivision: 5, label: '&' },
      { subdivision: 6, lhMidi: 55, label: '4' },
      { subdivision: 7, rhMidi: 67, label: '&' },
    ],
  },
  {
    id: 'waltz-independence',
    name: '3/4 JRPG Waltz Independence',
    level: 'Beginner',
    feel: '3/4 · 8th grid',
    defaultBpm: 86,
    totalSubdivisions: 6,
    subdivisionsPerBeat: 2,
    splitMidi: 60,
    description: 'Classic fantasy 3/4 waltz: LH plays bass–chord–chord while RH sings an expressive dotted rhythm.',
    tip: 'Keep LH light on beats 2 & 3 so the RH melody floats cleanly above.',
    steps: [
      { subdivision: 0, lhMidi: 45, rhMidi: 64, label: '1' },
      { subdivision: 1, label: '&' },
      { subdivision: 2, lhMidi: 52, label: '2' },
      { subdivision: 3, rhMidi: 67, label: '&' },
      { subdivision: 4, lhMidi: 57, rhMidi: 69, label: '3' },
      { subdivision: 5, label: '&' },
    ],
  },
  {
    id: 'jrpg-arp-melody',
    name: 'JRPG Broken-Arp LH + Soaring RH',
    level: 'Intermediate',
    feel: '4/4 · 8th grid',
    defaultBpm: 84,
    totalSubdivisions: 8,
    subdivisionsPerBeat: 2,
    splitMidi: 60,
    description: 'Flowing Final Fantasy–style 8th-note left-hand arpeggio underneath sustained right-hand melody notes.',
    tip: 'Let your left hand run on autopilot (A–E–A–E) while holding each right-hand note smoothly.',
    steps: [
      { subdivision: 0, lhMidi: 45, rhMidi: 69, label: '1' },
      { subdivision: 1, lhMidi: 52, label: '&' },
      { subdivision: 2, lhMidi: 57, label: '2' },
      { subdivision: 3, lhMidi: 52, rhMidi: 72, label: '&' },
      { subdivision: 4, lhMidi: 45, label: '3' },
      { subdivision: 5, lhMidi: 52, rhMidi: 71, label: '&' },
      { subdivision: 6, lhMidi: 57, rhMidi: 69, label: '4' },
      { subdivision: 7, lhMidi: 52, label: '&' },
    ],
  },
  {
    id: 'walking-comp',
    name: 'Walking Bass + Offbeat Shells',
    level: 'Intermediate',
    feel: '4/4 · 8th grid',
    defaultBpm: 88,
    totalSubdivisions: 8,
    subdivisionsPerBeat: 2,
    splitMidi: 60,
    description: 'Stepwise jazz walking bass in the left hand against crisp syncopated right-hand chord stabs.',
    tip: 'Keep LH quarter notes completely legato while RH stays short and bouncy on the "&" of 2.',
    steps: [
      { subdivision: 0, lhMidi: 48, rhMidi: 64, label: '1' },
      { subdivision: 1, label: '&' },
      { subdivision: 2, lhMidi: 50, label: '2' },
      { subdivision: 3, rhMidi: 67, label: '&' },
      { subdivision: 4, lhMidi: 52, label: '3' },
      { subdivision: 5, label: '&' },
      { subdivision: 6, lhMidi: 55, rhMidi: 71, label: '4' },
      { subdivision: 7, label: '&' },
    ],
  },
  {
    id: 'polyrhythm-2v3',
    name: '2-Against-3 Polyrhythm ("Nice Cup of Tea")',
    level: 'Advanced',
    feel: '2 vs 3 · 6-grid',
    defaultBpm: 72,
    totalSubdivisions: 6,
    subdivisionsPerBeat: 3,
    splitMidi: 60,
    description: 'Left hand plays 2 steady pulses (steps 1 & 4) while right hand plays 3 evenly spaced notes (steps 1, 3 & 5).',
    tip: 'Say "BOTH — right — left — right" ("Nice cup of tea") to lock in the classic 2:3 cross-rhythm!',
    steps: [
      { subdivision: 0, lhMidi: 48, rhMidi: 64, label: '1 (Both)' },
      { subdivision: 1, label: '2' },
      { subdivision: 2, rhMidi: 67, label: '3 (RH)' },
      { subdivision: 3, lhMidi: 55, label: '4 (LH)' },
      { subdivision: 4, rhMidi: 72, label: '5 (RH)' },
      { subdivision: 5, label: '6' },
    ],
  },
];

export interface IndependenceHandEvaluation {
  hand: 'lh' | 'rh';
  matched: boolean;
  expectedMidi: number | null;
}

/**
 * Evaluates a live MIDI/keyboard note press against the active subdivision step.
 */
export function evaluateIndependenceHit(
  midi: number,
  activeSubdivision: number,
  drill: IndependenceDrillDef,
): IndependenceHandEvaluation {
  const hand: 'lh' | 'rh' = midi < drill.splitMidi ? 'lh' : 'rh';
  const total = drill.totalSubdivisions;
  const checkIndices = [
    ((activeSubdivision % total) + total) % total,
    (((activeSubdivision - 1) % total) + total) % total,
    (((activeSubdivision + 1) % total) + total) % total,
  ];

  // Prefer exact step match, tolerate ±1 adjacent subdivision for natural human feel
  for (const idx of checkIndices) {
    const step = drill.steps[idx];
    if (!step) continue;
    const expected = hand === 'lh' ? step.lhMidi : step.rhMidi;
    if (expected !== undefined && (midi === expected || midi % 12 === expected % 12)) {
      return { hand, matched: true, expectedMidi: expected };
    }
  }

  const currentStep = drill.steps[((activeSubdivision % total) + total) % total];
  const expected = hand === 'lh' ? currentStep?.lhMidi ?? null : currentStep?.rhMidi ?? null;
  return { hand, matched: false, expectedMidi: expected };
}
