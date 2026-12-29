import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  evaluateBeginnerAttempt,
  type DailyPracticeGoalSummary,
} from '../music/beginnerCoach';
import { formatMidiSimple } from '../music/theory';
import { HandFingerGuide, type ActiveFingerHint } from './HandFingerGuide';

export interface BeginnerGuideTarget {
  midis: number[];
  rootMidi: number;
  fingers: Record<number, number>;
}

interface BeginnerStepDef {
  id: string;
  badge: string;
  title: string;
  instruction: string;
  whyItSoundsGood: string;
  targetMidis: number[];
  rootMidi: number;
  fingers: Record<number, number>;
  matchMode: 'exact' | 'chord-pcs';
  celebration: string;
}

export const BEGINNER_FIRST_WIN_STEPS: readonly BeginnerStepDef[] = [
  {
    id: 'find-middle-c',
    badge: 'Step 1 of 4',
    title: 'Find Your Home Key (Middle C)',
    instruction:
      'Press the glowing pink C4 key below — tap it with your mouse/finger, press "A" on your computer keyboard, or press C4 on your M-VAVE FM-1.',
    whyItSoundsGood:
      'Middle C sits right to the left of the group of two black keys. Almost every piano song starts by finding this anchor!',
    targetMidis: [60],
    rootMidi: 60,
    fingers: { 60: 1 },
    matchMode: 'exact',
    celebration: 'You found Middle C! Every pianist starts right here.',
  },
  {
    id: 'first-happy-chord',
    badge: 'Step 2 of 4',
    title: 'Play Your First Happy Chord (C Major)',
    instruction:
      'Now press all 3 glowing keys (C, E, and G) together — or roll them gently one after another.',
    whyItSoundsGood:
      'Skipping one white key between fingers (C → E → G) creates a bright, happy sound called C Major. You can use fingers 1 (thumb), 3 (middle), and 5 (pinky).',
    targetMidis: [60, 64, 67],
    rootMidi: 60,
    fingers: { 60: 1, 64: 3, 67: 5 },
    matchMode: 'chord-pcs',
    celebration: 'Awesome! You just played a real C Major piano chord!',
  },
  {
    id: 'first-sad-chord',
    badge: 'Step 3 of 4',
    title: 'Turn It Emotional (A Minor)',
    instruction:
      'Keep your exact same hand shape, and play the 3 glowing keys starting on A (A, C, and E).',
    whyItSoundsGood:
      'Notice how shifting the same 3-finger shape down to A instantly turns the mood thoughtful and nostalgic — the heart of emotional movie & RPG themes!',
    targetMidis: [57, 60, 64],
    rootMidi: 57,
    fingers: { 57: 1, 60: 3, 64: 5 },
    matchMode: 'chord-pcs',
    celebration: 'Beautiful! You can already hear the mood shift from happy to emotional.',
  },
  {
    id: 'uplifting-f-chord',
    badge: 'Step 4 of 4',
    title: 'Add the Big Lift (F Major)',
    instruction:
      'Play F, A, and C together on the glowing keys below to complete a real 3-chord song feeling!',
    whyItSoundsGood:
      'Moving from C → Am → F is the backbone of hundreds of famous pop, anime, and Final Fantasy ballads.',
    targetMidis: [53, 57, 60],
    rootMidi: 53,
    fingers: { 53: 1, 57: 3, 60: 5 },
    matchMode: 'chord-pcs',
    celebration: 'You did it! You just played 3 real chords and unlocked your first song palette!',
  },
];

