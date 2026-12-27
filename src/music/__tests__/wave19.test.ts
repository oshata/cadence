import { describe, expect, it } from 'vitest';
import {
  deriveSafeScaleForLoop,
  generateEchoTune,
} from '../beginnerCoach';
import { SONGS } from '../songs';
import { sanitizePersistedState } from '../../hooks/useLocalProgress';

describe('Wave-19 Echo Tune Game, Custom 4-Chord Loop & New Starter Songs', () => {
  it('generates progressive musical Echo Tunes on home white keys', () => {
    const l1 = generateEchoTune(1, () => 0.4);
    const l2 = generateEchoTune(2, () => 0.6);
    const l3 = generateEchoTune(3, () => 0.2);

    expect(l1).toHaveLength(3);
    expect(l2).toHaveLength(4);
    expect(l3).toHaveLength(5);

    const allowedL1 = new Set([60, 62, 64, 65, 67]);
    for (const m of l1) expect(allowedL1.has(m)).toBe(true);
    for (let i = 1; i < l2.length; i++) {
      expect(l2[i]).not.toBe(l2[i - 1]);
    }
  });

  it('derives valid 5-note pentatonic safe scales for custom loops and sanitizes persisted chords', () => {
    const minorScale = deriveSafeScaleForLoop([
      { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Sad' },
    ]);
    expect(minorScale.homePc).toBe(9);
    expect(minorScale.safeScalePcs).toEqual([9, 0, 2, 4, 7]);

    const majorScale = deriveSafeScaleForLoop([
      { rootPc: 5, qualityId: 'maj7', label: 'F Maj7', mood: 'Dreamy' },
    ]);
    expect(majorScale.homePc).toBe(5);
    expect(majorScale.safeScalePcs).toHaveLength(5);

    const sanitized = sanitizePersistedState({
      customEasyLoop: [
        { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Happy' },
        { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Happy' },
      ],
    });
    expect(sanitized.customEasyLoop).toHaveLength(2);
  });

  it('includes Moonlight Castle Nocturne, Sakura Breeze Lullaby, and Sunset Highway Synth as Beginner songs', () => {
    for (const id of [
      'moonlight-castle-nocturne',
      'sakura-breeze-lullaby',
      'sunset-highway-synth',
    ]) {
      const song = SONGS.find((s) => s.id === id);
      expect(song).toBeDefined();
      expect(song?.level).toBe('Beginner');
    }
  });
});
