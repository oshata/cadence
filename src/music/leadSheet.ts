import { resolveProgressionFromDef, romanForStep, type ProgressionStepDef, type ResolvedProgressionStep } from './progressions';
import {
  LETTER_TO_PC,
  type ChordQualityId,
  type Letter,
  type PitchClass,
  normalizePc,
} from './theory';

export interface ParsedChordToken {
  symbol: string;
  rootPc: PitchClass;
  qualityId: ChordQualityId;
  bassPc: PitchClass;
}

export interface LeadSheetBar {
  barIndex: number;
  section?: string;
  chords: (ParsedChordToken & { beats: number })[];
}

export interface LeadSheetParseResult {
  bars: LeadSheetBar[];
  flatSteps: ResolvedProgressionStep[];
  warnings: string[];
}

const TOKEN_RE = /^([A-Ga-g])([#b♯♭]?)(.*?)(?:\/([A-Ga-g])([#b♯♭]?))?$/;

function letterAccToPc(letterStr: string, accStr: string): PitchClass {
  const base = LETTER_TO_PC[letterStr.toUpperCase() as Letter] ?? 0;
  const delta = accStr === '#' || accStr === '♯' ? 1 : accStr === 'b' || accStr === '♭' ? -1 : 0;
  return normalizePc(base + delta);
}

function mapSuffixToQuality(raw: string): ChordQualityId | null {
  const s = raw.trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  if (s === '' || s.toLowerCase() === 'maj') return 'major';
  if (s === 'm' || s === 'min' || s === '-') return 'minor';
  if (s === 'dim' || s === '°' || s === 'o') return 'dim';
  if (s === 'aug' || s === '+') return 'aug';
  if (s === 'sus2') return 'sus2';
  if (s === 'sus4' || s === 'sus') return 'sus4';
  if (s === 'maj7' || s === 'M7' || s === 'Δ7' || s === 'Δ') return 'maj7';
  if (s === '7' || s === 'dom7') return 'dom7';
  if (s === 'm7' || s === 'min7' || s === '-7') return 'min7';
  if (s === 'm7b5' || s === 'ø7' || s === 'ø' || s === 'min7b5') return 'm7b5';
  if (s === 'dim7' || s === '°7' || s === 'o7') return 'dim7';
  if (s === 'mMaj7' || s === 'm(maj7)' || s === 'minmaj7') return 'mMaj7';
  if (s === 'add9') return 'add9';
  if (s === '6' || s === 'maj6') return 'maj6';
  if (s === 'm6' || s === 'min6') return 'min6';
  if (s === 'maj9' || s === 'M9') return 'maj9';
  if (s === '9') return 'dom9';
  if (s === 'm9' || s === 'min9') return 'min9';
  if (s === '5') return 'power';
  return null;
}

export function parseChordToken(token: string): ParsedChordToken | null {
  const clean = token.trim();
  if (!clean) return null;
  const m = TOKEN_RE.exec(clean);
  if (!m) return null;
  const [, rootLetter, rootAcc, suffix, bassLetter, bassAcc] = m;
  const qualityId = mapSuffixToQuality(suffix);
  if (!qualityId) return null;
  const rootPc = letterAccToPc(rootLetter, rootAcc);
  const bassPc = bassLetter ? letterAccToPc(bassLetter, bassAcc ?? '') : rootPc;
  return {
    symbol: clean.replace(/#/g, '♯').replace(/b(?![a-z])/g, '♭'),
    rootPc,
    qualityId,
    bassPc,
  };
}

export function parseLeadSheet(
  text: string,
  transposeSemitones = 0,
  voiceLed = true,
  beatsPerBar = 4,
): LeadSheetParseResult {
  const bars: LeadSheetBar[] = [];
  const warnings: string[] = [];
  const progSteps: ProgressionStepDef[] = [];
  const customBassPcs: PitchClass[] = [];

  let currentSection: string | undefined;
  let barIndex = 0;

  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Detect section label like [Verse] or [Chorus]
    const secMatch = /^\[([^\]]+)\]\s*(.*)$/.exec(line);
    let body = line;
    if (secMatch) {
      currentSection = secMatch[1].trim();
      body = secMatch[2].trim();
      if (!body) continue;
    }

    const rawBars = body
      .split('|')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);

    for (const rawBar of rawBars) {
      const tokens = rawBar.split(/\s+/).filter(Boolean);
      const parsedChords: (ParsedChordToken & { beats: number })[] = [];

      for (const tok of tokens) {
        if (tok === '%' && bars.length > 0) {
          const prev = bars[bars.length - 1].chords[0];
          if (prev) {
            parsedChords.push({ ...prev });
          }
          continue;
        }
        const parsed = parseChordToken(tok);
        if (!parsed) {
          warnings.push(`Skipped unrecognized chord "${tok}"`);
          continue;
        }
        const transposedRoot = normalizePc(parsed.rootPc + transposeSemitones);
        const transposedBass = normalizePc(parsed.bassPc + transposeSemitones);
        parsedChords.push({
          ...parsed,
          rootPc: transposedRoot,
          bassPc: transposedBass,
          beats: beatsPerBar,
        });
      }

      if (parsedChords.length === 0) continue;
      const chordBeats = Math.max(1, Math.round((beatsPerBar / parsedChords.length) * 100) / 100);
      for (const ch of parsedChords) {
        ch.beats = chordBeats;
        progSteps.push({
          roman: romanForStep(ch.rootPc, ch.qualityId),
          degreeSemitones: ch.rootPc,
          qualityId: ch.qualityId,
          beats: chordBeats,
        });
        customBassPcs.push(ch.bassPc);
      }

      bars.push({
        barIndex,
        section: currentSection,
        chords: parsedChords,
      });
      barIndex += 1;
    }
  }

  const keyRootPc = progSteps[0]?.degreeSemitones ?? 0;
  const normalizedDef = {
    id: 'lead-sheet',
    name: 'Lead Sheet',
    genre: 'Chart',
    mode: 'major' as const,
    description: 'Parsed chord chart',
    defaultBpm: 96,
    steps: progSteps.map((s) => ({
      ...s,
      degreeSemitones: normalizePc(s.degreeSemitones - keyRootPc),
    })),
  };

  const resolved =
    progSteps.length > 0
      ? resolveProgressionFromDef(normalizedDef, keyRootPc, voiceLed)
      : { steps: [] as ResolvedProgressionStep[] };

  // Preserve explicit slash bass note if specified on the chart
  const flatSteps = resolved.steps.map((step, i) => {
    const targetBass = customBassPcs[i];
    if (targetBass !== undefined && targetBass !== step.rootPc) {
      return {
        ...step,
        bassMidi: 48 + targetBass,
      };
    }
    return step;
  });

  return { bars, flatSteps, warnings };
}

