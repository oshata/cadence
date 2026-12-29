import { formatMidiSimple, normalizePc, type ChordQualityId } from './theory';

export interface BeginnerNoteState {
  midi: number;
  name: string;
  hit: boolean;
}

export interface BeginnerAttemptFeedback {
  matched: boolean;
  noteStates: BeginnerNoteState[];
  nudge: string | null;
}

/**
 * Evaluates a beginner's currently held/rolled keys against target MIDI notes,
 * returning per-note checkmark states and a friendly directional nudge if they
 * are close or missing a note.
 */
export function evaluateBeginnerAttempt(
  targetMidis: readonly number[],
  activeNotes: ReadonlySet<number>,
  matchMode: 'exact' | 'chord-pcs',
): BeginnerAttemptFeedback {
  const activeArr = Array.from(activeNotes);
  const activePcs = new Set(activeArr.map((m) => normalizePc(m)));

  const noteStates: BeginnerNoteState[] = targetMidis.map((midi) => {
    const hit =
      matchMode === 'exact'
        ? activeNotes.has(midi)
        : activePcs.has(normalizePc(midi));
    return {
      midi,
      name: formatMidiSimple(midi).name,
      hit,
    };
  });

  const matched = noteStates.length > 0 && noteStates.every((s) => s.hit);
  if (matched || activeArr.length === 0) {
    return { matched, noteStates, nudge: null };
  }

  const hitNotes = noteStates.filter((s) => s.hit);
  const missingNotes = noteStates.filter((s) => !s.hit);

  // If the learner already has part of a chord right, celebrate and point to the missing note(s)
  if (hitNotes.length > 0 && missingNotes.length > 0) {
    const gotStr = hitNotes.map((n) => n.name).join(' + ');
    const missStr = missingNotes.map((n) => n.name).join(' and ');
    return {
      matched: false,
      noteStates,
      nudge: `Nice! You've got ${gotStr} — now add the glowing ${missStr}.`,
    };
  }

  // Find the closest pressed key to any missing target note to give a gentle directional nudge
  let bestDelta = Infinity;
  let bestTarget = missingNotes[0];
  for (const played of activeArr) {
    for (const target of missingNotes) {
      const delta = target.midi - played;
      if (Math.abs(delta) < Math.abs(bestDelta)) {
        bestDelta = delta;
        bestTarget = target;
      }
    }
  }

  if (bestTarget && Math.abs(bestDelta) >= 1 && Math.abs(bestDelta) <= 4) {
    const steps = Math.abs(bestDelta);
    const dir = bestDelta > 0 ? 'right' : 'left';
    return {
      matched: false,
      noteStates,
      nudge: `Almost! Slide ${steps} key${steps === 1 ? '' : 's'} to the ${dir} → ${bestTarget.name}.`,
    };
  }

  if (bestTarget) {
    const dir = bestDelta > 0 ? 'higher (to the right)' : 'lower (to the left)';
    return {
      matched: false,
      noteStates,
      nudge: `Try moving ${dir} to the glowing ${bestTarget.name} key.`,
    };
  }

  return { matched: false, noteStates, nudge: null };
}

export interface BeginnerSongLoopChord {
  rootPc: number;
  qualityId: ChordQualityId;
  label: string;
  mood: string;
}

export interface BeginnerSongLoop {
  id: string;
  name: string;
  vibe: string;
  homePc: number;
  safeScalePcs: readonly number[];
  chords: readonly BeginnerSongLoopChord[];
}

export interface SafeJamGuide {
  rootPc: number;
  safePcs: ReadonlySet<number>;
  loopName: string;
  chordLabel: string;
}

