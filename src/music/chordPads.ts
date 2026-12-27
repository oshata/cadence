import {
  buildChordVoicing,
  normalizePc,
  type ChordQualityId,
} from './theory';

export interface ChordPadDef {
  id: string;
  roman: string;
  symbol: string;
  rootPc: number;
  qualityId: ChordQualityId;
  midis: number[];
}

const MAJOR_DEGREES: readonly { roman: string; semi: number; qualityId: ChordQualityId }[] = [
  { roman: 'I', semi: 0, qualityId: 'major' },
  { roman: 'ii', semi: 2, qualityId: 'minor' },
  { roman: 'iii', semi: 4, qualityId: 'minor' },
  { roman: 'IV', semi: 5, qualityId: 'major' },
  { roman: 'V', semi: 7, qualityId: 'major' },
  { roman: 'vi', semi: 9, qualityId: 'minor' },
  { roman: 'vii°', semi: 11, qualityId: 'dim' },
];

const MINOR_DEGREES: readonly { roman: string; semi: number; qualityId: ChordQualityId }[] = [
  { roman: 'i', semi: 0, qualityId: 'minor' },
  { roman: 'ii°', semi: 2, qualityId: 'dim' },
  { roman: '♭III', semi: 3, qualityId: 'major' },
  { roman: 'iv', semi: 5, qualityId: 'minor' },
  { roman: 'v', semi: 7, qualityId: 'minor' },
  { roman: '♭VI', semi: 8, qualityId: 'major' },
  { roman: '♭VII', semi: 10, qualityId: 'major' },
];

export function buildDiatonicChordPads(
  keyRootPc: number,
  mode: 'major' | 'minor' = 'major',
  baseOctave = 3,
): ChordPadDef[] {
  const degrees = mode === 'minor' ? MINOR_DEGREES : MAJOR_DEGREES;
  return degrees.map((deg) => {
    const rootPc = normalizePc(keyRootPc + deg.semi);
    const voicing = buildChordVoicing(rootPc, deg.qualityId, { baseOctave });
    return {
      id: `${mode}-${keyRootPc}-${deg.roman}`,
      roman: deg.roman,
      symbol: voicing.symbol,
      rootPc,
      qualityId: deg.qualityId,
      midis: voicing.notes.map((n) => n.midi),
    };
  });
}
