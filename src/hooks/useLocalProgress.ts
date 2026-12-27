import { useCallback, useEffect, useState } from 'react';
import type { PianoPreset } from '../audio/pianoEngine';
import type { KeyboardLayoutMode } from '../music/keyboardLayout';
import type { ProgressionDef } from '../music/progressions';

export type LabelMode = 'notes' | 'keys' | 'intervals' | 'off';

export interface QuizStats {
  answered: number;
  correct: number;
  bestStreak: number;
}

export interface PersistedState {
  completedLessonIds: string[];
  quizStats: QuizStats;
  preset: PianoPreset;
  labelMode: LabelMode;
  showFingering: boolean;
  typingEnabled: boolean;
  volume: number;
  keyboardLayout: KeyboardLayoutMode;
  autoOctaveFollow: boolean;
  synthEnabled: boolean;
  metronomeEnabled: boolean;
  customProgressions: ProgressionDef[];
}

const STORAGE_KEY = 'cadence:progress:v1';

const DEFAULT_STATE: PersistedState = {
  completedLessonIds: [],
  quizStats: { answered: 0, correct: 0, bestStreak: 0 },
  preset: 'grand',
  labelMode: 'notes',
  showFingering: true,
  typingEnabled: true,
  volume: 0.72,
  keyboardLayout: '37-keys',
  autoOctaveFollow: true,
  synthEnabled: true,
  metronomeEnabled: false,
  customProgressions: [],
};

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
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
        parsed.preset === 'electric' || parsed.preset === 'felt' || parsed.preset === 'grand'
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
      synthEnabled: typeof parsed.synthEnabled === 'boolean' ? parsed.synthEnabled : true,
      metronomeEnabled:
        typeof parsed.metronomeEnabled === 'boolean' ? parsed.metronomeEnabled : false,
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
    };
  } catch {
    return DEFAULT_STATE;
  }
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
    }));
  }, []);

  const updatePreference = useCallback(
    <K extends keyof Omit<PersistedState, 'completedLessonIds' | 'quizStats'>>(
      key: K,
      value: PersistedState[K],
    ) => {
      setState((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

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

  const resetProgress = useCallback(() => {
    setState((prev) => ({
      ...prev,
      completedLessonIds: [],
      quizStats: { answered: 0, correct: 0, bestStreak: 0 },
    }));
  }, []);

  return {
    state,
    markLessonComplete,
    recordQuizResult,
    updatePreference,
    saveCustomProgression,
    deleteCustomProgression,
    resetProgress,
  };
}
