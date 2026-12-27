import {
  CHORD_QUALITY_MAP,
  ChordQualityId,
  PitchClass,
  formatMidiSimple,
  normalizePc,
  resolveRootSpelling,
} from './theory';

export interface ProgressionStepDef {
  roman: string;
  degreeSemitones: number;
  qualityId: ChordQualityId;
  beats: number;
}

export interface ProgressionDef {
  id: string;
  name: string;
  genre: string;
  mode: 'major' | 'minor';
  description: string;
  defaultBpm: number;
  steps: ProgressionStepDef[];
}

export interface ResolvedProgressionStep {
  index: number;
  roman: string;
  rootPc: PitchClass;
  rootName: string;
  qualityId: ChordQualityId;
  symbol: string;
  bassMidi: number;
  rhMidis: number[];
  beats: number;
  inversion: number;
  pitchClasses: Set<number>;
}

export interface ResolvedProgression {
  progression: ProgressionDef;
  keyRootName: string;
  steps: ResolvedProgressionStep[];
  totalMovement: number;
}

export const PROGRESSIONS: readonly ProgressionDef[] = [
  {
    id: 'pop-classic',
    name: 'Pop Classic',
    genre: 'Pop / Rock',
    mode: 'major',
    description: 'The iconic four-chord loop powering hundreds of hit songs.',
    defaultBpm: 100,
    steps: [
      { roman: 'I', degreeSemitones: 0, qualityId: 'major', beats: 4 },
      { roman: 'V', degreeSemitones: 7, qualityId: 'major', beats: 4 },
      { roman: 'vi', degreeSemitones: 9, qualityId: 'minor', beats: 4 },
      { roman: 'IV', degreeSemitones: 5, qualityId: 'major', beats: 4 },
    ],
  },
  {
    id: 'fifties-doowop',
    name: '50s Doo-Wop',
    genre: 'Classic Pop',
    mode: 'major',
    description: 'Warm, nostalgic turnaround centered around the relative minor.',
    defaultBpm: 92,
    steps: [
      { roman: 'I', degreeSemitones: 0, qualityId: 'major', beats: 4 },
      { roman: 'vi', degreeSemitones: 9, qualityId: 'minor', beats: 4 },
      { roman: 'IV', degreeSemitones: 5, qualityId: 'major', beats: 4 },
      { roman: 'V', degreeSemitones: 7, qualityId: 'major', beats: 4 },
    ],
  },
  {
    id: 'jazz-turnaround',
    name: 'Jazz Turnaround',
    genre: 'Jazz',
    mode: 'major',
    description: 'Essential ii–V–I–vi cadence with lush seventh extensions.',
    defaultBpm: 108,
    steps: [
      { roman: 'ii7', degreeSemitones: 2, qualityId: 'min7', beats: 4 },
      { roman: 'V7', degreeSemitones: 7, qualityId: 'dom7', beats: 4 },
      { roman: 'Imaj7', degreeSemitones: 0, qualityId: 'maj7', beats: 4 },
      { roman: 'vi7', degreeSemitones: 9, qualityId: 'min7', beats: 4 },
    ],
  },
  {
    id: 'emotional-ballad',
    name: 'Emotional Ballad',
    genre: 'Indie / Film',
    mode: 'major',
    description: 'Starts on the relative minor for a bittersweet lift into the chorus.',
    defaultBpm: 82,
    steps: [
      { roman: 'vi', degreeSemitones: 9, qualityId: 'minor', beats: 4 },
      { roman: 'IV', degreeSemitones: 5, qualityId: 'major', beats: 4 },
      { roman: 'I', degreeSemitones: 0, qualityId: 'major', beats: 4 },
      { roman: 'V', degreeSemitones: 7, qualityId: 'major', beats: 4 },
    ],
  },
  {
    id: 'blues-compact',
    name: 'Compact Blues',
    genre: 'Blues',
    mode: 'major',
    description: 'Punchy six-bar dominant seventh cycle ideal for learning blues feel.',
    defaultBpm: 96,
    steps: [
      { roman: 'I7', degreeSemitones: 0, qualityId: 'dom7', beats: 4 },
      { roman: 'IV7', degreeSemitones: 5, qualityId: 'dom7', beats: 4 },
      { roman: 'I7', degreeSemitones: 0, qualityId: 'dom7', beats: 4 },
      { roman: 'V7', degreeSemitones: 7, qualityId: 'dom7', beats: 4 },
      { roman: 'IV7', degreeSemitones: 5, qualityId: 'dom7', beats: 4 },
      { roman: 'I7', degreeSemitones: 0, qualityId: 'dom7', beats: 4 },
    ],
  },
  {
    id: 'andalusian',
    name: 'Andalusian Cadence',
    genre: 'Flamenco / Minor',
    mode: 'minor',
    description: 'Dramatic descending bassline culminating on a strong major dominant.',
    defaultBpm: 96,
    steps: [
      { roman: 'i', degreeSemitones: 0, qualityId: 'minor', beats: 4 },
      { roman: '♭VII', degreeSemitones: 10, qualityId: 'major', beats: 4 },
      { roman: '♭VI', degreeSemitones: 8, qualityId: 'major', beats: 4 },
      { roman: 'V', degreeSemitones: 7, qualityId: 'major', beats: 4 },
    ],
  },
  {
    id: 'canon-sequence',
    name: 'Canon Sequence',
    genre: 'Classical / Pop',
    mode: 'major',
    description: 'Timeless eight-chord sequence inspired by Pachelbel’s Canon in D.',
    defaultBpm: 88,
    steps: [
      { roman: 'I', degreeSemitones: 0, qualityId: 'major', beats: 2 },
      { roman: 'V', degreeSemitones: 7, qualityId: 'major', beats: 2 },
      { roman: 'vi', degreeSemitones: 9, qualityId: 'minor', beats: 2 },
      { roman: 'iii', degreeSemitones: 4, qualityId: 'minor', beats: 2 },
      { roman: 'IV', degreeSemitones: 5, qualityId: 'major', beats: 2 },
      { roman: 'I', degreeSemitones: 0, qualityId: 'major', beats: 2 },
      { roman: 'IV', degreeSemitones: 5, qualityId: 'major', beats: 2 },
      { roman: 'V', degreeSemitones: 7, qualityId: 'major', beats: 2 },
    ],
  },
  {
    id: 'neo-soul',
    name: 'Neo-Soul Descent',
    genre: 'Neo-Soul / Lo-Fi',
    mode: 'major',
    description: 'Gentle descending diatonic seventh chords with velvety common tones.',
    defaultBpm: 76,
    steps: [
      { roman: 'IVmaj7', degreeSemitones: 5, qualityId: 'maj7', beats: 4 },
      { roman: 'iii7', degreeSemitones: 4, qualityId: 'min7', beats: 4 },
      { roman: 'ii7', degreeSemitones: 2, qualityId: 'min7', beats: 4 },
      { roman: 'Imaj7', degreeSemitones: 0, qualityId: 'maj7', beats: 4 },
    ],
  },
];

