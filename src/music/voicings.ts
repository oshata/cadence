import {
  buildChordVoicing,
  makeSpelledNote,
  normalizePc,
  resolveRootSpelling,
  spellChordNote,
  type ChordQualityId,
  type ChordVoicing,
  type PitchClass,
  type SpelledNote,
} from './theory';

export type VoicingStyleId =
  | 'close'
  | 'shell'
  | 'drop2'
  | 'rootless-a'
  | 'rootless-b'
  | 'spread';

export interface VoicingStyleDef {
  id: VoicingStyleId;
  label: string;
  shortDesc: string;
  theoryNote: string;
}

export interface StyledChordVoicing extends ChordVoicing {
  styleId: VoicingStyleId;
  styleLabel: string;
  styleNote: string;
}

export const VOICING_STYLES: readonly VoicingStyleDef[] = [
  {
    id: 'close',
    label: 'Close',
    shortDesc: 'Stacked compactly',
    theoryNote: 'All chord tones sit within one octave — easiest shape for learning chord spelling and inversions.',
  },
  {
    id: 'shell',
    label: 'Shell (3–7)',
    shortDesc: 'Minimal jazz guide tones',
    theoryNote: 'Keeps the root, 3rd, and 7th (dropping the 5th) so chords sound clean, modern, and never muddy.',
  },
  {
    id: 'drop2',
    label: 'Drop-2',
    shortDesc: 'Wide lush voicing',
    theoryNote: 'Drops the second-highest note down an octave for a warm, open studio piano texture.',
  },
  {
    id: 'rootless-a',
    label: 'Rootless A',
    shortDesc: '3–5–7–9 (Bill Evans)',
    theoryNote: 'Omits the root so a bass player (or your left hand) covers it while your right hand plays lush color tones.',
  },
  {
    id: 'rootless-b',
    label: 'Rootless B',
    shortDesc: '7–9–3–5 (inverted)',
    theoryNote: 'Starts from the 7th for silky voice leading into Type A on the next chord in a ii–V–I.',
  },
  {
    id: 'spread',
    label: 'Spread',
    shortDesc: 'Open ballad voicing',
    theoryNote: 'Places 1 and 5 in the lower register and 3 (plus 7/9) above for a singing cinematic pop ballad sound.',
  },
];

function dedupeAndSort(
  entries: { midi: number; note: SpelledNote; intervalLabel: string }[],
  maxMidi: number,
): { notes: SpelledNote[]; intervalLabels: string[] } {
  const seen = new Set<number>();
  const unique = entries
    .filter((e) => {
      if (seen.has(e.midi)) return false;
      seen.add(e.midi);
      return true;
    })
    .sort((a, b) => a.midi - b.midi);

  while (unique.length > 0 && unique[unique.length - 1].midi > maxMidi && unique[0].midi - 12 >= 36) {
    for (const e of unique) {
      e.midi -= 12;
      e.note = makeSpelledNote(e.midi, {
        letter: e.note.letter,
        accidental: e.note.accidental,
        pitchClass: e.note.pitchClass,
        name: e.note.name,
      });
    }
  }
  while (unique.length > 0 && unique[0].midi < 36) {
    for (const e of unique) {
      e.midi += 12;
      e.note = makeSpelledNote(e.midi, {
        letter: e.note.letter,
        accidental: e.note.accidental,
        pitchClass: e.note.pitchClass,
        name: e.note.name,
      });
    }
  }

  return {
    notes: unique.map((e) => e.note),
    intervalLabels: unique.map((e) => e.intervalLabel),
  };
}

