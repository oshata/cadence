import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { STARTER_DX7_PATCHES, type Dx7Voice } from './audio/dx7Sysex';
import {
  DEFAULT_FX_SETTINGS,
  getFxPresetSettings,
  type FxSettings,
} from './audio/fxPresets';
import { grooveEngine, type GroovePresetId } from './audio/grooveEngine';
import { applyMidiCcToFx } from './audio/midiCcMap';
import { pianoEngine, type PianoPreset } from './audio/pianoEngine';
import { useMidiController } from './audio/midiController';
import { BeginnerHome, type BeginnerGuideTarget } from './components/BeginnerHome';
import { ChordExplorer } from './components/ChordExplorer';
import { ChordPadStrip } from './components/ChordPadStrip';
import type {
  SongPracticeMode,
  SongSessionState,
  SongVisualMode,
} from './components/FallingNotesStudio';
import type { IndependenceKeyGuide } from './components/HandIndependenceLab';
import type { IncomingLeadSheet } from './components/LeadSheetStudio';
import type { LearnSubView } from './components/LessonsAndScales';
import { LiveHud } from './components/LiveHud';
import { PianoKeyboard, type KeyHighlight } from './components/PianoKeyboard';
import type { LiveNoteEvent } from './components/PhraseLooper';
import {
  RoutineBanner,
  RoutinePickerButton,
  useRoutineTimer,
} from './components/RoutineTimerBar';
import { SettingsDialog } from './components/SettingsDialog';
import { VaporwaveVisualizer } from './components/VaporwaveVisualizer';
import { useKeyboardInput } from './hooks/useKeyboardInput';
import {
  sanitizePersistedState,
  useLocalProgress,
  type LabelMode,
  type UiMode,
} from './hooks/useLocalProgress';
import { useTheme } from './hooks/useTheme';
import { computePracticeAchievements } from './music/achievements';
import {
  computeDailyPracticeGoal,
  cycleDailyGoalMinutes,
  type SafeJamGuide,
} from './music/beginnerCoach';
import type { FlowScoreSummary } from './music/flowScoring';
import { detectPedalDoubleTap, isLowestTwoKeysCombo } from './music/handsFree';
import type { ImprovBarGuide } from './music/improv';
import {
  computeAutoOctaveStart,
  getLayoutSpan,
} from './music/keyboardLayout';
import type { LessonStep } from './music/lessons';
import { recordedNotesToSongDef } from './music/looper';
import type { ResolvedProgressionStep } from './music/progressions';
import { QUICK_PROFILES, type QuickProfileId } from './music/quickProfiles';
import {
  DEFAULT_ROLL_GRACE_MS,
  getEffectiveActiveNotes,
  pruneRecentPresses,
  recordNotePress,
} from './music/rollingChord';
import { parseProfileBackup, serializeProfileBackup } from './music/profileBackup';
import type { BuiltScale } from './music/scales';
import { decodeShareHash } from './music/shareLinks';
import { transposeSong } from './music/songAnalysis';
import { findTopTrickySong } from './music/songMastery';
import {
  SONGS,
  computeLoopBeatBounds,
  computeNextAutoSpeed,
  getSongTotalBars,
  simplifySongArrangement,
  type HandFilter,
  type SongArrangementMode,
} from './music/songs';
import type { SongTakeReview } from './music/takeReview';
import {
  formatMidiSimple,
  normalizePc,
  type ChordQualityId,
  type SpelledNote,
} from './music/theory';
import { buildStyledVoicing, type VoicingStyleId } from './music/voicings';

const CircleOfFifths = lazy(() =>
  import('./components/CircleOfFifths').then((m) => ({ default: m.CircleOfFifths })),
);
const FallingNotesControls = lazy(() =>
  import('./components/FallingNotesStudio').then((m) => ({ default: m.FallingNotesControls })),
);
const FallingNotesRoll = lazy(() =>
  import('./components/FallingNotesStudio').then((m) => ({ default: m.FallingNotesRoll })),
);
const Fm1PatchStudio = lazy(() =>
  import('./components/Fm1PatchStudio').then((m) => ({ default: m.Fm1PatchStudio })),
);
const LessonsAndScales = lazy(() =>
  import('./components/LessonsAndScales').then((m) => ({ default: m.LessonsAndScales })),
);
const PracticeQuiz = lazy(() =>
  import('./components/PracticeQuiz').then((m) => ({ default: m.PracticeQuiz })),
);
const ProgressionStudio = lazy(() =>
  import('./components/ProgressionStudio').then((m) => ({ default: m.ProgressionStudio })),
);

type TabId = 'start' | 'chords' | 'progressions' | 'circle' | 'songs' | 'lessons' | 'quiz' | 'fm1';
type NoteSource = 'pointer' | 'computer' | 'midi' | 'playback';

const SIMPLE_TABS: readonly { id: TabId; label: string }[] = [
  { id: 'start', label: 'Start Here' },
  { id: 'songs', label: 'Play Songs' },
  { id: 'chords', label: 'Easy Chords' },
  { id: 'lessons', label: 'Step-by-Step' },
];

const STUDIO_TABS: readonly { id: TabId; label: string }[] = [
  { id: 'chords', label: 'Chords' },
  { id: 'progressions', label: 'Progressions' },
  { id: 'circle', label: 'Circle of Fifths' },
  { id: 'songs', label: 'Songs' },
  { id: 'lessons', label: 'Lessons & Scales' },
  { id: 'quiz', label: 'Practice' },
  { id: 'fm1', label: 'FM-1 Patches' },
];

