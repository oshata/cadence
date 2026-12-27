import { describe, expect, it } from 'vitest';
import {
  evaluateIntervalAnswer,
  evaluateProgressionAnswer,
  generateQuizQuestion,
  type EarIntervalQuestion,
  type EarProgressionQuestion,
} from '../quiz';
import {
  computeDailyStreak,
  createDefaultSrsDeck,
  getDueCards,
  getLast7DaysActivity,
  previewNextIntervalLabel,
  reviewSrsCard,
  toLocalIsoDate,
} from '../srs';

describe('spaced repetition & daily tracker', () => {
  it('builds a 24-card deck and schedules SM-2 ratings properly', () => {
    const now = 1_700_000_000_000;
    const deck = createDefaultSrsDeck(now);
    expect(deck.length).toBe(24);
    expect(getDueCards(deck, now).length).toBe(24);

    const card = deck[0];
    expect(previewNextIntervalLabel(card, 'again')).toBe('Now');
    expect(previewNextIntervalLabel(card, 'good')).toBe('1d');
    expect(previewNextIntervalLabel(card, 'easy')).toBe('3d');

    const afterGood = reviewSrsCard(card, 'good', now);
    expect(afterGood.repetitions).toBe(1);
    expect(afterGood.intervalDays).toBe(1);
    expect(afterGood.dueAt).toBe(now + 86_400_000);

    const afterGood2 = reviewSrsCard(afterGood, 'good', now + 86_400_000);
    expect(afterGood2.repetitions).toBe(2);
    expect(afterGood2.intervalDays).toBe(3);

    const afterAgain = reviewSrsCard(afterGood2, 'again', now + 2 * 86_400_000);
    expect(afterAgain.repetitions).toBe(0);
    expect(afterAgain.lapses).toBe(1);
    expect(afterAgain.intervalDays).toBe(0);
    expect(afterAgain.easeFactor).toBeLessThan(card.easeFactor);
  });

  it('computes consecutive day streak and 7-day activity window', () => {
    const today = new Date(2026, 11, 26); // Dec 26, 2026 local
    const d0 = toLocalIsoDate(today);
    const d1 = toLocalIsoDate(new Date(2026, 11, 25));
    const d2 = toLocalIsoDate(new Date(2026, 11, 24));

    const log = {
      [d0]: { reviews: 3, quizCorrect: 1, lessonsCompleted: 0 },
      [d1]: { reviews: 2, quizCorrect: 0, lessonsCompleted: 1 },
      [d2]: { reviews: 1, quizCorrect: 0, lessonsCompleted: 0 },
    };

    expect(computeDailyStreak(log, today)).toBe(3);
    const week = getLast7DaysActivity(log, today);
    expect(week.length).toBe(7);
    expect(week[6].totalActions).toBe(4);
    expect(week[5].totalActions).toBe(3);
  });
});

describe('interval and progression ear trainers', () => {
  it('generates and evaluates ear-interval and ear-progression questions', () => {
    let seed = 0.42;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const intQ = generateQuizQuestion('ear-interval', 'intermediate', rng) as EarIntervalQuestion;
    expect(intQ.options.length).toBe(4);
    expect(Math.abs(intQ.secondMidi - intQ.rootMidi)).toBe(intQ.semitones);
    expect(evaluateIntervalAnswer(intQ, intQ.semitones)).toBe(true);
    const wrongInt = intQ.options.find((o) => o.semitones !== intQ.semitones)!;
    expect(evaluateIntervalAnswer(intQ, wrongInt.semitones)).toBe(false);

    const progQ = generateQuizQuestion('ear-progression', 'beginner', rng) as EarProgressionQuestion;
    expect(progQ.options.length).toBe(4);
    expect(progQ.steps.length).toBeGreaterThanOrEqual(4);
    expect(evaluateProgressionAnswer(progQ, progQ.progressionId)).toBe(true);
    const wrongProg = progQ.options.find((o) => o.progressionId !== progQ.progressionId)!;
    expect(evaluateProgressionAnswer(progQ, wrongProg.progressionId)).toBe(false);
  });
});
