import { describe, expect, it } from 'vitest';
import { BEGINNER_FIRST_WIN_STEPS } from '../../components/BeginnerHome';
import { sanitizePersistedState } from '../../hooks/useLocalProgress';

describe('Wave-14 Beginner-First Simple Mode', () => {
  it('defines 4 progressive first-win steps starting at Middle C and staying within C3–C6', () => {
    expect(BEGINNER_FIRST_WIN_STEPS).toHaveLength(4);
    expect(BEGINNER_FIRST_WIN_STEPS[0].targetMidis).toEqual([60]);
    expect(BEGINNER_FIRST_WIN_STEPS[1].targetMidis).toEqual([60, 64, 67]);
    expect(BEGINNER_FIRST_WIN_STEPS[2].targetMidis).toEqual([57, 60, 64]);
    expect(BEGINNER_FIRST_WIN_STEPS[3].targetMidis).toEqual([53, 57, 60]);

    for (const step of BEGINNER_FIRST_WIN_STEPS) {
      expect(step.targetMidis.includes(step.rootMidi)).toBe(true);
      for (const midi of step.targetMidis) {
        expect(midi).toBeGreaterThanOrEqual(48);
        expect(midi).toBeLessThanOrEqual(84);
        expect(step.fingers[midi]).toBeGreaterThanOrEqual(1);
        expect(step.fingers[midi]).toBeLessThanOrEqual(5);
      }
    }
  });

  it('defaults uiMode to simple and sanitizes invalid values safely', () => {
    const fresh = sanitizePersistedState({});
    expect(fresh.uiMode).toBe('simple');

    const studio = sanitizePersistedState({ uiMode: 'studio' });
    expect(studio.uiMode).toBe('studio');

    const bogus = sanitizePersistedState({ uiMode: 'expert-ultra' as unknown as 'simple' });
    expect(bogus.uiMode).toBe('simple');
  });
});
