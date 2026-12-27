export type FlowHitRating = 'perfect' | 'good' | 'early' | 'late' | 'missed';

export interface FlowScoreSummary {
  perfect: number;
  good: number;
  offTiming: number;
  missed: number;
  total: number;
  accuracyPct: number;
  lastRating: FlowHitRating | null;
  lastLabel: string;
}

export function evaluateFlowTiming(deltaMs: number): {
  rating: Exclude<FlowHitRating, 'missed'>;
  label: string;
} {
  const abs = Math.abs(deltaMs);
  if (abs <= 85) return { rating: 'perfect', label: 'Perfect!' };
  if (abs <= 175) return { rating: 'good', label: 'On Beat' };
  if (deltaMs < 0) return { rating: 'early', label: `Early (${Math.round(abs)}ms)` };
  return { rating: 'late', label: `Late (+${Math.round(abs)}ms)` };
}

export function createEmptyFlowScore(total = 0): FlowScoreSummary {
  return {
    perfect: 0,
    good: 0,
    offTiming: 0,
    missed: 0,
    total,
    accuracyPct: 100,
    lastRating: null,
    lastLabel: '',
  };
}

export function computeFlowAccuracy(score: Pick<FlowScoreSummary, 'perfect' | 'good' | 'offTiming' | 'missed'>): number {
  const judged = score.perfect + score.good + score.offTiming + score.missed;
  if (judged === 0) return 100;
  const weighted = score.perfect + score.good * 0.92 + score.offTiming * 0.65;
  return Math.max(0, Math.min(100, Math.round((weighted / judged) * 100)));
}
