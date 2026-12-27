import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import type { QuizStats } from '../hooks/useLocalProgress';
import {
  evaluateDetectiveInput,
  generateEarDetectiveChallenge,
  type DetectiveMatchMode,
  type EarDetectiveChallenge,
} from '../music/earDetective';
import {
  evaluateEarAnswer,
  evaluateIntervalAnswer,
  evaluatePlayChordAnswer,
  evaluateProgressionAnswer,
  evaluateStaffAnswer,
  generateQuizQuestion,
  type QuizDifficulty,
  type QuizMode,
  type QuizQuestion,
} from '../music/quiz';
import {
  computeDailyStreak,
  getDueCards,
  getLast7DaysActivity,
  previewNextIntervalLabel,
  type DailyPracticeLog,
  type SrsCard,
  type SrsRating,
} from '../music/srs';
import {
  SIGHT_PHRASE_KEYS,
  SIGHT_TIERS,
  computeSightReadingStats,
  generateSightReadingPhrase,
  type SightClefMode,
  type SightPhrase,
  type SightPhraseKeyId,
  type SightTierId,
} from '../music/sightReading';
import {
  buildChordVoicing,
  formatMidiSimple,
  normalizePc,
  type ChordQualityId,
  type SpelledNote,
} from '../music/theory';
import { GrandStaff } from './GrandStaff';
import { PhraseStaff } from './PhraseStaff';

type PracticeTabMode = 'srs' | 'phrases' | 'ear-detective' | QuizMode;

