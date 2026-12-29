import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  evaluateBeginnerAttempt,
  getNextSuggestion,
} from '../music/beginnerCoach';
import {
  LESSONS,
  LESSON_TRACKS,
  checkLessonStep,
  getRecommendedStudyStep,
  type LessonStep,
  type LessonTrack,
} from '../music/lessons';
import { SCALES, buildScale, type BuiltScale, type DiatonicChord, type ScaleId } from '../music/scales';
import type { SrsCard } from '../music/srs';
import { CHROMATIC_ROOTS, buildChordVoicing, formatMidiSimple, type ChordQualityId } from '../music/theory';
import {
  HandIndependenceLab,
  type IndependenceKeyGuide,
} from './HandIndependenceLab';
import { EchoTuneGame } from './EchoTuneGame';
import { FindKeyWarmup } from './FindKeyWarmup';
import type { LiveNoteEvent } from './PhraseLooper';

export type LearnSubView = 'lessons' | 'scales' | 'independence';

interface LessonsAndScalesProps {
  activeNotes: ReadonlySet<number>;
  lastPressedMidi?: { midi: number; seq: number } | null;
  lastNoteEvent?: LiveNoteEvent | null;
  completedLessonIds: readonly string[];
  srsDeck: readonly SrsCard[];
  autoAdvance?: boolean;
  hardwareNextSeq?: number;
  onMarkLessonComplete: (lessonId: string) => void;
  onSubViewChange: (view: LearnSubView) => void;
  onHighlightLessonStep: (step: LessonStep | null, seqIndex: number) => void;
  onHighlightScale: (scale: BuiltScale | null) => void;
  onHighlightIndependence?: (guide: IndependenceKeyGuide | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onJumpToChord: (rootPc: number, qualityId: ChordQualityId) => void;
  onJumpToFlashcards: () => void;
  onInspectWeakChord: (rootPc: number, qualityId: ChordQualityId) => void;
  trickySongPrompt?: { songId: string; title: string; startBar: number; endBar: number } | null;
  onJumpToTrickySong?: (songId: string, startBar: number, endBar: number) => void;
  onAnnounce: (msg: string) => void;
  simpleMode?: boolean;
  onSwitchToFullStudio?: () => void;
  findKeyBestScore?: number;
  onNewFindKeyBestScore?: (score: number) => void;
}

export function LessonsAndScales({
  activeNotes,
  lastPressedMidi = null,
  lastNoteEvent = null,
  completedLessonIds,
  srsDeck,
  autoAdvance = true,
  hardwareNextSeq = 0,
  onMarkLessonComplete,
  onSubViewChange,
  onHighlightLessonStep,
  onHighlightScale,
  onHighlightIndependence,
  onPlaybackNotesChange,
  onJumpToChord,
  onJumpToFlashcards,
  onInspectWeakChord,
  trickySongPrompt,
  onJumpToTrickySong,
  onAnnounce,
  simpleMode = false,
  onSwitchToFullStudio,
  findKeyBestScore = 0,
  onNewFindKeyBestScore,
}: LessonsAndScalesProps) {
  const [subView, setSubView] = useState<LearnSubView>('lessons');
  const [trackFilter, setTrackFilter] = useState<'all' | LessonTrack>('all');
  const [simpleViewMode, setSimpleViewMode] = useState<'starter' | 'all' | 'echo' | 'warmup'>('starter');
  const [echoHintMidi, setEchoHintMidi] = useState<number | null>(null);
  const [lessonId, setLessonId] = useState(LESSONS[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const [seqIndex, setSeqIndex] = useState(0);
  const [stepCompletedBanner, setStepCompletedBanner] = useState<string | null>(null);
  const advancingRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const lastHwNextRef = useRef(hardwareNextSeq);

  const [scaleRootPc, setScaleRootPc] = useState(0);
  const [scaleId, setScaleId] = useState<ScaleId>('major');

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearAdvanceTimer();
    };
  }, []);

  const currentLesson = LESSONS.find((l) => l.id === lessonId) ?? LESSONS[0];
  const currentStep = currentLesson.steps[stepIndex] ?? currentLesson.steps[0];
  const builtScale = useMemo(() => buildScale(scaleRootPc, scaleId, 4), [scaleRootPc, scaleId]);
  const recommendation = useMemo(
    () => getRecommendedStudyStep(completedLessonIds, srsDeck),
    [completedLessonIds, srsDeck],
  );

