import { describe, expect, it } from 'vitest';
import {
  INDEPENDENCE_DRILLS,
  evaluateIndependenceHit,
} from '../handIndependence';
import { flipRecordedNoteHand, toggleGridNote } from '../looper';
import {
  PRACTICE_ROUTINES,
  computeRoutineOverallPct,
  formatTimerSeconds,
} from '../practiceRoutines';
import {
  classifyVoiceMotion,
  computeVoiceLeadingArcs,
} from '../voiceLeadingViz';

describe('Wave 11: Voice-Leading Arc Visualizer', () => {
  it('classifies common tones, half-step pulls, whole steps, and leaps', () => {
    expect(classifyVoiceMotion(0)).toBe('common');
    expect(classifyVoiceMotion(1)).toBe('half-step');
    expect(classifyVoiceMotion(-1)).toBe('half-step');
    expect(classifyVoiceMotion(2)).toBe('whole-step');
    expect(classifyVoiceMotion(-5)).toBe('leap');
  });

  it('computes shared common tones and smooth half-step motion between C and Am7', () => {
    // C major (C4, E4, G4) -> Am7 (C4, E4, G4, A4) shares 3 common tones
    const res = computeVoiceLeadingArcs([60, 64, 67], [60, 64, 67, 69]);
    expect(res.commonCount).toBe(3);
    expect(res.summary).toContain('3 common tones');

    // G7 (59, 62, 65, 67) -> C (60, 64, 67) has common G4 + B->C (+1) + F->E (-1)
    const cad = computeVoiceLeadingArcs([59, 62, 65, 67], [60, 64, 67]);
    expect(cad.commonCount).toBe(1);
    expect(cad.halfStepCount).toBeGreaterThanOrEqual(2);
  });
});

describe('Wave 11: Guided Practice Routine Timer', () => {
  it('defines 10, 15, and 25 minute routines with accurate formatting and progress', () => {
    expect(PRACTICE_ROUTINES.map((r) => r.totalMinutes)).toEqual([10, 15, 25]);
    expect(formatTimerSeconds(185)).toBe('03:05');
    expect(formatTimerSeconds(0)).toBe('00:00');

    const r10 = PRACTICE_ROUTINES[0]; // 2m + 3m + 5m = 10m
    expect(computeRoutineOverallPct(r10, 0, 120)).toBe(0);
    expect(computeRoutineOverallPct(r10, 1, 90)).toBe(35); // 2m + 1.5m = 3.5m / 10m
    expect(computeRoutineOverallPct(r10, 2, 0)).toBe(100);
  });
});

describe('Wave 11: Interactive Piano-Roll Grid Editor helpers', () => {
  it('toggles notes on/off cleanly and flips hand assignment', () => {
    const step1 = toggleGridNote([], 64, 0, 0.5, 'rh', 1);
    expect(step1.added).toBe(true);
    expect(step1.notes).toHaveLength(1);
    expect(step1.notes[0].hand).toBe('rh');

    const flipped = flipRecordedNoteHand(step1.notes, step1.notes[0].id);
    expect(flipped[0].hand).toBe('lh');

    const removed = toggleGridNote(flipped, 64, 0, 0.5, 'rh', 1);
    expect(removed.added).toBe(false);
    expect(removed.notes).toHaveLength(0);
  });
});

describe('Wave 11: Two-Hand Independence Lab', () => {
  it('defines 5 coordination drills including 2-against-3 polyrhythm and evaluates LH/RH hits', () => {
    expect(INDEPENDENCE_DRILLS.length).toBe(5);
    const poly = INDEPENDENCE_DRILLS.find((d) => d.id === 'polyrhythm-2v3')!;
    expect(poly.totalSubdivisions).toBe(6);

    const lhHit = evaluateIndependenceHit(48, 0, poly);
    expect(lhHit.hand).toBe('lh');
    expect(lhHit.matched).toBe(true);

    const rhHit = evaluateIndependenceHit(67, 2, poly);
    expect(rhHit.hand).toBe('rh');
    expect(rhHit.matched).toBe(true);

    const miss = evaluateIndependenceHit(66, 2, poly);
    expect(miss.matched).toBe(false);
  });
});
