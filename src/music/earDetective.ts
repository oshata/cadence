import {
  buildChordVoicing,
  normalizePc,
  type ChordQualityId,
} from './theory';

export type DetectiveMatchMode = 'roots' | 'chords';

export interface EarDetectiveStep {
  index: number;
  roman: string;
  symbol: string;
  rootPc: number;
  qualityId: ChordQualityId;
  bassMidi: number;
  rhMidis: number[];
  pitchClasses: Set<number>;
}

export interface EarDetectiveChallenge {
  id: string;
  title: string;
  genre: string;
  keyName: string;
  keyRootPc: number;
  steps: EarDetectiveStep[];
}

interface DetectiveTemplate {
  id: string;
  title: string;
  genre: string;
  keyRootPc: number;
  keyName: string;
  chords: { roman: string; semitones: number; qualityId: ChordQualityId }[];
}

const DETECTIVE_TEMPLATES: readonly DetectiveTemplate[] = [
  {
    id: 'pop-axis-c',
    title: 'Pop Anthem Loop',
    genre: 'Pop',
    keyRootPc: 0,
    keyName: 'C Major',
    chords: [
      { roman: 'I', semitones: 0, qualityId: 'major' },
      { roman: 'V', semitones: 7, qualityId: 'major' },
      { roman: 'vi', semitones: 9, qualityId: 'minor' },
      { roman: 'IV', semitones: 5, qualityId: 'major' },
    ],
  },
  {
    id: 'jrpg-epic-am',
    title: 'JRPG Overworld Quest',
    genre: 'JRPG',
    keyRootPc: 9,
    keyName: 'A Minor',
    chords: [
      { roman: 'i', semitones: 0, qualityId: 'minor' },
      { roman: '♭VI', semitones: 8, qualityId: 'major' },
      { roman: '♭III', semitones: 3, qualityId: 'major' },
      { roman: '♭VII', semitones: 10, qualityId: 'major' },
    ],
  },
  {
    id: 'royal-road-c',
    title: 'City Pop Royal Road',
    genre: 'City Pop',
    keyRootPc: 0,
    keyName: 'C Major',
    chords: [
      { roman: 'IV', semitones: 5, qualityId: 'major' },
      { roman: 'V', semitones: 7, qualityId: 'major' },
      { roman: 'iii', semitones: 4, qualityId: 'minor' },
      { roman: 'vi', semitones: 9, qualityId: 'minor' },
    ],
  },
  {
    id: 'lofi-turnaround-f',
    title: 'Vaporwave Ballad',
    genre: 'Vaporwave',
    keyRootPc: 5,
    keyName: 'F Major',
    chords: [
      { roman: 'I', semitones: 0, qualityId: 'major' },
      { roman: 'vi', semitones: 9, qualityId: 'minor' },
      { roman: 'ii', semitones: 2, qualityId: 'minor' },
      { roman: 'V', semitones: 7, qualityId: 'major' },
    ],
  },
  {
    id: 'chrono-minor-dm',
    title: 'Time-Travel Lament',
    genre: 'JRPG',
    keyRootPc: 2,
    keyName: 'D Minor',
    chords: [
      { roman: 'i', semitones: 0, qualityId: 'minor' },
      { roman: '♭VII', semitones: 10, qualityId: 'major' },
      { roman: '♭VI', semitones: 8, qualityId: 'major' },
      { roman: 'V', semitones: 7, qualityId: 'major' },
    ],
  },
  {
    id: 'classic-g',
    title: 'Bright Folk Cadence',
    genre: 'Classic',
    keyRootPc: 7,
    keyName: 'G Major',
    chords: [
      { roman: 'I', semitones: 0, qualityId: 'major' },
      { roman: 'IV', semitones: 5, qualityId: 'major' },
      { roman: 'ii', semitones: 2, qualityId: 'minor' },
      { roman: 'V', semitones: 7, qualityId: 'major' },
    ],
  },
];

export function generateEarDetectiveChallenge(
  rng: () => number = Math.random,
  excludeId?: string,
): EarDetectiveChallenge {
  const pool = excludeId
    ? DETECTIVE_TEMPLATES.filter((t) => t.id !== excludeId)
    : [...DETECTIVE_TEMPLATES];
  const tpl = pool[Math.floor(rng() * pool.length) % pool.length] ?? DETECTIVE_TEMPLATES[0];

  const steps: EarDetectiveStep[] = tpl.chords.map((c, index) => {
    const rootPc = normalizePc(tpl.keyRootPc + c.semitones);
    const voicing = buildChordVoicing(rootPc, c.qualityId, { baseOctave: 4 });
    const bassMidi = 48 + rootPc;
    const rhMidis = voicing.notes.map((n) => n.midi);
    const pitchClasses = new Set<number>(voicing.notes.map((n) => n.pitchClass));
    return {
      index,
      roman: c.roman,
      symbol: voicing.symbol,
      rootPc,
      qualityId: c.qualityId,
      bassMidi,
      rhMidis,
      pitchClasses,
    };
  });

  return {
    id: tpl.id,
    title: tpl.title,
    genre: tpl.genre,
    keyName: tpl.keyName,
    keyRootPc: tpl.keyRootPc,
    steps,
  };
}

export function evaluateDetectiveInput(
  step: EarDetectiveStep,
  activeMidis: ReadonlySet<number>,
  matchMode: DetectiveMatchMode,
): boolean {
  if (activeMidis.size === 0) return false;
  const activePcs = new Set<number>(Array.from(activeMidis).map((m) => normalizePc(m)));
  if (matchMode === 'roots') {
    return activePcs.has(step.rootPc);
  }
  return (
    activePcs.size === step.pitchClasses.size &&
    Array.from(step.pitchClasses).every((pc) => activePcs.has(pc))
  );
}
