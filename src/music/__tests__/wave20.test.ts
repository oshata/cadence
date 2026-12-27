import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  decodeShareHash,
  encodeSharePayload,
} from '../shareLinks';

describe('Wave-20 Shareable Custom 4-Chord Easy Loops', () => {
  it('round-trips an easy-loop payload through URL hash encoding cleanly', () => {
    const hash = encodeSharePayload({
      v: 1,
      kind: 'easy-loop',
      chords: [
        { rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Happy' },
        { rootPc: 9, qualityId: 'minor', label: 'A Minor', mood: 'Sad' },
        { rootPc: 5, qualityId: 'maj7', label: 'F Maj7', mood: 'Dreamy' },
        { rootPc: 7, qualityId: 'major', label: 'G Major', mood: 'Happy' },
      ],
    });
    const url = buildShareUrl(
      {
        v: 1,
        kind: 'easy-loop',
        chords: [{ rootPc: 0, qualityId: 'major', label: 'C Major', mood: 'Happy' }],
      },
      'https://oshata.github.io/cadence/',
    );
    expect(url).toContain('https://oshata.github.io/cadence/#cadence-share=');

    const decoded = decodeShareHash(hash);
    expect(decoded?.kind).toBe('easy-loop');
    if (decoded?.kind === 'easy-loop') {
      expect(decoded.chords).toHaveLength(4);
      expect(decoded.chords[1].label).toBe('A Minor');
    }
  });
});
