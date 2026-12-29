import { describe, expect, it } from 'vitest';
import {
  computeDailyPracticeGoal,
  cycleDailyGoalMinutes,
  pickNextWarmupKey,
} from '../beginnerCoach';
import { sanitizePersistedState } from '../../hooks/useLocalProgress';

describe('Wave-21 Daily Goal Dots, Find-the-Key Warmup & Persistence', () => {
  it('returns 7 calendar weekDays with today marked and active flags set accurately', () => {
    const summary = computeDailyPracticeGoal(
      { '2026-12-27': 90, '2026-12-29': 300 },
      10,
      '2026-12-29',
    );
    expect(summary.weekDays).toHaveLength(7);
    expect(summary.weekDays[6].isToday).toBe(true);
    expect(summary.weekDays[6].active).toBe(true);
    expect(summary.weekDays[4].active).toBe(true);
    expect(summary.weekDays[5].active).toBe(false);
    expect(summary.goalMinutes).toBe(10);
    expect(summary.pct).toBe(50);
  });

  it('cycles daily goals 5 -> 10 -> 15 -> 5 and picks non-repeating warmup keys', () => {
    expect(cycleDailyGoalMinutes(5)).toBe(10);
    expect(cycleDailyGoalMinutes(10)).toBe(15);
    expect(cycleDailyGoalMinutes(15)).toBe(5);

    const whiteSet = new Set([60, 62, 64, 65, 67, 69, 71]);
    for (let i = 0; i < 12; i++) {
      const next = pickNextWarmupKey(60, false, () => (i % 6) / 6);
      expect(whiteSet.has(next)).toBe(true);
      expect(next).not.toBe(60);
    }

    const withBlack = pickNextWarmupKey(60, true, () => 0);
    expect(withBlack).toBe(61);
  });

  it('sanitizes dailyGoalMinutes and findKeyBestScore safely', () => {
    expect(sanitizePersistedState({}).dailyGoalMinutes).toBe(5);
    expect(sanitizePersistedState({ dailyGoalMinutes: 15 }).dailyGoalMinutes).toBe(15);
    expect(
      sanitizePersistedState({ dailyGoalMinutes: 99 as unknown as 5 }).dailyGoalMinutes,
    ).toBe(5);
    expect(sanitizePersistedState({ findKeyBestScore: 42 }).findKeyBestScore).toBe(42);
    expect(sanitizePersistedState({ findKeyBestScore: -5 }).findKeyBestScore).toBe(0);
  });
});
