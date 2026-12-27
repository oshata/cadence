import type { PersistedState } from '../hooks/useLocalProgress';
import { LESSONS } from './lessons';
import { computeDailyStreak } from './srs';

export interface PracticeAchievement {
  id: string;
  icon: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

export function computePracticeAchievements(state: PersistedState): PracticeAchievement[] {
  const lessonsDone = state.completedLessonIds.length;
  const jrpgLessonIds = LESSONS.filter((l) => l.track === 'JRPG Piano Craft').map((l) => l.id);
  const jrpgDone = jrpgLessonIds.filter((id) => state.completedLessonIds.includes(id)).length;
  const masteryRecords = Object.values(state.songMastery);
  const threeStarSongs = masteryRecords.filter((r) => r.stars >= 3).length;
  const quizCorrect = state.quizStats.correct;
  const streak = computeDailyStreak(state.dailyLog);
  const libraryCount = state.favoriteSongIds.length + state.importedSongs.length;

  return [
    {
      id: 'first-lesson',
      icon: '🎹',
      title: 'First Steps',
      description: 'Complete your first Guided Lesson.',
      unlocked: lessonsDone >= 1,
      progressText: `${Math.min(1, lessonsDone)}/1`,
    },
    {
      id: 'jrpg-artisan',
      icon: '✦',
      title: 'JRPG Artisan',
      description: 'Complete all 4 JRPG Piano Craft lessons.',
      unlocked: jrpgLessonIds.length > 0 && jrpgDone >= jrpgLessonIds.length,
      progressText: `${jrpgDone}/${jrpgLessonIds.length}`,
    },
    {
      id: 'three-star',
      icon: '★',
      title: 'Three-Star Virtuoso',
      description: 'Earn 3 stars on any song at full speed.',
      unlocked: threeStarSongs >= 1,
      progressText: `${threeStarSongs} song${threeStarSongs === 1 ? '' : 's'}`,
    },
    {
      id: 'sharp-ears',
      icon: '♪',
      title: 'Sharp Ears',
      description: 'Answer 10 practice or ear-training prompts accurately.',
      unlocked: quizCorrect >= 10,
      progressText: `${Math.min(10, quizCorrect)}/10`,
    },
    {
      id: 'daily-rhythm',
      icon: '🔥',
      title: 'Daily Rhythm',
      description: 'Practice 3 days in a row.',
      unlocked: streak >= 3,
      progressText: `${Math.min(3, streak)}/3 days`,
    },
    {
      id: 'collector',
      icon: '♫',
      title: 'Curator & Creator',
      description: 'Star favorites or import/record 3+ songs & riffs.',
      unlocked: libraryCount >= 3,
      progressText: `${Math.min(3, libraryCount)}/3`,
    },
  ];
}
