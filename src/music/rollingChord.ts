export const DEFAULT_ROLL_GRACE_MS = 220;

export function recordNotePress(
  recentPresses: Map<number, number>,
  midi: number,
  nowMs: number,
): void {
  recentPresses.set(midi, nowMs);
}

export function pruneRecentPresses(
  recentPresses: Map<number, number>,
  nowMs: number,
  windowMs: number,
): void {
  if (windowMs <= 0) {
    recentPresses.clear();
    return;
  }
  for (const [midi, pressedAt] of recentPresses.entries()) {
    if (nowMs - pressedAt > windowMs || nowMs < pressedAt) {
      recentPresses.delete(midi);
    }
  }
}

export function getEffectiveActiveNotes(
  heldMidis: ReadonlySet<number>,
  recentPresses: ReadonlyMap<number, number>,
  nowMs: number,
  windowMs: number,
): Set<number> {
  const merged = new Set<number>(heldMidis);
  if (windowMs <= 0) return merged;
  for (const [midi, pressedAt] of recentPresses.entries()) {
    if (nowMs - pressedAt <= windowMs && nowMs >= pressedAt) {
      merged.add(midi);
    }
  }
  return merged;
}
