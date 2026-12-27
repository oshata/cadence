import { describe, expect, it } from 'vitest';
import { findNearestSample, SALAMANDER_SAMPLES } from '../../audio/pianoSampler';
import { createDemoMusicXml, parseMusicXmlFile } from '../musicXmlParser';
import {
  DEFAULT_ROLL_GRACE_MS,
  getEffectiveActiveNotes,
  pruneRecentPresses,
  recordNotePress,
} from '../rollingChord';

describe('FM-1 rolled-chord grace window', () => {
  it('merges recently pressed notes within windowMs and expires older ones', () => {
    const recent = new Map<number, number>();
    recordNotePress(recent, 60, 1000);
    recordNotePress(recent, 64, 1120);

    // Strict mode (windowMs = 0) returns only physically held keys
    const strict = getEffectiveActiveNotes(new Set([67]), recent, 1180, 0);
    expect(Array.from(strict)).toEqual([67]);

    // Inside 220ms mercy window: all 3 notes count toward chord match
    const graced = getEffectiveActiveNotes(new Set([67]), recent, 1180, DEFAULT_ROLL_GRACE_MS);
    expect(Array.from(graced).sort((a, b) => a - b)).toEqual([60, 64, 67]);

    // After C4 expires (1250 - 1000 = 250ms > 220ms), only E4 + held G4 remain
    const partial = getEffectiveActiveNotes(new Set([67]), recent, 1250, DEFAULT_ROLL_GRACE_MS);
    expect(Array.from(partial).sort((a, b) => a - b)).toEqual([64, 67]);

    pruneRecentPresses(recent, 1250, DEFAULT_ROLL_GRACE_MS);
    expect(recent.has(60)).toBe(false);
    expect(recent.has(64)).toBe(true);
  });
});

describe('MusicXML score importer', () => {
  it('parses grand-staff score with chords, sharps, backup, and cross-bar ties', () => {
    const res = parseMusicXmlFile(createDemoMusicXml(), 'demo.musicxml');
    expect(res.partCount).toBe(1);
    expect(res.trimmedCount).toBe(0);
    expect(res.song.title).toBe('Crystal Demo Score');
    expect(res.song.composer).toBe('Cadence Test Composer');
    expect(res.song.bpm).toBe(108);
    expect(res.song.keyLabel).toBe('G Major');
    expect(res.song.beatsPerBar).toBe(4);

    // RH: G4@0 (2b), B4@0 (2b), F#4@2 (1b), tied G4@3 (1+2=3b), D5@6 (2b) = 5 notes
    // LH: G3@0 (4b), D3@4 (4b) = 2 notes
    const rh = res.song.notes.filter((n) => n.hand === 'rh');
    const lh = res.song.notes.filter((n) => n.hand === 'lh');
    expect(rh.length).toBe(5);
    expect(lh.length).toBe(2);

    // Check simultaneous chord at beat 0 (G4=67, B4=71)
    expect(rh.filter((n) => n.startBeat === 0).map((n) => n.midi)).toEqual([67, 71]);
    // Check sharp alter (F#4=66) at beat 2
    expect(rh.find((n) => n.startBeat === 2)?.midi).toBe(66);
    // Check merged tie (G4 starting beat 3 extends 1 + 2 = 3 beats)
    const tied = rh.find((n) => n.startBeat === 3);
    expect(tied?.midi).toBe(67);
    expect(tied?.durationBeats).toBe(3);
    // Check LH bass notes from <backup> + <staff>2</staff>
    expect(lh.map((n) => ({ midi: n.midi, beat: n.startBeat }))).toEqual([
      { midi: 55, beat: 0 },
      { midi: 50, beat: 4 },
    ]);
  });

  it('rejects compressed .mxl files and invalid XML with actionable errors', () => {
    expect(() => parseMusicXmlFile('PK\x03\x04binary', 'score.mxl')).toThrow(
      /Uncompressed MusicXML/i,
    );
    expect(() => parseMusicXmlFile('<html><body>not a score</body></html>', 'bad.xml')).toThrow(
      /score-partwise/i,
    );
  });
});

describe('Salamander Concert Grand sampler helpers', () => {
  it('picks nearest sample and calculates exact semitone playbackRate ratios', () => {
    const midis = SALAMANDER_SAMPLES.map((s) => s.midi);
    expect(findNearestSample(60, [])).toBeNull();

    const exact = findNearestSample(60, midis)!;
    expect(exact.sampleMidi).toBe(60);
    expect(exact.playbackRate).toBeCloseTo(1, 6);

    const up = findNearestSample(61, midis)!;
    expect(up.sampleMidi).toBe(60);
    expect(up.playbackRate).toBeCloseTo(Math.pow(2, 1 / 12), 6);

    const down = findNearestSample(62, midis)!;
    expect(down.sampleMidi).toBe(63);
    expect(down.playbackRate).toBeCloseTo(Math.pow(2, -1 / 12), 6);
  });
});
