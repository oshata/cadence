import { isBlackKey } from './theory';

export type KeyboardLayoutMode = '37-keys' | '27-fm1';

export interface KeyGeom {
  midi: number;
  isBlack: boolean;
  whiteIndex: number;
  leftFraction: number;
  widthFraction: number;
}

export interface KeyboardLayout {
  mode: KeyboardLayoutMode;
  startMidi: number;
  endMidi: number;
  keyCount: number;
  totalWhiteKeys: number;
  blackKeyWidthFraction: number;
  keys: KeyGeom[];
}

export function getLayoutSpan(mode: KeyboardLayoutMode): number {
  return mode === '27-fm1' ? 26 : 36;
}

export function computeKeyboardLayout(
  startMidi: number,
  mode: KeyboardLayoutMode,
): KeyboardLayout {
  const span = getLayoutSpan(mode);
  const endMidi = startMidi + span;
  const temp: KeyGeom[] = [];
  let whiteCount = 0;

  for (let midi = startMidi; midi <= endMidi; midi++) {
    const black = isBlackKey(midi);
    temp.push({
      midi,
      isBlack: black,
      whiteIndex: whiteCount,
      leftFraction: 0,
      widthFraction: 0,
    });
    if (!black) {
      whiteCount += 1;
    }
  }

  const whiteWidth = 1 / whiteCount;
  const blackWidth = 0.62 / whiteCount;

  const keys = temp.map((k) => {
    if (!k.isBlack) {
      return {
        ...k,
        leftFraction: k.whiteIndex * whiteWidth,
        widthFraction: whiteWidth,
      };
    }
    return {
      ...k,
      leftFraction: (k.whiteIndex - 0.31) * whiteWidth,
      widthFraction: blackWidth,
    };
  });

  return {
    mode,
    startMidi,
    endMidi,
    keyCount: keys.length,
    totalWhiteKeys: whiteCount,
    blackKeyWidthFraction: blackWidth,
    keys,
  };
}

export function computeAutoOctaveStart(
  currentStartMidi: number,
  incomingMidi: number,
  mode: KeyboardLayoutMode,
): number {
  const span = getLayoutSpan(mode);
  const endMidi = currentStartMidi + span;

  if (incomingMidi >= currentStartMidi && incomingMidi <= endMidi) {
    return currentStartMidi;
  }

  let next = currentStartMidi;
  if (incomingMidi < currentStartMidi) {
    const stepsDown = Math.ceil((currentStartMidi - incomingMidi) / 12);
    next = currentStartMidi - stepsDown * 12;
  } else {
    const stepsUp = Math.ceil((incomingMidi - endMidi) / 12);
    next = currentStartMidi + stepsUp * 12;
  }

  return Math.max(24, Math.min(72, next));
}
