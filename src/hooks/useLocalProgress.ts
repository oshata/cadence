import { useCallback, useEffect, useState } from 'react';
import type { PianoPreset } from '../audio/pianoEngine';
import type { BeginnerSongLoopChord } from '../music/beginnerCoach';
import type { KeyboardLayoutMode } from '../music/keyboardLayout';
import type { ProgressionDef } from '../music/progressions';
import type { SongDef } from '../music/songs';
import {
  mergeSongMastery,
  type SongAttemptSummary,
  type SongMasteryRecord,
} from '../music/songMastery';
import {
  createCustomSrsCard,
  createDefaultSrsDeck,
  reviewSrsCard,
  toLocalIsoDate,
  type DailyPracticeLog,
  type SrsCard,
  type SrsRating,
} from '../music/srs';
import type { ChordQualityId } from '../music/theory';

export type LabelMode = 'notes' | 'keys' | 'intervals' | 'off';
export type UiMode = 'simple' | 'studio';

export interface QuizStats {
  answered: number;
  correct: number;
  bestStreak: number;
}

export interface PersistedState {
  uiMode: UiMode;
  completedLessonIds: string[];
  quizStats: QuizStats;
  preset: PianoPreset;
  labelMode: LabelMode;
  showFingering: boolean;
  typingEnabled: boolean;
  volume: number;
  keyboardLayout: KeyboardLayoutMode;
  autoOctaveFollow: boolean;
  rolledChordGrace: boolean;
  synthEnabled: boolean;
  metronomeEnabled: boolean;
  visualizerEnabled: boolean;
  chordPadsEnabled: boolean;
  autoAdvance: boolean;
  midiShortcutsEnabled: boolean;
  midiCcFxEnabled: boolean;
  customProgressions: ProgressionDef[];
  importedSongs: SongDef[];
  favoriteSongIds: string[];
  songMastery: Record<string, SongMasteryRecord>;
  srsDeck: SrsCard[];
  dailyLog: DailyPracticeLog;
  practiceSecondsByDate: Record<string, number>;
  dailyGoalMinutes: 5 | 10 | 15;
  findKeyBestScore: number;
  customEasyLoop: BeginnerSongLoopChord[];
}

const STORAGE_KEY = 'cadence:progress:v1';

function createDefaultState(): PersistedState {
  return {
    uiMode: 'simple',
    completedLessonIds: [],
    quizStats: { answered: 0, correct: 0, bestStreak: 0 },
    preset: 'grand',
    labelMode: 'notes',
    showFingering: true,
    typingEnabled: true,
    volume: 0.72,
    keyboardLayout: '37-keys',
    autoOctaveFollow: true,
    rolledChordGrace: true,
    synthEnabled: true,
    metronomeEnabled: false,
    visualizerEnabled: true,
    chordPadsEnabled: false,
    autoAdvance: true,
    midiShortcutsEnabled: true,
    midiCcFxEnabled: true,
    customProgressions: [],
    importedSongs: [],
    favoriteSongIds: [],
    songMastery: {},
    srsDeck: createDefaultSrsDeck(),
    dailyLog: {},
    practiceSecondsByDate: {},
    dailyGoalMinutes: 5,
    findKeyBestScore: 0,
    customEasyLoop: [],
  };
}

