import { describe, expect, it } from 'vitest';
import {
  CHORD_QUALITIES,
  buildChordVoicing,
  isBlackKey,
  midiToFreq,
  staffStepFromSpelling,
} from '../theory';

describe('music theory core', () => {
  it('computes A4 frequency and black keys accurately', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToFreq(60)).toBeCloseTo(261.6256, 3);
    expect(isBlackKey(60)).toBe(false); // C4
    expect(isBlackKey(61)).toBe(true); // C#4
    expect(isBlackKey(64)).toBe(false); // E4
    expect(isBlackKey(65)).toBe(false); // F4
  });

  it('spells chords enharmonically across sharp and flat keys', () => {
    const fSharpMaj = buildChordVoicing(6, 'major');
    expect(fSharpMaj.notes.map((n) => n.name)).toEqual(['F♯', 'A♯', 'C♯']);

    const eFlatMin = buildChordVoicing(3, 'minor');
    expect(eFlatMin.notes.map((n) => n.name)).toEqual(['E♭', 'G♭', 'B♭']);

    const dFlatMaj = buildChordVoicing(1, 'major');
    expect(dFlatMaj.notes.map((n) => n.name)).toEqual(['D♭', 'F', 'A♭']);

    const cSharpMin = buildChordVoicing(1, 'minor');
    expect(cSharpMin.notes.map((n) => n.name)).toEqual(['C♯', 'E', 'G♯']);

    const cMin = buildChordVoicing(0, 'minor');
    expect(cMin.notes.map((n) => n.name)).toEqual(['C', 'E♭', 'G']);
  });

  it('handles inversions, slash symbols, and matching fingering counts', () => {
    const cRoot = buildChordVoicing(0, 'major', { inversion: 0, baseOctave: 4 });
    expect(cRoot.slashSymbol).toBe('C');
    expect(cRoot.notes.map((n) => n.midi)).toEqual([60, 64, 67]);

    const cFirst = buildChordVoicing(0, 'major', { inversion: 1, baseOctave: 4 });
    expect(cFirst.slashSymbol).toBe('C/E');
    expect(cFirst.notes.map((n) => n.midi)).toEqual([64, 67, 72]);

    const cSecond = buildChordVoicing(0, 'major', { inversion: 2, baseOctave: 4 });
    expect(cSecond.slashSymbol).toBe('C/G');
    expect(cSecond.notes.map((n) => n.midi)).toEqual([67, 72, 76]);

    for (const q of CHORD_QUALITIES) {
      const v = buildChordVoicing(0, q.id);
      expect(v.notes.length).toBe(q.intervals.length);
      expect(v.rhFingering.length).toBe(q.intervals.length);
      expect(v.lhFingering.length).toBe(q.intervals.length);
    }
  });

  it('defines 19 chord qualities and accurate staff steps', () => {
    expect(CHORD_QUALITIES.length).toBe(19);
    expect(staffStepFromSpelling('C', 4)).toBe(28);
    expect(staffStepFromSpelling('E', 4)).toBe(30);
    expect(staffStepFromSpelling('F', 5)).toBe(38);
    expect(staffStepFromSpelling('G', 2)).toBe(18);
    expect(staffStepFromSpelling('A', 3)).toBe(26);
  });
});