export function App() {
  const {
    preference: themePreference,
    systemScheme,
    themeStyle,
    accentPalette,
    setPreference: setThemePreference,
    setThemeStyle,
    setAccentPalette,
  } = useTheme();
  const {
    state: progress,
    markLessonComplete,
    recordQuizResult,
    updatePreference,
    recordPracticeSeconds,
    saveCustomProgression,
    deleteCustomProgression,
    addImportedSong,
    deleteImportedSong,
    toggleFavoriteSong,
    recordSongMastery,
    replaceAllState,
    reviewCard,
    addCardToDeck,
    resetProgress,
  } = useLocalProgress();

  const isSimpleMode = progress.uiMode === 'simple';
  const visibleTabs = isSimpleMode ? SIMPLE_TABS : STUDIO_TABS;
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    progress.uiMode === 'simple' ? 'start' : 'chords',
  );
  const [beginnerGuide, setBeginnerGuide] = useState<BeginnerGuideTarget | null>(null);
  const [safeJamGuide, setSafeJamGuide] = useState<SafeJamGuide | null>(null);
  const lastPlayActivityRef = useRef(0);
  const [focusMode, setFocusMode] = useState(false);
  const [bigPianoMode, setBigPianoMode] = useState(false);
  const [startMidi, setStartMidi] = useState(48); // C3
  const layoutMode = progress.keyboardLayout;
  const typingBaseMidi = Math.max(36, Math.min(72, startMidi + 12));

  const [sustainDown, setSustainDown] = useState(false);
  const [muted, setMuted] = useState(false);
  const [usedTypingKeys, setUsedTypingKeys] = useState(false);

  // Chord Explorer state
  const [chordRootPc, setChordRootPc] = useState(0);
  const [chordQualityId, setChordQualityId] = useState<ChordQualityId>('major');
  const [chordInversion, setChordInversion] = useState(0);
  const [chordVoicingStyle, setChordVoicingStyle] = useState<VoicingStyleId>('close');
  const [progressionKeyPc, setProgressionKeyPc] = useState(0);
  const [incomingLeadSheet, setIncomingLeadSheet] = useState<IncomingLeadSheet | null>(null);
  const leadSheetSeqRef = useRef(0);
  const [incomingLooperSeq, setIncomingLooperSeq] = useState(0);

  // Backing Groove & Post-Take Review state
  const [groovePreset, setGroovePreset] = useState<GroovePresetId>('vaporwave');
  const [grooveBpm, setGrooveBpm] = useState(92);
  const [groovePlaying, setGroovePlaying] = useState(false);
  const [fxSettings, setFxSettings] = useState<FxSettings>(() => ({ ...DEFAULT_FX_SETTINGS }));
  const [lastMidiCc, setLastMidiCc] = useState<{
    cc: number;
    value: number;
    targetLabel: string;
  } | null>(null);
  const fxSettingsRef = useRef(fxSettings);
  fxSettingsRef.current = fxSettings;
  const midiCcFxRef = useRef(progress.midiCcFxEnabled);
  midiCcFxRef.current = progress.midiCcFxEnabled;
  const [activeDx7VoiceName, setActiveDx7VoiceName] = useState(() =>
    pianoEngine.getActiveDx7Voice().name,
  );
  const [takeReview, setTakeReview] = useState<SongTakeReview | null>(null);
  const [isReplayingTake, setIsReplayingTake] = useState(false);
  const replayTimersRef = useRef<number[]>([]);

  // Secondary tab highlights
  const [activeProgStep, setActiveProgStep] = useState<ResolvedProgressionStep | null>(null);
  const [activeImprovGuide, setActiveImprovGuide] = useState<ImprovBarGuide | null>(null);
  const [activeIndepGuide, setActiveIndepGuide] = useState<IndependenceKeyGuide | null>(null);
  const [hardwareNextSeq, setHardwareNextSeq] = useState(0);
  const [sharedBanner, setSharedBanner] = useState<string | null>(null);
  const lastPedalTapRef = useRef<number | null>(null);
  const cornerComboHeldRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const startMidiRef = useRef(startMidi);
  startMidiRef.current = startMidi;
  const midiShortcutsRef = useRef(progress.midiShortcutsEnabled);
  midiShortcutsRef.current = progress.midiShortcutsEnabled;
  const [learnSubView, setLearnSubView] = useState<LearnSubView>('lessons');
  const [activeLessonGuide, setActiveLessonGuide] = useState<{
    step: LessonStep;
    seqIndex: number;
  } | null>(null);
  const [activeScaleGuide, setActiveScaleGuide] = useState<BuiltScale | null>(null);
  const [circleScaleGuide, setCircleScaleGuide] = useState<BuiltScale | null>(null);
  const [quizHighlight, setQuizHighlight] = useState<{
    midis: number[];
    rootPc?: number;
    wrongMidi?: number;
  }>({ midis: [] });

  // Song Falling-Notes state
  const [songSession, setSongSession] = useState<SongSessionState>(() => ({
    songId: SONGS[0].id,
    mode: 'wait',
    visualMode: 'roll',
    handFilter: progress.uiMode === 'simple' ? 'rh' : 'both',
    arrangement: progress.uiMode === 'simple' ? 'easy' : 'full',
    tempoScale: 1,
    transposeSemitones: 0,
    showHarmony: false,
    loopEnabled: false,
    loopStartBar: 1,
    loopEndBar: Math.min(4, getSongTotalBars(SONGS[0])),
    autoSpeedUp: false,
    loopPassCount: 0,
    isPlaying: false,
    currentBeat: 0,
    matchedCount: 0,
    totalCheckpoints: 0,
    finished: false,
    currentCheckpoint: null,
    flowScore: null,
    countInRemaining: 0,
  }));
  const [songRestartToken, setSongRestartToken] = useState(0);
  const [smartFitEnabled, setSmartFitEnabled] = useState(true);
  const [smartFitFoldedCount, setSmartFitFoldedCount] = useState(0);
  const allSongs = useMemo(
    () => [...progress.importedSongs, ...SONGS],
    [progress.importedSongs],
  );
  const activeSong = useMemo(
    () => allSongs.find((s) => s.id === songSession.songId) ?? SONGS[0],
    [allSongs, songSession.songId],
  );
  const transposedActiveSong = useMemo(
    () => transposeSong(activeSong, songSession.transposeSemitones),
    [activeSong, songSession.transposeSemitones],
  );
  const activeArrangedSong = useMemo(
    () => simplifySongArrangement(transposedActiveSong, songSession.arrangement),
    [transposedActiveSong, songSession.arrangement],
  );
  const trickySongPrompt = useMemo(
    () => findTopTrickySong(progress.songMastery, allSongs),
    [allSongs, progress.songMastery],
  );
  const loopBounds = useMemo(
    () => computeLoopBeatBounds(transposedActiveSong, songSession.loopStartBar, songSession.loopEndBar),
    [transposedActiveSong, songSession.loopStartBar, songSession.loopEndBar],
  );

  // Active pressed notes tracked per source so overlapping inputs never cut off early
  const sourcesRef = useRef<Record<NoteSource, Set<number>>>({
    pointer: new Set(),
    computer: new Set(),
    midi: new Set(),
    playback: new Set(),
  });
  const recentPressesRef = useRef<Map<number, number>>(new Map());
  const graceTimerRef = useRef<number | null>(null);
  const rolledGraceRef = useRef(progress.rolledChordGrace);
  rolledGraceRef.current = progress.rolledChordGrace;

  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [practiceNotes, setPracticeNotes] = useState<Set<number>>(new Set());
  const [lastVelocity, setLastVelocity] = useState<number | null>(null);
  const [lastPressedMidi, setLastPressedMidi] = useState<{ midi: number; seq: number } | null>(null);
  const [lastNoteEvent, setLastNoteEvent] = useState<LiveNoteEvent | null>(null);
  const pressSeqRef = useRef(0);
  const noteEventSeqRef = useRef(0);
  const autoOctaveFollowRef = useRef(progress.autoOctaveFollow);
  const layoutModeRef = useRef(layoutMode);
  autoOctaveFollowRef.current = progress.autoOctaveFollow;
  layoutModeRef.current = layoutMode;

  const settingsDialogRef = useRef<HTMLDialogElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const announceTimerRef = useRef<number | null>(null);

  const announce = useCallback((msg: string) => {
    if (announceTimerRef.current !== null) {
      window.clearTimeout(announceTimerRef.current);
    }
    announceTimerRef.current = window.setTimeout(() => {
      setAnnouncement(msg);
    }, 120);
  }, []);

  const handleRoutineBlockTransition = useCallback(
    (targetTab: TabId, msg: string) => {
      setActiveTab(targetTab);
      announce(msg);
    },
    [announce],
  );
  const routineTimer = useRoutineTimer(handleRoutineBlockTransition);

  const handleUseDx7VoiceOnKeyboard = useCallback(
    (voice: Dx7Voice) => {
      pianoEngine.setActiveDx7Voice(voice);
      setActiveDx7VoiceName(voice.name);
      updatePreference('preset', 'dx7');
      announce(`Live keyboard tone set to DX7 ${voice.name}`);
    },
    [announce, updatePreference],
  );

  // Sync audio preferences on mount / update
  useEffect(() => {
    pianoEngine.setPreset(progress.preset);
  }, [progress.preset]);

  useEffect(() => {
    pianoEngine.setVolume(progress.volume);
  }, [progress.volume]);

  useEffect(() => {
    pianoEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    pianoEngine.setSynthEnabled(progress.synthEnabled);
  }, [progress.synthEnabled]);

  useEffect(() => {
    pianoEngine.setFxSettings(fxSettings);
  }, [fxSettings]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (lastPlayActivityRef.current > 0 && Date.now() - lastPlayActivityRef.current <= 15000) {
        recordPracticeSeconds(10);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [recordPracticeSeconds]);

  useEffect(() => {
    return () => {
      grooveEngine.stop();
      for (const id of replayTimersRef.current) window.clearTimeout(id);
      replayTimersRef.current = [];
      if (graceTimerRef.current !== null) {
        window.clearTimeout(graceTimerRef.current);
      }
      if (announceTimerRef.current !== null) {
        window.clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  const recomputePracticeNotes = useCallback((held: ReadonlySet<number>) => {
    const windowMs = rolledGraceRef.current ? DEFAULT_ROLL_GRACE_MS : 0;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    pruneRecentPresses(recentPressesRef.current, nowMs, windowMs);
    setPracticeNotes(getEffectiveActiveNotes(held, recentPressesRef.current, nowMs, windowMs));

    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    if (windowMs > 0 && recentPressesRef.current.size > 0) {
      graceTimerRef.current = window.setTimeout(() => {
        graceTimerRef.current = null;
        const t = performance.now();
        pruneRecentPresses(recentPressesRef.current, t, windowMs);
        const currentHeld = new Set<number>();
        for (const s of Object.values(sourcesRef.current)) {
          for (const m of s) currentHeld.add(m);
        }
        setPracticeNotes(
          getEffectiveActiveNotes(currentHeld, recentPressesRef.current, t, windowMs),
        );
      }, windowMs + 15);
    }
  }, []);

  const rebuildActiveNotes = useCallback(() => {
    const merged = new Set<number>();
    for (const s of Object.values(sourcesRef.current)) {
      for (const m of s) merged.add(m);
    }
    setActiveNotes(merged);
    recomputePracticeNotes(merged);

    // Hands-free MIDI hardware shortcut: holding lowest 2 MIDI keys toggles Play/Pause or Next
    if (midiShortcutsRef.current) {
      const triggered = isLowestTwoKeysCombo(sourcesRef.current.midi, startMidiRef.current);
      if (triggered && !cornerComboHeldRef.current) {
        cornerComboHeldRef.current = true;
        if (activeTabRef.current === 'songs') {
          setSongSession((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
          announce('MIDI shortcut: Play/Pause');
        } else if (activeTabRef.current === 'quiz' || activeTabRef.current === 'lessons') {
          setHardwareNextSeq((n) => n + 1);
          announce('MIDI shortcut: Next prompt');
        }
      } else if (!triggered) {
        cornerComboHeldRef.current = false;
      }
    }
  }, [announce, recomputePracticeNotes]);

  const consumeRolledNotes = useCallback(() => {
    recentPressesRef.current.clear();
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    const merged = new Set<number>();
    for (const s of Object.values(sourcesRef.current)) {
      for (const m of s) merged.add(m);
    }
    setPracticeNotes(merged);
  }, []);

  useEffect(() => {
    if (!progress.rolledChordGrace) {
      recentPressesRef.current.clear();
      if (graceTimerRef.current !== null) {
        window.clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }
      setPracticeNotes(new Set(activeNotes));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.rolledChordGrace]);

  const handleNoteOn = useCallback(
    (midi: number, source: NoteSource, velocity = 0.78) => {
      if (source === 'midi' && autoOctaveFollowRef.current) {
        setStartMidi((curr) => computeAutoOctaveStart(curr, midi, layoutModeRef.current));
      }
      if (source === 'computer') {
        setUsedTypingKeys(true);
      }
      if (source !== 'playback') {
        lastPlayActivityRef.current = Date.now();
        pianoEngine.noteOn(midi, velocity, { fromExternalMidi: source === 'midi' });
        setLastVelocity(velocity);
        if (rolledGraceRef.current) {
          recordNotePress(recentPressesRef.current, midi, performance.now());
        }
        pressSeqRef.current += 1;
        setLastPressedMidi({ midi, seq: pressSeqRef.current });
        noteEventSeqRef.current += 1;
        setLastNoteEvent({ midi, type: 'on', velocity, seq: noteEventSeqRef.current });
      }
      sourcesRef.current[source].add(midi);
      rebuildActiveNotes();
    },
    [rebuildActiveNotes],
  );

  const handleNoteOff = useCallback(
    (midi: number, source: NoteSource) => {
      if (source !== 'playback') {
        pianoEngine.noteOff(midi, { fromExternalMidi: source === 'midi' });
        noteEventSeqRef.current += 1;
        setLastNoteEvent({ midi, type: 'off', velocity: 0, seq: noteEventSeqRef.current });
      }
      sourcesRef.current[source].delete(midi);
      rebuildActiveNotes();
    },
    [rebuildActiveNotes],
  );

  const setPlaybackNotes = useCallback(
    (midis: number[]) => {
      sourcesRef.current.playback = new Set(midis);
      rebuildActiveNotes();
    },
    [rebuildActiveNotes],
  );

  const handleSustainChange = useCallback(
    (down: boolean) => {
      setSustainDown(down);
      pianoEngine.setSustain(down);
      if (down && midiShortcutsRef.current) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const res = detectPedalDoubleTap(lastPedalTapRef.current, now);
        lastPedalTapRef.current = res.nextLastTapMs;
        if (res.triggered) {
          if (activeTabRef.current === 'songs') {
            pianoEngine.releaseAll();
            setSongSession((prev) => ({ ...prev, isPlaying: false, finished: false }));
            setSongRestartToken((t) => t + 1);
            announce('Pedal double-tap: Restarted song');
          } else if (activeTabRef.current === 'quiz' || activeTabRef.current === 'lessons') {
            setHardwareNextSeq((n) => n + 1);
            announce('Pedal double-tap: Next prompt');
          }
        }
      }
    },
    [announce],
  );

  const shiftOctave = useCallback((delta: number) => {
    setStartMidi((curr) => Math.max(24, Math.min(72, curr + delta)));
  }, []);

  useKeyboardInput({
    enabled: progress.typingEnabled,
    typingBaseMidi,
    onNoteOn: (midi) => handleNoteOn(midi, 'computer', 0.8),
    onNoteOff: (midi) => handleNoteOff(midi, 'computer'),
    onSustainChange: handleSustainChange,
    onShiftOctave: shiftOctave,
  });

  const achievements = useMemo(() => computePracticeAchievements(progress), [progress]);
  const dailyPracticeGoal = useMemo(
    () => computeDailyPracticeGoal(progress.practiceSecondsByDate, progress.dailyGoalMinutes),
    [progress.dailyGoalMinutes, progress.practiceSecondsByDate],
  );

  const handleApplyQuickProfile = useCallback(
    (profileId: QuickProfileId) => {
      const prof = QUICK_PROFILES.find((p) => p.id === profileId);
      if (!prof) return;
      const cfg = prof.apply;
      updatePreference('keyboardLayout', cfg.keyboardLayout);
      updatePreference('labelMode', cfg.labelMode);
      updatePreference('showFingering', cfg.showFingering);
      updatePreference('rolledChordGrace', cfg.rolledChordGrace);
      updatePreference('autoOctaveFollow', cfg.autoOctaveFollow);
      updatePreference('autoAdvance', cfg.autoAdvance);
      updatePreference('midiShortcutsEnabled', cfg.midiShortcutsEnabled);
      updatePreference('midiCcFxEnabled', cfg.midiCcFxEnabled);
      updatePreference('visualizerEnabled', cfg.visualizerEnabled);
      updatePreference('chordPadsEnabled', cfg.chordPadsEnabled);
      if (cfg.preset === 'dx7') {
        const vaporEp = STARTER_DX7_PATCHES[9] ?? STARTER_DX7_PATCHES[0];
        pianoEngine.setActiveDx7Voice(vaporEp);
        setActiveDx7VoiceName(vaporEp.name);
      }
      updatePreference('preset', cfg.preset);
      setFxSettings(getFxPresetSettings(cfg.fxPresetId));
      setThemePreference(cfg.themePreference);
      setThemeStyle(cfg.themeStyle);
      setAccentPalette(cfg.accentPalette);
      updatePreference('uiMode', profileId === 'beginner' ? 'simple' : 'studio');
      setSongSession((prev) => ({ ...prev, arrangement: cfg.songArrangement }));
      setActiveTab(profileId === 'beginner' ? 'start' : cfg.targetTab);
      announce(`Applied ${prof.name} studio profile`);
    },
    [announce, setAccentPalette, setThemePreference, setThemeStyle, updatePreference],
  );

  const handleMidiControlChange = useCallback(
    (cc: number, value: number) => {
      if (!midiCcFxRef.current) return;
      const res = applyMidiCcToFx(cc, value, fxSettingsRef.current);
      if (!res.matched) return;
      setLastMidiCc({ cc, value, targetLabel: res.targetLabel });
      if (res.nextFx) {
        setFxSettings(res.nextFx);
      }
      if (res.nextVolume !== undefined) {
        setMuted(res.nextVolume === 0);
        updatePreference('volume', res.nextVolume);
      }
    },
    [updatePreference],
  );

  const midi = useMidiController({
    onNoteOn: (note, vel) => handleNoteOn(note, 'midi', vel),
    onNoteOff: (note) => handleNoteOff(note, 'midi'),
    onSustainChange: handleSustainChange,
    onControlChange: handleMidiControlChange,
  });

  useEffect(() => {
    pianoEngine.setMidiOutputSink(midi.outputSink);
    return () => {
      pianoEngine.setMidiOutputSink(null);
    };
  }, [midi.outputSink]);

  const chordVoicing = useMemo(
    () =>
      buildStyledVoicing(chordRootPc, chordQualityId, chordVoicingStyle, {
        inversion: chordInversion,
        baseOctave: 4,
        maxMidi: startMidi + getLayoutSpan(layoutMode),
      }),
    [chordInversion, chordQualityId, chordRootPc, chordVoicingStyle, layoutMode, startMidi],
  );

  const handleSelectChordQuality = useCallback((q: ChordQualityId) => {
    setChordQualityId(q);
    setChordInversion(0);
  }, []);

  const stopTakeReplay = useCallback(() => {
    for (const id of replayTimersRef.current) window.clearTimeout(id);
    replayTimersRef.current = [];
    setIsReplayingTake(false);
    pianoEngine.releaseAll();
    setPlaybackNotes([]);
  }, [setPlaybackNotes]);

  const handleReplayTake = useCallback(
    (review: SongTakeReview) => {
      stopTakeReplay();
      if (review.capturedNotes.length === 0) return;
      setIsReplayingTake(true);
      const effectiveBpm = Math.max(40, review.bpm * review.tempoScale);
      const msPerBeat = 60000 / effectiveBpm;
      const minBeat = Math.min(...review.capturedNotes.map((n) => n.startBeat));
      const activeSet = new Set<number>();
      let maxEndMs = 0;

      for (const note of review.capturedNotes) {
        const startMs = Math.max(0, Math.round((note.startBeat - minBeat) * msPerBeat));
        const durMs = Math.max(120, Math.round(note.durationBeats * msPerBeat));
        const endMs = startMs + durMs;
        if (endMs > maxEndMs) maxEndMs = endMs;

        const tOn = window.setTimeout(() => {
          pianoEngine.noteOn(note.midi, note.velocity);
          activeSet.add(note.midi);
          setPlaybackNotes(Array.from(activeSet));
        }, startMs);
        const tOff = window.setTimeout(() => {
          pianoEngine.noteOff(note.midi);
          activeSet.delete(note.midi);
          setPlaybackNotes(Array.from(activeSet));
        }, endMs);
        replayTimersRef.current.push(tOn, tOff);
      }

      const tDone = window.setTimeout(() => {
        setIsReplayingTake(false);
        setPlaybackNotes([]);
      }, maxEndMs + 120);
      replayTimersRef.current.push(tDone);
      announce(`Replaying your ${review.songTitle} take`);
    },
    [announce, setPlaybackNotes, stopTakeReplay],
  );

  const handleGroovePresetChange = useCallback(
    (next: GroovePresetId) => {
      setGroovePreset(next);
      grooveEngine.setPreset(next);
      if (next === 'off') {
        grooveEngine.stop();
        setGroovePlaying(false);
      } else if (groovePlaying) {
        grooveEngine.start(next, grooveBpm);
      }
    },
    [grooveBpm, groovePlaying],
  );

  const handleGrooveBpmChange = useCallback((nextBpm: number) => {
    setGrooveBpm(nextBpm);
    grooveEngine.setBpm(nextBpm);
  }, []);

  const handleToggleGroovePlay = useCallback(() => {
    if (groovePlaying) {
      grooveEngine.stop();
      setGroovePlaying(false);
      announce('Backing groove stopped');
      return;
    }
    const targetPreset = groovePreset === 'off' ? 'vaporwave' : groovePreset;
    if (groovePreset === 'off') setGroovePreset(targetPreset);
    grooveEngine.start(targetPreset, grooveBpm);
    setGroovePlaying(true);
    announce(`Playing ${targetPreset} backing groove at ${grooveBpm} BPM`);
  }, [announce, grooveBpm, groovePlaying, groovePreset]);

  const handleStopSound = useCallback(() => {
    grooveEngine.stop();
    setGroovePlaying(false);
    setSafeJamGuide(null);
    stopTakeReplay();
    pianoEngine.releaseAll();
    sourcesRef.current.playback.clear();
    rebuildActiveNotes();
    setSustainDown(false);
    pianoEngine.setSustain(false);
    setSongSession((prev) => ({ ...prev, isPlaying: false }));
  }, [rebuildActiveNotes, stopTakeReplay]);

  const handleHighlightProgStep = useCallback((step: ResolvedProgressionStep | null) => {
    setActiveProgStep(step);
  }, []);

  const handleHighlightLessonStep = useCallback((step: LessonStep | null, seqIndex: number) => {
    setActiveLessonGuide(step ? { step, seqIndex } : null);
  }, []);

  const handleHighlightScale = useCallback((scale: BuiltScale | null) => {
    setActiveScaleGuide(scale);
  }, []);

  const handleHighlightCircleScale = useCallback((scale: BuiltScale | null) => {
    setCircleScaleGuide(scale);
  }, []);

  const handleHighlightQuizNotes = useCallback(
    (midis: number[], rootPc?: number, wrongMidi?: number) => {
      setQuizHighlight({ midis, rootPc, wrongMidi });
    },
    [],
  );

  // Derive keyboard highlight map + staff guide notes from active tab
  const { highlightedNotes, targetStaffNotes, targetRootPc } = useMemo(() => {
    const map = new Map<number, KeyHighlight>();
    let staffNotes: SpelledNote[] = [];
    let rootPc: number | undefined;
    const endMidi = startMidi + getLayoutSpan(layoutMode);

    const applyScaleToMap = (scale: BuiltScale) => {
      rootPc = scale.root.pitchClass;
      staffNotes = scale.notes;
      for (let m = startMidi; m <= endMidi; m++) {
        const pc = normalizePc(m);
        if (!scale.pitchClasses.has(pc)) continue;
        const idx = scale.notes.slice(0, -1).findIndex((n) => n.pitchClass === pc);
        const isRoot = pc === scale.root.pitchClass;
        map.set(m, {
          role: isRoot ? 'root' : 'scale',
          intervalLabel: scale.scale.degreeLabels[idx],
          noteLabel: scale.notes[idx]?.name,
        });
      }
      if (scale.scale.rhFingering) {
        scale.notes.forEach((n, idx) => {
          const existing = map.get(n.midi);
          if (existing) {
            map.set(n.midi, { ...existing, finger: scale.scale.rhFingering?.[idx] });
          }
        });
      }
    };

    if (activeTab === 'start' && beginnerGuide) {
      rootPc = normalizePc(beginnerGuide.rootMidi);
      staffNotes = beginnerGuide.midis.map((m) => formatMidiSimple(m));
      beginnerGuide.midis.forEach((m) => {
        const isRoot = m === beginnerGuide.rootMidi;
        map.set(m, {
          role: isRoot ? 'root' : 'chord',
          intervalLabel: isRoot ? '1' : '•',
          finger: beginnerGuide.fingers[m],
          noteLabel: formatMidiSimple(m).name,
        });
      });
    } else if (activeTab === 'chords' && safeJamGuide) {
      rootPc = safeJamGuide.rootPc;
      for (let m = startMidi; m <= endMidi; m++) {
        const pc = normalizePc(m);
        if (!safeJamGuide.safePcs.has(pc)) continue;
        const isRoot = pc === safeJamGuide.rootPc;
        map.set(m, {
          role: isRoot ? 'root' : 'scale',
          intervalLabel: isRoot ? '★' : '•',
          noteLabel: formatMidiSimple(m).name,
        });
      }
    } else if (activeTab === 'chords') {
      rootPc = chordVoicing.root.pitchClass;
      staffNotes = chordVoicing.notes;
      chordVoicing.notes.forEach((n, idx) => {
        const isRoot = n.pitchClass === chordVoicing.root.pitchClass;
        map.set(n.midi, {
          role: isRoot ? 'root' : 'chord',
          intervalLabel: chordVoicing.intervalLabels[idx],
          finger: chordVoicing.rhFingering[idx],
          noteLabel: n.name,
        });
      });
    } else if (activeTab === 'progressions' && activeImprovGuide) {
      rootPc = activeImprovGuide.chordRootPc;
      staffNotes = activeImprovGuide.staffNotes;
      map.set(activeImprovGuide.bassMidi, {
        role: 'bass',
        intervalLabel: 'B',
        noteLabel: formatMidiSimple(activeImprovGuide.bassMidi).name,
      });
      for (let m = startMidi; m <= endMidi; m++) {
        const pc = normalizePc(m);
        if (activeImprovGuide.guideTonePcs.has(pc)) {
          map.set(m, {
            role: 'root',
            intervalLabel: '★',
            noteLabel: formatMidiSimple(m).name,
          });
        } else if (activeImprovGuide.scalePcs.has(pc) && !map.has(m)) {
          map.set(m, {
            role: 'scale',
            noteLabel: formatMidiSimple(m).name,
          });
        }
      }
    } else if (activeTab === 'progressions' && activeProgStep) {
      rootPc = activeProgStep.rootPc;
      const bassNote = formatMidiSimple(activeProgStep.bassMidi, 'sharp');
      const rhNotes = activeProgStep.rhMidis.map((m) => formatMidiSimple(m, 'sharp'));
      staffNotes = [bassNote, ...rhNotes];
      map.set(activeProgStep.bassMidi, {
        role: 'bass',
        intervalLabel: 'B',
        noteLabel: bassNote.name,
      });
      activeProgStep.rhMidis.forEach((m, idx) => {
        const isRoot = normalizePc(m) === activeProgStep.rootPc;
        map.set(m, {
          role: isRoot ? 'root' : 'chord',
          intervalLabel: isRoot ? 'R' : String(idx + 1),
          noteLabel: formatMidiSimple(m).name,
        });
      });
    } else if (activeTab === 'circle' && circleScaleGuide) {
      applyScaleToMap(circleScaleGuide);
    } else if (activeTab === 'songs' && songSession.currentCheckpoint) {
      const cp = songSession.currentCheckpoint;
      rootPc = normalizePc(cp.midis[0]);
      staffNotes = cp.midis.map((m) => formatMidiSimple(m));
      cp.midis.forEach((m, idx) => {
        map.set(m, {
          role: idx === 0 ? 'root' : 'chord',
          intervalLabel: idx === 0 ? 'R' : '•',
        });
      });
    } else if (activeTab === 'lessons') {
      if (learnSubView === 'lessons' && activeLessonGuide) {
        const { step, seqIndex } = activeLessonGuide;
        if (step.matchMode === 'sequence') {
          const nextMidi = step.targetMidis[seqIndex];
          step.targetMidis.forEach((m, i) => {
            if (i < seqIndex) return;
            map.set(m, {
              role: m === nextMidi ? 'root' : 'chord',
              intervalLabel: String(i + 1),
            });
          });
          if (nextMidi !== undefined) {
            staffNotes = [formatMidiSimple(nextMidi)];
            rootPc = normalizePc(nextMidi);
          }
        } else {
          rootPc = normalizePc(step.targetMidis[0]);
          staffNotes = step.targetMidis.map((m) => formatMidiSimple(m));
          step.targetMidis.forEach((m, i) => {
            map.set(m, {
              role: i === 0 ? 'root' : 'chord',
              intervalLabel: i === 0 ? 'R' : '•',
            });
          });
        }
      } else if (learnSubView === 'scales' && activeScaleGuide) {
        applyScaleToMap(activeScaleGuide);
      } else if (learnSubView === 'independence' && activeIndepGuide) {
        const list: SpelledNote[] = [];
        if (activeIndepGuide.lhMidi !== undefined) {
          const n = formatMidiSimple(activeIndepGuide.lhMidi);
          list.push(n);
          map.set(activeIndepGuide.lhMidi, {
            role: 'bass',
            intervalLabel: 'LH',
            noteLabel: n.name,
          });
        }
        if (activeIndepGuide.rhMidi !== undefined) {
          const n = formatMidiSimple(activeIndepGuide.rhMidi);
          list.push(n);
          rootPc = n.pitchClass;
          map.set(activeIndepGuide.rhMidi, {
            role: 'root',
            intervalLabel: 'RH',
            noteLabel: n.name,
          });
        }
        staffNotes = list;
      }
    } else if (activeTab === 'quiz') {
      rootPc = quizHighlight.rootPc;
      staffNotes = quizHighlight.midis.map((m) => formatMidiSimple(m));
      quizHighlight.midis.forEach((m) => {
        const isRoot = quizHighlight.rootPc !== undefined && normalizePc(m) === quizHighlight.rootPc;
        map.set(m, { role: isRoot ? 'root' : 'chord', intervalLabel: isRoot ? 'R' : '•' });
      });
      if (quizHighlight.wrongMidi !== undefined) {
        map.set(quizHighlight.wrongMidi, { role: 'wrong', intervalLabel: '✕' });
      }
    }

    return { highlightedNotes: map, targetStaffNotes: staffNotes, targetRootPc: rootPc };
  }, [
    activeImprovGuide,
    activeIndepGuide,
    activeLessonGuide,
    activeProgStep,
    activeScaleGuide,
    activeTab,
    beginnerGuide,
    chordVoicing,
    circleScaleGuide,
    layoutMode,
    learnSubView,
    quizHighlight,
    safeJamGuide,
    songSession.currentCheckpoint,
    startMidi,
  ]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % visibleTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + visibleTabs.length) % visibleTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = visibleTabs.length - 1;
    else return;
    e.preventDefault();
    const targetTab = visibleTabs[nextIdx];
    handleStopSound();
    setActiveTab(targetTab.id);
    tabRefs.current[nextIdx]?.focus();
    tabRefs.current[nextIdx]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const handleSetUiMode = useCallback(
    (nextMode: UiMode) => {
      if (nextMode === progress.uiMode) return;
      handleStopSound();
      updatePreference('uiMode', nextMode);
      if (nextMode === 'simple') {
        setFocusMode(false);
        setBigPianoMode(false);
        setSongSession((prev) => ({
          ...prev,
          mode: prev.mode === 'flow' ? 'wait' : prev.mode,
          visualMode: 'roll',
          handFilter: 'rh',
          arrangement: 'easy',
        }));
        const simpleIds = new Set<TabId>(SIMPLE_TABS.map((t) => t.id));
        if (!simpleIds.has(activeTab)) {
          setActiveTab('start');
        }
        announce('Switched to Simple Mode');
      } else {
        setBigPianoMode(false);
        setSongSession((prev) => ({
          ...prev,
          handFilter: 'both',
          arrangement: 'full',
        }));
        if (activeTab === 'start') {
          setActiveTab('chords');
        }
        announce('Switched to Full Studio Mode');
      }
    },
    [activeTab, announce, handleStopSound, progress.uiMode, updatePreference],
  );

  const openSettings = () => {
    settingsDialogRef.current?.showModal();
  };

  const switchTab = (id: TabId) => {
    if (id !== activeTab) {
      handleStopSound();
      setActiveTab(id);
    }
  };

  const handleSongProgress = useCallback(
    (update: {
      currentBeat: number;
      matchedCount: number;
      totalCheckpoints: number;
      finished: boolean;
      currentCheckpoint: SongSessionState['currentCheckpoint'];
      flowScore?: FlowScoreSummary | null;
      countInRemaining?: number;
    }) => {
      setSongSession((prev) => ({
        ...prev,
        ...update,
        flowScore: update.flowScore !== undefined ? update.flowScore : prev.flowScore,
        countInRemaining:
          update.countInRemaining !== undefined ? update.countInRemaining : prev.countInRemaining,
      }));
    },
    [],
  );

  const handleSongFinished = useCallback(() => {
    setSongSession((prev) => ({ ...prev, isPlaying: false, finished: true }));
  }, []);

  const handleLoopPassComplete = useCallback(() => {
    setSongSession((prev) => {
      const nextPass = prev.loopPassCount + 1;
      const shouldBump = prev.autoSpeedUp && prev.mode === 'wait';
      const nextTempo = shouldBump ? computeNextAutoSpeed(prev.tempoScale, 0.05, 1.0) : prev.tempoScale;
      if (shouldBump && nextTempo > prev.tempoScale) {
        announce(`Loop pass ${nextPass} complete! Speed increased to ${Math.round(nextTempo * 100)}%.`);
      } else {
        announce(`Loop pass ${nextPass} complete!`);
      }
      return {
        ...prev,
        loopPassCount: nextPass,
        tempoScale: nextTempo,
      };
    });
  }, [announce]);

  const handleExportBackup = useCallback(() => {
    const json = serializeProfileBackup(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Exported Cadence profile backup');
  }, [announce, progress]);

  const handleRestoreBackup = useCallback(
    (jsonText: string): { ok: boolean; message: string } => {
      try {
        const next = parseProfileBackup(jsonText, sanitizePersistedState);
        replaceAllState(next);
        announce('Restored Cadence profile backup');
        return {
          ok: true,
          message: `Restored backup (${next.completedLessonIds.length} lessons, ${next.importedSongs.length} imported songs).`,
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Could not restore backup file.',
        };
      }
    },
    [announce, replaceAllState],
  );

  const headerMidiLabel =
    midi.bleStatus === 'connected'
      ? `BLE: ${midi.bleDeviceName}`
      : midi.status === 'connected'
        ? `MIDI: ${midi.inputs[0]?.name ?? midi.outputs[0]?.name ?? 'Connected'}`
        : midi.status === 'unsupported' && midi.bleStatus === 'unsupported'
          ? 'MIDI Unavailable'
          : 'Connect MIDI / BLE';

  useEffect(() => {
    if (!focusMode && !bigPianoMode) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusMode(false);
        setBigPianoMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bigPianoMode, focusMode]);

  // Decode zero-backend #cadence-share= URL links on initial load or hashchange
  useEffect(() => {
    const handleShareHash = () => {
      const payload = decodeShareHash(window.location.hash);
      if (!payload) return;
      if (payload.kind === 'leadsheet') {
        leadSheetSeqRef.current += 1;
        setIncomingLeadSheet({
          text: payload.text,
          bpm: payload.bpm,
          beatsPerBar: payload.beatsPerBar,
          seq: leadSheetSeqRef.current,
        });
        setActiveTab('progressions');
        updatePreference('uiMode', 'studio');
        setSharedBanner(`Loaded shared Lead Sheet "${payload.title}"`);
        announce(`Loaded shared lead sheet ${payload.title}`);
      } else if (payload.kind === 'progression') {
        saveCustomProgression(payload.progression);
        setActiveTab('progressions');
        updatePreference('uiMode', 'studio');
        setSharedBanner(`Saved shared progression "${payload.progression.name}"`);
        announce(`Loaded shared progression ${payload.progression.name}`);
      } else if (payload.kind === 'riff') {
        const song = recordedNotesToSongDef(
          payload.notes.map((n, i) => ({ ...n, id: `sh-${i}`, takeId: 1 })),
          payload.bpm,
          payload.loopBeats,
          payload.title,
        );
        addImportedSong(song);
        setSongSession((prev) => ({
          ...prev,
          songId: song.id,
          loopEnabled: false,
          loopStartBar: 1,
          loopEndBar: Math.min(4, getSongTotalBars(song)),
          loopPassCount: 0,
          isPlaying: false,
          finished: false,
        }));
        setSongRestartToken((t) => t + 1);
        setActiveTab('songs');
        setSharedBanner(`Loaded shared MIDI riff "${payload.title}" in Songs`);
        announce(`Loaded shared MIDI riff ${payload.title}`);
      } else if (payload.kind === 'easy-loop') {
        updatePreference('customEasyLoop', payload.chords);
        updatePreference('uiMode', 'simple');
        setActiveTab('chords');
        setSharedBanner(
          `Loaded shared 4-chord loop (${payload.chords.map((c) => c.label).join(' → ')})`,
        );
        announce('Loaded shared 4-chord loop in Easy Chords');
      }
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // ignore
      }
    };
    handleShareHash();
    window.addEventListener('hashchange', handleShareHash);
    return () => window.removeEventListener('hashchange', handleShareHash);
  }, [addImportedSong, announce, saveCustomProgression, updatePreference]);

  return (
    <div className={`app-shell ${focusMode ? 'is-focus-mode' : ''} ${bigPianoMode ? 'is-big-piano' : ''}`}>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {focusMode ? (
        <header className="focus-bar" aria-label="Focus mode controls">
          <div className="controls-row">
            <strong style={{ fontSize: '0.95rem' }}>
              {activeTab === 'songs'
                ? `${transposedActiveSong.title} · ${transposedActiveSong.keyLabel}`
                : `Cadence · ${visibleTabs.find((t) => t.id === activeTab)?.label ?? 'Studio'}`}
            </strong>
            {activeTab === 'songs' && (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    if (songSession.finished) {
                      setSongRestartToken((t) => t + 1);
                      setSongSession((prev) => ({ ...prev, finished: false, isPlaying: true }));
                    } else {
                      setSongSession((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
                    }
                  }}
                >
                  {songSession.isPlaying ? '❚❚ Pause' : songSession.finished ? '↻ Play Again' : '▶ Start'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    pianoEngine.releaseAll();
                    setSongSession((prev) => ({ ...prev, isPlaying: false, finished: false }));
                    setSongRestartToken((t) => t + 1);
                  }}
                >
                  Restart
                </button>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {Math.round(songSession.tempoScale * 100)}%
                </span>
              </>
            )}
          </div>
          <div className="controls-row">
            <button type="button" className="btn btn-sm" onClick={openSettings}>
              Settings
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setFocusMode(false)}
            >
              Exit Focus
            </button>
          </div>
        </header>
      ) : (
        <header className="app-header">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="4" width="20" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M8.5 4v16M15.5 4v16" stroke="currentColor" strokeWidth="1.6" />
                <rect x="6.5" y="4" width="4" height="9.5" rx="1" fill="currentColor" />
                <rect x="13.5" y="4" width="4" height="9.5" rx="1" fill="currentColor" />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">Cadence</h1>
              <p className="brand-subtitle">Interactive Piano &amp; Chord Studio</p>
            </div>
          </div>

          <div className="header-actions">
            <div className="mode-switch-pill" role="group" aria-label="Interface complexity">
              <button
                type="button"
                className="mode-switch-btn"
                aria-pressed={isSimpleMode}
                onClick={() => handleSetUiMode('simple')}
              >
                Simple
              </button>
              <button
                type="button"
                className="mode-switch-btn"
                aria-pressed={!isSimpleMode}
                onClick={() => handleSetUiMode('studio')}
              >
                Full Studio
              </button>
            </div>
            {!isSimpleMode && (
              <>
                <RoutinePickerButton
                  activeRoutine={routineTimer.state}
                  onStartRoutine={routineTimer.startRoutine}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-toggle"
                  aria-pressed={focusMode}
                  onClick={() => setFocusMode(true)}
                >
                  Focus
                </button>
              </>
            )}
            <button
              type="button"
              className={`status-pill ${midi.anyInputConnected ? 'is-connected' : ''}`}
              onClick={openSettings}
            >
              <span className="badge-dot" aria-hidden="true" />
              {headerMidiLabel}
            </button>
            <button type="button" className="btn btn-sm" onClick={openSettings}>
              {isSimpleMode ? 'Settings' : 'Settings & Hardware'}
            </button>
          </div>
        </header>
      )}

      <main id="main-content" className="app-main">
        {routineTimer.state && !focusMode && (
          <RoutineBanner
            state={routineTimer.state}
            activeTab={activeTab}
            onJumpToTab={switchTab}
            onTogglePause={routineTimer.togglePause}
            onSkipBlock={routineTimer.skipBlock}
            onEndRoutine={routineTimer.endRoutine}
          />
        )}
        {sharedBanner && (
          <div className="feedback-banner is-success" style={{ justifyContent: 'space-between' }}>
            <span>
              <span aria-hidden="true">↗ </span>
              {sharedBanner}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSharedBanner(null)}
            >
              Dismiss
            </button>
          </div>
        )}
        {/* Accessible Mode Tablist */}
        {!focusMode && !bigPianoMode && (
          <div
            className={`mode-tablist ${isSimpleMode ? 'is-simple-tabs' : ''}`}
            role="tablist"
            aria-label="Learning studios"
          >
            {visibleTabs.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  className="mode-tab"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={(e) => {
                    switchTab(tab.id);
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Active Workspace Panel */}
        {!focusMode && !bigPianoMode && (
          <div
            id={`panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeTab}`}
            className="workspace-panel"
          >
          {activeTab === 'start' && (
            <BeginnerHome
              practiceNotes={practiceNotes}
              anyMidiConnected={midi.anyInputConnected}
              practiceGoal={dailyPracticeGoal}
              onCycleDailyGoal={() => {
                const next = cycleDailyGoalMinutes(progress.dailyGoalMinutes);
                updatePreference('dailyGoalMinutes', next);
                announce(`Daily practice goal set to ${next} minutes`);
              }}
              onConsumeRolledNotes={consumeRolledNotes}
              onHighlightTarget={setBeginnerGuide}
              onPlaybackNotesChange={setPlaybackNotes}
              onGoToSongs={() => switchTab('songs')}
              onGoToEasyChords={() => switchTab('chords')}
              onGoToLessons={() => switchTab('lessons')}
              onOpenConnectMidi={openSettings}
              onAnnounce={announce}
            />
          )}

          {activeTab === 'chords' && (
            <ChordExplorer
              rootPc={chordRootPc}
              qualityId={chordQualityId}
              inversion={chordInversion}
              voicingStyle={chordVoicingStyle}
              voicing={chordVoicing}
              activeNotes={activeNotes}
              isInDeck={progress.srsDeck.some((c) => c.id === `${chordRootPc}-${chordQualityId}`)}
              simpleMode={isSimpleMode}
              onSwitchToFullStudio={() => handleSetUiMode('studio')}
              onSafeJamGuide={setSafeJamGuide}
              customEasyLoop={progress.customEasyLoop}
              onChangeCustomEasyLoop={(chords) => updatePreference('customEasyLoop', chords)}
              onAddToDeck={addCardToDeck}
              onSelectRoot={setChordRootPc}
              onSelectQuality={handleSelectChordQuality}
              onSelectInversion={setChordInversion}
              onSelectVoicingStyle={setChordVoicingStyle}
              onPlayChord={(midis) => pianoEngine.playChord(midis, 1150, 24, setPlaybackNotes)}
              onArpeggiate={(midis) => pianoEngine.playArpeggio(midis, 190, 520, setPlaybackNotes)}
              onAnnounce={announce}
            />
          )}

          {activeTab !== 'chords' && activeTab !== 'start' && (
            <Suspense fallback={<div className="muted" style={{ padding: '1rem' }}>Loading studio…</div>}>
              {activeTab === 'progressions' && (
                <ProgressionStudio
                  activeNotes={activeNotes}
                  practiceNotes={practiceNotes}
                  onConsumeRolledNotes={consumeRolledNotes}
                  lastNoteEvent={lastNoteEvent}
                  initialKeyRootPc={progressionKeyPc}
                  incomingLeadSheet={incomingLeadSheet}
                  incomingLooperSeq={incomingLooperSeq}
                  customProgressions={progress.customProgressions}
              metronomeEnabled={progress.metronomeEnabled}
              onToggleMetronome={() =>
                updatePreference('metronomeEnabled', !progress.metronomeEnabled)
              }
              onSaveCustomProgression={saveCustomProgression}
              onDeleteCustomProgression={deleteCustomProgression}
              onPracticeLoopAsSong={(song) => {
                addImportedSong(song);
                setSongSession((prev) => ({
                  ...prev,
                  songId: song.id,
                  loopEnabled: false,
                  loopStartBar: 1,
                  loopEndBar: Math.min(4, getSongTotalBars(song)),
                  loopPassCount: 0,
                  isPlaying: false,
                  finished: false,
                  currentBeat: 0,
                  matchedCount: 0,
                }));
                setSongRestartToken((t) => t + 1);
                setActiveTab('songs');
              }}
              onHighlightStep={handleHighlightProgStep}
              onHighlightImprov={setActiveImprovGuide}
              onPlaybackNotesChange={setPlaybackNotes}
              onAnnounce={announce}
            />
          )}

          {activeTab === 'circle' && (
            <CircleOfFifths
              onHighlightScale={handleHighlightCircleScale}
              onPlaybackNotesChange={setPlaybackNotes}
              onOpenInChords={(r, q) => {
                setChordRootPc(r);
                setChordQualityId(q);
                setChordInversion(0);
                setActiveTab('chords');
              }}
              onOpenInProgressions={(keyPc) => {
                setProgressionKeyPc(keyPc);
                setActiveTab('progressions');
              }}
              onAnnounce={announce}
            />
          )}

          {activeTab === 'songs' && (
            <FallingNotesControls
              session={songSession}
              importedSongs={progress.importedSongs}
              favoriteSongIds={progress.favoriteSongIds}
              onToggleFavoriteSong={toggleFavoriteSong}
              songMastery={progress.songMastery}
              smartFitEnabled={smartFitEnabled}
              smartFitFoldedCount={smartFitFoldedCount}
              layoutMode={layoutMode}
              onToggleSmartFit={() => setSmartFitEnabled((v) => !v)}
              onImportMidiSong={addImportedSong}
              onDeleteImportedSong={(id) => {
                deleteImportedSong(id);
                if (songSession.songId === id) {
                  setSongSession((prev) => ({
                    ...prev,
                    songId: SONGS[0].id,
                    isPlaying: false,
                    finished: false,
                  }));
                  setSongRestartToken((t) => t + 1);
                }
              }}
              onSelectSong={(id) => {
                pianoEngine.releaseAll();
                const target = allSongs.find((s) => s.id === id) ?? SONGS[0];
                setSongSession((prev) => ({
                  ...prev,
                  songId: id,
                  transposeSemitones: 0,
                  loopStartBar: 1,
                  loopEndBar: Math.min(4, getSongTotalBars(target)),
                  loopPassCount: 0,
                  isPlaying: false,
                  finished: false,
                  currentBeat: 0,
                  matchedCount: 0,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onModeChange={(mode: SongPracticeMode) => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  mode,
                  isPlaying: false,
                  finished: false,
                  currentBeat: 0,
                  matchedCount: 0,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onVisualModeChange={(visualMode: SongVisualMode) =>
                setSongSession((prev) => ({ ...prev, visualMode }))
              }
              onHandFilterChange={(handFilter: HandFilter) => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  handFilter,
                  isPlaying: false,
                  finished: false,
                  currentBeat: 0,
                  matchedCount: 0,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onArrangementChange={(arrangement: SongArrangementMode) => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  arrangement,
                  isPlaying: false,
                  finished: false,
                  currentBeat: 0,
                  matchedCount: 0,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onTempoScaleChange={(tempoScale) =>
                setSongSession((prev) => ({ ...prev, tempoScale }))
              }
              onTransposeChange={(transposeSemitones) => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  transposeSemitones,
                  isPlaying: false,
                  finished: false,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onToggleHarmony={() =>
                setSongSession((prev) => ({ ...prev, showHarmony: !prev.showHarmony }))
              }
              onOpenChordsInLeadSheet={(text, bpm, beatsPerBar) => {
                handleStopSound();
                leadSheetSeqRef.current += 1;
                setIncomingLeadSheet({
                  text,
                  bpm,
                  beatsPerBar,
                  seq: leadSheetSeqRef.current,
                });
                setActiveTab('progressions');
              }}
              onToggleLoop={() => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  loopEnabled: !prev.loopEnabled,
                  loopPassCount: 0,
                  finished: false,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onLoopBarsChange={(startBar, endBar) => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  loopStartBar: startBar,
                  loopEndBar: endBar,
                  loopPassCount: 0,
                  finished: false,
                }));
                setSongRestartToken((t) => t + 1);
              }}
              onLoopTrickyBars={(startBar, endBar) => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({
                  ...prev,
                  mode: 'wait',
                  loopEnabled: true,
                  loopStartBar: startBar,
                  loopEndBar: endBar,
                  loopPassCount: 0,
                  isPlaying: false,
                  finished: false,
                }));
                setSongRestartToken((t) => t + 1);
                announce(`Looping tricky bars ${startBar}–${endBar}`);
              }}
              onToggleAutoSpeedUp={() =>
                setSongSession((prev) => ({ ...prev, autoSpeedUp: !prev.autoSpeedUp }))
              }
              onTogglePlay={() => {
                if (songSession.finished) {
                  setSongRestartToken((t) => t + 1);
                  setSongSession((prev) => ({ ...prev, finished: false, isPlaying: true }));
                } else {
                  setSongSession((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
                }
              }}
              onRestart={() => {
                pianoEngine.releaseAll();
                setSongSession((prev) => ({ ...prev, isPlaying: false, finished: false }));
                setSongRestartToken((t) => t + 1);
              }}
              onToggleFocusMode={() => setFocusMode((v) => !v)}
              takeReview={takeReview}
              isReplayingTake={isReplayingTake}
              onReplayTake={handleReplayTake}
              onStopReplayTake={stopTakeReplay}
              onDismissTakeReview={() => {
                stopTakeReplay();
                setTakeReview(null);
              }}
              onRecordNewRiff={() => {
                handleStopSound();
                setIncomingLooperSeq((n) => n + 1);
                setActiveTab('progressions');
              }}
              simpleMode={isSimpleMode}
              onSwitchToFullStudio={() => handleSetUiMode('studio')}
            />
          )}

          {activeTab === 'lessons' && (
            <LessonsAndScales
              activeNotes={activeNotes}
              lastPressedMidi={lastPressedMidi}
              lastNoteEvent={lastNoteEvent}
              completedLessonIds={progress.completedLessonIds}
              srsDeck={progress.srsDeck}
              autoAdvance={progress.autoAdvance}
              hardwareNextSeq={hardwareNextSeq}
              onMarkLessonComplete={markLessonComplete}
              onSubViewChange={setLearnSubView}
              onHighlightLessonStep={handleHighlightLessonStep}
              onHighlightScale={handleHighlightScale}
              onHighlightIndependence={setActiveIndepGuide}
              onPlaybackNotesChange={setPlaybackNotes}
              onJumpToChord={(r, q) => {
                setChordRootPc(r);
                setChordQualityId(q);
                setChordInversion(0);
              }}
              onJumpToFlashcards={() => {
                handleStopSound();
                setActiveTab('quiz');
              }}
              onInspectWeakChord={(r, q) => {
                handleStopSound();
                setChordRootPc(r);
                setChordQualityId(q);
                setChordInversion(0);
                setChordVoicingStyle('shell');
                setActiveTab('chords');
              }}
              trickySongPrompt={trickySongPrompt}
              onJumpToTrickySong={(songId, startBar, endBar) => {
                handleStopSound();
                setSongSession((prev) => ({
                  ...prev,
                  songId,
                  mode: 'wait',
                  loopEnabled: true,
                  loopStartBar: startBar,
                  loopEndBar: endBar,
                  loopPassCount: 0,
                  isPlaying: false,
                  finished: false,
                }));
                setSongRestartToken((t) => t + 1);
                setActiveTab('songs');
              }}
              onAnnounce={announce}
              simpleMode={isSimpleMode}
              onSwitchToFullStudio={() => handleSetUiMode('studio')}
              findKeyBestScore={progress.findKeyBestScore}
              onNewFindKeyBestScore={(score) => updatePreference('findKeyBestScore', score)}
            />
          )}

          {activeTab === 'quiz' && (
            <PracticeQuiz
              activeNotes={activeNotes}
              practiceNotes={practiceNotes}
              onConsumeRolledNotes={consumeRolledNotes}
              lastPressedMidi={lastPressedMidi}
              autoAdvance={progress.autoAdvance}
              hardwareNextSeq={hardwareNextSeq}
              stats={progress.quizStats}
              srsDeck={progress.srsDeck}
              dailyLog={progress.dailyLog}
              onReviewCard={reviewCard}
              onRecordResult={recordQuizResult}
              onHighlightQuizNotes={handleHighlightQuizNotes}
              onPlaybackNotesChange={setPlaybackNotes}
              onAnnounce={announce}
            />
          )}

          {activeTab === 'fm1' && (
            <Fm1PatchStudio
              midiSupported={midi.supported}
              sysexGranted={midi.sysexGranted}
              outputs={midi.outputs}
              selectedOutputId={midi.selectedOutputId}
              onEnableSysex={midi.connectWithSysex}
              onSelectOutput={midi.selectOutput}
              onSendSysex={midi.sendSysex}
              onSendProgramChange={midi.sendProgramChange}
              onPlaybackNotesChange={setPlaybackNotes}
              activeDx7VoiceName={progress.preset === 'dx7' ? activeDx7VoiceName : undefined}
              onUseVoiceOnKeyboard={handleUseDx7VoiceOnKeyboard}
              onAnnounce={announce}
            />
          )}
            </Suspense>
          )}
          </div>
        )}

        {/* Instrument Console + Piano Keyboard */}
        <div className="instrument-stage">
          <LiveHud
            activeNotes={activeNotes}
            lastVelocity={lastVelocity}
            targetNotes={targetStaffNotes}
            rootPc={targetRootPc}
            startMidi={startMidi}
            layoutMode={layoutMode}
            sustainDown={sustainDown}
            labelMode={progress.labelMode}
            showFingering={progress.showFingering}
            preset={progress.preset}
            activeDx7VoiceName={activeDx7VoiceName}
            synthEnabled={progress.synthEnabled}
            volume={progress.volume}
            muted={muted}
            typingEnabled={progress.typingEnabled}
            visualizerEnabled={progress.visualizerEnabled}
            chordPadsEnabled={progress.chordPadsEnabled}
            fxSettings={fxSettings}
            groovePreset={groovePreset}
            grooveBpm={grooveBpm}
            groovePlaying={groovePlaying}
            midiStatus={midi.status}
            bleStatus={midi.bleStatus}
            bleDeviceName={midi.bleDeviceName}
            anyInputConnected={midi.anyInputConnected}
            onShiftOctave={shiftOctave}
            onToggleLayout={() =>
              updatePreference('keyboardLayout', layoutMode === '37-keys' ? '27-fm1' : '37-keys')
            }
            onToggleSynth={() => updatePreference('synthEnabled', !progress.synthEnabled)}
            onToggleSustain={() => handleSustainChange(!sustainDown)}
            onLabelModeChange={(m: LabelMode) => updatePreference('labelMode', m)}
            onToggleFingering={() => updatePreference('showFingering', !progress.showFingering)}
            onPresetChange={(p: PianoPreset) => {
              pianoEngine.setPreset(p);
              updatePreference('preset', p);
              if (p === 'sampled') {
                pianoEngine.preloadSampled();
              }
              if (progress.synthEnabled && !muted) {
                pianoEngine.playChord([60, 64, 67], 680, 38);
              }
            }}
            onVolumeChange={(v) => {
              setMuted(v === 0);
              updatePreference('volume', v);
            }}
            onToggleMute={() => setMuted((m) => !m)}
            onStopSound={handleStopSound}
            onToggleTyping={() => updatePreference('typingEnabled', !progress.typingEnabled)}
            onToggleVisualizer={() =>
              updatePreference('visualizerEnabled', !progress.visualizerEnabled)
            }
            onToggleChordPads={() =>
              updatePreference('chordPadsEnabled', !progress.chordPadsEnabled)
            }
            onFxSettingsChange={(next) => setFxSettings(next)}
            onGroovePresetChange={handleGroovePresetChange}
            onGrooveBpmChange={handleGrooveBpmChange}
            onToggleGroovePlay={handleToggleGroovePlay}
            onOpenMidi={openSettings}
            simpleMode={isSimpleMode}
            bigPianoMode={bigPianoMode}
            onToggleBigPiano={() => setBigPianoMode((v) => !v)}
            onSaveCapturedLoop={(chords) => {
              updatePreference('customEasyLoop', chords.slice(0, 4));
              setBigPianoMode(false);
              setActiveTab('chords');
              setSharedBanner(
                `Saved your jam (${chords.map((c) => c.label).join(' → ')}) to ★ My Custom Loop!`,
              );
              announce('Saved captured jam chords to My Custom Loop');
            }}
          />

          <PianoKeyboard
            startMidi={startMidi}
            layoutMode={layoutMode}
            activeNotes={activeNotes}
            highlightedNotes={highlightedNotes}
            labelMode={progress.labelMode}
            showFingering={progress.showFingering}
            typingBaseMidi={typingBaseMidi}
            typingEnabled={progress.typingEnabled}
            simpleMode={isSimpleMode}
            showShortcutHints={!isSimpleMode || usedTypingKeys}
            visualizerSlot={
              <>
                {(!isSimpleMode || groovePlaying) && (
                  <VaporwaveVisualizer
                    activeNotes={activeNotes}
                    grooveActive={groovePlaying}
                    visible={progress.visualizerEnabled}
                    onToggleVisible={() =>
                      updatePreference('visualizerEnabled', !progress.visualizerEnabled)
                    }
                  />
                )}
                <ChordPadStrip
                  visible={progress.chordPadsEnabled}
                  onTriggerPadOn={(midis) => {
                    for (const m of midis) handleNoteOn(m, 'pointer', 0.76);
                  }}
                  onTriggerPadOff={(midis) => {
                    for (const m of midis) handleNoteOff(m, 'pointer');
                  }}
                />
              </>
            }
            topSlot={
              activeTab === 'songs' ? (
                <Suspense fallback={<div className="falling-notes-wrap" />}>
                  <FallingNotesRoll
                    song={activeArrangedSong}
                    mode={songSession.mode}
                    visualMode={songSession.visualMode}
                    handFilter={songSession.handFilter}
                    smartFitEnabled={smartFitEnabled}
                    showHarmony={songSession.showHarmony}
                    tempoScale={songSession.tempoScale}
                    loopEnabled={songSession.loopEnabled}
                    loopStartBeat={loopBounds.startBeat}
                    loopEndBeat={loopBounds.endBeat}
                    isPlaying={songSession.isPlaying}
                    restartToken={songRestartToken}
                    startMidi={startMidi}
                    layoutMode={layoutMode}
                    activeNotes={activeNotes}
                    practiceNotes={practiceNotes}
                    lastPressedMidi={lastPressedMidi}
                    lastNoteEvent={lastNoteEvent}
                    onSmartFitInfo={setSmartFitFoldedCount}
                    onLoopPassComplete={handleLoopPassComplete}
                    onConsumeRolledNotes={consumeRolledNotes}
                    onSongMasteryRecorded={recordSongMastery}
                    onTakeReviewReady={setTakeReview}
                    onProgressUpdate={handleSongProgress}
                    onPlaybackNotesChange={setPlaybackNotes}
                    onFinished={handleSongFinished}
                    onAnnounce={announce}
                  />
                </Suspense>
              ) : undefined
            }
            onNoteOn={(m, s) => handleNoteOn(m, s, 0.8)}
            onNoteOff={(m, s) => handleNoteOff(m, s)}
          />
        </div>
      </main>

      {!focusMode && (
        <footer className="app-footer">
          {isSimpleMode ? (
            <span>Click or tap any key, or plug in your M-VAVE FM-1 keyboard</span>
          ) : (
            <div className="footer-shortcuts">
              <span>
                Play keys: <kbd>A</kbd>–<kbd>&apos;</kbd> white · <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd>{' '}
                <kbd>Y</kbd> <kbd>U</kbd> black
              </span>
              <span>
                Octave: <kbd>Z</kbd>/<kbd>X</kbd>
              </span>
              <span>
                Sustain: <kbd>Space</kbd>
              </span>
            </div>
          )}
          <span>Works offline · USB &amp; Bluetooth BLE-MIDI ready</span>
        </footer>
      )}

      <SettingsDialog
        dialogRef={settingsDialogRef}
        simpleMode={isSimpleMode}
        anyMidiConnected={midi.anyInputConnected}
        activeNotes={activeNotes}
        onSwitchToFullStudio={() => handleSetUiMode('studio')}
        themePreference={themePreference}
        systemScheme={systemScheme}
        themeStyle={themeStyle}
        accentPalette={accentPalette}
        onThemeChange={setThemePreference}
        onThemeStyleChange={setThemeStyle}
        onAccentPaletteChange={setAccentPalette}
        onApplyQuickProfile={handleApplyQuickProfile}
        keyboardLayout={layoutMode}
        onKeyboardLayoutChange={(mode) => updatePreference('keyboardLayout', mode)}
        autoOctaveFollow={progress.autoOctaveFollow}
        onAutoOctaveFollowChange={(val) => updatePreference('autoOctaveFollow', val)}
        rolledChordGrace={progress.rolledChordGrace}
        onRolledChordGraceChange={(val) => updatePreference('rolledChordGrace', val)}
        autoAdvance={progress.autoAdvance}
        onAutoAdvanceChange={(val) => updatePreference('autoAdvance', val)}
        midiShortcutsEnabled={progress.midiShortcutsEnabled}
        onMidiShortcutsEnabledChange={(val) => updatePreference('midiShortcutsEnabled', val)}
        midiCcFxEnabled={progress.midiCcFxEnabled}
        onMidiCcFxEnabledChange={(val) => updatePreference('midiCcFxEnabled', val)}
        lastMidiCc={lastMidiCc}
        synthEnabled={progress.synthEnabled}
        onSynthEnabledChange={(val) => updatePreference('synthEnabled', val)}
        midiSupported={midi.supported}
        midiStatus={midi.status}
        midiInputs={midi.inputs}
        midiOutputs={midi.outputs}
        selectedMidiInputId={midi.selectedInputId}
        selectedMidiOutputId={midi.selectedOutputId}
        onConnectMidi={() => void midi.connect()}
        onSelectMidiInput={midi.selectInput}
        onSelectMidiOutput={midi.selectOutput}
        bleSupported={midi.bleSupported}
        bleStatus={midi.bleStatus}
        bleDeviceName={midi.bleDeviceName}
        bleError={midi.bleError}
        onConnectBle={() => void midi.connectBle()}
        onDisconnectBle={midi.disconnectBle}
        midiOutTarget={midi.midiOutTarget}
        onMidiOutTargetChange={midi.setMidiOutTarget}
        completedCount={progress.completedLessonIds.length}
        quizAnswered={progress.quizStats.answered}
        achievements={achievements}
        onResetProgress={resetProgress}
        onExportBackup={handleExportBackup}
        onRestoreBackup={handleRestoreBackup}
      />

      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
