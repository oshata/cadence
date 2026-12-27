import type { FxSettings } from './fxPresets';

export interface MidiCcTargetInfo {
  cc: number;
  name: string;
  target: 'chorus' | 'delay' | 'reverb' | 'warmth' | 'volume';
  label: string;
}

export const MIDI_CC_MAPPINGS: readonly MidiCcTargetInfo[] = [
  { cc: 1, name: 'Mod Wheel', target: 'chorus', label: 'Chorus' },
  { cc: 7, name: 'Channel Vol', target: 'volume', label: 'Volume' },
  { cc: 74, name: 'Brightness / Cutoff', target: 'warmth', label: 'Lo-Fi Warmth' },
  { cc: 91, name: 'Reverb Send', target: 'reverb', label: 'Hall Reverb' },
  { cc: 93, name: 'Chorus Send', target: 'chorus', label: 'Chorus' },
  { cc: 94, name: 'Delay Send', target: 'delay', label: 'Tape Echo' },
];

export interface MidiCcApplyResult {
  matched: boolean;
  targetLabel: string;
  nextFx?: FxSettings;
  nextVolume?: number;
}

export function applyMidiCcToFx(
  ccNumber: number,
  rawValue0To127: number,
  currentFx: FxSettings,
): MidiCcApplyResult {
  const mapping = MIDI_CC_MAPPINGS.find((m) => m.cc === ccNumber);
  if (!mapping) {
    return { matched: false, targetLabel: `CC ${ccNumber}` };
  }

  const norm = Math.max(0, Math.min(1, Math.round((rawValue0To127 / 127) * 100) / 100));

  if (mapping.target === 'volume') {
    return {
      matched: true,
      targetLabel: `${mapping.label} (${Math.round(norm * 100)}%)`,
      nextVolume: norm,
    };
  }

  // CC74 Cutoff: turning cutoff knob down increases Lo-Fi Warmth
  const fxVal = mapping.target === 'warmth' ? Math.round((1 - norm) * 100) / 100 : norm;
  const nextFx: FxSettings = {
    ...currentFx,
    presetId: 'custom',
    [mapping.target]: fxVal,
  };

  return {
    matched: true,
    targetLabel: `${mapping.label} (${Math.round(fxVal * 100)}%)`,
    nextFx,
  };
}