export const BEGINNER_SONG_LOOPS: readonly BeginnerSongLoop[] = [
  {
    id: 'pop-anthem',
    name: 'Pop Anthem',
    vibe: 'Bright & iconic — used in hundreds of hit songs',
    homePc: 0,
    safeScalePcs: [0, 2, 4, 7, 9], // C Major pentatonic (C, D, E, G, A)
    chords: [
      { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Happy' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Bright' },
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Emotional' },
      { rootPc: 5, qualityId: 'major', label: 'F Major', mood: 'Uplifting' },
    ],
  },
  {
    id: 'jrpg-ballad',
    name: 'JRPG Ballad',
    vibe: 'Nostalgic Final Fantasy & anime movie mood',
    homePc: 9,
    safeScalePcs: [9, 0, 2, 4, 7], // A Minor pentatonic (A, C, D, E, G)
    chords: [
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Emotional' },
      { rootPc: 5, qualityId: 'major', label: 'F Major', mood: 'Lift' },
      { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Warm' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Soaring' },
    ],
  },
  {
    id: 'vaporwave-sunset',
    name: 'Vaporwave Sunset',
    vibe: 'Dreamy late-night synth chords',
    homePc: 0,
    safeScalePcs: [0, 2, 4, 7, 9], // C Major / A Minor pentatonic
    chords: [
      { rootPc: 5, qualityId: 'maj7', label: 'F Maj7', mood: 'Dreamy' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Glow' },
      { rootPc: 4, qualityId: 'minor', label: 'E Minor', mood: 'Chill' },
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Nostalgic' },
    ],
  },
  {
    id: 'ghibli-nostalgia',
    name: 'Ghibli Nostalgia',
    vibe: 'Warm, heartwarming anime storybook chords',
    homePc: 0,
    safeScalePcs: [0, 2, 4, 7, 9],
    chords: [
      { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Warm' },
      { rootPc: 4, qualityId: 'minor', label: 'E Minor', mood: 'Gentle' },
      { rootPc: 5, qualityId: 'maj7', label: 'F Maj7', mood: 'Wistful' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Hopeful' },
    ],
  },
  {
    id: 'synthwave-80s',
    name: '80s Synthwave',
    vibe: 'Driving neon night-drive progression',
    homePc: 9,
    safeScalePcs: [9, 0, 2, 4, 7],
    chords: [
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Neon' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Cruise' },
      { rootPc: 5, qualityId: 'major', label: 'F Major', mood: 'Horizon' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Lift' },
    ],
  },
  {
    id: 'lofi-study',
    name: 'Lo-Fi Study',
    vibe: 'Cozy rainy-day jazz-pop turnaround',
    homePc: 0,
    safeScalePcs: [0, 2, 4, 7, 9],
    chords: [
      { rootPc: 2, qualityId: 'minor', label: 'D Minor', mood: 'Mellow' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Warm' },
      { rootPc: 0, qualityId: 'maj7', label: 'C Maj7', mood: 'Dreamy' },
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Chill' },
    ],
  },
  {
    id: 'epic-boss',
    name: 'Epic Boss Minor',
    vibe: 'Dramatic heroic RPG battle chords',
    homePc: 4,
    safeScalePcs: [4, 7, 9, 11, 2], // E minor pentatonic
    chords: [
      { rootPc: 4, qualityId: 'minor', label: 'E Minor', mood: 'Heroic' },
      { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Bold' },
      { rootPc: 2, qualityId: 'major', label: 'D Major', mood: 'Charge' },
      { rootPc: 4, qualityId: 'minor', label: 'E Minor', mood: 'Strike' },
    ],
  },
  {
    id: 'sunny-acoustic',
    name: 'Sunny Acoustic',
    vibe: 'Feel-good campfire & indie-folk loop',
    homePc: 7,
    safeScalePcs: [7, 9, 11, 2, 4], // G major pentatonic
    chords: [
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Sunny' },
      { rootPc: 2, qualityId: 'major', label: 'D Major', mood: 'Bright' },
      { rootPc: 4, qualityId: 'minor', label: 'E Minor', mood: 'Heart' },
      { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Smile' },
    ],
  },
];

export type JamSpeedId = 'slow' | 'medium' | 'upbeat';

export const JAM_SPEEDS: readonly {
  id: JamSpeedId;
  label: string;
  chordMs: number;
  beatMs: number;
}[] = [
  { id: 'slow', label: 'Slow', chordMs: 2200, beatMs: 550 },
  { id: 'medium', label: 'Medium', chordMs: 1700, beatMs: 425 },
  { id: 'upbeat', label: 'Upbeat', chordMs: 1300, beatMs: 325 },
];

export interface SongChunkPart {
  index: number;
  label: string;
  startBar: number;
  endBar: number;
}

export function buildSongChunks(totalBars: number, barsPerChunk = 4): SongChunkPart[] {
  const safeTotal = Math.max(1, Math.round(totalBars));
  const safeSize = Math.max(1, Math.round(barsPerChunk));
  const parts: SongChunkPart[] = [];
  let start = 1;
  let idx = 0;
  while (start <= safeTotal) {
    const end = Math.min(safeTotal, start + safeSize - 1);
    parts.push({
      index: idx,
      label: `Part ${idx + 1}`,
      startBar: start,
      endBar: end,
    });
    start = end + 1;
    idx += 1;
  }
  return parts;
}

export interface WeekDayDot {
  iso: string;
  letter: string;
  active: boolean;
  isToday: boolean;
}

export interface DailyPracticeGoalSummary {
  todaySeconds: number;
  todayMinutes: number;
  goalMinutes: number;
  pct: number;
  streakDays: number;
  goalMet: boolean;
  weekDays: WeekDayDot[];
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function computeDailyPracticeGoal(
  secondsByDate: Readonly<Record<string, number>>,
  goalMinutes = 5,
  todayIso?: string,
): DailyPracticeGoalSummary {
  const now = todayIso ? new Date(`${todayIso}T12:00:00`) : new Date();
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayKey = todayIso ?? fmt(now);
  const todaySeconds = Math.max(0, Math.round(secondsByDate[todayKey] ?? 0));
  const goalSeconds = Math.max(60, goalMinutes * 60);
  const todayMinutes = Math.round((todaySeconds / 60) * 10) / 10;
  const pct = Math.min(100, Math.round((todaySeconds / goalSeconds) * 100));

  // Count consecutive days with >= 30 seconds of active play (starting today or yesterday)
  let streakDays = 0;
  const cursor = new Date(now.getTime());
  if ((secondsByDate[fmt(cursor)] ?? 0) < 30) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((secondsByDate[fmt(cursor)] ?? 0) >= 30 && streakDays < 365) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Last 7 days ending today for calm visual streak dots
  const weekDays: WeekDayDot[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getTime());
    d.setDate(d.getDate() - offset);
    const iso = fmt(d);
    weekDays.push({
      iso,
      letter: WEEKDAY_LETTERS[d.getDay()],
      active: (secondsByDate[iso] ?? 0) >= 30,
      isToday: offset === 0,
    });
  }

  return {
    todaySeconds,
    todayMinutes,
    goalMinutes,
    pct,
    streakDays,
    goalMet: todaySeconds >= goalSeconds,
    weekDays,
  };
}

export function isFm1DeviceName(name: string): boolean {
  return /fm-?1|m-?vave|sinco/i.test(name);
}

export function getNextSuggestion<T extends { id: string }>(
  currentId: string,
  items: readonly T[],
): T | null {
  if (items.length <= 1) return null;
  const idx = items.findIndex((item) => item.id === currentId);
  if (idx < 0) return items[0] ?? null;
  return items[(idx + 1) % items.length] ?? null;
}

/**
 * Generates a musical beginner "Echo the Tune" melody on home white keys
 * (C4–G4 for levels 1–2, C4–A4 for level 3+).
 */
export function generateEchoTune(level: number, rng: () => number = Math.random): number[] {
  const safeLevel = Math.max(1, Math.min(5, Math.round(level)));
  const pool = safeLevel <= 2 ? [60, 62, 64, 65, 67] : [60, 62, 64, 65, 67, 69];
  const length = safeLevel === 1 ? 3 : safeLevel === 2 ? 4 : 5;
  const result: number[] = [];
  let idx = safeLevel === 1 ? 0 : Math.floor(rng() * Math.min(3, pool.length));
  result.push(pool[idx]);

  for (let i = 1; i < length; i++) {
    // Prefer gentle musical steps (-2..+2 indices) without repeating the same note twice in a row
    const candidates: number[] = [];
    for (let j = 0; j < pool.length; j++) {
      if (j !== idx && Math.abs(j - idx) <= 2) {
        candidates.push(j);
      }
    }
    const pick = candidates[Math.floor(rng() * candidates.length)] ?? (idx + 1) % pool.length;
    idx = pick;
    result.push(pool[idx]);
  }
  return result;
}

/**
 * Derives a safe 5-note pentatonic scale for a user's custom 4-chord loop
 * based on its first chord (major pentatonic for major/maj7/sus4, minor pentatonic for minor).
 */
export function deriveSafeScaleForLoop(
  chords: readonly BeginnerSongLoopChord[],
): { homePc: number; safeScalePcs: number[] } {
  const first = chords[0];
  if (!first) {
    return { homePc: 0, safeScalePcs: [0, 2, 4, 7, 9] };
  }
  const root = normalizePc(first.rootPc);
  const intervals = first.qualityId === 'minor' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
  return {
    homePc: root,
    safeScalePcs: intervals.map((st) => normalizePc(root + st)),
  };
}

const WHITE_KEY_MIDIS = [60, 62, 64, 65, 67, 69, 71] as const;
const ALL_OCTAVE_MIDIS = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71] as const;

export function pickNextWarmupKey(
  prevMidi?: number,
  includeBlack = false,
  rng: () => number = Math.random,
): number {
  const pool = includeBlack ? ALL_OCTAVE_MIDIS : WHITE_KEY_MIDIS;
  const filtered = pool.filter((m) => m !== prevMidi);
  return filtered[Math.floor(rng() * filtered.length)] ?? pool[0];
}

export function cycleDailyGoalMinutes(current: 5 | 10 | 15): 5 | 10 | 15 {
  if (current === 5) return 10;
  if (current === 10) return 15;
  return 5;
}
