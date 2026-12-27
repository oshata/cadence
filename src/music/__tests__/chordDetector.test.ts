import { describe, expect, it } from 'vitest';
import { detectChord } from '../chordDetector';

describe('chordDetector', () => {
  it('handles empty, single note, octave, power chord, and intervals', () => {
    expect(detectChord([])).toBeNull();
    expect(detectChord([60])?.kind).toBe('note');
    expect(detectChord([60])?.symbol).toBe('C');
    expect(detectChord([60, 72])?.fullName).toContain('Octave');
    expect(detectChord([60, 67])?.symbol).toBe('C5');
    expect(detectChord([60, 64])?.fullName).toBe('Major 3rd');
  });

  it('detects root-position chords and inversions', () => {
    expect(detectChord([60, 64, 67])?.symbol).toBe('C');
    expect(detectChord([64, 67, 72])?.symbol).toBe('C/E');
    expect(detectChord([67, 72, 76])?.symbol).toBe('C/G');
    expect(detectChord([62, 65, 69])?.symbol).toBe('Dm');
    expect(detectChord([65, 69, 74])?.symbol).toBe('Dm/F');
    expect(detectChord([60, 62, 67])?.symbol).toBe('Csus2');
    expect(detectChord([60, 65, 67])?.symbol).toBe('Csus4');
  });

  it('disambiguates C6 vs Am7 using bass note', () => {
    expect(detectChord([60, 64, 67, 69])?.symbol).toBe('C6');
    expect(detectChord([57, 60, 64, 67])?.symbol).toBe('Am7');
  });

  it('detects 7th, 9th, and omitted-5th voicings', () => {
    expect(detectChord([60, 64, 67, 71])?.symbol).toBe('Cmaj7');
    expect(detectChord([67, 71, 74, 77])?.symbol).toBe('G7');
    expect(detectChord([60, 64, 71])?.symbol).toBe('Cmaj7');
    expect(detectChord([60, 64, 71])?.omittedFifth).toBe(true);
    expect(detectChord([60, 64, 67, 70, 74])?.symbol).toBe('C9');
  });
});