export function sanitizePersistedState(parsed: Partial<PersistedState>): PersistedState {
  const defaults = createDefaultState();
  try {
    return {
      uiMode: parsed.uiMode === 'studio' || parsed.uiMode === 'simple' ? parsed.uiMode : 'simple',
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter((id): id is string => typeof id === 'string')
        : [],
      quizStats: {
        answered: typeof parsed.quizStats?.answered === 'number' ? parsed.quizStats.answered : 0,
        correct: typeof parsed.quizStats?.correct === 'number' ? parsed.quizStats.correct : 0,
        bestStreak:
          typeof parsed.quizStats?.bestStreak === 'number' ? parsed.quizStats.bestStreak : 0,
      },
      preset:
        parsed.preset === 'electric' ||
        parsed.preset === 'felt' ||
        parsed.preset === 'grand' ||
        parsed.preset === 'sampled' ||
        parsed.preset === 'dx7'
          ? parsed.preset
          : 'grand',
      labelMode:
        parsed.labelMode === 'notes' ||
        parsed.labelMode === 'keys' ||
        parsed.labelMode === 'intervals' ||
        parsed.labelMode === 'off'
          ? parsed.labelMode
          : 'notes',
      showFingering: typeof parsed.showFingering === 'boolean' ? parsed.showFingering : true,
      typingEnabled: typeof parsed.typingEnabled === 'boolean' ? parsed.typingEnabled : true,
      volume:
        typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
          ? parsed.volume
          : 0.72,
      keyboardLayout:
        parsed.keyboardLayout === '27-fm1' || parsed.keyboardLayout === '37-keys'
          ? parsed.keyboardLayout
          : '37-keys',
      autoOctaveFollow:
        typeof parsed.autoOctaveFollow === 'boolean' ? parsed.autoOctaveFollow : true,
      rolledChordGrace:
        typeof parsed.rolledChordGrace === 'boolean' ? parsed.rolledChordGrace : true,
      synthEnabled: typeof parsed.synthEnabled === 'boolean' ? parsed.synthEnabled : true,
      metronomeEnabled:
        typeof parsed.metronomeEnabled === 'boolean' ? parsed.metronomeEnabled : false,
      visualizerEnabled:
        typeof parsed.visualizerEnabled === 'boolean' ? parsed.visualizerEnabled : true,
      chordPadsEnabled:
        typeof parsed.chordPadsEnabled === 'boolean' ? parsed.chordPadsEnabled : false,
      autoAdvance:
        typeof parsed.autoAdvance === 'boolean' ? parsed.autoAdvance : true,
      midiShortcutsEnabled:
        typeof parsed.midiShortcutsEnabled === 'boolean' ? parsed.midiShortcutsEnabled : true,
      midiCcFxEnabled:
        typeof parsed.midiCcFxEnabled === 'boolean' ? parsed.midiCcFxEnabled : true,
      customProgressions: Array.isArray(parsed.customProgressions)
        ? parsed.customProgressions.filter(
            (p): p is ProgressionDef =>
              Boolean(p) &&
              typeof p.id === 'string' &&
              typeof p.name === 'string' &&
              Array.isArray(p.steps) &&
              p.steps.length > 0,
          )
        : [],
      importedSongs: Array.isArray(parsed.importedSongs)
        ? parsed.importedSongs.filter(
            (s): s is SongDef =>
              Boolean(s) &&
              typeof s.id === 'string' &&
              typeof s.title === 'string' &&
              Array.isArray(s.notes) &&
              s.notes.length > 0,
          )
        : [],
      favoriteSongIds: Array.isArray(parsed.favoriteSongIds)
        ? parsed.favoriteSongIds.filter((id): id is string => typeof id === 'string')
        : [],
      songMastery:
        parsed.songMastery && typeof parsed.songMastery === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.songMastery).filter(
                ([k, v]) =>
                  typeof k === 'string' &&
                  Boolean(v) &&
                  typeof v === 'object' &&
                  typeof (v as SongMasteryRecord).songId === 'string' &&
                  typeof (v as SongMasteryRecord).completions === 'number',
              ),
            )
          : {},
      srsDeck:
        Array.isArray(parsed.srsDeck) && parsed.srsDeck.length > 0
          ? parsed.srsDeck.filter(
              (c): c is SrsCard =>
                Boolean(c) &&
                typeof c.id === 'string' &&
                typeof c.symbol === 'string' &&
                typeof c.dueAt === 'number',
            )
          : defaults.srsDeck,
      dailyLog:
        parsed.dailyLog && typeof parsed.dailyLog === 'object' ? parsed.dailyLog : {},
      practiceSecondsByDate:
        parsed.practiceSecondsByDate && typeof parsed.practiceSecondsByDate === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.practiceSecondsByDate).filter(
                ([k, v]) => typeof k === 'string' && typeof v === 'number' && v >= 0 && v <= 86400,
              ),
            )
          : {},
      dailyGoalMinutes:
        parsed.dailyGoalMinutes === 10 || parsed.dailyGoalMinutes === 15
          ? parsed.dailyGoalMinutes
          : 5,
      findKeyBestScore:
        typeof parsed.findKeyBestScore === 'number' && parsed.findKeyBestScore >= 0
          ? Math.min(999, Math.round(parsed.findKeyBestScore))
          : 0,
      customEasyLoop: Array.isArray(parsed.customEasyLoop)
        ? parsed.customEasyLoop
            .filter(
              (c): c is BeginnerSongLoopChord =>
                Boolean(c) &&
                typeof c.rootPc === 'number' &&
                typeof c.qualityId === 'string' &&
                typeof c.label === 'string' &&
                typeof c.mood === 'string',
            )
            .slice(0, 4)
        : [],
    };
  } catch {
    return defaults;
  }
}

function loadState(): PersistedState {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    return sanitizePersistedState(JSON.parse(raw) as Partial<PersistedState>);
  } catch {
    return defaults;
  }
}

function incrementDaily(
  log: DailyPracticeLog,
  field: 'reviews' | 'quizCorrect' | 'lessonsCompleted',
): DailyPracticeLog {
  const today = toLocalIsoDate();
  const prev = log[today] ?? { reviews: 0, quizCorrect: 0, lessonsCompleted: 0 };
  return {
    ...log,
    [today]: {
      ...prev,
      [field]: prev[field] + 1,
    },
  };
}