export interface LeadSheetTemplate {
  id: string;
  title: string;
  style: string;
  bpm: number;
  beatsPerBar: number;
  text: string;
}

export const LEAD_SHEET_TEMPLATES: readonly LeadSheetTemplate[] = [
  {
    id: 'rpg-crystal',
    title: 'Crystal Overworld',
    style: 'JRPG Prelude',
    bpm: 92,
    beatsPerBar: 4,
    text: `[Intro]\n| Cadd9 | Am9 | Fmaj7 | Gsus4 G |\n[Theme]\n| Fmaj7 | G7 | Em7 | Am7 |\n[Lift]\n| Ab | Bb | Cadd9 | % |`,
  },
  {
    id: 'time-waltz',
    title: '16-Bit Time Waltz',
    style: 'D Dorian 3/4',
    bpm: 112,
    beatsPerBar: 3,
    text: `[A]\n| Dm | C | Bbmaj7 | A7 |\n[B]\n| Dm | G7 | Bbmaj7 | C | Dm |`,
  },
  {
    id: 'pop-ballad',
    title: 'Pop Ballad Chart',
    style: 'Modern Pop',
    bpm: 84,
    beatsPerBar: 4,
    text: `[Verse]\n| C | G/B | Am7 | Fmaj7 |\n[Chorus]\n| Fmaj7 | G | C | % |`,
  },
  {
    id: 'jazz-autumn',
    title: 'Jazz Turnaround',
    style: 'Swing / Neo-Soul',
    bpm: 108,
    beatsPerBar: 4,
    text: `[A]\n| Dm7 | G7 | Cmaj7 | Fmaj7 |\n[B]\n| Bm7b5 | E7 | Am7 | A7 |`,
  },
];
