import { describe, expect, it } from 'vitest';
import {
  STARTER_DX7_PATCHES,
  dx7Checksum,
  getDx7AlgorithmInfo,
  mutateDx7Voice,
  readDx7Operator,
} from '../../audio/dx7Sysex';
import {
  buildMidiFileFromLoop,
  quantizeBeat,
  recordedNotesToSongDef,
  type RecordedNote,
} from '../looper';
import { parseMidiFile } from '../midiFileParser';
import { buildStyledVoicing, getChordSubstitutions } from '../voicings';

describe('voicings & substitutions', () => {
  it('builds close, shell, drop2, rootless-a, rootless-b, and spread voicings cleanly', () => {
    const close = buildStyledVoicing(0, 'maj7', 'close');
    const shell = buildStyledVoicing(0, 'maj7', 'shell');
    const drop2 = buildStyledVoicing(0, 'maj7', 'drop2');
    const rootlessA = buildStyledVoicing(0, 'maj7', 'rootless-a');
    const rootlessB = buildStyledVoicing(0, 'maj7', 'rootless-b');
    const spread = buildStyledVoicing(0, 'maj7', 'spread');

    // Shell omits 5th (G)
    expect(shell.notes.map((n) => n.name)).toEqual(['C', 'E', 'B']);
    // Drop-2 spans wider than close
    const span = (v: typeof close) => v.notes[v.notes.length - 1].midi - v.notes[0].midi;
    expect(span(drop2)).toBeGreaterThan(span(close));
    // Rootless A omits root C, includes E, G, B, D
    expect(rootlessA.notes.some((n) => n.pitchClass === 0)).toBe(false);
    expect(rootlessA.notes.map((n) => n.pitchClass)).toEqual([4, 7, 11, 2]);
    // Rootless B starts on 7th (B)
    expect(rootlessB.notes[0].pitchClass).toBe(11);
    // Spread places root and 5th below 3rd and 7th
    expect(spread.notes.length).toBe(4);
    expect(span(spread)).toBeGreaterThan(span(close));
  });

  it('suggests musically accurate chord substitutions', () => {
    const g7Subs = getChordSubstitutions(7, 'dom7');
    expect(g7Subs.some((s) => s.symbol === 'D♭7')).toBe(true); // Tritone sub

    const cSubs = getChordSubstitutions(0, 'major');
    expect(cSubs.some((s) => s.symbol === 'Am')).toBe(true); // Relative minor
    expect(cSubs.some((s) => s.symbol === 'Cm')).toBe(true); // Parallel minor
  });
});

describe('phrase looper & MIDI export round-trip', () => {
  it('quantizes beats and round-trips exported .mid through parseMidiFile', () => {
    expect(quantizeBeat(1.23, 2, 16)).toBe(1);
    expect(quantizeBeat(1.3, 2, 16)).toBe(1.5);
    expect(quantizeBeat(15.9, 2, 16)).toBe(0);

    const loop: RecordedNote[] = [
      { id: '1', midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.8, takeId: 1 },
      { id: '2', midi: 64, startBeat: 0.5, durationBeats: 1, velocity: 0.75, takeId: 1 },
      { id: '3', midi: 67, startBeat: 1, durationBeats: 1, velocity: 0.82, takeId: 1 },
    ];
    const midiBytes = buildMidiFileFromLoop(loop, 112, 'Test Loop');
    const parsed = parseMidiFile(midiBytes, 'test.mid');
    expect(parsed.song.bpm).toBe(112);
    expect(parsed.song.notes.map((n) => n.midi)).toEqual([60, 64, 67]);

    const songDef = recordedNotesToSongDef(loop, 112, 8, 'My Loop');
    expect(songDef.totalBeats).toBe(8);
    expect(songDef.notes.length).toBe(3);
  });
});

describe('DX7 live voice editor helpers', () => {
  it('mutates voice parameters immutably and recomputes valid checksums', () => {
    const base = STARTER_DX7_PATCHES[0];
    const edited = mutateDx7Voice(base, {
      name: 'NEO RHDS',
      algorithm: 32,
      feedback: 6,
      operatorIndex: 5,
      operatorPatch: { ol: 88, fc: 2, r1: 91 },
    });

    expect(edited.name).toBe('NEO RHDS');
    expect(edited.algorithm).toBe(32);
    expect(edited.feedback).toBe(6);
    expect(edited.singleSysex163[161]).toBe(dx7Checksum(edited.unpacked155));

    const op1 = readDx7Operator(edited.unpacked155, 5);
    expect(op1.ol).toBe(88);
    expect(op1.fc).toBe(2);
    expect(op1.r1).toBe(91);

    // Original patch unchanged
    expect(base.name).toBe('WARM EPNO');
    expect(getDx7AlgorithmInfo(32).carriers).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
