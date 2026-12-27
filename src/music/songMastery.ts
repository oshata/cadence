import type { SongDef } from './songs';
import { getSongTotalBars } from './songs';

export interface SongHistoryPoint {
  at: number;
  accuracyPct: number;
  tempoPct: number;
}

export interface SongMasteryRecord {
  songId: string;
  completions: number;
  bestAccuracyPct: number;
  bestTempoPct: number;
  stars: 0 | 1 | 2 | 3;
  missedByBar: Record<number, number>;
  lastPlayedAt: number;
  history?: SongHistoryPoint[];
}

export interface SongAttemptSummary {
  songId: string;
  accuracyPct: number;
  tempoPct: number;
  missedBars: Record<number, number>;
}

export function calculateAttemptAccuracy(matchedSteps: number, wrongPresses: number): number {
  const safeMatched = Math.max(0, matchedSteps);
  const safeWrong = Math.max(0, wrongPresses);
  const total = safeMatched + safeWrong;
  if (total === 0) return 100;
  return Math.max(0, Math.min(100, Math.round((safeMatched / total) * 100)));
}

export function computeSongStars(accuracyPct: number, tempoPct: number): 1 | 2 | 3 {
  if (accuracyPct >= 95 && tempoPct >= 100) return 3;
  if (accuracyPct >= 85 && tempoPct >= 85) return 2;
  return 1;
}

export function mergeSongMastery(
  prev: SongMasteryRecord | undefined,
  attempt: SongAttemptSummary,
  nowMs = Date.now(),
): SongMasteryRecord {
  const decayed: Record<number, number> = {};
  if (prev?.missedByBar) {
    for (const [barKey, count] of Object.entries(prev.missedByBar)) {
      const nextCount = Math.floor(count * 0.6);
      if (nextCount > 0) decayed[Number(barKey)] = nextCount;
    }
  }
  for (const [barKey, count] of Object.entries(attempt.missedBars)) {
    const barNum = Number(barKey);
    if (!Number.isFinite(barNum) || barNum < 1 || count <= 0) continue;
    decayed[barNum] = (decayed[barNum] ?? 0) + Math.round(count);
  }

  const nextBestAcc = Math.max(prev?.bestAccuracyPct ?? 0, attempt.accuracyPct);
  const nextBestTempo = Math.max(prev?.bestTempoPct ?? 0, attempt.tempoPct);
  const attemptStars = computeSongStars(attempt.accuracyPct, attempt.tempoPct);
  const nextStars = Math.max(prev?.stars ?? 0, attemptStars) as 0 | 1 | 2 | 3;

  const prevHistory = Array.isArray(prev?.history) ? prev.history : [];
  const nextHistory: SongHistoryPoint[] = [
    ...prevHistory,
    { at: nowMs, accuracyPct: attempt.accuracyPct, tempoPct: attempt.tempoPct },
  ].slice(-12);

  return {
    songId: attempt.songId,
    completions: (prev?.completions ?? 0) + 1,
    bestAccuracyPct: nextBestAcc,
    bestTempoPct: nextBestTempo,
    stars: nextStars,
    missedByBar: decayed,
    lastPlayedAt: nowMs,
    history: nextHistory,
  };
}

export function findTrickyBarRange(
  record: SongMasteryRecord | undefined,
  totalBars: number,
): { startBar: number; endBar: number; topBar: number; misses: number } | null {
  if (!record || totalBars < 1) return null;
  let topBar = -1;
  let topMisses = 0;

  for (const [barStr, count] of Object.entries(record.missedByBar)) {
    const bar = Number(barStr);
    if (Number.isFinite(bar) && bar >= 1 && bar <= totalBars && count > topMisses) {
      topMisses = count;
      topBar = bar;
    }
  }

  if (topBar < 1 || topMisses <= 0) return null;
  if (topBar === 1) {
    return { startBar: 1, endBar: Math.min(2, totalBars), topBar, misses: topMisses };
  }
  return { startBar: Math.max(1, topBar - 1), endBar: Math.min(totalBars, topBar), topBar, misses: topMisses };
}

export function findTopTrickySong(
  mastery: Readonly<Record<string, SongMasteryRecord>>,
  songs: readonly SongDef[],
): { songId: string; title: string; startBar: number; endBar: number; misses: number } | null {
  let best: { songId: string; title: string; startBar: number; endBar: number; misses: number } | null = null;
  for (const song of songs) {
    const rec = mastery[song.id];
    const range = findTrickyBarRange(rec, getSongTotalBars(song));
    if (range && (!best || range.misses > best.misses)) {
      best = {
        songId: song.id,
        title: song.title,
        startBar: range.startBar,
        endBar: range.endBar,
        misses: range.misses,
      };
    }
  }
  return best;
}
