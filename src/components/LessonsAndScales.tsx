import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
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
import type { LiveNoteEvent } from './PhraseLooper';

export type LearnSubView = 'lessons' | 'scales' | 'independence';

interface LessonsAndScalesProps {
  activeNotes: ReadonlySet<number>;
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
}

export function LessonsAndScales({
  activeNotes,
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
}: LessonsAndScalesProps) {
  const [subView, setSubView] = useState<LearnSubView>('lessons');
  const [trackFilter, setTrackFilter] = useState<'all' | LessonTrack>('all');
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
  }, [builtScale, currentStep, onHighlightIndependence, onHighlightLessonStep, onHighlightScale, onSubViewChange, seqIndex, subView]);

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

  const completedCount = LESSONS.filter((l) => completedLessonIds.includes(l.id)).length;
  const pct = Math.round((completedCount / LESSONS.length) * 100);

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
