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
  chords: readonly BeginnerSongLoopChord[];
}

export const BEGINNER_SONG_LOOPS: readonly BeginnerSongLoop[] = [
  {
    id: 'pop-anthem',
    name: 'Pop Anthem',
    vibe: 'Bright & iconic — used in hundreds of hit songs',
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
    chords: [
      { rootPc: 5, qualityId: 'maj7', label: 'F Maj7', mood: 'Dreamy' },
      { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Glow' },
      { rootPc: 4, qualityId: 'minor', label: 'E Minor', mood: 'Chill' },
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Nostalgic' },
    ],
  },
];

export function getNextSuggestion<T extends { id: string }>(
  currentId: string,
  items: readonly T[],
): T | null {
  if (items.length <= 1) return null;
  const idx = items.findIndex((item) => item.id === currentId);
  if (idx < 0) return items[0] ?? null;
  return items[(idx + 1) % items.length] ?? null;
}
