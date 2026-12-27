import { describe, expect, it } from 'vitest';
import {
  FX_PRESETS,
  getFxPresetSettings,
  warmthToCutoffHz,
} from '../../audio/fxPresets';
import { buildDiatonicChordPads } from '../chordPads';
import {
  evaluateDetectiveInput,
  generateEarDetectiveChallenge,
} from '../earDetective';
import {
  computeHandBalance,
  evaluateSwellCurve,
} from '../expressionCoach';
import { mergeSongMastery } from '../songMastery';

describe('Wave 12: Vaporwave FX Rack Presets', () => {
  it('defines 5 studio/vaporwave presets and maps warmth smoothly to LP cutoff Hz', () => {
    expect(FX_PRESETS.length).toBe(5);
    const vhs = getFxPresetSettings('vaporwave-vhs');
    expect(vhs.chorus).toBeGreaterThan(0.5);
    expect(vhs.delay).toBeGreaterThan(0.2);

    expect(warmthToCutoffHz(0)).toBe(18000);
    expect(warmthToCutoffHz(1)).toBe(2100);
    expect(warmthToCutoffHz(0.5)).toBeGreaterThan(2100);
    expect(warmthToCutoffHz(0.5)).toBeLessThan(18000);
  });
});

describe('Wave 12: Play-It-By-Ear Chord Detective', () => {
  it('generates 4-bar mystery progressions and evaluates root vs full chord input', () => {
    const ch = generateEarDetectiveChallenge(() => 0);
    expect(ch.steps).toHaveLength(4);
    const first = ch.steps[0]; // C major

    expect(evaluateDetectiveInput(first, new Set([48]), 'roots')).toBe(true);
    expect(evaluateDetectiveInput(first, new Set([50]), 'roots')).toBe(false);

    expect(evaluateDetectiveInput(first, new Set([60, 64, 67]), 'chords')).toBe(true);
    expect(evaluateDetectiveInput(first, new Set([60, 63, 67]), 'chords')).toBe(false);
  });
});

describe('Wave 12: Expression & Hand-Balance Coach', () => {
  it('measures RH melody clarity vs LH accompaniment balance', () => {
    const clear = computeHandBalance([
      { midi: 48, velocity: 0.45 },
      { midi: 55, velocity: 0.42 },
      { midi: 64, velocity: 0.78 },
      { midi: 67, velocity: 0.82 },
    ]);
    expect(clear.verdict).toBe('melody-clear');
    expect(clear.rhAvgPct).toBeGreaterThan(clear.lhAvgPct);

    const heavyLh = computeHandBalance([
      { midi: 48, velocity: 0.9 },
      { midi: 64, velocity: 0.5 },
    ]);
    expect(heavyLh.verdict).toBe('lh-heavy');
  });

  it('grades crescendo and decrescendo velocity phrasing swells', () => {
    const cresc = evaluateSwellCurve([0.25, 0.42, 0.58, 0.74, 0.9], 'crescendo');
    expect(cresc.passed).toBe(true);
    expect(cresc.scorePct).toBeGreaterThanOrEqual(90);

    const decresc = evaluateSwellCurve([0.88, 0.7, 0.52, 0.36, 0.2], 'decrescendo');
    expect(decresc.passed).toBe(true);
  });
});

describe('Wave 12: Diatonic Chord Pads & Song History Sparkline', () => {
  it('builds 7 diatonic playable chord pads in Major and Minor keys', () => {
    const cMaj = buildDiatonicChordPads(0, 'major', 3);
    expect(cMaj).toHaveLength(7);
    expect(cMaj.map((p) => p.symbol)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);

    const aMin = buildDiatonicChordPads(9, 'minor', 3);
    expect(aMin).toHaveLength(7);
    expect(aMin[0].symbol).toBe('Am');
    expect(aMin[2].symbol).toBe('C');
  });

  it('appends capped attempt history entries inside mergeSongMastery', () => {
    let rec = mergeSongMastery(
      undefined,
      { songId: 'midnight-mall-1989', accuracyPct: 82, tempoPct: 85, missedBars: {} },
      1000,
    );
    rec = mergeSongMastery(
      rec,
      { songId: 'midnight-mall-1989', accuracyPct: 96, tempoPct: 100, missedBars: {} },
      2000,
    );
    expect(rec.history).toHaveLength(2);
    expect(rec.history?.[0].accuracyPct).toBe(82);
    expect(rec.history?.[1].accuracyPct).toBe(96);
    expect(rec.stars).toBe(3);
  });
});
