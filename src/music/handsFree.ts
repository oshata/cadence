export const DOUBLE_TAP_WINDOW_MS = 450;

/**
 * Pure detector for a rapid sustain-pedal double-tap gesture.
 * Returns { triggered, nextLastTapMs }.
 */
export function detectPedalDoubleTap(
  lastTapMs: number | null,
  nowMs: number,
  windowMs = DOUBLE_TAP_WINDOW_MS,
): { triggered: boolean; nextLastTapMs: number | null } {
  if (lastTapMs !== null && nowMs - lastTapMs >= 45 && nowMs - lastTapMs <= windowMs) {
    return { triggered: true, nextLastTapMs: null };
  }
  return { triggered: false, nextLastTapMs: nowMs };
}

/**
 * Detects holding the lowest two adjacent keys on the current layout (e.g. C3 + C#3)
 * as a hands-free hardware transport trigger (Play/Pause or Next).
 */
export function isLowestTwoKeysCombo(
  activeMidis: ReadonlySet<number>,
  startMidi: number,
): boolean {
  return (
    activeMidis.size === 2 &&
    activeMidis.has(startMidi) &&
    activeMidis.has(startMidi + 1)
  );
}
