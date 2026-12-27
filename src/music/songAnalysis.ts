import { detectChord } from './chordDetector';
import { getSongBeatsPerBar, getSongTotalBars, type SongDef, type SongNoteEvent } from './songs';
import {
  formatMidiSimple,
  normalizePc,
  resolveRootSpelling,
  type ChordQualityId,
} from './theory';

export interface AnalyzedBar {
  bar: number;
  startBeat: number;
  symbol: string;
  roman: string;
  fullName: string;
  rootPc: number;
  qualityId?: ChordQualityId;
  bassPc?: number;
  noteCount: number;
}

export interface SongHarmonyAnalysis {
  keyRootPc: number;
  keyMode: 'major' | 'minor';
  keyLabel: string;
  bars: AnalyzedBar[];
  leadSheetText: string;
  summary: string;
}

const NOTE_TO_PC: Record<string, number> = {
  C: 0, 'C#': 1, 'C♯': 1, DB: 1, 'D♭': 1,
  D: 2, 'D#': 3, 'D♯': 3, EB: 3, 'E♭': 3,
  E: 4, FB: 4, 'F♭': 4, 'E#': 5, 'E♯': 5,
  F: 5, 'F#': 6, 'F♯': 6, GB: 6, 'G♭': 6,
  G: 7, 'G#': 8, 'G♯': 8, AB: 8, 'A♭': 8,
  A: 9, 'A#': 10, 'A♯': 10, BB: 10, 'B♭': 10,
  B: 11, CB: 11, 'C♭': 11, 'B#': 0, 'B♯': 0,
};

const MAJOR_ROMAN_BY_SEMITONE: Record<number, string> = {
  0: 'I', 1: '♭II', 2: 'II', 3: '♭III', 4: 'III', 5: 'IV',
  6: '♯IV', 7: 'V', 8: '♭VI', 9: 'VI', 10: '♭VII', 11: 'VII',
};

const MINOR_ROMAN_BY_SEMITONE: Record<number, string> = {
  0: 'i', 1: '♭II', 2: 'ii', 3: '♭III', 4: 'III', 5: 'iv',
  6: '♯iv', 7: 'v', 8: '♭VI', 9: 'VI', 10: '♭VII', 11: 'vii',
};

