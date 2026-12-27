import { buildScale, type BuiltScale } from './scales';
import type { PitchClass } from './theory';

export interface CircleKeyInfo {
  position: number;
  majorPc: PitchClass;
  majorName: string;
  minorPc: PitchClass;
  minorName: string;
  accidentals: number;
  signatureLabel: string;
  accidentalNotes: string[];
}

export const CIRCLE_OF_FIFTHS: readonly CircleKeyInfo[] = [
  {
    position: 0,
    majorPc: 0,
    majorName: 'C',
    minorPc: 9,
    minorName: 'Am',
    accidentals: 0,
    signatureLabel: '0 sharps / flats',
    accidentalNotes: [],
  },
  {
    position: 1,
    majorPc: 7,
    majorName: 'G',
    minorPc: 4,
    minorName: 'Em',
    accidentals: 1,
    signatureLabel: '1 sharp',
    accidentalNotes: ['F♯'],
  },
  {
    position: 2,
    majorPc: 2,
    majorName: 'D',
    minorPc: 11,
    minorName: 'Bm',
    accidentals: 2,
    signatureLabel: '2 sharps',
    accidentalNotes: ['F♯', 'C♯'],
  },
  {
    position: 3,
    majorPc: 9,
    majorName: 'A',
    minorPc: 6,
    minorName: 'F♯m',
    accidentals: 3,
    signatureLabel: '3 sharps',
    accidentalNotes: ['F♯', 'C♯', 'G♯'],
  },
  {
    position: 4,
    majorPc: 4,
    majorName: 'E',
    minorPc: 1,
    minorName: 'C♯m',
    accidentals: 4,
    signatureLabel: '4 sharps',
    accidentalNotes: ['F♯', 'C♯', 'G♯', 'D♯'],
  },
  {
    position: 5,
    majorPc: 11,
    majorName: 'B',
    minorPc: 8,
    minorName: 'G♯m',
    accidentals: 5,
    signatureLabel: '5 sharps',
    accidentalNotes: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯'],
  },
  {
    position: 6,
    majorPc: 6,
    majorName: 'F♯',
    minorPc: 3,
    minorName: 'E♭m',
    accidentals: 6,
    signatureLabel: '6 sharps / 6 flats',
    accidentalNotes: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯'],
  },
  {
    position: 7,
    majorPc: 1,
    majorName: 'D♭',
    minorPc: 10,
    minorName: 'B♭m',
    accidentals: -5,
    signatureLabel: '5 flats',
    accidentalNotes: ['B♭', 'E♭', 'A♭', 'D♭', 'G♭'],
  },
  {
    position: 8,
    majorPc: 8,
    majorName: 'A♭',
    minorPc: 5,
    minorName: 'Fm',
    accidentals: -4,
    signatureLabel: '4 flats',
    accidentalNotes: ['B♭', 'E♭', 'A♭', 'D♭'],
  },
  {
    position: 9,
    majorPc: 3,
    majorName: 'E♭',
    minorPc: 0,
    minorName: 'Cm',
    accidentals: -3,
    signatureLabel: '3 flats',
    accidentalNotes: ['B♭', 'E♭', 'A♭'],
  },
  {
    position: 10,
    majorPc: 10,
    majorName: 'B♭',
    minorPc: 7,
    minorName: 'Gm',
    accidentals: -2,
    signatureLabel: '2 flats',
    accidentalNotes: ['B♭', 'E♭'],
  },
  {
    position: 11,
    majorPc: 5,
    majorName: 'F',
    minorPc: 2,
    minorName: 'Dm',
    accidentals: -1,
    signatureLabel: '1 flat',
    accidentalNotes: ['B♭'],
  },
];

export interface CircleNeighborhood {
  selected: CircleKeyInfo;
  clockwise: CircleKeyInfo;
  counterClockwise: CircleKeyInfo;
  relatedPositions: number[];
  tonicRoleMap: Map<string, string>;
  scale: BuiltScale;
}

export function getCircleNeighborhood(
  positionInput: number,
  mode: 'major' | 'minor',
): CircleNeighborhood {
  const position = ((positionInput % 12) + 12) % 12;
  const ccwPos = (position + 11) % 12;
  const cwPos = (position + 1) % 12;

  const selected = CIRCLE_OF_FIFTHS[position];
  const counterClockwise = CIRCLE_OF_FIFTHS[ccwPos];
  const clockwise = CIRCLE_OF_FIFTHS[cwPos];

  const tonicRoleMap = new Map<string, string>();
  if (mode === 'major') {
    tonicRoleMap.set(`maj-${position}`, 'I');
    tonicRoleMap.set(`maj-${ccwPos}`, 'IV');
    tonicRoleMap.set(`maj-${cwPos}`, 'V');
    tonicRoleMap.set(`min-${position}`, 'vi');
    tonicRoleMap.set(`min-${ccwPos}`, 'ii');
    tonicRoleMap.set(`min-${cwPos}`, 'iii');
  } else {
    tonicRoleMap.set(`min-${position}`, 'i');
    tonicRoleMap.set(`min-${ccwPos}`, 'iv');
    tonicRoleMap.set(`min-${cwPos}`, 'v');
    tonicRoleMap.set(`maj-${position}`, '♭III');
    tonicRoleMap.set(`maj-${ccwPos}`, '♭VI');
    tonicRoleMap.set(`maj-${cwPos}`, '♭VII');
  }

  const rootPc = mode === 'major' ? selected.majorPc : selected.minorPc;
  const scale = buildScale(rootPc, mode === 'major' ? 'major' : 'natural_minor', 4);

  return {
    selected,
    clockwise,
    counterClockwise,
    relatedPositions: [ccwPos, position, cwPos],
    tonicRoleMap,
    scale,
  };
}
