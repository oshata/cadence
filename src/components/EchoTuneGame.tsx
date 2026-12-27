import { useEffect, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import { generateEchoTune } from '../music/beginnerCoach';
import { formatMidiSimple, normalizePc } from '../music/theory';

interface EchoTuneGameProps {
  lastPressedMidi: { midi: number; seq: number } | null;
  onHighlightHintMidi: (midi: number | null) => void;
  onAnnounce: (msg: string) => void;
}

export function EchoTuneGame({
  lastPressedMidi,
  onHighlightHintMidi,
  onAnnounce,
}: EchoTuneGameProps) {
  const [level, setLevel] = useState(1);
  const [streak, setStreak] = useState(0);
  const [tune, setTune] = useState<number[]>(() => generateEchoTune(1));
  const [cursor, setCursor] = useState(0);
  const [peekHint, setPeekHint] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'success'; text: string }>({
    kind: 'info',
    text: 'Press ▶ Play Tune, listen closely, then echo the notes back on C–G below!',
  });

  const lastSeqRef = useRef(lastPressedMidi?.seq ?? 0);
  const nextTimerRef = useRef<number | null>(null);
  const wonRoundRef = useRef(false);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      onHighlightHintMidi(null);
    };
  }, [onHighlightHintMidi]);

  useEffect(() => {
    if (peekHint && !wonRoundRef.current && tune[cursor] !== undefined) {
      onHighlightHintMidi(tune[cursor]);
    } else {
      onHighlightHintMidi(null);
    }
  }, [cursor, onHighlightHintMidi, peekHint, tune]);

  const playCurrentTune = (notes: readonly number[] = tune) => {
    pianoEngine.playScale(notes, false, 360);
  };

  const startNewRound = (nextLevel: number) => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    const nextTune = generateEchoTune(nextLevel);
    wonRoundRef.current = false;
    setLevel(nextLevel);
    setTune(nextTune);
    setCursor(0);
    setPeekHint(false);
    setFeedback({
      kind: 'info',
      text: `Level ${nextLevel} (${nextTune.length} notes) — listen and echo it back!`,
    });
    playCurrentTune(nextTune);
  };

  useEffect(() => {
    if (!lastPressedMidi || lastPressedMidi.seq === lastSeqRef.current) return;
    lastSeqRef.current = lastPressedMidi.seq;
    if (wonRoundRef.current) return;

    const expected = tune[cursor];
    if (expected === undefined) return;

    if (normalizePc(lastPressedMidi.midi) === normalizePc(expected)) {
      const nextCursor = cursor + 1;
      setCursor(nextCursor);
      setPeekHint(false);

      if (nextCursor >= tune.length) {
        wonRoundRef.current = true;
        const nextStreak = streak + 1;
        const nextLevel = nextStreak % 2 === 0 ? Math.min(3, level + 1) : level;
        setStreak(nextStreak);
        pianoEngine.playSuccessChime();
        const msg =
          nextLevel > level
            ? `Awesome ear! Streak ${nextStreak} — leveling up to ${nextLevel === 2 ? '4' : '5'} notes!`
            : `Nailed it! Streak ${nextStreak} — loading next tune…`;
        setFeedback({ kind: 'success', text: msg });
        onAnnounce(msg);

        nextTimerRef.current = window.setTimeout(() => {
          startNewRound(nextLevel);
        }, 1250);
      } else {
        setFeedback({
          kind: 'info',
          text: `Nice! Got ${formatMidiSimple(expected).name} (${nextCursor}/${tune.length}) — keep going!`,
        });
      }
    } else {
      const dir = expected > lastPressedMidi.midi ? 'higher (to the right ↑)' : 'lower (to the left ↓)';
      setFeedback({
        kind: 'info',
        text: `Close! That was ${formatMidiSimple(lastPressedMidi.midi).name} — try a little ${dir}, or tap Peek Hint.`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastPressedMidi]);

  return (
    <section className="info-card" aria-label="Echo the Tune ear game">
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="note-pill is-root" style={{ marginBlockEnd: '0.35rem' }}>
            Level {level} · {tune.length}-Note Tune
          </span>
          <h2 className="chord-title-lg" style={{ fontSize: '1.45rem' }}>
            Echo the Tune (By Ear)
          </h2>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Listen to the short melody on the home white keys ({level <= 2 ? 'C–G' : 'C–A'}), then
            play it back!
          </p>
        </div>
        <div className="stat-tile" style={{ alignItems: 'center' }}>
          <span className="field-label">Streak</span>
          <span className="stat-value">🔥 {streak}</span>
        </div>
      </div>

      <div className="note-pills" aria-label="Tune progress">
        {tune.map((midi, i) => {
          const solved = i < cursor;
          const isCurrent = i === cursor;
          return (
            <span
              key={`echo-${i}`}
              className={`note-pill ${solved ? 'is-hit' : isCurrent ? 'is-root' : ''}`}
            >
              {solved
                ? `✓ ${formatMidiSimple(midi).name}`
                : isCurrent && peekHint
                  ? `💡 ${formatMidiSimple(midi).name}`
                  : `#${i + 1} ?`}
            </span>
          );
        })}
      </div>

      <div className="controls-row">
        <button type="button" className="btn btn-primary" onClick={() => playCurrentTune()}>
          ▶ Play Tune
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          aria-pressed={peekHint}
          onClick={() => setPeekHint((v) => !v)}
        >
          {peekHint ? 'Hide Hint' : '💡 Peek Hint'}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => startNewRound(level)}
        >
          ↻ New Tune
        </button>
      </div>

      <div className={`feedback-banner ${feedback.kind === 'success' ? 'is-success' : 'is-info'}`} role="status">
        <span aria-hidden="true">{feedback.kind === 'success' ? '✓' : '♪'}</span>
        <span>{feedback.text}</span>
      </div>
    </section>
  );
}
