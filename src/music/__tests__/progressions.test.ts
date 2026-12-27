import { describe, expect, it } from 'vitest';
import { PROGRESSIONS, resolveProgression } from '../progressions';

describe('progressions & voice leading', () => {
  it('resolves all 8 curated progressions in multiple keys', () => {
    expect(PROGRESSIONS.length).toBe(8);
    for (const p of PROGRESSIONS) {
      for (const key of [0, 2, 5, 7, 10]) {
        const res = resolveProgression(p.id, key, true);
        expect(res.steps.length).toBe(p.steps.length);
        for (const step of res.steps) {
          expect(step.rhMidis.length).toBeGreaterThanOrEqual(3);
          expect(step.bassMidi).toBeGreaterThanOrEqual(48);
          expect(step.bassMidi).toBeLessThanOrEqual(59);
        }
      }
    }
  });

  it('reduces or matches total right-hand movement with smooth voice leading', () => {
    for (const p of PROGRESSIONS) {
      const rootPos = resolveProgression(p.id, 0, false);
      const voiceLed = resolveProgression(p.id, 0, true);
      expect(voiceLed.totalMovement).toBeLessThanOrEqual(rootPos.totalMovement);
    }
    const popRoot = resolveProgression('pop-classic', 0, false);
    const popLed = resolveProgression('pop-classic', 0, true);
    expect(popLed.totalMovement).toBeLessThan(popRoot.totalMovement);
  });
});
