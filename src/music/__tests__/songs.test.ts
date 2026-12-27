import { describe, expect, it } from 'vitest';
import {
  createCustomProgressionStep,
  resolveProgressionFromDef,
  romanForStep,
} from '../progressions';
import {
  SONGS,
  checkSongCheckpoint,
  computeLoopBeatBounds,
  computeNextAutoSpeed,
  filterSongNotes,
  getSongBeatsPerBar,
  getSongTotalBars,
  groupSongCheckpoints,
} from '../songs';

describe('songs & falling notes', () => {
  it('defines 25 playable songs including 14 original JRPG & 4 Vaporwave/Lo-Fi etudes within C3–C6 bounds', () => {
    expect(SONGS.length).toBe(25);
    const jrpgSongs = SONGS.filter((s) => s.category === 'jrpg');
    expect(jrpgSongs.length).toBe(14);
    const vaporSongs = SONGS.filter((s) => s.category === 'vaporwave');
    expect(vaporSongs.length).toBe(4);
    for (const song of SONGS) {
      expect(song.notes.length).toBeGreaterThan(10);
      expect(getSongBeatsPerBar(song)).toBeGreaterThan(0);
      for (const n of song.notes) {
        expect(n.midi).toBeGreaterThanOrEqual(48);
        expect(n.midi).toBeLessThanOrEqual(84);
        expect(n.durationBeats).toBeGreaterThan(0);
      }
    }
  });

  it('computes A–B loop bar bounds and auto-speed progression cleanly', () => {
    const starlight = SONGS.find((s) => s.id === 'starlight-ballad')!;
    expect(getSongTotalBars(starlight)).toBe(8);
    expect(computeLoopBeatBounds(starlight, 2, 4)).toEqual({
      startBar: 2,
      endBar: 4,
      startBeat: 4,
      endBeat: 16,
    });
    // Clamps inverted / out-of-range bars safely
    expect(computeLoopBeatBounds(starlight, 0, 99)).toEqual({
      startBar: 1,
      endBar: 8,
      startBeat: 0,
      endBeat: 32,
    });
    expect(computeLoopBeatBounds(starlight, 6, 3)).toEqual({
      startBar: 6,
      endBar: 6,
      startBeat: 20,
      endBeat: 24,
    });

    const waltz = SONGS.find((s) => s.id === 'shoreline-celtic-waltz')!;
    expect(getSongTotalBars(waltz)).toBe(8);
    expect(computeLoopBeatBounds(waltz, 3, 5)).toEqual({
      startBar: 3,
      endBar: 5,
      startBeat: 6,
      endBeat: 15,
    });

    expect(computeNextAutoSpeed(0.75)).toBe(0.8);
    expect(computeNextAutoSpeed(0.97)).toBe(1.0);
    expect(computeNextAutoSpeed(1.0)).toBe(1.0);
    expect(computeNextAutoSpeed(1.1)).toBe(1.1);
  });

  it('filters hands, groups checkpoints in beat order, and validates Wait-for-Me input', () => {
    const ode = SONGS[0];
    const rh = filterSongNotes(ode, 'rh');
    const lh = filterSongNotes(ode, 'lh');
    expect(rh.every((n) => n.hand === 'rh')).toBe(true);
    expect(lh.every((n) => n.hand === 'lh')).toBe(true);
    expect(rh.length + lh.length).toBe(ode.notes.length);

    const checkpoints = groupSongCheckpoints(ode.notes);
    expect(checkpoints.length).toBeGreaterThan(0);
    for (let i = 1; i < checkpoints.length; i++) {
      expect(checkpoints[i].beat).toBeGreaterThan(checkpoints[i - 1].beat);
    }

    const first = checkpoints[0];
    expect(checkSongCheckpoint(first, new Set(first.midis))).toBe(true);
    expect(checkSongCheckpoint(first, new Set([first.midis[0]]))).toBe(false);
    // Pitch class mode matches octaves flexibly
    expect(
      checkSongCheckpoint(
        first,
        new Set(first.midis.map((m) => m + 12)),
        true,
      ),
    ).toBe(true);
  });
});

describe('custom progression builder helpers', () => {
  it('formats Roman numerals and resolves custom progressions with voice leading', () => {
    expect(romanForStep(0, 'maj7')).toBe('Imaj7');
    expect(romanForStep(2, 'min7')).toBe('ii7');
    expect(romanForStep(7, 'dom7')).toBe('V7');
    expect(romanForStep(11, 'dim')).toBe('vii°');

    const custom = {
      id: 'custom-test',
      name: 'Test Loop',
      genre: 'Custom',
      mode: 'major' as const,
      description: 'Test',
      defaultBpm: 96,
      steps: [
        createCustomProgressionStep(0, 'maj7', 4),
        createCustomProgressionStep(9, 'min7', 4),
        createCustomProgressionStep(2, 'min7', 4),
        createCustomProgressionStep(7, 'dom7', 4),
      ],
    };

    const rootPos = resolveProgressionFromDef(custom, 5, false); // Key of F
    const voiceLed = resolveProgressionFromDef(custom, 5, true);
    expect(rootPos.keyRootName).toBe('F');
    expect(voiceLed.steps.length).toBe(4);
    expect(voiceLed.totalMovement).toBeLessThanOrEqual(rootPos.totalMovement);
  });
});
