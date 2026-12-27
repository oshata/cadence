import { describe, expect, it } from 'vitest';
import {
  BEGINNER_SONG_LOOPS,
  evaluateBeginnerAttempt,
  getNextSuggestion,
} from '../beginnerCoach';

describe('Wave-16 Beginner Coaching, Smart Nudges & 4-Chord Loops', () => {
  it('celebrates partial chord hits and points to the missing note', () => {
    const res = evaluateBeginnerAttempt([60, 64, 67], new Set([60, 67]), 'chord-pcs');
    expect(res.matched).toBe(false);
    expect(res.noteStates.map((n) => n.hit)).toEqual([true, false, true]);
    expect(res.nudge).toContain('C + G');
    expect(res.nudge).toContain('E');
  });

  it('gives gentle directional nudges when pressing a close neighbor key', () => {
    const rightNudge = evaluateBeginnerAttempt([60], new Set([58]), 'exact');
    expect(rightNudge.matched).toBe(false);
    expect(rightNudge.nudge).toMatch(/2 keys to the right → C/);

    const leftNudge = evaluateBeginnerAttempt([60], new Set([61]), 'exact');
    expect(leftNudge.matched).toBe(false);
    expect(leftNudge.nudge).toMatch(/1 key to the left → C/);
  });

  it('recognizes exact and chord matches with no nudge', () => {
    const ok = evaluateBeginnerAttempt([60, 64, 67], new Set([60, 64, 67]), 'chord-pcs');
    expect(ok.matched).toBe(true);
    expect(ok.nudge).toBeNull();
    expect(ok.noteStates.every((n) => n.hit)).toBe(true);
  });

  it('defines 8 beginner 4-chord song loops and wraps next suggestions cleanly', () => {
    expect(BEGINNER_SONG_LOOPS).toHaveLength(8);
    for (const loop of BEGINNER_SONG_LOOPS) {
      expect(loop.chords).toHaveLength(4);
      for (const ch of loop.chords) {
        expect(ch.rootPc).toBeGreaterThanOrEqual(0);
        expect(ch.rootPc).toBeLessThanOrEqual(11);
      }
    }

    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(getNextSuggestion('a', items)?.id).toBe('b');
    expect(getNextSuggestion('c', items)?.id).toBe('a');
  });
});
