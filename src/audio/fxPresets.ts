export type FxPresetId =
  | 'studio'
  | 'vaporwave-vhs'
  | 'jrpg-cathedral'
  | 'dreamy-rhodes'
  | 'lofi-tape'
  | 'custom';

export interface FxSettings {
  presetId: FxPresetId;
  chorus: number; // 0..1
  delay: number; // 0..1
  reverb: number; // 0..1
  warmth: number; // 0..1 (low-pass tape warmth)
}

export interface FxPresetDef {
  id: Exclude<FxPresetId, 'custom'>;
  label: string;
  description: string;
  settings: Omit<FxSettings, 'presetId'>;
}

export const FX_PRESETS: readonly FxPresetDef[] = [
  {
    id: 'studio',
    label: 'Dry Studio',
    description: 'Clean natural room presence with crisp piano transients.',
    settings: { chorus: 0, delay: 0, reverb: 0.22, warmth: 0 },
  },
  {
    id: 'vaporwave-vhs',
    label: 'Midnight Mall VHS',
    description: 'Lush 80s chorus, dreamy tape echo, hall shimmer, and warm VHS roll-off.',
    settings: { chorus: 0.62, delay: 0.36, reverb: 0.5, warmth: 0.44 },
  },
  {
    id: 'jrpg-cathedral',
    label: 'JRPG Cathedral',
    description: 'Expansive crystal reverb and light echo built for fantasy piano themes.',
    settings: { chorus: 0.25, delay: 0.24, reverb: 0.72, warmth: 0.08 },
  },
  {
    id: 'dreamy-rhodes',
    label: 'Dreamy Rhodes',
    description: 'Classic stereo chorus shimmer with gentle warmth for electric pianos & DX7.',
    settings: { chorus: 0.58, delay: 0.2, reverb: 0.36, warmth: 0.24 },
  },
  {
    id: 'lofi-tape',
    label: 'Lo-Fi Tape',
    description: 'Cozy muted high-end warmth, soft flutter chorus, and relaxed echo.',
    settings: { chorus: 0.38, delay: 0.26, reverb: 0.34, warmth: 0.72 },
  },
];

export const DEFAULT_FX_SETTINGS: FxSettings = {
  presetId: 'studio',
  ...FX_PRESETS[0].settings,
};

export function getFxPresetSettings(id: Exclude<FxPresetId, 'custom'>): FxSettings {
  const found = FX_PRESETS.find((p) => p.id === id) ?? FX_PRESETS[0];
  return {
    presetId: found.id,
    ...found.settings,
  };
}

export function warmthToCutoffHz(warmth: number): number {
  const w = Math.max(0, Math.min(1, warmth));
  // Smooth exponential sweep: 18,000 Hz (0) -> 2,100 Hz (1)
  return Math.round(18000 * Math.pow(2100 / 18000, w));
}
