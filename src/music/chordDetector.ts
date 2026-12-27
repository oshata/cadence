import {
  CHORD_QUALITIES,
  ChordQualityDef,
  ChordQualityId,
  formatMidiSimple,
  getInversionName,
  normalizePc,
  resolveRootSpelling,
} from './theory';

export interface DetectedChord {
  kind: 'note' | 'interval' | 'chord';
  symbol: string;
  fullName: string;
  rootPc?: number;
  qualityId?: ChordQualityId;
  bassPc?: number;
  inversion?: number;
  inversionName?: string;
  omittedFifth?: boolean;
  noteNames: string[];
}

const INTERVAL_NAMES: Readonly<Record<number, string>> = {
  0: 'Unison / Octave',
  1: 'Minor 2nd',
  2: 'Major 2nd',
  3: 'Minor 3rd',
  4: 'Major 3rd',
  5: 'Perfect 4th',
  6: 'Tritone',
  7: 'Perfect 5th',
  8: 'Minor 6th',
  9: 'Major 6th',
  10: 'Minor 7th',
  11: 'Major 7th',
};

const QUALITY_PRIORITY: Readonly<Record<ChordQualityId, number>> = {
  major: 100,
  minor: 99,
  dom7: 95,
  maj7: 94,
  min7: 93,
  dim: 90,
  aug: 89,
  sus4: 88,
  sus2: 87,
  m7b5: 85,
  dim7: 84,
  mMaj7: 80,
  maj6: 78,
  min6: 77,
  add9: 75,
  dom9: 74,
  maj9: 73,
  min9: 72,
  power: 60,
};

interface CandidateMatch {
  rootPc: number;
  quality: ChordQualityDef;
  omittedFifth: boolean;
  rootInBass: boolean;
  inversion: number;
  score: number;
}

function getUniqueSortedPcs(def: ChordQualityDef): number[] {
  return Array.from(new Set(def.intervals.map((i) => i.semitones % 12))).sort((a, b) => a - b);
}

function setsEqual(a: Set<number>, b: number[]): boolean {
  if (a.size !== b.length) return false;
  for (const val of b) {
    if (!a.has(val)) return false;
  }
  return true;
}

export function detectChord(midiNotes: readonly number[]): DetectedChord | null {
  if (midiNotes.length === 0) return null;

  const sortedMidis = Array.from(new Set(midiNotes)).sort((a, b) => a - b);
  const bassMidi = sortedMidis[0];
  const bassPc = normalizePc(bassMidi);
  const uniquePcs = Array.from(new Set(sortedMidis.map((m) => normalizePc(m))));
  const noteNames = sortedMidis.map((m) => formatMidiSimple(m, 'sharp').name);

  if (sortedMidis.length === 1) {
    const note = formatMidiSimple(bassMidi, 'sharp');
    return {
      kind: 'note',
      symbol: note.name,
      fullName: `${note.label} (Single note)`,
      rootPc: note.pitchClass,
      bassPc: note.pitchClass,
      noteNames: [note.name],
    };
  }

  if (uniquePcs.length === 1) {
    const note = formatMidiSimple(bassMidi, 'sharp');
    return {
      kind: 'interval',
      symbol: note.name,
      fullName: `${note.name} Octave`,
      rootPc: note.pitchClass,
      bassPc: note.pitchClass,
      noteNames: [note.name],
    };
  }

  if (uniquePcs.length === 2) {
    const low = formatMidiSimple(sortedMidis[0], 'sharp');
    const high = formatMidiSimple(sortedMidis[sortedMidis.length - 1], 'sharp');
    const diff = normalizePc(high.pitchClass - low.pitchClass);
    if (diff === 7) {
      return {
        kind: 'chord',
        symbol: `${low.name}5`,
        fullName: `${low.name} Power Chord`,
        rootPc: low.pitchClass,
        qualityId: 'power',
        bassPc: low.pitchClass,
        inversion: 0,
        inversionName: 'Root position',
        noteNames: [low.name, high.name],
      };
    }
    return {
      kind: 'interval',
      symbol: `${low.name} + ${high.name}`,
      fullName: INTERVAL_NAMES[diff] ?? 'Interval',
      rootPc: low.pitchClass,
      bassPc: low.pitchClass,
      noteNames: [low.name, high.name],
    };
  }

  // 3+ distinct pitch classes: match every present pitch class as candidate root
  const candidates: CandidateMatch[] = [];

  for (const rootPc of uniquePcs) {
    const relSet = new Set(uniquePcs.map((pc) => normalizePc(pc - rootPc)));
    const rootInBass = rootPc === bassPc;

    for (const quality of CHORD_QUALITIES) {
      if (quality.id === 'power') continue;
      const expected = getUniqueSortedPcs(quality);
      const exactMatch = setsEqual(relSet, expected);

      // Allow omitted perfect 5th (semitone 7) on 7th and 9th chords
      const hasPerfectFifth = expected.includes(7);
      const withoutFifth = expected.filter((s) => s !== 7);
      const canOmitFifth =
        !exactMatch &&
        hasPerfectFifth &&
        expected.length >= 4 &&
        withoutFifth.length >= 3 &&
        setsEqual(relSet, withoutFifth);

      if (!exactMatch && !canOmitFifth) continue;

      const bassRel = normalizePc(bassPc - rootPc);
      const invIndex = quality.intervals.findIndex((i) => i.semitones % 12 === bassRel);
      const inversion = invIndex >= 0 ? invIndex : 0;

      // Prefer exact matches strongly, then root-in-bass (crucial for C6 vs Am7!), then quality priority
      let score = QUALITY_PRIORITY[quality.id] ?? 50;
      if (exactMatch) score += 1000;
      if (rootInBass) score += 200;
      // Slightly prefer standard inversion order over rare enharmonic inversions
      if (inversion > 0) score -= inversion * 2;

      candidates.push({
        rootPc,
        quality,
        omittedFifth: canOmitFifth,
        rootInBass,
        inversion,
        score,
      });
    }
  }

  if (candidates.length === 0) {
    const root = resolveRootSpelling(bassPc, 'major', 'auto');
    return {
      kind: 'chord',
      symbol: noteNames.slice(0, 4).join('–'),
      fullName: `Custom voicing over ${root.name}`,
      bassPc,
      noteNames,
    };
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  const root = resolveRootSpelling(best.rootPc, best.quality.id, 'auto');
  const bassSpelling = resolveRootSpelling(bassPc, best.quality.id, 'auto');
  const baseSymbol = `${root.name}${best.quality.symbol}`;
  const symbol = best.rootInBass ? baseSymbol : `${baseSymbol}/${bassSpelling.name}`;
  const inversionName = getInversionName(best.inversion);

  return {
    kind: 'chord',
    symbol,
    fullName: `${root.name} ${best.quality.name}${best.omittedFifth ? ' (no 5)' : ''}${
      best.rootInBass ? '' : ` · ${inversionName}`
    }`,
    rootPc: best.rootPc,
    qualityId: best.quality.id,
    bassPc,
    inversion: best.inversion,
    inversionName,
    omittedFifth: best.omittedFifth,
    noteNames,
  };
}