function generateInversionCandidates(
  rootPc: number,
  qualityId: ChordQualityId,
  minMidi = 57,
  maxMidi = 77,
): { midis: number[]; inversion: number }[] {
  const def = CHORD_QUALITY_MAP[qualityId];
  const noteCount = def.intervals.length;
  const results: { midis: number[]; inversion: number }[] = [];

  for (let oct = 3; oct <= 5; oct++) {
    const baseRoot = (oct + 1) * 12 + rootPc;
    for (let inv = 0; inv < noteCount; inv++) {
      const midis = def.intervals
        .map((it, idx) => baseRoot + it.semitones + (idx < inv ? 12 : 0))
        .sort((a, b) => a - b);
      if (midis[0] >= minMidi && midis[midis.length - 1] <= maxMidi) {
        results.push({ midis, inversion: inv });
      }
    }
  }

  // Fallback if chord span exceeds tight window
  if (results.length === 0) {
    const baseRoot = 60 + rootPc;
    results.push({
      midis: def.intervals.map((it) => baseRoot + it.semitones),
      inversion: 0,
    });
  }

  return results;
}

function voiceLeadingCost(prev: number[], curr: number[]): number {
  const len = Math.min(prev.length, curr.length);
  let cost = 0;
  for (let i = 0; i < len; i++) {
    const diff = Math.abs(curr[i] - prev[i]);
    cost += diff;
    if (diff === 0) cost -= 0.5; // Reward stationary common tones
  }
  const prevCenter = prev.reduce((a, b) => a + b, 0) / prev.length;
  const currCenter = curr.reduce((a, b) => a + b, 0) / curr.length;
  cost += Math.abs(currCenter - prevCenter) * 0.4;
  return cost;
}

export function computeProgressionMovement(steps: readonly ResolvedProgressionStep[]): number {
  let total = 0;
  for (let i = 1; i < steps.length; i++) {
    const prev = steps[i - 1].rhMidis;
    const curr = steps[i].rhMidis;
    const len = Math.min(prev.length, curr.length);
    for (let j = 0; j < len; j++) {
      total += Math.abs(curr[j] - prev[j]);
    }
  }
  return total;
}

const ROMAN_BY_SEMITONE: Readonly<Record<number, string>> = {
  0: 'I',
  1: '♭II',
  2: 'II',
  3: '♭III',
  4: 'III',
  5: 'IV',
  6: '♯IV',
  7: 'V',
  8: '♭VI',
  9: 'VI',
  10: '♭VII',
  11: 'VII',
};

