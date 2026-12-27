export type RoutineTabTarget =
  | 'chords'
  | 'progressions'
  | 'circle'
  | 'songs'
  | 'lessons'
  | 'quiz'
  | 'fm1';

export interface PracticeRoutineBlock {
  id: string;
  title: string;
  minutes: number;
  targetTab: RoutineTabTarget;
  hint: string;
}

export interface PracticeRoutineDef {
  id: string;
  name: string;
  totalMinutes: number;
  description: string;
  blocks: readonly PracticeRoutineBlock[];
}

export const PRACTICE_ROUTINES: readonly PracticeRoutineDef[] = [
  {
    id: 'quick-10',
    name: '10-Min Quick Warmup',
    totalMinutes: 10,
    description: 'Fast daily keyboard check-in: scales, chord recall, and one song loop.',
    blocks: [
      {
        id: 'q-warmup',
        title: 'Scales & Finger Warmup',
        minutes: 2,
        targetTab: 'lessons',
        hint: 'Run a Major or Dorian scale slowly with relaxed wrists.',
      },
      {
        id: 'q-flashcards',
        title: 'Flashcards & Sight-Read',
        minutes: 3,
        targetTab: 'quiz',
        hint: 'Clear due chord flashcards or play 2 Sight-Reading phrases.',
      },
      {
        id: 'q-song',
        title: 'Focused Song A–B Loop',
        minutes: 5,
        targetTab: 'songs',
        hint: 'Loop 2 tricky bars in Wait-for-Me with Auto +5% Speed.',
      },
    ],
  },
  {
    id: 'jrpg-15',
    name: '15-Min Chord & JRPG Flow',
    totalMinutes: 15,
    description: 'Balanced chord voicings, staff reading, JRPG etude practice, and live jamming.',
    blocks: [
      {
        id: 'j-voicings',
        title: 'Chord Voicings & Substitutions',
        minutes: 3,
        targetTab: 'chords',
        hint: 'Try Shell (3–7) and Drop-2 voicings and explore 1 chord substitution.',
      },
      {
        id: 'j-sight',
        title: 'JRPG Sight-Reading Phrases',
        minutes: 3,
        targetTab: 'quiz',
        hint: 'Open Read Phrases → Tier 4 JRPG Melodies on Grand Staff.',
      },
      {
        id: 'j-song',
        title: 'JRPG / Vaporwave Song Run',
        minutes: 6,
        targetTab: 'songs',
        hint: 'Play through in Flow Mode and inspect your Post-Take Timing Heatmap.',
      },
      {
        id: 'j-improv',
        title: 'Improv Jam Cooldown',
        minutes: 3,
        targetTab: 'progressions',
        hint: 'Switch to Improv Jam and target the glowing magenta ★ 3rd & 7th keys.',
      },
    ],
  },
  {
    id: 'full-25',
    name: '25-Min Complete Pianist',
    totalMinutes: 25,
    description: 'Deep full-studio session covering hand independence, theory, songs, and composing.',
    blocks: [
      {
        id: 'f-indep',
        title: 'Two-Hand Independence',
        minutes: 4,
        targetTab: 'lessons',
        hint: 'Open Hand Independence Lab and drill steady LH + syncopated RH.',
      },
      {
        id: 'f-srs',
        title: 'SRS Deck & Ear Training',
        minutes: 4,
        targetTab: 'quiz',
        hint: 'Review due flashcards and test 5 interval or progression ear prompts.',
      },
      {
        id: 'f-prog',
        title: 'Accompaniment & Voice Leading',
        minutes: 5,
        targetTab: 'progressions',
        hint: 'Practice Crystal RPG or Synthwave Pulse with Smooth Voice Leading.',
      },
      {
        id: 'f-song',
        title: 'Song Mastery & Split View',
        minutes: 7,
        targetTab: 'songs',
        hint: 'Work on your lowest-star song in Split View (Staff + Falling Notes).',
      },
      {
        id: 'f-create',
        title: 'Improv Jam or MIDI Riff',
        minutes: 5,
        targetTab: 'progressions',
        hint: 'Record a 4-bar Vaporwave riff or solo over Tokyo City Pop.',
      },
    ],
  },
];

export function formatTimerSeconds(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeRoutineOverallPct(
  routine: PracticeRoutineDef,
  activeBlockIndex: number,
  remainingInBlockSec: number,
): number {
  const totalSec = Math.max(1, routine.totalMinutes * 60);
  let completedSec = 0;
  for (let i = 0; i < routine.blocks.length; i++) {
    const blockSec = routine.blocks[i].minutes * 60;
    if (i < activeBlockIndex) {
      completedSec += blockSec;
    } else if (i === activeBlockIndex) {
      completedSec += Math.max(0, blockSec - remainingInBlockSec);
    }
  }
  return Math.max(0, Math.min(100, Math.round((completedSec / totalSec) * 100)));
}
