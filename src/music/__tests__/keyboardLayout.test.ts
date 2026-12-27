import { describe, expect, it } from 'vitest';
import { computeAutoOctaveStart, computeKeyboardLayout } from '../keyboardLayout';

describe('keyboardLayout', () => {
  it('computes 37-key studio layout counts and normalized bounds', () => {
    const layout = computeKeyboardLayout(48, '37-keys');
    expect(layout.keyCount).toBe(37);
    expect(layout.startMidi).toBe(48);
    expect(layout.endMidi).toBe(84);
    expect(layout.totalWhiteKeys).toBe(22);
    expect(layout.keys.filter((k) => k.isBlack).length).toBe(15);

    for (const k of layout.keys) {
      expect(k.leftFraction).toBeGreaterThanOrEqual(0);
      expect(k.leftFraction + k.widthFraction).toBeLessThanOrEqual(1.0001);
      expect(k.widthFraction).toBeGreaterThan(0);
    }
  });

  it('computes 27-key M-VAVE FM-1 layout counts accurately', () => {
    const layout = computeKeyboardLayout(48, '27-fm1');
    expect(layout.keyCount).toBe(27);
    expect(layout.startMidi).toBe(48);
    expect(layout.endMidi).toBe(74); // C3..D5
    expect(layout.totalWhiteKeys).toBe(16);
    expect(layout.keys.filter((k) => k.isBlack).length).toBe(11);
  });

  it('shifts startMidi smoothly on auto-octave follow', () => {
    // Already in range
    expect(computeAutoOctaveStart(48, 60, '27-fm1')).toBe(48);
    // Below range -> shift down by 1 octave
    expect(computeAutoOctaveStart(48, 40, '27-fm1')).toBe(36);
    // Above range -> shift up by 1 octave
    expect(computeAutoOctaveStart(48, 79, '27-fm1')).toBe(60);
    // Clamped to hardware bounds [24, 72]
    expect(computeAutoOctaveStart(24, 12, '37-keys')).toBe(24);
    expect(computeAutoOctaveStart(60, 108, '37-keys')).toBe(72);
  });
});
