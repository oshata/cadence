import {
  createCustomProgressionStep,
  resolveProgressionFromDef,
  type ProgressionDef,
  type ProgressionStepDef,
} from './progressions';
import type { ChordQualityId } from './theory';

export type SongwritingMoodId =
  | 'vaporwave'
  | 'jrpg'
  | 'city-pop'
  | 'cinematic'
  | 'neo-soul';

export interface SongwritingMoodDef {
  id: SongwritingMoodId;
  label: string;
  mode: 'major' | 'minor';
  defaultBpm: number;
  beatsPerBar: number;
  description: string;
}

export const SONGWRITING_MOODS: readonly SongwritingMoodDef[] = [
  {
    id: 'vaporwave',
    label: 'Dreamy Vaporwave',
    mode: 'minor',
    defaultBpm: 86,
    beatsPerBar: 4,
    description: 'Lush 9ths, borrowed major 7ths, and nostalgic late-night resolutions.',
  },
  {
    id: 'jrpg',
    label: 'Melancholy JRPG',
    mode: 'minor',
    defaultBpm: 92,
    beatsPerBar: 4,
    description: 'Heroic modal mixture (i–♭VI–♭VII–i) and bittersweet fantasy cadences.',
  },
  {
    id: 'city-pop',
    label: 'Tokyo City Pop',
    mode: 'major',
    defaultBpm: 112,
    beatsPerBar: 4,
    description: 'Sparkling Royal Road IV–III7–vi–II7 turnarounds with bright 7ths.',
  },
  {
    id: 'cinematic',
    label: 'Cinematic Fantasy',
    mode: 'major',
    defaultBpm: 84,
    beatsPerBar: 4,
    description: 'Soaring add9 and sus4 swells built for sweeping piano ballads.',
  },
  {
    id: 'neo-soul',
    label: 'Smooth Neo-Soul',
    mode: 'major',
    defaultBpm: 80,
    beatsPerBar: 4,
    description: 'Velvet ii9–V7–Imaj9–VI7 progressions with rich upper extensions.',
  },
];

type RecipeStep = [number, ChordQualityId];

const MOOD_RECIPES: Readonly<Record<SongwritingMoodId, readonly (readonly RecipeStep[])[]>> = {
  vaporwave: [
    [[0, 'min9'], [8, 'maj7'], [5, 'min7'], [7, 'dom7']],
    [[0, 'min7'], [10, 'maj7'], [8, 'maj7'], [7, 'sus4']],
    [[5, 'maj7'], [4, 'min7'], [2, 'min7'], [0, 'maj9']],
  ],
  jrpg: [
    [[0, 'minor'], [8, 'maj7'], [10, 'major'], [0, 'minor']],
    [[0, 'minor'], [5, 'min7'], [8, 'major'], [7, 'dom7']],
    [[0, 'minor'], [3, 'maj7'], [8, 'maj7'], [7, 'sus4']],
  ],
  'city-pop': [
    [[5, 'maj7'], [4, 'dom7'], [9, 'min7'], [2, 'dom7']],
    [[5, 'maj7'], [7, 'dom7'], [4, 'min7'], [9, 'min7']],
    [[2, 'min9'], [7, 'dom7'], [0, 'maj9'], [9, 'dom7']],
  ],
  cinematic: [
    [[0, 'add9'], [7, 'sus4'], [9, 'min7'], [5, 'maj7']],
    [[0, 'major'], [4, 'minor'], [5, 'maj7'], [7, 'major']],
    [[5, 'maj7'], [0, 'add9'], [2, 'min7'], [7, 'sus4']],
  ],
  'neo-soul': [
    [[2, 'min9'], [7, 'dom7'], [0, 'maj9'], [9, 'dom7']],
    [[5, 'maj9'], [4, 'min7'], [2, 'min9'], [0, 'maj9']],
    [[9, 'min9'], [2, 'dom7'], [5, 'maj7'], [4, 'dom7']],
  ],
};

export interface GeneratedProgressionResult {
  name: string;
  mood: SongwritingMoodDef;
  mode: 'major' | 'minor';
  bpm: number;
  beatsPerBar: number;
  steps: ProgressionStepDef[];
  leadSheetText: string;
}

export function generateProgressionByMood(
  moodId: SongwritingMoodId,
  keyRootPc: number,
  bars: 4 | 8 = 4,
  rng: () => number = Math.random,
): GeneratedProgressionResult {
  const mood = SONGWRITING_MOODS.find((m) => m.id === moodId) ?? SONGWRITING_MOODS[0];
  const recipes = MOOD_RECIPES[mood.id];
  const pickA = recipes[Math.floor(rng() * recipes.length) % recipes.length];
  const pickB =
    recipes.length > 1
      ? recipes[(recipes.indexOf(pickA) + 1 + Math.floor(rng() * (recipes.length - 1))) % recipes.length]
      : pickA;

  const rawSteps: RecipeStep[] = bars === 8 ? [...pickA, ...pickB] : [...pickA];
  const steps: ProgressionStepDef[] = rawSteps.map(([semi, quality]) =>
    createCustomProgressionStep(semi, quality, mood.beatsPerBar),
  );

  const def: ProgressionDef = {
    id: `gen-${mood.id}`,
    name: `${mood.label} Idea`,
    genre: mood.label,
    mode: mood.mode,
    description: mood.description,
    defaultBpm: mood.defaultBpm,
    steps,
  };
  const resolved = resolveProgressionFromDef(def, keyRootPc, true);
  const symbols = resolved.steps.map((s) => s.symbol);

  const lines: string[] = [`[${mood.label} · ${resolved.keyRootName}${mood.mode === 'minor' ? 'm' : ''}]`];
  for (let i = 0; i < symbols.length; i += 4) {
    lines.push(`| ${symbols.slice(i, i + 4).join(' | ')} |`);
  }

  return {
    name: `${mood.label} (${resolved.keyRootName}${mood.mode === 'minor' ? 'm' : ''})`,
    mood,
    mode: mood.mode,
    bpm: mood.defaultBpm,
    beatsPerBar: mood.beatsPerBar,
    steps,
    leadSheetText: lines.join('\n'),
  };
}
