import { describe, expect, it } from 'vitest';
import { CIRCLE_OF_FIFTHS, getCircleNeighborhood } from '../circleOfFifths';

describe('circleOfFifths', () => {
  it('defines all 12 positions with accurate sharp/flat counts and relative minors', () => {
    expect(CIRCLE_OF_FIFTHS.length).toBe(12);

    const cKey = CIRCLE_OF_FIFTHS[0];
    expect(cKey.majorName).toBe('C');
    expect(cKey.minorName).toBe('Am');
    expect(cKey.accidentals).toBe(0);

    const gKey = CIRCLE_OF_FIFTHS[1];
    expect(gKey.majorName).toBe('G');
    expect(gKey.minorName).toBe('Em');
    expect(gKey.accidentals).toBe(1);
    expect(gKey.accidentalNotes).toEqual(['F♯']);

    const fKey = CIRCLE_OF_FIFTHS[11];
    expect(fKey.majorName).toBe('F');
    expect(fKey.minorName).toBe('Dm');
    expect(fKey.accidentals).toBe(-1);
    expect(fKey.accidentalNotes).toEqual(['B♭']);
  });

  it('computes neighborhood roles for both major and minor keys', () => {
    const cMaj = getCircleNeighborhood(0, 'major');
    expect(cMaj.counterClockwise.majorName).toBe('F');
    expect(cMaj.clockwise.majorName).toBe('G');
    expect(cMaj.tonicRoleMap.get('maj-0')).toBe('I');
    expect(cMaj.tonicRoleMap.get('maj-11')).toBe('IV');
    expect(cMaj.tonicRoleMap.get('maj-1')).toBe('V');
    expect(cMaj.tonicRoleMap.get('min-0')).toBe('vi');

    const aMin = getCircleNeighborhood(0, 'minor');
    expect(aMin.tonicRoleMap.get('min-0')).toBe('i');
    expect(aMin.tonicRoleMap.get('maj-0')).toBe('♭III');
  });
});
