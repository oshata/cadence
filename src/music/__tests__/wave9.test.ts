import { describe, expect, it } from 'vitest';
import { GROOVE_PRESETS } from '../../audio/grooveEngine';
import {
  COMPING_PATTERNS,
  generateCompingEvents,
  progressionToSongDef,
} from '../comping';
import { detectRiffSummary, recordedNotesToSongDef, type RecordedNote } from '../looper';
import {
  SIGHT_PHRASE_KEYS,
  SIGHT_TIERS,
  computeSightReadingStats,
  generateSightReadingPhrase,
} from '../sightReading';
import {
  buildSongTakeReview,
  classifyTimingBias,
  findWeakestBarRange,
} from '../takeReview';

describe('Wave 9: Accompaniment Pattern Coach & Synthwave pattern', () => {
  it('generates synthwave 16th arpeggio and octave bass events', () => {
    expect(COMPING_PATTERNS.some((p) => p.id === 'synthwave')).toBe(true);
    const events = generateCompingEvents(48, [60, 64, 67], 53, 'synthwave', 4);
    const lh = events.filter((e) => e.hand === 'lh');
    const rh = events.filter((e) => e.hand === 'rh');
    expect(lh.length).toBe(8);
    expect(rh.length).toBe(16);
  });

  it('converts a chord progression into a playable Falling Notes SongDef', () => {
    const song = progressionToSongDef({
      title: 'Pop Anthem',
      keyLabel: 'C Major',
      bpm: 100,
      patternId: 'crystal-rpg',
      steps: [
        { symbol: 'C', bassMidi: 48, rhMidis: [60, 64, 67], beats: 4 },
        { symbol: 'G', bassMidi: 43, rhMidis: [59, 62, 67], beats: 4 },
      ],
    });
    expect(song.title).toContain('Crystal RPG');
    expect(song.totalBeats).toBe(8);
    expect(song.notes.length).toBeGreaterThan(20);
    expect(song.notes.some((n) => n.label === 'C')).toBe(true);
    expect(song.notes.some((n) => n.label === 'G')).toBe(true);
  });
});

describe('Wave 9: Upgraded Sight-Reading Trainer', () => {
  it('supports 10 keys, 4 tiers, and Grand Staff phrasing', () => {
    expect(SIGHT_PHRASE_KEYS.length).toBe(10);
    expect(SIGHT_TIERS.length).toBe(4);

    let seed = 0.23;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (const tier of SIGHT_TIERS) {
      const phrase = generateSightReadingPhrase('Eb', 'grand', 6, rng, tier.id);
      expect(phrase.notes.length).toBe(6);
      expect(phrase.clef).toBe('grand');
      expect(phrase.tier).toBe(tier.id);
      expect(phrase.keyDef.accidentals).toBe(-3);
    }
  });

  it('computes average reaction time and accuracy percentage', () => {
    const stats = computeSightReadingStats([620, 780, 700], 1);
    expect(stats.notesPlayed).toBe(3);
    expect(stats.mistakes).toBe(1);
    expect(stats.avgReactionMs).toBe(700);
    expect(stats.accuracyPct).toBe(75);
  });
});

describe('Wave 9: Post-Take MIDI Review & Timing Heatmap', () => {
  it('classifies rushed, dragged, and locked-in timing bias', () => {
    expect(classifyTimingBias(-65).bias).toBe('rushed');
    expect(classifyTimingBias(72).bias).toBe('dragged');
    expect(classifyTimingBias(12).bias).toBe('on-beat');
  });

  it('builds bar-by-bar heatmap and finds weakest bar range', () => {
    const review = buildSongTakeReview({
      songId: 'test-song',
      songTitle: 'Test Etude',
      mode: 'flow',
      bpm: 100,
      tempoScale: 1,
      totalBars: 4,
      records: [
        { beat: 0, bar: 1, deltaMs: 10, status: 'perfect' },
        { beat: 2, bar: 1, deltaMs: -12, status: 'perfect' },
        { beat: 4, bar: 2, deltaMs: -80, status: 'early' },
        { beat: 6, bar: 2, deltaMs: -70, status: 'early' },
        { beat: 8, bar: 3, deltaMs: null, status: 'missed' },
        { beat: 10, bar: 3, deltaMs: null, status: 'missed' },
        { beat: 12, bar: 4, deltaMs: 15, status: 'perfect' },
      ],
      capturedNotes: [
        { midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.8 },
        { midi: 64, startBeat: 2, durationBeats: 1, velocity: 0.75 },
      ],
    });

    expect(review.heatmap).toHaveLength(4);
    expect(review.heatmap[0].bias).toBe('on-beat');
    expect(review.heatmap[1].bias).toBe('rushed');
    expect(review.heatmap[2].bias).toBe('missed');
    expect(review.weakestRange).toEqual({ startBar: 3, endBar: 4 });
    expect(findWeakestBarRange(review.heatmap)).toEqual({ startBar: 3, endBar: 4 });
  });
});

describe('Wave 9: Backing Grooves & Riff Chord Detection', () => {
  it('exposes Vaporwave, Synthwave, JRPG Chime, Jazz Brush, and Click groove presets', () => {
    const ids = GROOVE_PRESETS.map((g) => g.id);
    expect(ids).toEqual(['off', 'vaporwave', 'synthwave', 'jrpg-chime', 'jazz-brush', 'click']);
  });

  it('infers key and bar chord labels when converting a recorded MIDI riff to a SongDef', () => {
    const notes: RecordedNote[] = [
      // Bar 1: C major
      { id: '1', midi: 48, startBeat: 0, durationBeats: 2, velocity: 0.8, takeId: 1 },
      { id: '2', midi: 60, startBeat: 0, durationBeats: 2, velocity: 0.8, takeId: 1 },
      { id: '3', midi: 64, startBeat: 0, durationBeats: 2, velocity: 0.8, takeId: 1 },
      { id: '4', midi: 67, startBeat: 0, durationBeats: 2, velocity: 0.8, takeId: 1 },
      // Bar 2: F major
      { id: '5', midi: 41, startBeat: 4, durationBeats: 2, velocity: 0.8, takeId: 1 },
      { id: '6', midi: 60, startBeat: 4, durationBeats: 2, velocity: 0.8, takeId: 1 },
      { id: '7', midi: 65, startBeat: 4, durationBeats: 2, velocity: 0.8, takeId: 1 },
      { id: '8', midi: 69, startBeat: 4, durationBeats: 2, velocity: 0.8, takeId: 1 },
    ];
    const summary = detectRiffSummary(notes, 8, 96);
    expect(summary.detectedChords.length).toBe(2);
    expect(summary.detectedChords[0].symbol).toBe('C');
    expect(summary.detectedChords[1].symbol).toBe('F');

    const song = recordedNotesToSongDef(notes, 96, 8, 'Midnight Arpeggio');
    expect(song.title).toBe('Midnight Arpeggio');
    expect(song.notes.some((n) => n.midi === 41)).toBe(true); // Keeps low F2 bass note
    expect(song.notes.some((n) => n.label === 'C')).toBe(true);
    expect(song.notes.some((n) => n.label === 'F')).toBe(true);
  });
});
