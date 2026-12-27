import type { SongNoteEvent } from './songs';

export interface SmartFitResult {
  notes: SongNoteEvent[];
  octaveShift: number;
  foldedCount: number;
}

function foldMidi(midi: number, minMidi: number, maxMidi: number): { midi: number; folded: boolean } {
  let out = midi;
  let folded = false;
  while (out < minMidi && out + 12 <= maxMidi) {
    out += 12;
    folded = true;
  }
  while (out > maxMidi && out - 12 >= minMidi) {
    out -= 12;
    folded = true;
  }
  if (out < minMidi) {
    out = minMidi + (((out - minMidi) % 12) + 12) % 12;
    folded = true;
  }
  if (out > maxMidi) {
    out = maxMidi - (((maxMidi - out) % 12) + 12) % 12;
    folded = true;
  }
  return { midi: out, folded };
}

/**
 * Fits a song's notes cleanly inside [minMidi, maxMidi] (e.g., 27-key M-VAVE FM-1)
 * by choosing the best global octave shift first and folding remaining outliers by octave.
 */
export function fitNotesToRange(
  notes: readonly SongNoteEvent[],
  minMidi: number,
  maxMidi: number,
): SmartFitResult {
  if (notes.length === 0) return { notes: [], octaveShift: 0, foldedCount: 0 };

  const candidates = [-12, 0, 12];
  let bestShift = 0;
  let bestOutliers = Infinity;

  for (const shift of candidates) {
    let outliers = 0;
    for (const n of notes) {
      const m = n.midi + shift;
      if (m < minMidi || m > maxMidi) outliers += 1;
    }
    if (outliers < bestOutliers || (outliers === bestOutliers && Math.abs(shift) < Math.abs(bestShift))) {
      bestOutliers = outliers;
      bestShift = shift;
    }
  }

  let foldedCount = 0;
  const fitted = notes.map((n) => {
    const shifted = n.midi + bestShift;
    const { midi, folded } = foldMidi(shifted, minMidi, maxMidi);
    if (folded) foldedCount += 1;
    return midi === n.midi ? n : { ...n, midi };
  });

  return { notes: fitted, octaveShift: bestShift, foldedCount };
}

export function fitMidisToRange(
  midis: readonly number[],
  minMidi: number,
  maxMidi: number,
): number[] {
  return midis.map((m) => foldMidi(m, minMidi, maxMidi).midi);
}
