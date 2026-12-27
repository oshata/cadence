import { formatMidiSimple } from './theory';

export type VoiceLeadingKind = 'common' | 'half-step' | 'whole-step' | 'leap';

export interface VoiceLeadingArc {
  fromMidi: number;
  toMidi: number;
  semitones: number;
  absSemitones: number;
  kind: VoiceLeadingKind;
  fromLabel: string;
  toLabel: string;
}

export interface VoiceLeadingAnalysis {
  arcs: VoiceLeadingArc[];
  totalSemitones: number;
  commonCount: number;
  halfStepCount: number;
  summary: string;
}

export function classifyVoiceMotion(semitones: number): VoiceLeadingKind {
  const abs = Math.abs(semitones);
  if (abs === 0) return 'common';
  if (abs === 1) return 'half-step';
  if (abs === 2) return 'whole-step';
  return 'leap';
}

/**
 * Computes voice-leading connections from one chord voicing to the next,
 * highlighting shared common tones (0 st) and smooth half-step pulls (±1 st).
 */
export function computeVoiceLeadingArcs(
  fromMidis: readonly number[],
  toMidis: readonly number[],
): VoiceLeadingAnalysis {
  const src = Array.from(new Set(fromMidis)).sort((a, b) => a - b);
  const dst = Array.from(new Set(toMidis)).sort((a, b) => a - b);

  if (src.length === 0 || dst.length === 0) {
    return {
      arcs: [],
      totalSemitones: 0,
      commonCount: 0,
      halfStepCount: 0,
      summary: 'Select two chords to visualize voice-leading arcs.',
    };
  }

  // Pair voices cleanly: prioritize exact common tones first, then nearest available target
  const unusedDst = new Set(dst);
  const pairs: { from: number; to: number }[] = [];
  const remainingSrc: number[] = [];

  for (const m of src) {
    if (unusedDst.has(m)) {
      pairs.push({ from: m, to: m });
      unusedDst.delete(m);
    } else {
      remainingSrc.push(m);
    }
  }

  for (const m of remainingSrc) {
    const pool = unusedDst.size > 0 ? Array.from(unusedDst) : dst;
    let best = pool[0];
    let bestDist = Math.abs(best - m);
    for (const cand of pool) {
      const d = Math.abs(cand - m);
      if (d < bestDist) {
        best = cand;
        bestDist = d;
      }
    }
    pairs.push({ from: m, to: best });
    unusedDst.delete(best);
  }

  // Ensure any remaining destination note (e.g., triad -> 7th chord) also has an incoming arc
  for (const extraDst of unusedDst) {
    let bestSrc = src[0];
    let bestDist = Math.abs(extraDst - bestSrc);
    for (const cand of src) {
      const d = Math.abs(extraDst - cand);
      if (d < bestDist) {
        bestSrc = cand;
        bestDist = d;
      }
    }
    pairs.push({ from: bestSrc, to: extraDst });
  }

  pairs.sort((a, b) => a.from - b.from || a.to - b.to);

  const arcs: VoiceLeadingArc[] = pairs.map(({ from, to }) => {
    const semitones = to - from;
    return {
      fromMidi: from,
      toMidi: to,
      semitones,
      absSemitones: Math.abs(semitones),
      kind: classifyVoiceMotion(semitones),
      fromLabel: formatMidiSimple(from).label,
      toLabel: formatMidiSimple(to).label,
    };
  });

  const totalSemitones = arcs.reduce((sum, a) => sum + a.absSemitones, 0);
  const commonCount = arcs.filter((a) => a.kind === 'common').length;
  const halfStepCount = arcs.filter((a) => a.kind === 'half-step').length;

  const parts: string[] = [];
  if (commonCount > 0) {
    parts.push(`${commonCount} common tone${commonCount === 1 ? '' : 's'}`);
  }
  if (halfStepCount > 0) {
    parts.push(`${halfStepCount} half-step pull${halfStepCount === 1 ? '' : 's'}`);
  }
  parts.push(`${totalSemitones} st total travel`);

  return {
    arcs,
    totalSemitones,
    commonCount,
    halfStepCount,
    summary: parts.join(' · '),
  };
}
