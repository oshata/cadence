import { describe, expect, it } from 'vitest';
import {
  COMPING_PATTERNS,
  evaluateTimingOffset,
  generateCompingEvents,
} from '../comping';
import { LEAD_SHEET_TEMPLATES, parseChordToken, parseLeadSheet } from '../leadSheet';
import { SIGHT_PHRASE_KEYS, generateSightReadingPhrase } from '../sightReading';
import { fitMidisToRange, fitNotesToRange } from '../smartFit';
import { SONGS } from '../songs';
import { normalizePc } from '../theory';

describe('comping patterns & timing feedback', () => {
  it('generates sorted accompaniment events for all 7 patterns', () => {
    expect(COMPING_PATTERNS.length).toBe(7);
    for (const p of COMPING_PATTERNS) {
      const events = generateCompingEvents(48, [60, 64, 67], 55, p.id, p.beatsPerBar);
      expect(events.length).toBeGreaterThan(0);
      for (let i = 1; i < events.length; i++) {
        expect(events[i].beatOffset).toBeGreaterThanOrEqual(events[i - 1].beatOffset);
      }
    }
  });

  it('classifies timing offsets accurately', () => {
    expect(evaluateTimingOffset(12).rating).toBe('perfect');
    expect(evaluateTimingOffset(-40).rating).toBe('perfect');
    expect(evaluateTimingOffset(78).rating).toBe('on-beat');
    expect(evaluateTimingOffset(-140).rating).toBe('early');
    expect(evaluateTimingOffset(155).rating).toBe('late');
  });
});

describe('27-key FM-1 smart fit', () => {
  it('folds wide songs into C3–D5 (48..74) while preserving pitch classes', () => {
    const airship = SONGS.find((s) => s.id === 'airship-overture')!;
    const fitted = fitNotesToRange(airship.notes, 48, 74);
    expect(fitted.notes.length).toBe(airship.notes.length);
    for (let i = 0; i < airship.notes.length; i++) {
      expect(fitted.notes[i].midi).toBeGreaterThanOrEqual(48);
      expect(fitted.notes[i].midi).toBeLessThanOrEqual(74);
      expect(normalizePc(fitted.notes[i].midi)).toBe(normalizePc(airship.notes[i].midi));
    }

    const folded = fitMidisToRange([36, 60, 84], 48, 74);
    expect(folded).toEqual([48, 60, 72]);
  });
});

describe('lead sheet parser & templates', () => {
  it('parses slash chords, sections, repeats, transposition, and warns on bad tokens', () => {
    expect(parseChordToken('G/B')).toMatchObject({ rootPc: 7, qualityId: 'major', bassPc: 11 });
    expect(parseChordToken('Bbmaj7')).toMatchObject({ rootPc: 10, qualityId: 'maj7', bassPc: 10 });
    expect(parseChordToken('Dm7b5')).toMatchObject({ rootPc: 2, qualityId: 'm7b5' });

    const res = parseLeadSheet('[Verse]\n| C G/B | Am7 % | ZZZ |', 2, true, 4);
    expect(res.bars.length).toBe(2);
    expect(res.bars[0].section).toBe('Verse');
    expect(res.bars[0].chords.length).toBe(2);
    expect(res.bars[0].chords[0].beats).toBe(2);
    // Transposed up +2 semitones: C -> D (2)
    expect(res.flatSteps[0].rootPc).toBe(2);
    expect(res.warnings.length).toBe(1);

    for (const tpl of LEAD_SHEET_TEMPLATES) {
      const parsed = parseLeadSheet(tpl.text, 0, true, tpl.beatsPerBar);
      expect(parsed.flatSteps.length).toBeGreaterThan(4);
      expect(parsed.warnings).toEqual([]);
    }
  });
});

describe('multi-note sight-reading phrases', () => {
  it('generates valid phrases across all 5 keys and both clefs', () => {
    let seed = 0.37;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (const k of SIGHT_PHRASE_KEYS) {
      for (const clef of ['treble', 'bass'] as const) {
        const phrase = generateSightReadingPhrase(k.id, clef, 6, rng);
        expect(phrase.notes.length).toBe(6);
        expect(phrase.clef).toBe(clef);
        for (const n of phrase.notes) {
          expect(n.midi).toBeGreaterThanOrEqual(48);
          expect(n.midi).toBeLessThanOrEqual(84);
        }
      }
    }
  });
});