interface PracticeQuizProps {
  activeNotes: ReadonlySet<number>;
  practiceNotes?: ReadonlySet<number>;
  onConsumeRolledNotes?: () => void;
  lastPressedMidi: { midi: number; seq: number } | null;
  autoAdvance?: boolean;
  hardwareNextSeq?: number;
  stats: QuizStats;
  srsDeck: readonly SrsCard[];
  dailyLog: DailyPracticeLog;
  onReviewCard: (cardId: string, rating: SrsRating) => void;
  onRecordResult: (isCorrect: boolean, nextStreak: number) => void;
  onHighlightQuizNotes: (midis: number[], rootPc?: number, wrongMidi?: number) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

export function PracticeQuiz({
  activeNotes,
  practiceNotes,
  onConsumeRolledNotes,
  lastPressedMidi,
  autoAdvance = true,
  hardwareNextSeq = 0,
  stats,
  srsDeck,
  dailyLog,
  onReviewCard,
  onRecordResult,
  onHighlightQuizNotes,
  onPlaybackNotesChange,
  onAnnounce,
}: PracticeQuizProps) {
  const [practiceMode, setPracticeMode] = useState<PracticeTabMode>('srs');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('beginner');
  const [question, setQuestion] = useState<QuizQuestion>(() =>
    generateQuizQuestion('play-chord', 'beginner'),
  );
  const [hintLevel, setHintLevel] = useState(0);
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<'pending' | 'correct' | 'wrong' | 'wrong-octave'>('pending');
  const [message, setMessage] = useState<string>('');
  const [selectedChoice, setSelectedChoice] = useState<string | number | null>(null);

  // SRS state
  const [practiceAhead, setPracticeAhead] = useState(false);
  const [srsRevealed, setSrsRevealed] = useState(false);
  const [srsHint, setSrsHint] = useState(0);
  const [srsMatched, setSrsMatched] = useState(false);

  // Sight-reading phrase trainer state
  const [phraseKeyId, setPhraseKeyId] = useState<SightPhraseKeyId>('C');
  const [phraseClef, setPhraseClef] = useState<SightClefMode>('treble');
  const [phraseTier, setPhraseTier] = useState<SightTierId>('intervals');
  const [phraseLength, setPhraseLength] = useState(6);
  const [phrase, setPhrase] = useState<SightPhrase>(() =>
    generateSightReadingPhrase('C', 'treble', 6, Math.random, 'intervals'),
  );
  const [phraseCursor, setPhraseCursor] = useState(0);
  const [phraseHint, setPhraseHint] = useState(false);
  const [phraseWrongMidi, setPhraseWrongMidi] = useState<number | null>(null);
  const [phraseReactions, setPhraseReactions] = useState<number[]>([]);
  const [phraseMistakes, setPhraseMistakes] = useState(0);
  const phrasePromptAtRef = useRef<number>(Date.now());
  const phraseDoneRef = useRef(false);

  // Ear Detective (play-it-by-ear) state
  const [detectiveChallenge, setDetectiveChallenge] = useState<EarDetectiveChallenge>(() =>
    generateEarDetectiveChallenge(),
  );
  const [detectiveCursor, setDetectiveCursor] = useState(0);
  const [detectiveMatchMode, setDetectiveMatchMode] = useState<DetectiveMatchMode>('roots');
  const [detectiveHint, setDetectiveHint] = useState(false);
  const [detectiveSolved, setDetectiveSolved] = useState(false);
  const detectiveLockRef = useRef(false);

  const lastHandledSeqRef = useRef(0);
  const lastHwNextRef = useRef(hardwareNextSeq);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const answeredRef = useRef(false);
  const progPlayTimerRef = useRef<number | null>(null);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const stopProgPreview = useCallback(() => {
    clearAutoAdvance();
    if (progPlayTimerRef.current !== null) {
      window.clearTimeout(progPlayTimerRef.current);
      progPlayTimerRef.current = null;
    }
    pianoEngine.releaseAll();
    onPlaybackNotesChange([]);
  }, [clearAutoAdvance, onPlaybackNotesChange]);

  useEffect(() => {
    return () => {
      stopProgPreview();
    };
  }, [stopProgPreview]);

  const dueCards = useMemo(() => getDueCards(srsDeck), [srsDeck]);
  const fallbackCards = useMemo(
    () => [...srsDeck].sort((a, b) => a.dueAt - b.dueAt || b.lapses - a.lapses),
    [srsDeck],
  );
  const currentCard: SrsCard | null =
    dueCards[0] ?? (practiceAhead ? fallbackCards[0] ?? null : null);
  const currentCardVoicing = useMemo(
    () =>
      currentCard
        ? buildChordVoicing(currentCard.rootPc, currentCard.qualityId, { baseOctave: 4 })
        : null,
    [currentCard],
  );

  const masteredCount = useMemo(
    () => srsDeck.filter((c) => c.intervalDays >= 3).length,
    [srsDeck],
  );
  const dayStreak = useMemo(() => computeDailyStreak(dailyLog), [dailyLog]);
  const weekActivity = useMemo(() => getLast7DaysActivity(dailyLog), [dailyLog]);
  const maxWeekVal = Math.max(4, ...weekActivity.map((d) => d.totalActions));

  const playProgressionQuestion = useCallback(
    (q: QuizQuestion) => {
      if (q.mode !== 'ear-progression') return;
      stopProgPreview();
      let idx = 0;
      const playNext = () => {
        const step = q.steps[idx];
        if (!step) {
          onPlaybackNotesChange([]);
          return;
        }
        pianoEngine.playChord([step.bassMidi, ...step.rhMidis], 920, 18, onPlaybackNotesChange);
        idx += 1;
        progPlayTimerRef.current = window.setTimeout(playNext, 1100);
      };
      playNext();
    },
    [onPlaybackNotesChange, stopProgPreview],
  );

  const playIntervalQuestion = useCallback(
    (q: QuizQuestion, harmonic: boolean) => {
      if (q.mode !== 'ear-interval') return;
      if (harmonic) {
        pianoEngine.playChord([q.rootMidi, q.secondMidi], 1100, 10, onPlaybackNotesChange);
      } else {
        pianoEngine.cancelScheduled();
        pianoEngine.playScale([q.rootMidi, q.secondMidi], false, 480, onPlaybackNotesChange);
      }
    },
    [onPlaybackNotesChange],
  );

  const playDetectiveProgression = useCallback(
    (challenge: EarDetectiveChallenge) => {
      stopProgPreview();
      let idx = 0;
      const playNext = () => {
        const step = challenge.steps[idx];
        if (!step) {
          onPlaybackNotesChange([]);
          return;
        }
        pianoEngine.playChord([step.bassMidi, ...step.rhMidis], 880, 18);
        idx += 1;
        progPlayTimerRef.current = window.setTimeout(playNext, 1050);
      };
      playNext();
    },
    [onPlaybackNotesChange, stopProgPreview],
  );

  const loadNewDetective = useCallback(
    (autoPlayAudio: boolean) => {
      stopProgPreview();
      const next = generateEarDetectiveChallenge(Math.random, detectiveChallenge.id);
      setDetectiveChallenge(next);
      setDetectiveCursor(0);
      setDetectiveHint(false);
      setDetectiveSolved(false);
      setStatus('pending');
      setMessage('');
      detectiveLockRef.current = false;
      onHighlightQuizNotes([]);
      if (autoPlayAudio) {
        playDetectiveProgression(next);
      }
    },
    [detectiveChallenge.id, onHighlightQuizNotes, playDetectiveProgression, stopProgPreview],
  );

  const loadNewQuestion = useCallback(
    (nextMode: QuizMode, nextDiff: QuizDifficulty, autoPlayAudio: boolean) => {
      stopProgPreview();
      const q = generateQuizQuestion(nextMode, nextDiff);
      setQuestion(q);
      setHintLevel(0);
      setStatus('pending');
      setMessage('');
      setSelectedChoice(null);
      answeredRef.current = false;
      onHighlightQuizNotes([]);

      if (autoPlayAudio) {
        if (q.mode === 'ear-chord') {
          pianoEngine.playChord(q.targetMidis, 1150, 26);
        } else if (q.mode === 'ear-interval') {
          pianoEngine.playScale([q.rootMidi, q.secondMidi], false, 480, onPlaybackNotesChange);
        } else if (q.mode === 'ear-progression') {
          playProgressionQuestion(q);
        }
      }
    },
    [onHighlightQuizNotes, onPlaybackNotesChange, playProgressionQuestion, stopProgPreview],
  );

  // Sync hint / answer reveal highlights onto piano keys
  useEffect(() => {
    if (practiceMode === 'srs') {
      if (!currentCardVoicing) {
        onHighlightQuizNotes([]);
      } else if (srsRevealed || srsMatched || srsHint >= 2) {
        onHighlightQuizNotes(
          currentCardVoicing.notes.map((n) => n.midi),
          currentCardVoicing.root.pitchClass,
        );
      } else if (srsHint === 1) {
        onHighlightQuizNotes(
          [currentCardVoicing.notes[0].midi],
          currentCardVoicing.root.pitchClass,
        );
      } else {
        onHighlightQuizNotes([]);
      }
      return;
    }

    if (practiceMode === 'phrases') {
      const target = phrase.notes[phraseCursor];
      if (target && phraseHint) {
        onHighlightQuizNotes([target.midi], target.pitchClass);
      } else {
        onHighlightQuizNotes([]);
      }
      return;
    }

    if (practiceMode === 'ear-detective') {
      const step = detectiveChallenge.steps[detectiveCursor];
      if (step && detectiveHint) {
        onHighlightQuizNotes(
          detectiveMatchMode === 'roots' ? [step.bassMidi] : step.rhMidis,
          step.rootPc,
        );
      } else {
        onHighlightQuizNotes([]);
      }
      return;
    }

    if (question.mode === 'play-chord') {
      if (status === 'correct' || hintLevel >= 2) {
        onHighlightQuizNotes(question.targetMidis, question.rootPc);
      } else if (hintLevel === 1) {
        onHighlightQuizNotes([question.targetMidis[0]], question.rootPc);
      } else {
        onHighlightQuizNotes([]);
      }
    } else if (question.mode === 'ear-chord') {
      if (status !== 'pending') onHighlightQuizNotes(question.targetMidis, question.rootPc);
      else onHighlightQuizNotes([]);
    } else if (question.mode === 'ear-interval') {
      if (status !== 'pending') {
        onHighlightQuizNotes([question.rootMidi, question.secondMidi], normalizePc(question.rootMidi));
      } else {
        onHighlightQuizNotes([]);
      }
    } else if (question.mode === 'read-staff') {
      if (status === 'correct' || hintLevel >= 1) {
        onHighlightQuizNotes([question.targetMidi], question.targetMidi % 12);
      } else {
        onHighlightQuizNotes([]);
      }
    } else {
      onHighlightQuizNotes([]);
    }
  }, [
    currentCardVoicing,
    detectiveChallenge,
    detectiveCursor,
    detectiveHint,
    detectiveMatchMode,
    hintLevel,
    onHighlightQuizNotes,
    phrase,
    phraseCursor,
    phraseHint,
    practiceMode,
    question,
    srsHint,
    srsMatched,
    srsRevealed,
    status,
  ]);

  const effectiveNotes = practiceNotes ?? activeNotes;

  // Evaluate SRS card live on piano press (uses FM-1 rolled-chord grace when enabled)
  useEffect(() => {
    if (practiceMode !== 'srs' || !currentCardVoicing || srsMatched || effectiveNotes.size === 0) {
      return;
    }
    const targetPcs = new Set(currentCardVoicing.notes.map((n) => n.pitchClass));
    const activePcs = new Set(Array.from(effectiveNotes).map((m) => normalizePc(m)));
    if (
      activePcs.size === targetPcs.size &&
      Array.from(targetPcs).every((pc) => activePcs.has(pc))
    ) {
      setSrsMatched(true);
      setSrsRevealed(true);
      onConsumeRolledNotes?.();
      onAnnounce(`Matched ${currentCardVoicing.fullName}. Rate your recall.`);
    }
  }, [currentCardVoicing, effectiveNotes, onAnnounce, onConsumeRolledNotes, practiceMode, srsMatched]);

  // Evaluate Ear Detective (play-it-by-ear) continuously
  useEffect(() => {
    if (practiceMode !== 'ear-detective' || detectiveSolved || effectiveNotes.size === 0) {
      if (activeNotes.size === 0) detectiveLockRef.current = false;
      return;
    }
    if (detectiveLockRef.current) return;
    const step = detectiveChallenge.steps[detectiveCursor];
    if (!step) return;
    if (evaluateDetectiveInput(step, effectiveNotes, detectiveMatchMode)) {
      detectiveLockRef.current = true;
      onConsumeRolledNotes?.();
      setDetectiveHint(false);
      const nextIdx = detectiveCursor + 1;
      if (nextIdx >= detectiveChallenge.steps.length) {
        setDetectiveCursor(nextIdx);
        setDetectiveSolved(true);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setStatus('correct');
        setMessage(
          `Solved "${detectiveChallenge.title}" (${detectiveChallenge.steps.map((s) => s.symbol).join(' – ')}) by ear!`,
        );
        onRecordResult(true, nextStreak);
        onAnnounce(`Solved ${detectiveChallenge.title} by ear!`);
      } else {
        setDetectiveCursor(nextIdx);
        setStatus('correct');
        setMessage(`✓ Bar ${detectiveCursor + 1} was ${step.symbol} (${step.roman})! Now find Bar ${nextIdx + 1}.`);
        onAnnounce(`Matched ${step.symbol}`);
      }
    }
  }, [
    activeNotes.size,
    detectiveChallenge,
    detectiveCursor,
    detectiveMatchMode,
    detectiveSolved,
    effectiveNotes,
    onAnnounce,
    onConsumeRolledNotes,
    onRecordResult,
    practiceMode,
    streak,
  ]);

  // Evaluate Play-the-Chord mode continuously (uses FM-1 rolled-chord grace when enabled)
  useEffect(() => {
    if (
      practiceMode !== 'play-chord' ||
      question.mode !== 'play-chord' ||
      answeredRef.current ||
      effectiveNotes.size === 0
    ) {
      return;
    }
    if (evaluatePlayChordAnswer(question, effectiveNotes)) {
      answeredRef.current = true;
      onConsumeRolledNotes?.();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('correct');
      setMessage(`Spot on! You played ${question.fullName} (${question.symbol}).`);
      onRecordResult(true, nextStreak);
      onAnnounce(`Correct! ${question.fullName}`);
      if (autoAdvance) {
        clearAutoAdvance();
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          loadNewQuestion('play-chord', difficulty, false);
        }, 950);
      }
    }
  }, [autoAdvance, clearAutoAdvance, difficulty, effectiveNotes, loadNewQuestion, onAnnounce, onConsumeRolledNotes, onRecordResult, practiceMode, question, streak]);

  // Evaluate Sight-Reading Phrase note-by-note
  useEffect(() => {
    if (practiceMode !== 'phrases' || phraseDoneRef.current || !lastPressedMidi) return;
    if (lastPressedMidi.seq === lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = lastPressedMidi.seq;

    const target = phrase.notes[phraseCursor];
    if (!target) return;
    if (lastPressedMidi.midi === target.midi) {
      const now = Date.now();
      const reactionMs = Math.max(80, Math.min(12000, now - phrasePromptAtRef.current));
      phrasePromptAtRef.current = now;
      setPhraseReactions((prev) => [...prev, reactionMs]);
      setPhraseWrongMidi(null);
      const nextCursor = phraseCursor + 1;
      setPhraseCursor(nextCursor);
      setStatus('correct');
      if (nextCursor >= phrase.notes.length) {
        phraseDoneRef.current = true;
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        onRecordResult(true, nextStreak);
        setMessage(
          autoAdvance
            ? `Phrase complete! Loading next ${phrase.keyDef.label} phrase…`
            : `Phrase complete! All ${phrase.notes.length} notes played in ${phrase.keyDef.label}.`,
        );
        onAnnounce('Sight-reading phrase complete!');
        if (autoAdvance) {
          clearAutoAdvance();
          autoAdvanceTimerRef.current = window.setTimeout(() => {
            setPhrase(generateSightReadingPhrase(phraseKeyId, phraseClef, phraseLength, Math.random, phraseTier));
            setPhraseCursor(0);
            setPhraseHint(false);
            setPhraseWrongMidi(null);
            phrasePromptAtRef.current = Date.now();
            setStatus('pending');
            setMessage('');
            phraseDoneRef.current = false;
          }, 950);
        }
      } else {
        setMessage(`✓ ${target.label}! Next note highlighted on the staff.`);
      }
    } else if (normalizePc(lastPressedMidi.midi) === target.pitchClass) {
      setPhraseMistakes((m) => m + 1);
      setPhraseWrongMidi(lastPressedMidi.midi);
      setStatus('wrong-octave');
      setMessage(
        `Right letter (${formatMidiSimple(lastPressedMidi.midi).name}), wrong octave — find ${target.label}.`,
      );
      onHighlightQuizNotes([], undefined, lastPressedMidi.midi);
    } else {
      setPhraseMistakes((m) => m + 1);
      setPhraseWrongMidi(lastPressedMidi.midi);
      setStatus('wrong');
      setMessage(`Pressed ${formatMidiSimple(lastPressedMidi.midi).label}. Try again or click Show Hint.`);
      onHighlightQuizNotes([], undefined, lastPressedMidi.midi);
    }
  }, [lastPressedMidi, onAnnounce, onHighlightQuizNotes, onRecordResult, phrase, phraseCursor, practiceMode, streak]);

  // Evaluate Read-Staff mode
  useEffect(() => {
    if (
      practiceMode !== 'read-staff' ||
      question.mode !== 'read-staff' ||
      answeredRef.current ||
      !lastPressedMidi
    ) {
      return;
    }
    if (lastPressedMidi.seq === lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = lastPressedMidi.seq;

    const result = evaluateStaffAnswer(question, lastPressedMidi.midi);
    if (result === 'exact') {
      answeredRef.current = true;
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('correct');
      setMessage(`Correct! That note is ${question.targetLabel}.`);
      onRecordResult(true, nextStreak);
      onAnnounce(`Correct! ${question.targetLabel}`);
      if (autoAdvance) {
        clearAutoAdvance();
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          loadNewQuestion('read-staff', difficulty, false);
        }, 950);
      }
    } else if (result === 'wrong-octave') {
      setStatus('wrong-octave');
      setMessage(
        `Right note letter, different octave! You pressed ${formatMidiSimple(lastPressedMidi.midi).label}. Try ${question.targetLabel}.`,
      );
      onHighlightQuizNotes([], undefined, lastPressedMidi.midi);
    } else {
      setStreak(0);
      setStatus('wrong');
      setMessage(
        `Not quite — you pressed ${formatMidiSimple(lastPressedMidi.midi).label}. Try again or show a hint.`,
      );
      onRecordResult(false, 0);
      onHighlightQuizNotes([], undefined, lastPressedMidi.midi);
    }
  }, [lastPressedMidi, onAnnounce, onHighlightQuizNotes, onRecordResult, practiceMode, question, streak]);

  const handleSrsRate = (rating: SrsRating) => {
    if (!currentCard) return;
    onReviewCard(currentCard.id, rating);
    setSrsMatched(false);
    setSrsRevealed(false);
    setSrsHint(0);
    onAnnounce(`Rated ${currentCard.symbol} as ${rating}`);
  };

  const handleEarChordChoice = (choice: ChordQualityId) => {
    if (question.mode !== 'ear-chord' || answeredRef.current) return;
    answeredRef.current = true;
    setSelectedChoice(choice);
    const correct = evaluateEarAnswer(question, choice);
    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('correct');
      setMessage(`Correct! That chord was ${question.fullName} (${question.symbol}).`);
      onRecordResult(true, nextStreak);
      onAnnounce(`Correct! ${question.fullName}`);
    } else {
      setStreak(0);
      setStatus('wrong');
      setMessage(`Good try — that chord was ${question.fullName} (${question.symbol}).`);
      onRecordResult(false, 0);
      onAnnounce(`Not quite. It was ${question.fullName}`);
    }
  };

  const handleIntervalChoice = (semitones: number) => {
    if (question.mode !== 'ear-interval' || answeredRef.current) return;
    answeredRef.current = true;
    setSelectedChoice(semitones);
    const correct = evaluateIntervalAnswer(question, semitones);
    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('correct');
      setMessage(
        `Correct! ${question.intervalName} (${question.direction === 'up' ? 'ascending' : 'descending'} — like "${question.mnemonic}").`,
      );
      onRecordResult(true, nextStreak);
      onAnnounce(`Correct! ${question.intervalName}`);
    } else {
      setStreak(0);
      setStatus('wrong');
      setMessage(
        `Good try — that was a ${question.intervalName} (think "${question.mnemonic}").`,
      );
      onRecordResult(false, 0);
      onAnnounce(`Not quite. It was a ${question.intervalName}`);
    }
  };

  const handleProgressionChoice = (progId: string) => {
    if (question.mode !== 'ear-progression' || answeredRef.current) return;
    answeredRef.current = true;
    setSelectedChoice(progId);
    const correct = evaluateProgressionAnswer(question, progId);
    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('correct');
      setMessage(
        `Correct! ${question.progressionName} (${question.romanLabel}) in ${question.keyName}: ${question.chordSymbols.join(' – ')}.`,
      );
      onRecordResult(true, nextStreak);
      onAnnounce(`Correct! ${question.progressionName}`);
    } else {
      setStreak(0);
      setStatus('wrong');
      setMessage(
        `Good try — that was ${question.progressionName} (${question.romanLabel}): ${question.chordSymbols.join(' – ')}.`,
      );
      onRecordResult(false, 0);
      onAnnounce(`It was ${question.progressionName}`);
    }
  };

  const regeneratePhrase = (
    nextKey = phraseKeyId,
    nextClef = phraseClef,
    nextLen = phraseLength,
    nextTier = phraseTier,
  ) => {
    clearAutoAdvance();
    setPhraseKeyId(nextKey);
    setPhraseClef(nextClef);
    setPhraseLength(nextLen);
    setPhraseTier(nextTier);
    setPhrase(generateSightReadingPhrase(nextKey, nextClef, nextLen, Math.random, nextTier));
    setPhraseCursor(0);
    setPhraseHint(false);
    setPhraseWrongMidi(null);
    phrasePromptAtRef.current = Date.now();
    setStatus('pending');
    setMessage('');
    phraseDoneRef.current = false;
  };

  // Hands-free MIDI shortcut (pedal double-tap / corner keys) advances to next prompt
  useEffect(() => {
    if (hardwareNextSeq === 0 || hardwareNextSeq === lastHwNextRef.current) return;
    lastHwNextRef.current = hardwareNextSeq;
    if (practiceMode === 'phrases') {
      regeneratePhrase();
    } else if (practiceMode === 'ear-detective') {
      loadNewDetective(true);
    } else if (practiceMode === 'srs') {
      if (currentCard && (srsRevealed || srsMatched)) {
        onReviewCard(currentCard.id, 'good');
        setSrsMatched(false);
        setSrsRevealed(false);
        setSrsHint(0);
      } else {
        setSrsRevealed(true);
      }
    } else {
      loadNewQuestion(practiceMode, difficulty, practiceMode.startsWith('ear-'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hardwareNextSeq]);

  const switchMode = (next: PracticeTabMode) => {
    setPracticeMode(next);
    if (next === 'srs') {
      stopProgPreview();
      setSrsHint(0);
      setSrsRevealed(false);
      setSrsMatched(false);
    } else if (next === 'phrases') {
      stopProgPreview();
      regeneratePhrase();
    } else if (next === 'ear-detective') {
      stopProgPreview();
      setDetectiveCursor(0);
      setDetectiveHint(false);
      setDetectiveSolved(false);
      setStatus('pending');
      setMessage('');
    } else {
      loadNewQuestion(next, difficulty, false);
    }
  };

  const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0;
  const staffTargetNotes: SpelledNote[] =
    question.mode === 'read-staff' ? [formatMidiSimple(question.targetMidi, 'sharp')] : [];

  return (
    <div className="section-stack">
      {/* Daily Practice Tracker Strip */}
      <div className="daily-tracker-bar" aria-label="Daily practice tracker">
        <div className="stats-row">
          <div className="stat-tile">
            <span className="field-label">Day Streak</span>
            <span className="stat-value">{dayStreak}</span>
          </div>
          <div className="stat-tile">
            <span className="field-label">Due Cards</span>
            <span className="stat-value">{dueCards.length}</span>
          </div>
          <div className="stat-tile">
            <span className="field-label">Mastered</span>
            <span className="stat-value">
              {masteredCount}/{srsDeck.length}
            </span>
          </div>
          <div className="stat-tile">
            <span className="field-label">Quiz Acc.</span>
            <span className="stat-value">{stats.answered > 0 ? `${accuracy}%` : '—'}</span>
          </div>
        </div>

        <ul className="week-chart" aria-label="Last 7 days practice activity">
          {weekActivity.map((day) => {
            const pct = Math.min(100, Math.round((day.totalActions / maxWeekVal) * 100));
            return (
              <li
                key={day.date}
                className="week-col"
                aria-label={`${day.dayLabel}: ${day.totalActions} actions`}
              >
                <div className="week-bar-track">
                  <div
                    className={`week-bar-fill ${day.totalActions > 0 ? 'has-activity' : ''}`}
                    style={{ blockSize: `${day.totalActions > 0 ? Math.max(18, pct) : 6}%` }}
                  />
                </div>
                <span className="week-day-label" aria-hidden="true">
                  {day.dayLabel.slice(0, 1)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Mode Switcher */}
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div className="sub-switcher" role="group" aria-label="Practice mode" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'srs'}
            onClick={() => switchMode('srs')}
          >
            Flashcards ({dueCards.length})
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'play-chord'}
            onClick={() => switchMode('play-chord')}
          >
            Play Chord
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'read-staff'}
            onClick={() => switchMode('read-staff')}
          >
            Sight-Read
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'phrases'}
            onClick={() => switchMode('phrases')}
          >
            Read Phrases
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'ear-chord'}
            onClick={() => switchMode('ear-chord')}
          >
            Ear: Chords
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'ear-interval'}
            onClick={() => switchMode('ear-interval')}
          >
            Ear: Intervals
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'ear-progression'}
            onClick={() => switchMode('ear-progression')}
          >
            Ear: Progressions
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={practiceMode === 'ear-detective'}
            onClick={() => switchMode('ear-detective')}
          >
            Ear: Detective
          </button>
        </div>

        {practiceMode !== 'srs' && practiceMode !== 'phrases' && practiceMode !== 'ear-detective' && (
          <label className="control-field" htmlFor="quiz-diff">
            <span>Level</span>
            <select
              id="quiz-diff"
              value={difficulty}
              onChange={(e) => {
                const nextDiff = e.target.value as QuizDifficulty;
                setDifficulty(nextDiff);
                loadNewQuestion(practiceMode, nextDiff, false);
              }}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        )}
      </div>

      {/* Main Drill Area */}
      <div className="quiz-prompt-card">
        {practiceMode === 'srs' && (
          <>
            {!currentCard || !currentCardVoicing ? (
              <>
                <span className="field-label">Spaced-Repetition Deck</span>
                <div className="quiz-target">All caught up!</div>
                <p className="muted">
                  You reviewed every due chord card. Come back tomorrow for scheduled reviews or
                  drill ahead now.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPracticeAhead(true)}
                >
                  Practice Ahead
                </button>
              </>
            ) : (
              <>
                <span className="field-label">
                  {dueCards.length > 0
                    ? `${dueCards.length} chord${dueCards.length === 1 ? '' : 's'} due · Play it on your piano or reveal`
                    : 'Practice Ahead Mode'}
                </span>
                <div className="quiz-target">{currentCard.fullName}</div>
                <p className="muted">
                  Symbol: <strong>{currentCard.symbol}</strong>
                  {srsRevealed || srsMatched
                    ? ` · Notes: ${currentCardVoicing.notes.map((n) => n.name).join(' – ')}`
                    : ''}
                </p>

                <div className="controls-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      pianoEngine.playChord(
                        currentCardVoicing.notes.map((n) => n.midi),
                        1050,
                        24,
                        onPlaybackNotesChange,
                      )
                    }
                  >
                    ▶ Hear Chord
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setSrsHint((h) => (h >= 2 ? 0 : h + 1))}
                  >
                    {srsHint === 0 ? 'Root Hint' : srsHint === 1 ? 'Show Notes' : 'Hide Hint'}
                  </button>
                  {!srsRevealed && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setSrsRevealed(true)}
                    >
                      Reveal &amp; Rate
                    </button>
                  )}
                </div>

                {srsMatched && (
                  <div className="feedback-banner is-success">
                    <span aria-hidden="true">✓</span>
                    <span>Matched {currentCard.symbol}! How easy was that to recall?</span>
                  </div>
                )}

                {srsRevealed && (
                  <div className="controls-row srs-rate-row" role="group" aria-label="Rate recall">
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleSrsRate('again')}
                    >
                      Again ({previewNextIntervalLabel(currentCard, 'again')})
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleSrsRate('good')}
                    >
                      Good ({previewNextIntervalLabel(currentCard, 'good')})
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleSrsRate('easy')}
                    >
                      Easy ({previewNextIntervalLabel(currentCard, 'easy')})
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {practiceMode === 'phrases' && (
          <>
            <span className="field-label">
              Sight-read the melody left to right on your keyboard ({Math.min(phraseCursor, phrase.notes.length)}/{phrase.notes.length})
            </span>

            <div className="controls-row">
              <label className="control-field" htmlFor="phrase-key-select">
                <span>Key</span>
                <select
                  id="phrase-key-select"
                  value={phraseKeyId}
                  onChange={(e) => regeneratePhrase(e.target.value as SightPhraseKeyId)}
                >
                  {SIGHT_PHRASE_KEYS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="control-field" htmlFor="phrase-tier-select">
                <span>Tier</span>
                <select
                  id="phrase-tier-select"
                  value={phraseTier}
                  onChange={(e) =>
                    regeneratePhrase(
                      phraseKeyId,
                      phraseClef,
                      phraseLength,
                      e.target.value as SightTierId,
                    )
                  }
                >
                  {SIGHT_TIERS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="control-field" htmlFor="phrase-clef-select">
                <span>Clef</span>
                <select
                  id="phrase-clef-select"
                  value={phraseClef}
                  onChange={(e) =>
                    regeneratePhrase(phraseKeyId, e.target.value as SightClefMode)
                  }
                >
                  <option value="treble">Treble</option>
                  <option value="bass">Bass</option>
                  <option value="grand">Grand Staff</option>
                </select>
              </label>

              <label className="control-field" htmlFor="phrase-len-select">
                <span>Length</span>
                <select
                  id="phrase-len-select"
                  value={phraseLength}
                  onChange={(e) => regeneratePhrase(phraseKeyId, phraseClef, Number(e.target.value))}
                >
                  <option value={4}>4 notes</option>
                  <option value={6}>6 notes</option>
                  <option value={8}>8 notes</option>
                </select>
              </label>
            </div>

            {(() => {
              const sightStats = computeSightReadingStats(phraseReactions, phraseMistakes);
              const tierDef = SIGHT_TIERS.find((t) => t.id === phraseTier);
              return (
                <div className="controls-row" style={{ justifyContent: 'space-between', inlineSize: '100%' }}>
                  <span className="muted" style={{ fontSize: '0.76rem' }}>
                    {tierDef?.description}
                  </span>
                  {sightStats.notesPlayed > 0 && (
                    <span className="note-pill is-chord">
                      {sightStats.accuracyPct}% acc ·{' '}
                      {sightStats.avgReactionMs !== null
                        ? `${(sightStats.avgReactionMs / 1000).toFixed(2)}s/note`
                        : '—'}
                    </span>
                  )}
                </div>
              );
            })()}

            <PhraseStaff
              phrase={phrase}
              cursorIndex={phraseCursor}
              wrongMidi={phraseWrongMidi}
            />

            <div className="controls-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  pianoEngine.playScale(
                    phrase.notes.map((n) => n.midi),
                    false,
                    360,
                    onPlaybackNotesChange,
                  )
                }
              >
                ▶ Hear Phrase
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setPhraseHint((v) => !v)}
              >
                {phraseHint ? 'Hide Key Hint' : 'Show Next Key'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => regeneratePhrase()}
              >
                New Phrase
              </button>
            </div>
          </>
        )}

        {practiceMode === 'ear-detective' && (
          <>
            <span className="field-label">
              Play-It-By-Ear Detective · {detectiveChallenge.genre} ({detectiveChallenge.keyName})
            </span>
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              Listen to the 4-chord progression, then find each{' '}
              <strong>{detectiveMatchMode === 'roots' ? 'root note' : 'full chord'}</strong> directly
              on your piano!
            </p>

            <div className="controls-row">
              <div className="sub-switcher" role="group" aria-label="Ear detective match mode">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={detectiveMatchMode === 'roots'}
                  onClick={() => setDetectiveMatchMode('roots')}
                >
                  Find Roots (Easy)
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={detectiveMatchMode === 'chords'}
                  onClick={() => setDetectiveMatchMode('chords')}
                >
                  Full Chords (Pro)
                </button>
              </div>
            </div>

            <div className="timeline-strip" style={{ inlineSize: '100%' }}>
              {detectiveChallenge.steps.map((st, idx) => {
                const isSolved = idx < detectiveCursor || detectiveSolved;
                const isActive = !detectiveSolved && idx === detectiveCursor;
                return (
                  <button
                    key={`det-${st.index}`}
                    type="button"
                    className={`timeline-step ${isActive ? 'is-active' : ''} ${isSolved ? 'is-done' : ''}`}
                    onClick={() =>
                      pianoEngine.playChord([st.bassMidi, ...st.rhMidis], 950, 20)
                    }
                  >
                    <span className="step-roman">
                      {isSolved ? `✓ ${st.roman}` : `Bar ${idx + 1}`}
                    </span>
                    <span className="step-symbol">{isSolved ? st.symbol : '?'}</span>
                    <span className="step-sub">
                      {isSolved ? 'Matched' : isActive ? 'Tap to hear' : 'Locked'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => playDetectiveProgression(detectiveChallenge)}
              >
                ▶ Hear 4-Bar Loop
              </button>
              {!detectiveSolved && detectiveChallenge.steps[detectiveCursor] && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const st = detectiveChallenge.steps[detectiveCursor];
                    pianoEngine.playChord([st.bassMidi, ...st.rhMidis], 950, 20);
                  }}
                >
                  ▶ Hear Bar {detectiveCursor + 1}
                </button>
              )}
              {!detectiveSolved && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setDetectiveHint((h) => !h)}
                >
                  {detectiveHint ? 'Hide Key Hint' : 'Show Key Hint'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => loadNewDetective(true)}
              >
                New Mystery Loop ▶
              </button>
            </div>
          </>
        )}

        {practiceMode === 'play-chord' && question.mode === 'play-chord' && (
          <>
            <span className="field-label">
              Play this chord on the piano (any octave or inversion)
            </span>
            <div className="quiz-target">{question.fullName}</div>
            <p className="muted">
              Symbol: <strong>{question.symbol}</strong>
            </p>
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  pianoEngine.playChord(question.targetMidis, 1050, 24, onPlaybackNotesChange)
                }
              >
                ▶ Hear Chord
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setHintLevel((h) => (h >= 2 ? 0 : h + 1))}
              >
                {hintLevel === 0 ? 'Show Root Hint' : hintLevel === 1 ? 'Show All Notes' : 'Hide Hint'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadNewQuestion('play-chord', difficulty, false)}
              >
                Next Question
              </button>
            </div>
          </>
        )}

        {practiceMode === 'read-staff' && question.mode === 'read-staff' && (
          <>
            <span className="field-label">
              Press the matching note ({question.clef === 'treble' ? 'Treble' : 'Bass'} clef)
            </span>
            <GrandStaff targetNotes={staffTargetNotes} size="large" title="Sight-reading prompt" />
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  pianoEngine.playChord([question.targetMidi], 850, 0, onPlaybackNotesChange)
                }
              >
                ▶ Hear Note
              </button>
              <button type="button" className="btn" onClick={() => setHintLevel((h) => (h ? 0 : 1))}>
                {hintLevel ? 'Hide Hint' : 'Show Key Hint'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadNewQuestion('read-staff', difficulty, false)}
              >
                Next Note
              </button>
            </div>
          </>
        )}

        {practiceMode === 'ear-chord' && question.mode === 'ear-chord' && (
          <>
            <span className="field-label">Listen closely — what chord quality do you hear?</span>
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => pianoEngine.playChord(question.targetMidis, 1200, 28)}
              >
                ▶ Play Mystery Chord
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => pianoEngine.playArpeggio(question.targetMidis, 220, 580)}
              >
                Arpeggiate
              </button>
            </div>

            <div className="quiz-options-grid" role="group" aria-label="Chord quality choices">
              {question.options.map((opt) => {
                const isSelected = selectedChoice === opt.qualityId;
                const isRight = status !== 'pending' && opt.qualityId === question.qualityId;
                return (
                  <button
                    key={opt.qualityId}
                    type="button"
                    className={`btn ${isRight ? 'btn-secondary' : ''}`}
                    aria-pressed={isSelected}
                    disabled={status !== 'pending'}
                    onClick={() => handleEarChordChoice(opt.qualityId)}
                  >
                    {status !== 'pending' && isRight ? '✓ ' : ''}
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {status !== 'pending' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadNewQuestion('ear-chord', difficulty, true)}
              >
                Next Chord ▶
              </button>
            )}
          </>
        )}

        {practiceMode === 'ear-interval' && question.mode === 'ear-interval' && (
          <>
            <span className="field-label">
              Identify the interval ({question.direction === 'up' ? 'Ascending' : 'Descending'})
            </span>
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => playIntervalQuestion(question, false)}
              >
                ▶ Play Melodic
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => playIntervalQuestion(question, true)}
              >
                Play Harmonic
              </button>
            </div>

            <div className="quiz-options-grid" role="group" aria-label="Interval choices">
              {question.options.map((opt) => {
                const isSelected = selectedChoice === opt.semitones;
                const isRight = status !== 'pending' && opt.semitones === question.semitones;
                return (
                  <button
                    key={opt.semitones}
                    type="button"
                    className={`btn ${isRight ? 'btn-secondary' : ''}`}
                    aria-pressed={isSelected}
                    disabled={status !== 'pending'}
                    onClick={() => handleIntervalChoice(opt.semitones)}
                  >
                    {status !== 'pending' && isRight ? '✓ ' : ''}
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {status !== 'pending' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadNewQuestion('ear-interval', difficulty, true)}
              >
                Next Interval ▶
              </button>
            )}
          </>
        )}

        {practiceMode === 'ear-progression' && question.mode === 'ear-progression' && (
          <>
            <span className="field-label">
              Hear this progression in {question.keyName} — which Roman sequence is it?
            </span>
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => playProgressionQuestion(question)}
              >
                ▶ Play Progression
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={stopProgPreview}>
                Stop
              </button>
            </div>

            <div className="quiz-options-grid" role="group" aria-label="Progression choices">
              {question.options.map((opt) => {
                const isSelected = selectedChoice === opt.progressionId;
                const isRight =
                  status !== 'pending' && opt.progressionId === question.progressionId;
                return (
                  <button
                    key={opt.progressionId}
                    type="button"
                    className={`btn ${isRight ? 'btn-secondary' : ''}`}
                    style={{ flexDirection: 'column', minBlockSize: '3.25rem', gap: '0.1rem' }}
                    aria-pressed={isSelected}
                    disabled={status !== 'pending'}
                    onClick={() => handleProgressionChoice(opt.progressionId)}
                  >
                    <span>
                      {status !== 'pending' && isRight ? '✓ ' : ''}
                      <strong>{opt.romanLabel}</strong>
                    </span>
                    <span className="muted" style={{ fontSize: '0.72rem' }}>
                      {opt.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {status !== 'pending' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadNewQuestion('ear-progression', difficulty, true)}
              >
                Next Progression ▶
              </button>
            )}
          </>
        )}

        {practiceMode !== 'srs' && message && (
          <div
            className={`feedback-banner ${
              status === 'correct'
                ? 'is-success'
                : status === 'wrong-octave'
                  ? 'is-info'
                  : 'is-error'
            }`}
          >
            <span aria-hidden="true">
              {status === 'correct' ? '✓' : status === 'wrong-octave' ? '♪' : '✕'}
            </span>
            <span>{message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
