import { buildChordVoicing, type ChordQualityId, type PitchClass, normalizePc } from './theory';

export interface SrsCard {
  id: string;
  rootPc: PitchClass;
  qualityId: ChordQualityId;
  symbol: string;
  fullName: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number | null;
}

export type SrsRating = 'again' | 'good' | 'easy';

export interface DailyPracticeEntry {
  reviews: number;
  quizCorrect: number;
  lessonsCompleted: number;
}

export type DailyPracticeLog = Record<string, DailyPracticeEntry>;

const DAY_MS = 86_400_000;

const DEFAULT_CHORD_SPECS: readonly [PitchClass, ChordQualityId][] = [
  [0, 'major'], [5, 'major'], [7, 'major'], [2, 'major'], [9, 'major'], [4, 'major'],
  [9, 'minor'], [2, 'minor'], [4, 'minor'], [0, 'minor'], [7, 'minor'], [5, 'minor'],
  [10, 'major'], [3, 'major'], [8, 'major'], [11, 'major'], [11, 'minor'], [6, 'minor'],
  [0, 'maj7'], [7, 'dom7'], [2, 'min7'], [9, 'min7'], [5, 'maj7'], [4, 'dom7'],
];

export function createCustomSrsCard(
  rootPcInput: number,
  qualityId: ChordQualityId,
  nowMs = Date.now(),
): SrsCard {
  const rootPc = normalizePc(rootPcInput);
  const v = buildChordVoicing(rootPc, qualityId, { baseOctave: 4 });
  return {
    id: `${rootPc}-${qualityId}`,
    rootPc,
    qualityId,
    symbol: v.symbol,
    fullName: v.fullName,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    lapses: 0,
    dueAt: nowMs,
    lastReviewedAt: null,
  };
}

export function createDefaultSrsDeck(nowMs = Date.now()): SrsCard[] {
  return DEFAULT_CHORD_SPECS.map(([pc, q]) => createCustomSrsCard(pc, q, nowMs));
}

export function computeNextIntervalDays(card: SrsCard, rating: SrsRating): number {
  if (rating === 'again') return 0;
  if (rating === 'good') {
    if (card.repetitions === 0) return 1;
    if (card.repetitions === 1) return 3;
    return Math.max(1, Math.round(card.intervalDays * card.easeFactor));
  }
  // easy
  if (card.repetitions === 0) return 3;
  if (card.repetitions === 1) return 7;
  return Math.max(3, Math.round(card.intervalDays * card.easeFactor * 1.3));
}

export function previewNextIntervalLabel(card: SrsCard, rating: SrsRating): string {
  const days = computeNextIntervalDays(card, rating);
  if (days <= 0) return 'Now';
  if (days === 1) return '1d';
  return `${days}d`;
}

export function reviewSrsCard(card: SrsCard, rating: SrsRating, nowMs = Date.now()): SrsCard {
  const nextDays = computeNextIntervalDays(card, rating);

  if (rating === 'again') {
    return {
      ...card,
      intervalDays: 0,
      repetitions: 0,
      lapses: card.lapses + 1,
      easeFactor: Math.max(1.3, Number((card.easeFactor - 0.2).toFixed(2))),
      dueAt: nowMs,
      lastReviewedAt: nowMs,
    };
  }

  const easeDelta = rating === 'easy' ? 0.15 : 0;
  return {
    ...card,
    intervalDays: nextDays,
    repetitions: card.repetitions + 1,
    easeFactor: Number(Math.max(1.3, Math.min(3.2, card.easeFactor + easeDelta)).toFixed(2)),
    dueAt: nowMs + nextDays * DAY_MS,
    lastReviewedAt: nowMs,
  };
}

export function getDueCards(deck: readonly SrsCard[], nowMs = Date.now()): SrsCard[] {
  return deck
    .filter((c) => c.dueAt <= nowMs)
    .sort((a, b) => a.dueAt - b.dueAt || b.lapses - a.lapses || a.repetitions - b.repetitions);
}

export function toLocalIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function entryTotal(entry: DailyPracticeEntry | undefined): number {
  if (!entry) return 0;
  return entry.reviews + entry.quizCorrect + entry.lessonsCompleted;
}

export function computeDailyStreak(log: DailyPracticeLog, todayDate = new Date()): number {
  const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
  let streak = 0;

  // If user hasn't practiced today yet, allow streak to continue from yesterday
  if (entryTotal(log[toLocalIsoDate(d)]) === 0) {
    d.setDate(d.getDate() - 1);
  }

  while (entryTotal(log[toLocalIsoDate(d)]) > 0) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function getLast7DaysActivity(
  log: DailyPracticeLog,
  todayDate = new Date(),
): { date: string; dayLabel: string; totalActions: number }[] {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const out: { date: string; dayLabel: string; totalActions: number }[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - offset);
    const iso = toLocalIsoDate(d);
    out.push({
      date: iso,
      dayLabel: labels[d.getDay()],
      totalActions: entryTotal(log[iso]),
    });
  }
  return out;
}