export function buildStyledVoicing(
  rootPcInput: number,
  qualityId: ChordQualityId,
  styleId: VoicingStyleId,
  options?: { inversion?: number; baseOctave?: number; maxMidi?: number },
): StyledChordVoicing {
  const baseOctave = options?.baseOctave ?? 4;
  const maxMidi = options?.maxMidi ?? 84;
  const styleDef = VOICING_STYLES.find((s) => s.id === styleId) ?? VOICING_STYLES[0];
  const base = buildChordVoicing(rootPcInput, qualityId, {
    inversion: styleId === 'close' ? options?.inversion ?? 0 : 0,
    baseOctave,
    maxMidi,
  });

  if (styleId === 'close') {
    return {
      ...base,
      styleId,
      styleLabel: styleDef.label,
      styleNote: styleDef.theoryNote,
    };
  }

  const rootPc = normalizePc(rootPcInput);
  const rootMidi = (baseOctave + 1) * 12 + rootPc;
  const rootSpell = base.root;
  const intervals = base.quality.intervals;

  let entries: { midi: number; note: SpelledNote; intervalLabel: string }[] = [];

  if (styleId === 'shell') {
    const picked = intervals.filter((it) => it.label !== '5' && it.label !== '♭5' && it.label !== '♯5');
    const source = picked.length >= 3 ? picked : intervals;
    // Keep up to 3 core tones for classic shell shape (1, 3, 7 or 1, 3, 5)
    const core = source.length > 3 ? [source[0], source[1], source[2]] : source;
    entries = core.map((it) => {
      const midi = rootMidi - 12 + it.semitones;
      const note = makeSpelledNote(midi, spellChordNote(rootSpell, it.diatonicStep, it.semitones));
      return { midi, note, intervalLabel: it.label };
    });
  } else if (styleId === 'drop2') {
    const raw = base.notes.map((n, idx) => ({
      midi: n.midi,
      note: n,
      intervalLabel: base.intervalLabels[idx],
    }));
    if (raw.length === 3) {
      const octMidi = raw[0].midi + 12;
      raw.push({
        midi: octMidi,
        note: makeSpelledNote(octMidi, rootSpell),
        intervalLabel: '1',
      });
    }
    raw.sort((a, b) => a.midi - b.midi);
    const dropIdx = raw.length - 2;
    if (dropIdx >= 0) {
      const droppedMidi = raw[dropIdx].midi - 12;
      raw[dropIdx] = {
        ...raw[dropIdx],
        midi: droppedMidi,
        note: makeSpelledNote(droppedMidi, raw[dropIdx].note),
      };
    }
    entries = raw;
  } else if (styleId === 'rootless-a' || styleId === 'rootless-b') {
    const hasThird = intervals.find((it) => it.diatonicStep === 2 || it.diatonicStep === 1 || it.diatonicStep === 3);
    const hasFifth = intervals.find((it) => it.diatonicStep === 4) ?? { semitones: 7, diatonicStep: 4, label: '5' };
    const hasSeventh =
      intervals.find((it) => it.diatonicStep === 6) ??
      intervals.find((it) => it.diatonicStep === 5) ??
      { semitones: 9, diatonicStep: 5, label: '6' };
    const ninth = { semitones: 14, diatonicStep: 1, label: '9' };
    const third = hasThird ?? { semitones: 4, diatonicStep: 2, label: '3' };

    const ordered =
      styleId === 'rootless-a'
        ? [
            { it: third, oct: 0 },
            { it: hasFifth, oct: 0 },
            { it: hasSeventh, oct: 0 },
            { it: ninth, oct: 0 },
          ]
        : [
            { it: { ...hasSeventh, semitones: hasSeventh.semitones % 12 }, oct: -1 },
            { it: { ...ninth, semitones: ninth.semitones % 12 }, oct: 0 },
            { it: third, oct: 0 },
            { it: hasFifth, oct: 0 },
          ];

    entries = ordered.map(({ it, oct }) => {
      const midi = rootMidi + oct * 12 + it.semitones;
      const note = makeSpelledNote(midi, spellChordNote(rootSpell, it.diatonicStep, it.semitones));
      return { midi, note, intervalLabel: it.label };
    });
  } else if (styleId === 'spread') {
    entries = intervals.map((it) => {
      const isBottom = it.diatonicStep === 0 || it.diatonicStep === 4;
      const midi = rootMidi + (isBottom ? -12 : 0) + it.semitones;
      const note = makeSpelledNote(midi, spellChordNote(rootSpell, it.diatonicStep, it.semitones));
      return { midi, note, intervalLabel: it.label };
    });
  }

  const { notes, intervalLabels } = dedupeAndSort(entries, maxMidi);
  const bassNote = notes[0] ?? base.notes[0];
  const slashSymbol =
    styleId === 'rootless-a' || styleId === 'rootless-b'
      ? `${base.symbol} (no root)`
      : bassNote.pitchClass !== rootPc
        ? `${base.symbol}/${bassNote.name}`
        : base.symbol;

  return {
    ...base,
    slashSymbol,
    notes,
    intervalLabels,
    styleId,
    styleLabel: styleDef.label,
    styleNote: styleDef.theoryNote,
  };
}