export function parseKeyLabel(keyLabel: string): { rootPc: number; mode: 'major' | 'minor' } {
  const cleaned = keyLabel.trim();
  const match = cleaned.match(/^([A-Ga-g][#♯b♭]?)\s*(Major|Minor|Dorian|Aeolian|Mixolydian|m\b)?/i);
  if (!match) return { rootPc: 0, mode: 'major' };
  const token = match[1].toUpperCase();
  const rootPc = NOTE_TO_PC[token] ?? 0;
  const qual = (match[2] ?? 'major').toLowerCase();
  const mode: 'major' | 'minor' =
    qual === 'minor' || qual === 'dorian' || qual === 'aeolian' || qual === 'm'
      ? 'minor'
      : 'major';
  return { rootPc, mode };
}

export function formatTransposedKeyLabel(keyLabel: string, semitones: number): string {
  if (semitones === 0) return keyLabel;
  const { rootPc, mode } = parseKeyLabel(keyLabel);
  const nextPc = normalizePc(rootPc + semitones);
  const spelled = resolveRootSpelling(nextPc, mode === 'minor' ? 'minor' : 'major', 'auto');
  const isDorian = /dorian/i.test(keyLabel);
  const modeLabel = isDorian ? 'Dorian' : mode === 'minor' ? 'Minor' : 'Major';
  return `${spelled.name} ${modeLabel}`;
}

export function computeEasyKeyShift(keyLabel: string): number {
  const { rootPc, mode } = parseKeyLabel(keyLabel);
  const targetPc = mode === 'minor' ? 9 : 0; // A Minor or C Major
  let diff = normalizePc(targetPc - rootPc);
  if (diff > 6) diff -= 12;
  return diff;
}

function clampMidiPlayable(midi: number): number {
  let out = midi;
  while (out < 36) out += 12;
  while (out > 96) out -= 12;
  return out;
}

export function transposeSong(song: SongDef, semitones: number): SongDef {
  const shift = Math.max(-6, Math.min(6, Math.round(semitones)));
  if (shift === 0) return song;
  const notes: SongNoteEvent[] = song.notes.map((n) => ({
    ...n,
    midi: clampMidiPlayable(n.midi + shift),
    label: undefined, // Let Harmony Analyzer display transposed chord labels cleanly
  }));
  return {
    ...song,
    keyLabel: formatTransposedKeyLabel(song.keyLabel, shift),
    notes,
  };
}

function formatRomanForChord(
  chordRootPc: number,
  qualityId: ChordQualityId | undefined,
  keyRootPc: number,
  keyMode: 'major' | 'minor',
): string {
  const rel = normalizePc(chordRootPc - keyRootPc);
  const base =
    keyMode === 'minor'
      ? (MINOR_ROMAN_BY_SEMITONE[rel] ?? 'i')
      : (MAJOR_ROMAN_BY_SEMITONE[rel] ?? 'I');
  const isMinorQuality =
    qualityId === 'minor' ||
    qualityId === 'min7' ||
    qualityId === 'min6' ||
    qualityId === 'min9' ||
    qualityId === 'mMaj7' ||
    qualityId === 'dim' ||
    qualityId === 'dim7' ||
    qualityId === 'm7b5';
  const styled = isMinorQuality ? base.toLowerCase() : base.toUpperCase();
  if (qualityId === 'dim') return `${styled}°`;
  if (qualityId === 'dim7') return `${styled}°7`;
  if (qualityId === 'm7b5') return `${styled}ø7`;
  if (qualityId === 'dom7' || qualityId === 'min7') return `${styled}7`;
  if (qualityId === 'maj7') return `${styled}maj7`;
  return styled;
}

function summarizeHarmony(bars: readonly AnalyzedBar[], keyLabel: string): string {
  if (bars.length === 0) return `Key of ${keyLabel}.`;
  const romans = bars.map((b) => b.roman.replace(/maj7|7/g, ''));
  const joined = romans.join('–');

  if (/♭VI.*♭VII.*I/i.test(joined)) {
    return `Heroic JRPG modal mixture (♭VI–♭VII–I) in ${keyLabel} — borrowed minor chords climb triumphantly into tonic.`;
  }
  if (/I–V–vi–IV/i.test(joined) || /I–V–vi–iii–IV/i.test(joined)) {
    return `Classic diatonic pop/ballad progression in ${keyLabel} with smooth stepwise bass and common tones.`;
  }
  if (/ii–V–I/i.test(joined)) {
    return `Jazz-inflected ii–V–I harmonic motion in ${keyLabel} driven by descending fifths.`;
  }
  if (/Dorian/i.test(keyLabel)) {
    return `Modal Dorian color in ${keyLabel} — alternating tonic minor with sunlit major IV / ♭VII lifts.`;
  }
  const unique = Array.from(new Set(bars.map((b) => b.symbol))).slice(0, 6);
  return `Key of ${keyLabel} moving across ${unique.join(' → ')}.`;
}

export function analyzeSongHarmony(song: SongDef): SongHarmonyAnalysis {
  const { rootPc: keyRootPc, mode: keyMode } = parseKeyLabel(song.keyLabel);
  const bpb = getSongBeatsPerBar(song);
  const totalBars = getSongTotalBars(song);
  const bars: AnalyzedBar[] = [];

  for (let b = 0; b < totalBars; b++) {
    const startBeat = b * bpb;
    const endBeat = startBeat + bpb;
    const inBar = song.notes.filter(
      (n) => n.startBeat >= startBeat - 0.01 && n.startBeat < endBeat - 0.01,
    );
    if (inBar.length === 0) continue;

    // Prefer explicit chord label on LH/downbeat if already present and unmodified,
    // while still computing chord root/Roman from actual sounding pitches
    const explicitLabel = inBar.find((n) => n.label)?.label;

    // Weight pitches by duration + LH bass presence so passing melody notes don't derail detection
    const lhNotes = inBar.filter((n) => n.hand === 'lh');
    const downbeatNotes = inBar.filter((n) => n.startBeat - startBeat < bpb * 0.5);
    const bassMidi = Math.min(...(lhNotes.length > 0 ? lhNotes : inBar).map((n) => n.midi));

    // Take top 4 pitch classes weighted by duration
    const pcWeights = new Map<number, { weight: number; sampleMidi: number }>();
    for (const n of inBar) {
      const pc = normalizePc(n.midi);
      const bonus = (n.hand === 'lh' ? 1.5 : 1) * (n.startBeat - startBeat < 0.5 ? 1.35 : 1);
      const cur = pcWeights.get(pc) ?? { weight: 0, sampleMidi: n.midi };
      cur.weight += n.durationBeats * bonus;
      cur.sampleMidi = Math.min(cur.sampleMidi, n.midi);
      pcWeights.set(pc, cur);
    }

    const coreMidis = Array.from(pcWeights.values())
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 4)
      .map((v) => v.sampleMidi);
    if (!coreMidis.includes(bassMidi)) coreMidis.unshift(bassMidi);

    const detected =
      detectChord(coreMidis) ??
      detectChord(downbeatNotes.map((n) => n.midi)) ??
      detectChord(inBar.map((n) => n.midi));

    const rootPc = detected?.rootPc ?? normalizePc(bassMidi);
    const qualityId = detected?.qualityId;
    const roman = formatRomanForChord(rootPc, qualityId, keyRootPc, keyMode);
    const symbol =
      explicitLabel?.replace(/\s*\([^)]*\)$/, '').trim() ||
      (detected?.kind === 'chord'
        ? detected.symbol
        : formatMidiSimple(bassMidi, 'sharp').name);

    bars.push({
      bar: b + 1,
      startBeat,
      symbol,
      roman,
      fullName: detected?.fullName ?? symbol,
      rootPc,
      qualityId,
      bassPc: detected?.bassPc ?? normalizePc(bassMidi),
      noteCount: inBar.length,
    });
  }

  // Format into clean 4-bar-per-line Lead Sheet syntax
  const lines: string[] = [`[${song.title}]`];
  for (let i = 0; i < bars.length; i += 4) {
    const chunk = bars.slice(i, i + 4).map((b) => b.symbol.replace(/♯/g, '#').replace(/♭/g, 'b'));
    lines.push(`| ${chunk.join(' | ')} |`);
  }

  return {
    keyRootPc,
    keyMode,
    keyLabel: song.keyLabel,
    bars,
    leadSheetText: lines.join('\n'),
    summary: summarizeHarmony(bars, song.keyLabel),
  };
}
