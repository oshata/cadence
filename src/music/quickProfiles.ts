import type { FxPresetId } from '../audio/fxPresets';
import type { PianoPreset } from '../audio/pianoEngine';
import type { LabelMode } from '../hooks/useLocalProgress';
import type { ThemePreference, ThemeStyle, VaporwavePaletteId } from '../hooks/useTheme';
import type { KeyboardLayoutMode } from './keyboardLayout';
import type { RoutineTabTarget } from './practiceRoutines';

export type QuickProfileId = 'beginner' | 'fm1-hardware' | 'vaporwave-jam';

export interface QuickProfileDef {
  id: QuickProfileId;
  name: string;
  badge: string;
  description: string;
  apply: {
    keyboardLayout: KeyboardLayoutMode;
    labelMode: LabelMode;
    showFingering: boolean;
    rolledChordGrace: boolean;
    autoOctaveFollow: boolean;
    autoAdvance: boolean;
    midiShortcutsEnabled: boolean;
    midiCcFxEnabled: boolean;
    preset: PianoPreset;
    fxPresetId: Exclude<FxPresetId, 'custom'>;
    themePreference: ThemePreference;
    themeStyle: ThemeStyle;
    accentPalette: VaporwavePaletteId;
    visualizerEnabled: boolean;
    chordPadsEnabled: boolean;
    songArrangement: 'full' | 'easy';
    targetTab: RoutineTabTarget;
  };
}

export const QUICK_PROFILES: readonly QuickProfileDef[] = [
  {
    id: 'beginner',
    name: 'Complete Beginner',
    badge: '37 Keys · Guided',
    description: 'Note labels + fingerings on, Easy Bass song mode, clean Grand sound, opens Guided Lessons.',
    apply: {
      keyboardLayout: '37-keys',
      labelMode: 'notes',
      showFingering: true,
      rolledChordGrace: true,
      autoOctaveFollow: true,
      autoAdvance: true,
      midiShortcutsEnabled: false,
      midiCcFxEnabled: false,
      preset: 'grand',
      fxPresetId: 'studio',
      themePreference: 'dark',
      themeStyle: 'vaporwave',
      accentPalette: 'crystal-chrono',
      visualizerEnabled: true,
      chordPadsEnabled: true,
      songArrangement: 'easy',
      targetTab: 'lessons',
    },
  },
  {
    id: 'fm1-hardware',
    name: 'M-VAVE FM-1 Studio',
    badge: '27 Keys · MIDI',
    description: '27-key FM-1 layout, Rolled-Chord Grace, Auto-Octave Follow, MIDI Shortcuts & CC FX control.',
    apply: {
      keyboardLayout: '27-fm1',
      labelMode: 'notes',
      showFingering: true,
      rolledChordGrace: true,
      autoOctaveFollow: true,
      autoAdvance: true,
      midiShortcutsEnabled: true,
      midiCcFxEnabled: true,
      preset: 'dx7',
      fxPresetId: 'dreamy-rhodes',
      themePreference: 'dark',
      themeStyle: 'vaporwave',
      accentPalette: 'neon-magenta',
      visualizerEnabled: true,
      chordPadsEnabled: false,
      songArrangement: 'full',
      targetTab: 'songs',
    },
  },
  {
    id: 'vaporwave-jam',
    name: 'Vaporwave Synth Jam',
    badge: 'VHS FX · DX7',
    description: 'Midnight Mall VHS FX rack, live DX7 VAPOR EP tone, reactive visualizer, opens Progressions.',
    apply: {
      keyboardLayout: '37-keys',
      labelMode: 'intervals',
      showFingering: false,
      rolledChordGrace: true,
      autoOctaveFollow: true,
      autoAdvance: true,
      midiShortcutsEnabled: true,
      midiCcFxEnabled: true,
      preset: 'dx7',
      fxPresetId: 'vaporwave-vhs',
      themePreference: 'dark',
      themeStyle: 'vaporwave',
      accentPalette: 'neon-magenta',
      visualizerEnabled: true,
      chordPadsEnabled: false,
      songArrangement: 'full',
      targetTab: 'progressions',
    },
  },
];