export interface ChordSubstitution {
  title: string;
  relation: string;
  rootPc: PitchClass;
  qualityId: ChordQualityId;
  symbol: string;
  whyItWorks: string;
}

export function getChordSubstitutions(
  rootPcInput: number,
  qualityId: ChordQualityId,
): ChordSubstitution[] {
  const rootPc = normalizePc(rootPcInput);
  const subs: ChordSubstitution[] = [];
  const fmt = (pc: number, q: ChordQualityId) => {
    const root = resolveRootSpelling(pc, q, 'auto');
    const v = buildChordVoicing(pc, q, { baseOctave: 4 });
    return { rootPc: root.pitchClass, symbol: v.symbol };
  };

  if (qualityId === 'dom7' || qualityId === 'dom9') {
    const tri = fmt(rootPc + 6, 'dom7');
    subs.push({
      title: 'Tritone Sub',
      relation: '♭II7',
      rootPc: tri.rootPc,
      qualityId: 'dom7',
      symbol: tri.symbol,
      whyItWorks: 'Shares the exact same 3rd and ♭7th guide tones (swapped!) for smooth chromatic bass motion.',
    });
    const rel = fmt(rootPc + 4, 'm7b5');
    subs.push({
      title: 'Upper Structure',
      relation: 'iiiø7',
      rootPc: rel.rootPc,
      qualityId: 'm7b5',
      symbol: rel.symbol,
      whyItWorks: 'Built from the 3–5–♭7–9 of the dominant chord for a lighter, rootless jazz sound.',
    });
  } else if (
    qualityId === 'major' ||
    qualityId === 'maj7' ||
    qualityId === 'maj6' ||
    qualityId === 'add9' ||
    qualityId === 'maj9'
  ) {
    const relMin = fmt(rootPc + 9, qualityId === 'maj7' || qualityId === 'maj9' ? 'min7' : 'minor');
    subs.push({
      title: 'Relative Minor',
      relation: 'vi',
      rootPc: relMin.rootPc,
      qualityId: qualityId === 'maj7' || qualityId === 'maj9' ? 'min7' : 'minor',
      symbol: relMin.symbol,
      whyItWorks: 'Shares two or three common tones, giving a warmer, reflective color with the same melody notes.',
    });
    const med = fmt(rootPc + 4, 'min7');
    subs.push({
      title: 'Mediant Tonic',
      relation: 'iii7',
      rootPc: med.rootPc,
      qualityId: 'min7',
      symbol: med.symbol,
      whyItWorks: 'Replaces the root with the major 7th on top — airy tonic substitute used widely in jazz.',
    });
    const par = fmt(rootPc, 'minor');
    subs.push({
      title: 'Parallel Minor',
      relation: 'i (borrowed)',
      rootPc: par.rootPc,
      qualityId: 'minor',
      symbol: par.symbol,
      whyItWorks: 'Lowers the 3rd by one semitone for instant cinematic contrast (modal interchange).',
    });
  } else {
    // Minor / diminished / sus families
    const relMaj = fmt(rootPc + 3, 'maj7');
    subs.push({
      title: 'Relative Major',
      relation: '♭III',
      rootPc: relMaj.rootPc,
      qualityId: 'maj7',
      symbol: relMaj.symbol,
      whyItWorks: 'Shares the ♭3, 5, and ♭7 of the minor chord for a brighter, lifting resolution.',
    });
    const parMaj = fmt(rootPc, 'major');
    subs.push({
      title: 'Picardy / Parallel',
      relation: 'I',
      rootPc: parMaj.rootPc,
      qualityId: 'major',
      symbol: parMaj.symbol,
      whyItWorks: 'Raises the 3rd to brighten a dark minor phrase or end a minor piece warmly.',
    });
    const sixth = fmt(rootPc + 9, 'm7b5');
    subs.push({
      title: 'Submediant Color',
      relation: 'viø7',
      rootPc: sixth.rootPc,
      qualityId: 'm7b5',
      symbol: sixth.symbol,
      whyItWorks: 'Shares the exact tones of a minor 6th chord — adds rich film-score tension.',
    });
  }

  return subs;
}