  const visibleLessons = useMemo(
    () =>
      trackFilter === 'all' ? LESSONS : LESSONS.filter((l) => l.track === trackFilter),
    [trackFilter],
  );

  useEffect(() => {
    onSubViewChange(subView);
    if (simpleMode && (simpleViewMode === 'echo' || simpleViewMode === 'warmup')) {
      onHighlightScale(null);
      onHighlightIndependence?.(null);
      if (echoHintMidi !== null) {
        onHighlightLessonStep(
          {
            id: 'echo-hint',
            prompt: 'Hint',
            instruction: '',
            tip: '',
            whyItWorks: '',
            targetMidis: [echoHintMidi],
            matchMode: 'exact_midis',
          },
          0,
        );
      } else {
        onHighlightLessonStep(null, 0);
      }
      return;
    }
    if (subView === 'lessons') {
      onHighlightScale(null);
      onHighlightIndependence?.(null);
      onHighlightLessonStep(currentStep, seqIndex);
    } else if (subView === 'scales') {
      onHighlightLessonStep(null, 0);
      onHighlightIndependence?.(null);
      onHighlightScale(builtScale);
    } else {
      onHighlightLessonStep(null, 0);
      onHighlightScale(null);
    }
  }, [builtScale, currentStep, echoHintMidi, onHighlightIndependence, onHighlightLessonStep, onHighlightScale, onSubViewChange, seqIndex, simpleMode, simpleViewMode, subView]);