interface BeginnerHomeProps {
  practiceNotes: ReadonlySet<number>;
  anyMidiConnected: boolean;
  practiceGoal?: DailyPracticeGoalSummary;
  onCycleDailyGoal?: () => void;
  onConsumeRolledNotes: () => void;
  onHighlightTarget: (target: BeginnerGuideTarget | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onGoToSongs: () => void;
  onGoToEasyChords: () => void;
  onGoToLessons: () => void;
  onOpenConnectMidi: () => void;
  onAnnounce: (msg: string) => void;
}

export function BeginnerHome({
  practiceNotes,
  anyMidiConnected,
  practiceGoal,
  onCycleDailyGoal,
  onConsumeRolledNotes,
  onHighlightTarget,
  onPlaybackNotesChange,
  onGoToSongs,
  onGoToEasyChords,
  onGoToLessons,
  onOpenConnectMidi,
  onAnnounce,
}: BeginnerHomeProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const lockRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const currentStep = BEGINNER_FIRST_WIN_STEPS[stepIdx] ?? BEGINNER_FIRST_WIN_STEPS[0];

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const targetObj = useMemo<BeginnerGuideTarget | null>(() => {
    if (completedAll) return null;
    return {
      midis: currentStep.targetMidis,
      rootMidi: currentStep.rootMidi,
      fingers: currentStep.fingers,
    };
  }, [completedAll, currentStep]);

  useEffect(() => {
    onHighlightTarget(targetObj);
    return () => onHighlightTarget(null);
  }, [onHighlightTarget, targetObj]);

  const attemptFeedback = useMemo(
    () =>
      completedAll
        ? { matched: true, noteStates: [], nudge: null }
        : evaluateBeginnerAttempt(currentStep.targetMidis, practiceNotes, currentStep.matchMode),
    [completedAll, currentStep, practiceNotes],
  );

  const activeFingerHints = useMemo<ActiveFingerHint[]>(() => {
    if (completedAll) return [];
    return currentStep.targetMidis.map((midi) => ({
      finger: currentStep.fingers[midi] ?? 1,
      role: midi === currentStep.rootMidi ? 'root' : 'chord',
      noteName: formatMidiSimple(midi).name,
    }));
  }, [completedAll, currentStep]);

  useEffect(() => {
    if (completedAll || lockRef.current || practiceNotes.size === 0) return;

    if (attemptFeedback.matched) {
      lockRef.current = true;
      onConsumeRolledNotes();
      setBanner(currentStep.celebration);
      onAnnounce(currentStep.celebration);

      const isLast = stepIdx >= BEGINNER_FIRST_WIN_STEPS.length - 1;
      if (isLast) {
        pianoEngine.playSuccessChime();
      }
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (isLast) {
          setCompletedAll(true);
        } else {
          setStepIdx((i) => i + 1);
          setBanner(null);
        }
        lockRef.current = false;
      }, 1150);
    }
  }, [attemptFeedback.matched, completedAll, currentStep, onAnnounce, onConsumeRolledNotes, practiceNotes, stepIdx]);

  const hearExample = () => {
    pianoEngine.playChord(currentStep.targetMidis, 1100, 35, onPlaybackNotesChange);
  };

  const resetGuide = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    lockRef.current = false;
    setStepIdx(0);
    setCompletedAll(false);
    setBanner(null);
  };

  return (
    <div className="section-stack beginner-home">
      {/* Main Interactive 60-Second First Win Card */}
      <section className="beginner-hero-card" aria-label="60-second beginner piano start">
        <div className="beginner-hero-top">
          <div className="section-stack" style={{ gap: '0.45rem' }}>
            <div className="controls-row" style={{ gap: '0.55rem' }}>
              <span className="note-pill is-root">
                {completedAll ? '🎉 First 4 Steps Complete!' : currentStep.badge}
              </span>
              {practiceGoal && (() => {
                const r = 10;
                const circ = 2 * Math.PI * r;
                const offset = circ * (1 - practiceGoal.pct / 100);
                return (
                  <>
                    <button
                      type="button"
                      className={`practice-goal-pill ${practiceGoal.goalMet ? 'is-met' : ''}`}
                      title="Click to switch daily goal (5, 10, or 15 min)"
                      aria-label={`Daily practice goal: ${practiceGoal.todayMinutes} of ${practiceGoal.goalMinutes} minutes. Click to change target.`}
                      onClick={() => onCycleDailyGoal?.()}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" className="goal-ring-svg" aria-hidden="true">
                        <circle cx="12" cy="12" r={r} className="goal-ring-track" />
                        <circle
                          cx="12"
                          cy="12"
                          r={r}
                          className="goal-ring-fill"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                          transform="rotate(-90 12 12)"
                        />
                      </svg>
                      <span>
                        {practiceGoal.goalMet
                          ? `✓ ${practiceGoal.goalMinutes}m Goal!`
                          : `${practiceGoal.todayMinutes} / ${practiceGoal.goalMinutes} min today`}
                      </span>
                      {practiceGoal.streakDays > 0 && (
                        <span className="goal-streak-badge">🔥 {practiceGoal.streakDays}d</span>
                      )}
                    </button>
                    <span className="week-dots-strip" aria-label="Last 7 days practice streak">
                      {practiceGoal.weekDays.map((day) => (
                        <span
                          key={day.iso}
                          className={`week-dot ${day.active ? 'is-active' : ''} ${day.isToday ? 'is-today' : ''}`}
                          title={`${day.iso}: ${day.active ? 'Practiced' : 'No practice yet'}`}
                        >
                          {day.letter}
                        </span>
                      ))}
                    </span>
                  </>
                );
              })()}
            </div>
            <h2 className="chord-title-lg" style={{ fontSize: 'clamp(1.35rem, 1.1rem + 0.8vw, 1.85rem)' }}>
              {completedAll
                ? 'You just played your first piano chords!'
                : currentStep.title}
            </h2>
            <p className="beginner-lead">
              {completedAll
                ? 'Zero sheet music required — pick a song below and Cadence will wait patiently for every key you press.'
                : currentStep.instruction}
            </p>
            {!completedAll && (
              <div className="note-pills" aria-label="Target keys checklist">
                {attemptFeedback.noteStates.map((ns) => (
                  <span
                    key={ns.midi}
                    className={`note-pill ${
                      ns.hit
                        ? 'is-hit'
                        : ns.midi === currentStep.rootMidi
                          ? 'is-root'
                          : 'is-chord'
                    }`}
                  >
                    {ns.hit ? '✓ ' : ''}
                    {ns.name} (finger {currentStep.fingers[ns.midi] ?? 1})
                  </span>
                ))}
              </div>
            )}
          </div>

          {!completedAll && (
            <HandFingerGuide activeFingers={activeFingerHints} caption="Use These Fingers" />
          )}

          <div className="beginner-hero-actions">
            {!completedAll ? (
              <>
                <button type="button" className="btn btn-primary" onClick={hearExample}>
                  ▶ Hear How It Sounds
                </button>
                <div className="controls-row">
                  {stepIdx > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setBanner(null);
                        setStepIdx((i) => Math.max(0, i - 1));
                      }}
                    >
                      ← Back
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setBanner(null);
                      if (stepIdx >= BEGINNER_FIRST_WIN_STEPS.length - 1) {
                        setCompletedAll(true);
                      } else {
                        setStepIdx((i) => i + 1);
                      }
                    }}
                  >
                    Skip Step →
                  </button>
                </div>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary" onClick={onGoToSongs}>
                  🎵 Play Your First Song →
                </button>
                <button type="button" className="btn btn-sm" onClick={resetGuide}>
                  ↻ Replay Intro
                </button>
              </>
            )}
          </div>
        </div>

        {/* Step dots */}
        <div className="beginner-step-dots" aria-label={`Step ${stepIdx + 1} of ${BEGINNER_FIRST_WIN_STEPS.length}`}>
          {BEGINNER_FIRST_WIN_STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`beginner-step-pill ${
                completedAll || i < stepIdx
                  ? 'is-done'
                  : i === stepIdx
                    ? 'is-current'
                    : ''
              }`}
              onClick={() => {
                setCompletedAll(false);
                setBanner(null);
                setStepIdx(i);
              }}
            >
              {completedAll || i < stepIdx ? '✓' : i + 1}. {s.title.split('(')[0].trim()}
            </button>
          ))}
        </div>

        {banner ? (
          <div className="feedback-banner is-success" role="status">
            <span aria-hidden="true">✓</span>
            <span>{banner}</span>
          </div>
        ) : attemptFeedback.nudge ? (
          <div className="feedback-banner is-info" role="status">
            <span aria-hidden="true">💡</span>
            <span>{attemptFeedback.nudge}</span>
          </div>
        ) : null}
      </section>

      {/* 3 Compact Visual Next-Step Cards */}
      <div className="beginner-paths-grid">
        <button type="button" className="beginner-path-card" onClick={onGoToSongs}>
          <div className="beginner-path-head">
            <span className="beginner-path-icon" aria-hidden="true">🎵</span>
            <strong>Play Real Songs</strong>
          </div>
          <span className="muted">
            Falling notes wait for every key you press.
          </span>
          <span className="beginner-path-cta">Play Songs →</span>
        </button>

        <button type="button" className="beginner-path-card" onClick={onGoToEasyChords}>
          <div className="beginner-path-head">
            <span className="beginner-path-icon" aria-hidden="true">✨</span>
            <strong>Explore Chord Moods</strong>
          </div>
          <span className="muted">
            Happy, Sad, Dreamy &amp; Heroic — zero jargon.
          </span>
          <span className="beginner-path-cta">Easy Chords →</span>
        </button>

        <button
          type="button"
          className="beginner-path-card"
          onClick={anyMidiConnected ? onGoToLessons : onOpenConnectMidi}
        >
          <div className="beginner-path-head">
            <span className="beginner-path-icon" aria-hidden="true">🎹</span>
            <strong>{anyMidiConnected ? 'Step-by-Step Lessons' : 'Connect Keyboard'}</strong>
          </div>
          <span className="muted">
            {anyMidiConnected
              ? 'MIDI connected! Follow guided bite-sized steps.'
              : 'Plug in M-VAVE FM-1 via USB-C or Bluetooth.'}
          </span>
          <span className="beginner-path-cta">
            {anyMidiConnected ? 'Start Lessons →' : 'Connect MIDI →'}
          </span>
        </button>
      </div>
    </div>
  );
}
