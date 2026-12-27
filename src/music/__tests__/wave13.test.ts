import { describe, expect, it } from 'vitest';
import { DEFAULT_FX_SETTINGS } from '../../audio/fxPresets';
import { MIDI_CC_MAPPINGS, applyMidiCcToFx } from '../../audio/midiCcMap';
import { sanitizePersistedState } from '../../hooks/useLocalProgress';
import { VAPORWAVE_PALETTES } from '../../hooks/useTheme';
import { computePracticeAchievements } from '../achievements';
import {
  SONGWRITING_MOODS,
  generateProgressionByMood,
} from '../progressionGenerator';
import { QUICK_PROFILES } from '../quickProfiles';

describe('Wave 13: Inspire Me Progression Generator', () => {
  it('generates valid 4-bar and 8-bar progressions and lead sheet charts for all 5 moods', () => {
    expect(SONGWRITING_MOODS.length).toBe(5);
    for (const mood of SONGWRITING_MOODS) {
      const p4 = generateProgressionByMood(mood.id, 0, 4, () => 0.1);
      expect(p4.steps).toHaveLength(4);
      expect(p4.leadSheetText).toContain('|');

      const p8 = generateProgressionByMood(mood.id, 9, 8, () => 0.25);
      expect(p8.steps).toHaveLength(8);
      expect(p8.bpm).toBeGreaterThanOrEqual(70);
    }
  });
});

describe('Wave 13: Live MIDI CC -> FX Rack Mapping', () => {
  it('maps Mod Wheel (CC1), Cutoff (CC74), Reverb (CC91), Echo (CC94) and Volume (CC7)', () => {
    expect(MIDI_CC_MAPPINGS.length).toBe(6);

    const modRes = applyMidiCcToFx(1, 127, DEFAULT_FX_SETTINGS);
    expect(modRes.matched).toBe(true);
    expect(modRes.nextFx?.chorus).toBe(1);

    // Cutoff 0 -> max Lo-Fi Warmth 1.0
    const cutRes = applyMidiCcToFx(74, 0, DEFAULT_FX_SETTINGS);
    expect(cutRes.matched).toBe(true);
    expect(cutRes.nextFx?.warmth).toBe(1);

    const revRes = applyMidiCcToFx(91, 64, DEFAULT_FX_SETTINGS);
    expect(revRes.nextFx?.reverb).toBeCloseTo(0.5, 1);

    const volRes = applyMidiCcToFx(7, 100, DEFAULT_FX_SETTINGS);
    expect(volRes.nextVolume).toBeCloseTo(0.79, 1);

    const unknown = applyMidiCcToFx(55, 60, DEFAULT_FX_SETTINGS);
    expect(unknown.matched).toBe(false);
  });
});

describe('Wave 13: Practice Milestones, Palettes & Quick-Start Profiles', () => {
  it('computes unlocked achievements from persisted progress', () => {
    const empty = sanitizePersistedState({});
    const initial = computePracticeAchievements(empty);
    expect(initial).toHaveLength(6);
    expect(initial.every((a) => !a.unlocked)).toBe(true);

    const active = sanitizePersistedState({
      completedLessonIds: ['keyboard-geography'],
      quizStats: { answered: 12, correct: 10, bestStreak: 5 },
      favoriteSongIds: ['a', 'b', 'c'],
      songMastery: {
        'crystal-prelude': {
          songId: 'crystal-prelude',
          completions: 2,
          bestAccuracyPct: 98,
          bestTempoPct: 100,
          stars: 3,
          missedByBar: {},
          lastPlayedAt: Date.now(),
        },
      },
    });
    const updated = computePracticeAchievements(active);
    expect(updated.find((a) => a.id === 'first-lesson')?.unlocked).toBe(true);
    expect(updated.find((a) => a.id === 'three-star')?.unlocked).toBe(true);
    expect(updated.find((a) => a.id === 'sharp-ears')?.unlocked).toBe(true);
    expect(updated.find((a) => a.id === 'collector')?.unlocked).toBe(true);
  });

  it('provides 5 Vaporwave accent palettes and 3 1-click Quick-Start studio profiles', () => {
    expect(VAPORWAVE_PALETTES.length).toBe(5);
    expect(QUICK_PROFILES.map((p) => p.id)).toEqual([
      'beginner',
      'fm1-hardware',
      'vaporwave-jam',
    ]);
  });
});