export function romanForStep(degreeSemitones: number, qualityId: ChordQualityId): string {
  const base = ROMAN_BY_SEMITONE[normalizePc(degreeSemitones)] ?? 'I';
  const isMinor =
    qualityId === 'minor' ||
    qualityId === 'min7' ||
    qualityId === 'min6' ||
    qualityId === 'min9' ||
    qualityId === 'mMaj7';
  const isDim = qualityId === 'dim' || qualityId === 'm7b5' || qualityId === 'dim7';

  let label = isMinor || isDim ? base.toLowerCase().replace('♭', '♭').replace('♯', '♯') : base;
  if (qualityId === 'dim') label += '°';
  else if (qualityId === 'dim7') label += '°7';
  else if (qualityId === 'm7b5') label += 'ø7';
  else if (qualityId === 'aug') label += '+';
  else if (qualityId === 'maj7') label += 'maj7';
  else if (qualityId === 'dom7') label += '7';
  else if (qualityId === 'min7') label += '7';
  else if (qualityId === 'sus2') label += 'sus2';
  else if (qualityId === 'sus4') label += 'sus4';
  else if (qualityId === 'add9') label += 'add9';
  else if (qualityId === 'maj6' || qualityId === 'min6') label += '6';
  else if (qualityId === 'maj9') label += 'maj9';
  else if (qualityId === 'dom9' || qualityId === 'min9') label += '9';
  return label;
}

export function createCustomProgressionStep(
  degreeSemitones: number,
  qualityId: ChordQualityId,
  beats = 4,
): ProgressionStepDef {
  const deg = normalizePc(degreeSemitones);
  return {
    roman: romanForStep(deg, qualityId),
    degreeSemitones: deg,
    qualityId,
    beats: Math.max(1, Math.min(8, Math.round(beats))),
  };
}

export function resolveProgressionFromDef(
  progression: ProgressionDef,
  keyRootPcInput: number,
  voiceLed: boolean,
): ResolvedProgression {
  const keyRootPc = normalizePc(keyRootPcInput);
  const keyRoot = resolveRootSpelling(
    keyRootPc,
    progression.mode === 'minor' ? 'minor' : 'major',
    'auto',
  );

  const steps: ResolvedProgressionStep[] = [];
  let prevRh: number[] | null = null;

  for (let i = 0; i < progression.steps.length; i++) {
    const def = progression.steps[i];
    const rootPc = normalizePc(keyRootPc + def.degreeSemitones);
    const root = resolveRootSpelling(rootPc, def.qualityId, 'auto');
    const qualityDef = CHORD_QUALITY_MAP[def.qualityId];
    const bassMidi = 48 + rootPc; // C3..B3

    let chosenMidis: number[];
    let chosenInv = 0;

    if (!voiceLed) {
      chosenMidis = qualityDef.intervals.map((it) => 60 + rootPc + it.semitones);
      // Keep top note comfortable on C3–C6 keyboard
      if (chosenMidis[chosenMidis.length - 1] > 81) {
        chosenMidis = chosenMidis.map((m) => m - 12);
      }
      chosenInv = 0;
    } else if (!prevRh) {
      // Anchor first chord close to C4–C5 center
      const candidates = generateInversionCandidates(rootPc, def.qualityId, 58, 74);
      const rootPos = candidates.find((c) => c.inversion === 0) ?? candidates[0];
      chosenMidis = rootPos.midis;
      chosenInv = rootPos.inversion;
    } else {
      const candidates = generateInversionCandidates(rootPc, def.qualityId, 57, 77);
      let best = candidates[0];
      let bestCost = voiceLeadingCost(prevRh, best.midis);
      for (let c = 1; c < candidates.length; c++) {
        const cost = voiceLeadingCost(prevRh, candidates[c].midis);
        if (cost < bestCost) {
          best = candidates[c];
          bestCost = cost;
        }
      }
      chosenMidis = best.midis;
      chosenInv = best.inversion;
    }

    prevRh = chosenMidis;
    const baseSymbol = `${root.name}${qualityDef.symbol}`;
    const lowestRhPc = normalizePc(chosenMidis[0]);
    const symbol =
      voiceLed && chosenInv > 0
        ? `${baseSymbol}/${formatMidiSimple(chosenMidis[0], root.accidental === -1 ? 'flat' : 'sharp').name}`
        : baseSymbol;
    const pitchClasses = new Set(chosenMidis.map((m) => normalizePc(m)));
    if (lowestRhPc === rootPc && chosenInv !== 0) {
      chosenInv = 0;
    }

    steps.push({
      index: i,
      roman: def.roman,
      rootPc,
      rootName: root.name,
      qualityId: def.qualityId,
      symbol,
      bassMidi,
      rhMidis: chosenMidis,
      beats: def.beats,
      inversion: chosenInv,
      pitchClasses,
    });
  }

  return {
    progression,
    keyRootName: keyRoot.name,
    steps,
    totalMovement: computeProgressionMovement(steps),
  };
}

export function resolveProgression(
  progressionId: string,
  keyRootPcInput: number,
  voiceLed: boolean,
): ResolvedProgression {
  const progression = PROGRESSIONS.find((p) => p.id === progressionId) ?? PROGRESSIONS[0];
  return resolveProgressionFromDef(progression, keyRootPcInput, voiceLed);
}