export function useLocalProgress() {
  const [state, setState] = useState<PersistedState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [state]);

  const markLessonComplete = useCallback((lessonId: string) => {
    setState((prev) => {
      if (prev.completedLessonIds.includes(lessonId)) return prev;
      return {
        ...prev,
        completedLessonIds: [...prev.completedLessonIds, lessonId],
        dailyLog: incrementDaily(prev.dailyLog, 'lessonsCompleted'),
      };
    });
  }, []);

  const recordQuizResult = useCallback((isCorrect: boolean, nextStreak: number) => {
    setState((prev) => ({
      ...prev,
      quizStats: {
        answered: prev.quizStats.answered + 1,
        correct: prev.quizStats.correct + (isCorrect ? 1 : 0),
        bestStreak: Math.max(prev.quizStats.bestStreak, nextStreak),
      },
      dailyLog: isCorrect ? incrementDaily(prev.dailyLog, 'quizCorrect') : prev.dailyLog,
    }));
  }, []);

  const updatePreference = useCallback(
    <
      K extends keyof Omit<
        PersistedState,
        | 'completedLessonIds'
        | 'quizStats'
        | 'srsDeck'
        | 'dailyLog'
        | 'importedSongs'
        | 'songMastery'
        | 'practiceSecondsByDate'
      >,
    >(
      key: K,
      value: PersistedState[K],
    ) => {
      setState((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const recordPracticeSeconds = useCallback((seconds: number) => {
    if (seconds <= 0) return;
    setState((prev) => {
      const today = toLocalIsoDate();
      const nextMap: Record<string, number> = {
        ...prev.practiceSecondsByDate,
        [today]: Math.min(86400, (prev.practiceSecondsByDate[today] ?? 0) + seconds),
      };
      const keys = Object.keys(nextMap).sort();
      if (keys.length > 21) {
        for (const oldKey of keys.slice(0, keys.length - 21)) {
          delete nextMap[oldKey];
        }
      }
      return { ...prev, practiceSecondsByDate: nextMap };
    });
  }, []);

  const saveCustomProgression = useCallback((prog: ProgressionDef) => {
    setState((prev) => {
      const idx = prev.customProgressions.findIndex((p) => p.id === prog.id);
      const nextList =
        idx >= 0
          ? prev.customProgressions.map((p, i) => (i === idx ? prog : p))
          : [...prev.customProgressions, prog];
      return { ...prev, customProgressions: nextList };
    });
  }, []);

  const deleteCustomProgression = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customProgressions: prev.customProgressions.filter((p) => p.id !== id),
    }));
  }, []);

  const addImportedSong = useCallback((song: SongDef) => {
    setState((prev) => ({
      ...prev,
      importedSongs: [song, ...prev.importedSongs].slice(0, 12),
    }));
  }, []);

  const deleteImportedSong = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      importedSongs: prev.importedSongs.filter((s) => s.id !== id),
      favoriteSongIds: prev.favoriteSongIds.filter((fid) => fid !== id),
    }));
  }, []);

  const toggleFavoriteSong = useCallback((songId: string) => {
    setState((prev) => {
      const exists = prev.favoriteSongIds.includes(songId);
      return {
        ...prev,
        favoriteSongIds: exists
          ? prev.favoriteSongIds.filter((id) => id !== songId)
          : [...prev.favoriteSongIds, songId],
      };
    });
  }, []);

  const recordSongMastery = useCallback((attempt: SongAttemptSummary) => {
    setState((prev) => ({
      ...prev,
      songMastery: {
        ...prev.songMastery,
        [attempt.songId]: mergeSongMastery(prev.songMastery[attempt.songId], attempt),
      },
      dailyLog: incrementDaily(prev.dailyLog, 'reviews'),
    }));
  }, []);

  const replaceAllState = useCallback((next: PersistedState) => {
    setState(next);
  }, []);

  const reviewCard = useCallback((cardId: string, rating: SrsRating) => {
    setState((prev) => ({
      ...prev,
      srsDeck: prev.srsDeck.map((c) => (c.id === cardId ? reviewSrsCard(c, rating) : c)),
      dailyLog: incrementDaily(prev.dailyLog, 'reviews'),
    }));
  }, []);

  const addCardToDeck = useCallback((rootPc: number, qualityId: ChordQualityId) => {
    setState((prev) => {
      const card = createCustomSrsCard(rootPc, qualityId);
      if (prev.srsDeck.some((c) => c.id === card.id)) return prev;
      return { ...prev, srsDeck: [...prev.srsDeck, card] };
    });
  }, []);

  const resetProgress = useCallback(() => {
    setState((prev) => ({
      ...prev,
      completedLessonIds: [],
      quizStats: { answered: 0, correct: 0, bestStreak: 0 },
      songMastery: {},
      srsDeck: createDefaultSrsDeck(),
      dailyLog: {},
      practiceSecondsByDate: {},
    }));
  }, []);

  return {
    state,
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
  };
}
