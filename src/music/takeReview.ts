export interface CapturedMidiNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export type CheckpointTimingStatus = 'perfect' | 'good' | 'early' | 'late' | 'missed';

export interface CheckpointTimingRecord {
  beat: number;
  bar: number;
  deltaMs: number | null;
  status: CheckpointTimingStatus;
}

export type BarBias = 'clean' | 'on-beat' | 'rushed' | 'dragged' | 'missed';

export interface BarHeatmapCell {
  bar: number;
  total: number;
  hit: number;
  missed: number;
  avgDeltaMs: number | null;
  bias: BarBias;
  accuracyPct: number;
}

export interface SongTakeReview {
  songId: string;
  songTitle: string;
  mode: 'wait' | 'flow';
  bpm: number;
  tempoScale: number;
  totalBars: number;
  accuracyPct: number;
  avgDeltaMs: number | null;
  biasLabel: string;
  heatmap: BarHeatmapCell[];
  weakestRange: { startBar: number; endBar: number } | null;
  capturedNotes: CapturedMidiNote[];
  createdAt: number;
}

export function classifyTimingBias(avgDeltaMs: number | null): {
  bias: Exclude<BarBias, 'clean' | 'missed'>;
  label: string;
} {
  if (avgDeltaMs === null) {
    return { bias: 'on-beat', label: 'Steady' };
  }
  const rounded = Math.round(avgDeltaMs);
  if (Math.abs(rounded) <= 35) {
    return { bias: 'on-beat', label: `Locked In (${rounded >= 0 ? `+${rounded}` : rounded}ms)` };
  }
  if (rounded < 0) {
    return { bias: 'rushed', label: `Slightly Rushed (${rounded}ms)` };
  }
  return { bias: 'dragged', label: `Slightly Dragged (+${rounded}ms)` };
}

export function findWeakestBarRange(
  heatmap: readonly BarHeatmapCell[],
): { startBar: number; endBar: number } | null {
  const troubled = heatmap.filter(
    (cell) => cell.missed > 0 || cell.accuracyPct < 90 || cell.bias === 'rushed' || cell.bias === 'dragged',
  );
  if (troubled.length === 0) return null;

  // Score each bar: missed notes weigh heaviest, then low accuracy, then timing drift
  const score = (c: BarHeatmapCell) =>
    c.missed * 40 + (100 - c.accuracyPct) + (c.avgDeltaMs !== null ? Math.min(35, Math.abs(c.avgDeltaMs) / 4) : 0);

  let bestBar = troubled[0];
  let bestScore = score(bestBar);
  for (const c of troubled) {
    const s = score(c);
    if (s > bestScore) {
      bestScore = s;
      bestBar = c;
    }
  }

  const totalBars = heatmap.length;
  const startBar = Math.max(1, bestBar.bar - (bestBar.bar > 1 && bestBar.bar === totalBars ? 1 : 0));
  const endBar = Math.min(totalBars, startBar + 1);
  return { startBar, endBar };
}

export function buildSongTakeReview(params: {
  songId: string;
  songTitle: string;
  mode: 'wait' | 'flow';
  bpm: number;
  tempoScale: number;
  totalBars: number;
  records: readonly CheckpointTimingRecord[];
  wrongPressesByBar?: Readonly<Record<number, number>>;
  capturedNotes: readonly CapturedMidiNote[];
  accuracyPct?: number;
}): SongTakeReview {
  const totalBars = Math.max(1, Math.round(params.totalBars));
  const perBar = new Map<number, CheckpointTimingRecord[]>();
  for (let b = 1; b <= totalBars; b++) perBar.set(b, []);

  for (const rec of params.records) {
    const bar = Math.max(1, Math.min(totalBars, rec.bar));
    perBar.get(bar)?.push(rec);
  }

  const allDeltas: number[] = [];
  const heatmap: BarHeatmapCell[] = [];

  for (let b = 1; b <= totalBars; b++) {
    const list = perBar.get(b) ?? [];
    const wrongExtra = params.wrongPressesByBar?.[b] ?? 0;
    const total = list.length;
    const missedFromFlow = list.filter((r) => r.status === 'missed').length;
    const missed = missedFromFlow + wrongExtra;
    const hit = list.filter((r) => r.status !== 'missed').length;
    const deltas = list
      .map((r) => r.deltaMs)
      .filter((d): d is number => typeof d === 'number' && Number.isFinite(d));

    for (const d of deltas) allDeltas.push(d);

    const avgDeltaMs =
      deltas.length > 0
        ? Math.round(deltas.reduce((sum, d) => sum + d, 0) / deltas.length)
        : null;

    const denom = total + wrongExtra;
    const accuracyPct =
      denom > 0 ? Math.max(0, Math.min(100, Math.round((hit / denom) * 100))) : 100;

    let bias: BarBias = 'clean';
    if (total === 0 && wrongExtra === 0) {
      bias = 'clean';
    } else if (missed > 0 && accuracyPct < 80) {
      bias = 'missed';
    } else if (avgDeltaMs !== null && Math.abs(avgDeltaMs) > 45) {
      bias = avgDeltaMs < 0 ? 'rushed' : 'dragged';
    } else if (missed > 0) {
      bias = 'missed';
    } else {
      bias = 'on-beat';
    }

    heatmap.push({
      bar: b,
      total,
      hit,
      missed,
      avgDeltaMs,
      bias,
      accuracyPct,
    });
  }

  const avgDeltaMs =
    allDeltas.length > 0
      ? Math.round(allDeltas.reduce((sum, d) => sum + d, 0) / allDeltas.length)
      : null;

  const totalHits = params.records.filter((r) => r.status !== 'missed').length;
  const totalWrong = Object.values(params.wrongPressesByBar ?? {}).reduce((a, b) => a + b, 0);
  const computedAcc =
    params.records.length + totalWrong > 0
      ? Math.round((totalHits / (params.records.length + totalWrong)) * 100)
      : 100;

  const accuracyPct =
    params.accuracyPct !== undefined ? params.accuracyPct : Math.max(0, Math.min(100, computedAcc));

  const biasInfo =
    params.mode === 'wait'
      ? {
          bias: 'on-beat' as const,
          label: totalWrong === 0 ? 'Clean Wait-Mode Run' : `${totalWrong} miss-step${totalWrong === 1 ? '' : 's'} to tighten`,
        }
      : classifyTimingBias(avgDeltaMs);

  const weakestRange = findWeakestBarRange(heatmap);

  return {
    songId: params.songId,
    songTitle: params.songTitle,
    mode: params.mode,
    bpm: params.bpm,
    tempoScale: params.tempoScale,
    totalBars,
    accuracyPct,
    avgDeltaMs,
    biasLabel: biasInfo.label,
    heatmap,
    weakestRange,
    capturedNotes: [...params.capturedNotes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi),
    createdAt: Date.now(),
  };
}
