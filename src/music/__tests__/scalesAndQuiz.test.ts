import { describe, expect, it } from 'vitest';
import { LESSONS, checkLessonStep } from '../lessons';
import {
  evaluateEarAnswer,
  evaluatePlayChordAnswer,
  evaluateStaffAnswer,
  generateQuizQuestion,
  type EarChordQuestion,
  type PlayChordQuestion,
  type ReadStaffQuestion,
} from '../quiz';
import { SCALES, buildScale } from '../scales';

describe('scales', () => {
  it('builds all 8 scales and accurate diatonic chords', () => {
    expect(SCALES.length).toBe(8);

    const cMajor = buildScale(0, 'major', 4);
    expect(cMajor.notes.slice(0, -1).map((n) => n.name)).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(cMajor.diatonicChords.map((c) => c.roman)).toEqual([
      'I',
      'ii',
      'iii',
      'IV',
      'V',
      'vi',
      'vii°',
    ]);
    expect(cMajor.diatonicChords.map((c) => c.symbol)).toEqual([
      'C',
      'Dm',
      'Em',
      'F',
      'G',
      'Am',
      'Bdim',
    ]);

    const aMinor = buildScale(9, 'natural_minor', 4);
    expect(aMinor.diatonicChords.map((c) => c.symbol)).toEqual([
      'Am',
      'Bdim',
      'C',
      'Dm',
      'Em',
      'F',
      'G',
    ]);

    const blues = buildScale(0, 'blues', 4);
    expect(blues.notes.slice(0, -1).length).toBe(6);
  });
});

describe('lessons', () => {
  it('validates exact_midis, pitch_classes, sequence steps, and all 5 tracks', () => {
    expect(LESSONS.length).toBe(20);
    const tracks = new Set(LESSONS.map((l) => l.track));
    expect(tracks.size).toBe(5);
    expect(tracks.has('JRPG Piano Craft')).toBe(true);
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        expect(step.whyItWorks.length).toBeGreaterThan(10);
      }
    }

    // exact_midis: Middle C (60)
    const exactStep = LESSONS[0].steps[0];
    expect(checkLessonStep(exactStep, new Set([72])).matched).toBe(false);
    expect(checkLessonStep(exactStep, new Set([60])).matched).toBe(true);

    // sequence: C4 -> D4 -> E4 -> F4 -> G4
    const seqStep = LESSONS[0].steps[2];
    expect(checkLessonStep(seqStep, new Set([60]), 0)).toEqual({ matched: false, nextSequenceIndex: 1 });
    expect(checkLessonStep(seqStep, new Set([67]), 4)).toEqual({ matched: true, nextSequenceIndex: 5 });

    // pitch_classes: C Major in any octave/inversion
    const chordStep = LESSONS[2].steps[0];
    expect(checkLessonStep(chordStep, new Set([52, 55, 60])).matched).toBe(true);
    expect(checkLessonStep(chordStep, new Set([60, 64, 67, 70])).matched).toBe(false);
  });
});

describe('quiz', () => {
  it('generates and evaluates all 3 quiz modes deterministically', () => {
    let seed = 0.25;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const playQ = generateQuizQuestion('play-chord', 'beginner', rng) as PlayChordQuestion;
    expect(evaluatePlayChordAnswer(playQ, new Set(playQ.targetMidis))).toBe(true);
    expect(evaluatePlayChordAnswer(playQ, new Set([60]))).toBe(false);

    const staffQ = generateQuizQuestion('read-staff', 'beginner', rng) as ReadStaffQuestion;
    expect(evaluateStaffAnswer(staffQ, staffQ.targetMidi)).toBe('exact');
    expect(evaluateStaffAnswer(staffQ, staffQ.targetMidi + 12)).toBe('wrong-octave');
    expect(evaluateStaffAnswer(staffQ, staffQ.targetMidi + 1)).toBe('wrong');

    const earQ = generateQuizQuestion('ear-chord', 'beginner', rng) as EarChordQuestion;
    expect(earQ.options.length).toBe(4);
    expect(evaluateEarAnswer(earQ, earQ.qualityId)).toBe(true);
    const wrongOpt = earQ.options.find((o) => o.qualityId !== earQ.qualityId)!;
    expect(evaluateEarAnswer(earQ, wrongOpt.qualityId)).toBe(false);
  });
});
