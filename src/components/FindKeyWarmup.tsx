import { useEffect, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import { pickNextWarmupKey } from '../music/beginnerCoach';
import { formatMidiSimple, normalizePc } from '../music/theory';

interface FindKeyWarmupProps {
  lastPressedMidi: { midi: number; seq: number } | null;
  bestScore: number;
  onNewBestScore: (score: number) => void;
  onHighlightHintMidi: (midi: number | null) => void;
  onAnnounce: (msg: string) => void;
}

const ROUND_SECONDS = 60;

export function FindKeyWarmup({
  lastPressedMidi,
  bestScore,
  onNewBestScore,
  onHighlightHintMidi,
  onAnnounce,
}: FindKeyWarmupProps) {
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [includeBlack, setIncludeBlack] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [targetMidi, setTargetMidi] = useState<number>(() => pickNextWarmupKey(undefined, false));
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<string>(
    'Press ▶ Start 60s Warm-Up and tap each note on your keyboard as fast as you can!',
  );

  const lastSeqRef = useRef(lastPressedMidi?.seq ?? 0);
  const scoreRef = useRef(0);
  scoreRef.current = score;
  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;

  useEffect(() => {
    return () => onHighlightHintMidi(null);
  }, [onHighlightHintMidi]);

  useEffect(() => {
    if (running && showHint) {
      onHighlightHintMidi(targetMidi);
    } else {
      onHighlightHintMidi(null);
    }
  }, [onHighlightHintMidi, running, showHint, targetMidi]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setFinished(true);
          setShowHint(false);
          const finalScore = scoreRef.current;
          if (finalScore > bestRef.current) {
            onNewBestScore(finalScore);
            pianoEngine.playSuccessChime();
            setFeedback(`Time's up! New Personal Best: ${finalScore} keys!`);
            onAnnounce(`New personal best: ${finalScore} keys`);
          } else {
            pianoEngine.playSuccessChime();
            setFeedback(`Time's up! You found ${finalScore} keys cleanly.`);
            onAnnounce(`Warm-up complete: ${finalScore} keys`);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [onAnnounce, onNewBestScore, running]);

  useEffect(() => {
    if (!running || !lastPressedMidi || lastPressedMidi.seq === lastSeqRef.current) return;
    lastSeqRef.current = lastPressedMidi.seq;

    setAttempts((a) => a + 1);
    if (normalizePc(lastPressedMidi.midi) === normalizePc(targetMidi)) {
      const nextScore = score + 1;
      setScore(nextScore);
      setShowHint(false);
      const nextTarget = pickNextWarmupKey(targetMidi, includeBlack);
      setTargetMidi(nextTarget);
      setFeedback(`✓ Nice! Now find ${formatMidiSimple(nextTarget).name}!`);
    } else {
      const targetName = formatMidiSimple(targetMidi).name;
      const playedName = formatMidiSimple(lastPressedMidi.midi).name;
      setFeedback(`That was ${playedName} — look for ${targetName}!`);
    }
  }, [includeBlack, lastPressedMidi, running, score, targetMidi]);

  const startRound = () => {
    const first = pickNextWarmupKey(undefined, includeBlack);
    lastSeqRef.current = lastPressedMidi?.seq ?? 0;
    setTargetMidi(first);
    setScore(0);
    setAttempts(0);
    setTimeLeft(ROUND_SECONDS);
    setFinished(false);
    setShowHint(false);
    setRunning(true);
    setFeedback(`Go! Find ${formatMidiSimple(first).name} anywhere on the piano!`);
  };

  const targetName = formatMidiSimple(targetMidi).name;
  const accuracy = attempts > 0 ? Math.round((score / attempts) * 100) : 100;

  return (
    <section className="info-card" aria-label="Find the Key 60-second speed warm-up">
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="note-pill is-root" style={{ marginBlockEnd: '0.35rem' }}>
            60-Second Speed Warm-Up
          </span>
          <h2 className="chord-title-lg" style={{ fontSize: '1.45rem' }}>
            {running ? `Find: ${targetName}` : finished ? `Score: ${score} Keys!` : 'Find the Key!'}
          </h2>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Build instant keyboard geography — press the matching note in any octave on your FM-1 or
            screen.
          </p>
        </div>
        <div className="controls-row">
          <div className="stat-tile" style={{ alignItems: 'center', minInlineSize: '76px' }}>
            <span className="field-label">Time</span>
            <span className="stat-value">
              0:{String(timeLeft).padStart(2, '0')}
            </span>
          </div>
          <div className="stat-tile" style={{ alignItems: 'center', minInlineSize: '76px' }}>
            <span className="field-label">Score</span>
            <span className="stat-value">{score}</span>
          </div>
          <div className="stat-tile" style={{ alignItems: 'center', minInlineSize: '76px' }}>
            <span className="field-label">Best</span>
            <span className="stat-value">★ {bestScore}</span>
          </div>
        </div>
      </div>

      <div className="controls-row">
        {!running ? (
          <button type="button" className="btn btn-primary" onClick={startRound}>
            {finished ? '↻ Play Again' : '▶ Start 60s Warm-Up'}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              aria-pressed={showHint}
              onClick={() => setShowHint((v) => !v)}
            >
              {showHint ? 'Hide Hint' : '💡 Peek Key'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => {
                setRunning(false);
                setShowHint(false);
              }}
            >
              ■ Stop
            </button>
          </>
        )}
        <button
          type="button"
          className="btn btn-sm btn-toggle"
          aria-pressed={includeBlack}
          disabled={running}
          onClick={() => setIncludeBlack((v) => !v)}
        >
          {includeBlack ? 'Include ♯/♭ Black Keys: On' : 'White Keys Only'}
        </button>
        {attempts > 0 && (
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Accuracy: {accuracy}%
          </span>
        )}
      </div>

      <div className={`feedback-banner ${finished ? 'is-success' : 'is-info'}`} role="status">
        <span aria-hidden="true">{finished ? '🏆' : '⚡'}</span>
        <span>{feedback}</span>
      </div>
    </section>
  );
}
