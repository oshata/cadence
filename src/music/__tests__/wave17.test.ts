import { describe, expect, it } from 'vitest';
import {
  BEGINNER_SONG_LOOPS,
  computeDailyPracticeGoal,
  isFm1DeviceName,
} from '../beginnerCoach';
import { sanitizePersistedState } from '../../hooks/useLocalProgress';

describe('Wave-17 Safe Jam Scales, Practice Goal Ring & FM-1 Detection', () => {
  it('provides 5-note pentatonic safe scales for every 4-chord beginner loop', () => {
    for (const loop of BEGINNER_SONG_LOOPS) {
      expect(loop.safeScalePcs).toHaveLength(5);
      expect(loop.safeScalePcs.includes(loop.homePc)).toBe(true);
    }
  });

  it('computes daily practice goal progress and consecutive streak days accurately', () => {
    const log = {
      '2026-12-24': 120,
      '2026-12-25': 300,
      '2026-12-26': 180,
    };
    const summary = computeDailyPracticeGoal(log, 5, '2026-12-26');
    expect(summary.todayMinutes).toBe(3);
    expect(summary.pct).toBe(60);
    expect(summary.goalMet).toBe(false);
    expect(summary.streakDays).toBe(3);

    const met = computeDailyPracticeGoal({ '2026-12-26': 360 }, 5, '2026-12-26');
    expect(met.goalMet).toBe(true);
    expect(met.pct).toBe(100);
  });

  it('detects M-VAVE FM-1 device names and sanitizes practiceSecondsByDate', () => {
    expect(isFm1DeviceName('M-VAVE FM-1')).toBe(true);
    expect(isFm1DeviceName('SINCO FM1 BLE')).toBe(true);
    expect(isFm1DeviceName('Yamaha P-125')).toBe(false);

    const sanitized = sanitizePersistedState({
      practiceSecondsByDate: { '2026-12-26': 240, bogus: -10 },
    });
    expect(sanitized.practiceSecondsByDate).toEqual({ '2026-12-26': 240 });
  });
});