  useEffect(() => {
    if (subView !== 'lessons' || !currentStep || activeNotes.size === 0 || advancingRef.current) {
      return;
    }

    const result = checkLessonStep(currentStep, activeNotes, seqIndex);
    if (result.nextSequenceIndex !== seqIndex) {
      setSeqIndex(result.nextSequenceIndex);
    }

    if (result.matched) {
      advancingRef.current = true;
      const isLast = stepIndex >= currentLesson.steps.length - 1;
      if (isLast) {
        onMarkLessonComplete(currentLesson.id);
        pianoEngine.playSuccessChime();
        const lessonIdx = LESSONS.findIndex((l) => l.id === currentLesson.id);
        const nextLesson = lessonIdx >= 0 ? LESSONS[lessonIdx + 1] : undefined;
        setStepCompletedBanner(
          autoAdvance && nextLesson
            ? `Lesson complete! Advancing to "${nextLesson.title}"…`
            : `Lesson complete! You finished "${currentLesson.title}".`,
        );
        onAnnounce(`Lesson complete: ${currentLesson.title}`);
        if (autoAdvance && nextLesson) {
          clearAdvanceTimer();
          advanceTimerRef.current = window.setTimeout(() => {
            advanceTimerRef.current = null;
            setLessonId(nextLesson.id);
            setStepIndex(0);
            setSeqIndex(0);
            setStepCompletedBanner(null);
            advancingRef.current = false;
          }, 1400);
        }
      } else {
        setStepCompletedBanner(`Great job! Advancing to step ${stepIndex + 2}.`);
        onAnnounce(`Step ${stepIndex + 1} complete`);
        clearAdvanceTimer();
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          setStepIndex((i) => i + 1);
          setSeqIndex(0);
          setStepCompletedBanner(null);
          advancingRef.current = false;
        }, 700);
      }
    }
  }, [activeNotes, currentLesson, currentStep, onAnnounce, onMarkLessonComplete, seqIndex, stepIndex, subView]);

  const selectLesson = (id: string) => {
    clearAdvanceTimer();
    setLessonId(id);
    setStepIndex(0);
    setSeqIndex(0);
    setStepCompletedBanner(null);
    advancingRef.current = false;
  };

  useEffect(() => {
    if (hardwareNextSeq === 0 || hardwareNextSeq === lastHwNextRef.current) return;
    lastHwNextRef.current = hardwareNextSeq;
    if (subView !== 'lessons') return;
    if (stepIndex < currentLesson.steps.length - 1) {
      setStepIndex((i) => i + 1);
      setSeqIndex(0);
      setStepCompletedBanner(null);
      advancingRef.current = false;
    } else {
      const idx = LESSONS.findIndex((l) => l.id === currentLesson.id);
      const next = idx >= 0 ? LESSONS[(idx + 1) % LESSONS.length] : LESSONS[0];
      selectLesson(next.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hardwareNextSeq]);

  const hearStepExample = () => {
    if (currentStep.matchMode === 'sequence') {
      pianoEngine.playScale(currentStep.targetMidis, false, 280, onPlaybackNotesChange);
    } else {
      pianoEngine.playChord(currentStep.targetMidis, 1050, 22, onPlaybackNotesChange);
    }
  };

  useEffect(() => {
    if (simpleMode && subView !== 'lessons') {
      setSubView('lessons');
    }
  }, [simpleMode, subView]);

  const completedCount = LESSONS.filter((l) => completedLessonIds.includes(l.id)).length;
  const pct = Math.round((completedCount / LESSONS.length) * 100);

  if (simpleMode) {
    const beginnerLessons = LESSONS.filter((l) => l.level === 'Beginner');
    const simpleShowAllLessons = simpleViewMode === 'all';
    const simpleLessons = simpleShowAllLessons ? LESSONS : beginnerLessons;
    const beginnerDone = beginnerLessons.filter((l) => completedLessonIds.includes(l.id)).length;
    const beginnerPct = Math.round((beginnerDone / Math.max(1, beginnerLessons.length)) * 100);
    const stepTargets =
      currentStep.matchMode === 'sequence'
        ? currentStep.targetMidis[seqIndex] !== undefined
          ? [currentStep.targetMidis[seqIndex]]
          : []
        : currentStep.targetMidis;
    const stepFeedback = evaluateBeginnerAttempt(
      stepTargets,
      activeNotes,
      currentStep.matchMode === 'pitch_classes' ? 'chord-pcs' : 'exact',
    );
    const nextSuggestedLesson = getNextSuggestion(currentLesson.id, simpleLessons);
    const isCurrentLessonDone = completedLessonIds.includes(currentLesson.id);

    return (
      <div className="section-stack">
        <div className="controls-row" style={{ justifyContent: 'space-between' }}>
          <div className="sub-switcher" role="group" aria-label="Lesson path">
            <button
              type="button"
              className="chip"
              aria-pressed={simpleViewMode === 'starter'}
              onClick={() => setSimpleViewMode('starter')}
            >
              Beginner Path ({beginnerDone}/{beginnerLessons.length})
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={simpleViewMode === 'all'}
              onClick={() => setSimpleViewMode('all')}
            >
              All Lessons ({completedCount}/{LESSONS.length})
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={simpleViewMode === 'echo'}
              onClick={() => {
                setEchoHintMidi(null);
                setSimpleViewMode('echo');
              }}
            >
              🎵 Echo the Tune
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={simpleViewMode === 'warmup'}
              onClick={() => {
                setEchoHintMidi(null);
                setSimpleViewMode('warmup');
              }}
            >
              ⚡ Find the Key!
            </button>
          </div>
          {simpleViewMode !== 'echo' && simpleViewMode !== 'warmup' && (
            <div style={{ minInlineSize: '180px', flex: '0 1 240px' }}>
              <div className="muted" style={{ fontSize: '0.76rem', marginBlockEnd: '0.2rem' }}>
                {simpleShowAllLessons
                  ? `${completedCount} of ${LESSONS.length} lessons complete (${pct}%)`
                  : `${beginnerDone} of ${beginnerLessons.length} starter lessons complete (${beginnerPct}%)`}
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={simpleShowAllLessons ? pct : beginnerPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Lesson progress"
              >
                <div
                  className="progress-fill"
                  style={{ inlineSize: `${simpleShowAllLessons ? pct : beginnerPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {simpleViewMode === 'echo' ? (
          <EchoTuneGame
            lastPressedMidi={lastPressedMidi}
            onHighlightHintMidi={setEchoHintMidi}
            onAnnounce={onAnnounce}
          />
        ) : simpleViewMode === 'warmup' ? (
          <FindKeyWarmup
            lastPressedMidi={lastPressedMidi}
            bestScore={findKeyBestScore}
            onNewBestScore={(s) => onNewFindKeyBestScore?.(s)}
            onHighlightHintMidi={setEchoHintMidi}
            onAnnounce={onAnnounce}
          />
        ) : (
        <div className="explorer-grid">
          <div className="lesson-list lesson-list-scroll" role="group" aria-label="Step-by-step lessons">
            {simpleLessons.map((lesson, idx) => {
              const done = completedLessonIds.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className="lesson-item"
                  aria-pressed={lesson.id === lessonId}
                  onClick={() => selectLesson(lesson.id)}
                >
                  <div>
                    <div className="preset-name">
                      {idx + 1}. {lesson.title}
                    </div>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      {lesson.subtitle}
                    </div>
                  </div>
                  <span className={`lesson-status-badge ${done ? 'is-complete' : ''}`}>
                    {done ? '✓ Done' : `${lesson.steps.length} steps`}
                  </span>
                </button>
              );
            })}
          </div>

          <aside className="info-card" aria-label="Current lesson step">
            <div>
              <span className="note-pill is-root" style={{ marginBlockEnd: '0.4rem' }}>
                Step {stepIndex + 1} of {currentLesson.steps.length}
              </span>
              <h2 className="chord-title-lg" style={{ fontSize: '1.45rem' }}>
                {currentStep.prompt}
              </h2>
            </div>

            <p style={{ lineHeight: 1.5 }}>{currentStep.instruction}</p>

            <div className="why-box">
              <span className="field-label">Helpful Tip</span>
              <p style={{ fontSize: '0.88rem' }}>{currentStep.tip}</p>
            </div>

            {currentStep.matchMode === 'sequence' && (
              <div className="note-pills">
                {currentStep.targetMidis.map((midi, i) => (
                  <span
                    key={`${midi}-${i}`}
                    className={`note-pill ${i < seqIndex ? 'is-chord' : i === seqIndex ? 'is-root' : ''}`}
                  >
                    {i < seqIndex ? '✓ ' : ''}
                    {formatMidiSimple(midi).name}
                  </span>
                ))}
              </div>
            )}

            {stepCompletedBanner ? (
              <div className="feedback-banner is-success" role="status">
                <span aria-hidden="true">✓</span>
                <span>{stepCompletedBanner}</span>
              </div>
            ) : stepFeedback.nudge ? (
              <div className="feedback-banner is-info" role="status">
                <span aria-hidden="true">💡</span>
                <span>{stepFeedback.nudge}</span>
              </div>
            ) : null}

            {isCurrentLessonDone && nextSuggestedLesson && (
              <div className="why-box">
                <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <span className="field-label">Lesson Complete!</span>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                      Up next: {nextSuggestedLesson.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => selectLesson(nextSuggestedLesson.id)}
                  >
                    Next Lesson →
                  </button>
                </div>
              </div>
            )}

            <div className="controls-row">
              <button type="button" className="btn btn-primary" onClick={hearStepExample}>
                ▶ Hear Example
              </button>
              {stepIndex > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    clearAdvanceTimer();
                    advancingRef.current = false;
                    setStepCompletedBanner(null);
                    setStepIndex((i) => Math.max(0, i - 1));
                    setSeqIndex(0);
                  }}
                >
                  ← Back
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  clearAdvanceTimer();
                  advancingRef.current = false;
                  setStepCompletedBanner(null);
                  if (stepIndex < currentLesson.steps.length - 1) {
                    setStepIndex((i) => i + 1);
                    setSeqIndex(0);
                  } else {
                    const idx = simpleLessons.findIndex((l) => l.id === currentLesson.id);
                    const next = simpleLessons[(idx + 1) % simpleLessons.length];
                    if (next) selectLesson(next.id);
                  }
                }}
              >
                Skip Step →
              </button>
            </div>
          </aside>
        </div>
        )}

        {onSwitchToFullStudio && (
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Want Scale Explorer, Hand Independence drills, or Spaced-Repetition Flashcards?
            </span>
            <button type="button" className="btn btn-sm" onClick={onSwitchToFullStudio}>
              Switch to Full Studio →
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="section-stack">
      {/* Adaptive Today's Study Plan Banner */}
      <div className="study-plan-banner" aria-label="Today's study plan">
        <div className="study-plan-copy">
          <span className="field-label">Today&apos;s Study Plan</span>
          <p style={{ fontSize: '0.9rem' }}>
            {recommendation.nextLesson ? (
              <>
                Next up: <strong>{recommendation.nextLesson.title}</strong> ({recommendation.nextLesson.track})
              </>
            ) : (
              <strong>
                You completed all {LESSONS.length} lessons! Keep sharpening your chord recall and
                improvisation.
              </strong>
            )}
          </p>
        </div>
        <div className="controls-row">
          {recommendation.nextLesson && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setSubView('lessons');
                setTrackFilter('all');
                selectLesson(recommendation.nextLesson!.id);
              }}
            >
              Start Lesson
            </button>
          )}
          {recommendation.dueFlashcardCount > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onJumpToFlashcards}>
              Review {recommendation.dueFlashcardCount} Due Cards
            </button>
          )}
          {recommendation.weakestCard && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                onInspectWeakChord(
                  recommendation.weakestCard!.rootPc,
                  recommendation.weakestCard!.qualityId,
                )
              }
            >
              Focus: {recommendation.weakestCard.symbol}
            </button>
          )}
          {trickySongPrompt && onJumpToTrickySong && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                onJumpToTrickySong(
                  trickySongPrompt.songId,
                  trickySongPrompt.startBar,
                  trickySongPrompt.endBar,
                )
              }
            >
              Drill Tricky Bars: {trickySongPrompt.title} (B{trickySongPrompt.startBar}–B
              {trickySongPrompt.endBar})
            </button>
          )}
        </div>
      </div>

      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div className="sub-switcher" role="group" aria-label="Learning view">
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'lessons'}
            onClick={() => {
              clearAdvanceTimer();
              advancingRef.current = false;
              setSubView('lessons');
            }}
          >
            Guided Lessons ({completedCount}/{LESSONS.length})
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'scales'}
            onClick={() => {
              clearAdvanceTimer();
              advancingRef.current = false;
              setSubView('scales');
            }}
          >
            Scale Explorer
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'independence'}
            onClick={() => {
              clearAdvanceTimer();
              advancingRef.current = false;
              setSubView('independence');
            }}
          >
            Hand Independence
          </button>
        </div>
        {subView === 'lessons' && (
          <div style={{ minInlineSize: '180px', flex: '0 1 240px' }}>
            <div className="muted" style={{ fontSize: '0.75rem', marginBlockEnd: '0.2rem' }}>
              Progress: {completedCount} of {LESSONS.length} lessons ({pct}%)
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Lesson completion"
            >
              <div className="progress-fill" style={{ inlineSize: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>

      {subView === 'independence' ? (
        <HandIndependenceLab
          lastNoteEvent={lastNoteEvent}
          onHighlightGuide={(g) => onHighlightIndependence?.(g)}
          onPlaybackNotesChange={onPlaybackNotesChange}
          onAnnounce={onAnnounce}
        />
      ) : subView === 'lessons' ? (
        <div className="section-stack">
          {/* Curriculum Track Filter */}
          <div className="chip-group" role="group" aria-label="Curriculum track filter">
            <button
              type="button"
              className="chip"
              aria-pressed={trackFilter === 'all'}
              onClick={() => setTrackFilter('all')}
            >
              All Tracks ({completedCount}/{LESSONS.length})
            </button>
            {LESSON_TRACKS.map((track) => {
              const inTrack = LESSONS.filter((l) => l.track === track);
              const doneInTrack = inTrack.filter((l) => completedLessonIds.includes(l.id)).length;
              return (
                <button
                  key={track}
                  type="button"
                  className="chip chip-secondary"
                  aria-pressed={trackFilter === track}
                  onClick={() => setTrackFilter(track)}
                >
                  {track} ({doneInTrack}/{inTrack.length})
                </button>
              );
            })}
          </div>

          <div className="explorer-grid">
            <div className="lesson-list lesson-list-scroll" role="group" aria-label="Guided lessons">
              {visibleLessons.map((lesson) => {
                const done = completedLessonIds.includes(lesson.id);
                const globalIdx = LESSONS.findIndex((l) => l.id === lesson.id) + 1;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    className="lesson-item"
                    aria-pressed={lesson.id === lessonId}
                    onClick={() => selectLesson(lesson.id)}
                  >
                    <div>
                      <div className="preset-name">
                        {globalIdx}. {lesson.title}
                      </div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {lesson.track} · {lesson.level} · {lesson.steps.length} steps
                      </div>
                    </div>
                    <span className={`lesson-status-badge ${done ? 'is-complete' : ''}`}>
                      {done ? '✓ Done' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>

            <aside className="info-card" aria-label="Current lesson step">
              <div>
                <span className="field-label">
                  {currentLesson.track} · Step {stepIndex + 1} of {currentLesson.steps.length}
                </span>
                <h2 className="chord-title-lg" style={{ fontSize: '1.45rem', marginBlockStart: '0.25rem' }}>
                  {currentStep.prompt}
                </h2>
              </div>

              <p>{currentStep.instruction}</p>

              <div className="meta-box">
                <dl>
                  <dt>Hand Tip</dt>
                  <dd style={{ fontWeight: 500 }}>{currentStep.tip}</dd>
                </dl>
              </div>

              <div className="why-box">
                <span className="field-label">Why It Works</span>
                <p style={{ fontSize: '0.88rem' }}>{currentStep.whyItWorks}</p>
              </div>

              {currentStep.matchMode === 'sequence' && (
                <div className="note-pills">
                  {currentStep.targetMidis.map((midi, i) => (
                    <span
                      key={midi}
                      className={`note-pill ${i < seqIndex ? 'is-chord' : i === seqIndex ? 'is-root' : ''}`}
                    >
                      {i < seqIndex ? '✓ ' : ''}
                      {formatMidiSimple(midi).label}
                    </span>
                  ))}
                </div>
              )}

              {stepCompletedBanner && (
                <div className="feedback-banner is-success">
                  <span aria-hidden="true">✓</span>
                  <span>{stepCompletedBanner}</span>
                </div>
              )}

              <div className="controls-row">
                <button type="button" className="btn btn-primary" onClick={hearStepExample}>
                  ▶ Hear Example
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={stepIndex === 0}
                  onClick={() => {
                    clearAdvanceTimer();
                    setStepIndex((i) => Math.max(0, i - 1));
                    setSeqIndex(0);
                    setStepCompletedBanner(null);
                    advancingRef.current = false;
                  }}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={stepIndex >= currentLesson.steps.length - 1}
                  onClick={() => {
                    clearAdvanceTimer();
                    setStepIndex((i) => Math.min(currentLesson.steps.length - 1, i + 1));
                    setSeqIndex(0);
                    setStepCompletedBanner(null);
                    advancingRef.current = false;
                  }}
                >
                  Next Step
                </button>
              </div>
            </aside>
          </div>
        </div>
      ) : (
        <div className="explorer-grid">
          <div className="section-stack">
            <div className="field-block">
              <span className="field-label">1. Scale Root</span>
              <div className="chip-group" role="group" aria-label="Scale root">
                {CHROMATIC_ROOTS.map((r) => (
                  <button
                    key={r.pc}
                    type="button"
                    className="chip"
                    aria-pressed={scaleRootPc === r.pc}
                    onClick={() => setScaleRootPc(r.pc)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-block">
              <span className="field-label">2. Scale Type</span>
              <div className="chip-group" role="group" aria-label="Scale type">
                {SCALES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="chip chip-secondary"
                    aria-pressed={scaleId === s.id}
                    onClick={() => setScaleId(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            {builtScale.diatonicChords.length > 0 && (
              <div className="field-block">
                <span className="field-label">
                  Diatonic Chords in {builtScale.root.name} {builtScale.scale.name}
                </span>
                <div className="diatonic-grid">
                  {builtScale.diatonicChords.map((dc: DiatonicChord) => (
                    <button
                      key={dc.degree}
                      type="button"
                      className="diatonic-card"
                      onClick={() => {
                        const v = buildChordVoicing(dc.rootPc, dc.qualityId, { baseOctave: 4 });
                        pianoEngine.playChord(v.notes.map((n) => n.midi), 950, 20, onPlaybackNotesChange);
                        onJumpToChord(dc.rootPc, dc.qualityId);
                      }}
                    >
                      <span className="step-roman">{dc.roman}</span>
                      <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem' }}>
                        {dc.symbol}
                      </strong>
                      <span className="muted" style={{ fontSize: '0.7rem' }}>
                        {dc.seventhSymbol}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="info-card" aria-label="Scale details">
            <div className="info-card-header">
              <h2 className="chord-title-lg" style={{ fontSize: '1.5rem' }}>
                {builtScale.root.name} {builtScale.scale.name}
              </h2>
            </div>
            <p>{builtScale.scale.description}</p>
            <dl className="info-meta-grid">
              <div className="meta-box">
                <dt>Notes</dt>
                <dd>{builtScale.notes.slice(0, -1).map((n) => n.name).join(' – ')}</dd>
              </div>
              <div className="meta-box">
                <dt>Step Pattern</dt>
                <dd style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                  {builtScale.scale.pattern}
                </dd>
              </div>
              {builtScale.scale.rhFingering && (
                <div className="meta-box">
                  <dt>Right Hand</dt>
                  <dd>{builtScale.scale.rhFingering.join('–')}</dd>
                </div>
              )}
              {builtScale.scale.lhFingering && (
                <div className="meta-box">
                  <dt>Left Hand</dt>
                  <dd>{builtScale.scale.lhFingering.join('–')}</dd>
                </div>
              )}
            </dl>
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  pianoEngine.playScale(
                    builtScale.notes.map((n) => n.midi),
                    false,
                    220,
                    onPlaybackNotesChange,
                  )
                }
              >
                ▶ Play Ascending
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  pianoEngine.playScale(
                    builtScale.notes.map((n) => n.midi),
                    true,
                    205,
                    onPlaybackNotesChange,
                  )
                }
              >
                Up &amp; Down
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
