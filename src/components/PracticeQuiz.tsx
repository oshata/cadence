import { useCallback, useEffect, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import type { QuizStats } from '../hooks/useLocalProgress';
import {
  evaluateEarAnswer,
  evaluatePlayChordAnswer,
  evaluateStaffAnswer,
  generateQuizQuestion,
  type QuizDifficulty,
  type QuizMode,
  type QuizQuestion,
} from '../music/quiz';
import { formatMidiSimple, type ChordQualityId, type SpelledNote } from '../music/theory';
import { GrandStaff } from './GrandStaff';

interface PracticeQuizProps {
  activeNotes: ReadonlySet<number>;
  lastPressedMidi: { midi: number; seq: number } | null;
  stats: QuizStats;
  onRecordResult: (isCorrect: boolean, nextStreak: number) => void;
  onHighlightQuizNotes: (midis: number[], rootPc?: number, wrongMidi?: number) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

export function PracticeQuiz({
  activeNotes,
  lastPressedMidi,
  stats,
  onRecordResult,
  onHighlightQuizNotes,
  onPlaybackNotesChange,
  onAnnounce,
}: PracticeQuizProps) {
  const [mode, setMode] = useState<QuizMode>('play-chord');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('beginner');
  const [question, setQuestion] = useState<QuizQuestion>(() =>
    generateQuizQuestion('play-chord', 'beginner'),
  );
  const [hintLevel, setHintLevel] = useState(0);
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<'pending' | 'correct' | 'wrong' | 'wrong-octave'>('pending');
  const [message, setMessage] = useState<string>('');
  const [selectedEarOption, setSelectedEarOption] = useState<ChordQualityId | null>(null);
  const lastHandledSeqRef = useRef(0);
  const answeredRef = useRef(false);

  const loadNewQuestion = useCallback(
    (nextMode: QuizMode, nextDiff: QuizDifficulty, autoPlayEar: boolean) => {
      const q = generateQuizQuestion(nextMode, nextDiff);
      setQuestion(q);
      setHintLevel(0);
      setStatus('pending');
      setMessage('');
      setSelectedEarOption(null);
      answeredRef.current = false;
      onHighlightQuizNotes([]);

      if (autoPlayEar && q.mode === 'ear-chord') {
        pianoEngine.playChord(q.targetMidis, 1150, 26);
      }
    },
    [onHighlightQuizNotes],
  );

  // Sync hint / answer reveal highlights onto the piano keyboard
  useEffect(() => {
    if (question.mode === 'play-chord') {
      if (status === 'correct' || hintLevel >= 2) {
        onHighlightQuizNotes(question.targetMidis, question.rootPc);
      } else if (hintLevel === 1) {
        onHighlightQuizNotes([question.targetMidis[0]], question.rootPc);
      } else {
        onHighlightQuizNotes([]);
      }
    } else if (question.mode === 'ear-chord') {
      if (status !== 'pending') {
        onHighlightQuizNotes(question.targetMidis, question.rootPc);
      } else {
        onHighlightQuizNotes([]);
      }
    } else if (question.mode === 'read-staff') {
      if (status === 'correct' || hintLevel >= 1) {
        onHighlightQuizNotes([question.targetMidi], question.targetMidi % 12);
      } else {
        onHighlightQuizNotes([]);
      }
    }
  }, [hintLevel, onHighlightQuizNotes, question, status]);

  // Evaluate Play-the-Chord mode continuously from activeNotes
  useEffect(() => {
    if (question.mode !== 'play-chord' || answeredRef.current || activeNotes.size === 0) return;
    if (evaluatePlayChordAnswer(question, activeNotes)) {
      answeredRef.current = true;
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setStatus('correct');
      setMessage(`Spot on! You played ${question.fullName} (${question.symbol}).`);
      onRecordResult(true, nextStreak);
      onAnnounce(`Correct! ${question.fullName}`);
    }
  }, [activeNotes, onAnnounce, onRecordResult, question, streak]);

  // Evaluate Read-Staff mode on each fresh key press
  useEffect(() => {
    if (question.mode !== 'read-staff' || answeredRef.current || !lastPressedMidi) return;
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
    } else if (result === 'wrong-octave') {
      setStatus('wrong-octave');
      setMessage(
        `Right note letter, different octave! You pressed ${formatMidiSimple(lastPressedMidi.midi).label}. Try finding ${question.targetLabel}.`,
      );
      onHighlightQuizNotes([], undefined, lastPressedMidi.midi);
    } else {
      setStreak(0);
      setStatus('wrong');
      setMessage(
        `Not quite — you pressed ${formatMidiSimple(lastPressedMidi.midi).label}. Try again or reveal a hint.`,
      );
      onRecordResult(false, 0);
      onHighlightQuizNotes([], undefined, lastPressedMidi.midi);
    }
  }, [lastPressedMidi, onAnnounce, onHighlightQuizNotes, onRecordResult, question, streak]);

  const handleEarChoice = (choice: ChordQualityId) => {
    if (question.mode !== 'ear-chord' || answeredRef.current) return;
    answeredRef.current = true;
    setSelectedEarOption(choice);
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

  const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0;
  const staffTargetNotes: SpelledNote[] =
    question.mode === 'read-staff' ? [formatMidiSimple(question.targetMidi, 'sharp')] : [];

  return (
    <div className="section-stack">
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div className="controls-row">
          <div className="sub-switcher" role="group" aria-label="Quiz mode">
            <button
              type="button"
              className="chip"
              aria-pressed={mode === 'play-chord'}
              onClick={() => {
                setMode('play-chord');
                loadNewQuestion('play-chord', difficulty, false);
              }}
            >
              Play the Chord
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={mode === 'read-staff'}
              onClick={() => {
                setMode('read-staff');
                loadNewQuestion('read-staff', difficulty, false);
              }}
            >
              Sight-Read Staff
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={mode === 'ear-chord'}
              onClick={() => {
                setMode('ear-chord');
                loadNewQuestion('ear-chord', difficulty, false);
              }}
            >
              Ear Training
            </button>
          </div>

          <label className="control-field" htmlFor="quiz-diff">
            <span>Level</span>
            <select
              id="quiz-diff"
              value={difficulty}
              onChange={(e) => {
                const nextDiff = e.target.value as QuizDifficulty;
                setDifficulty(nextDiff);
                loadNewQuestion(mode, nextDiff, false);
              }}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>

        <div className="stats-row" aria-label="Quiz statistics">
          <div className="stat-tile">
            <span className="field-label">Streak</span>
            <span className="stat-value">{streak}</span>
          </div>
          <div className="stat-tile">
            <span className="field-label">Best</span>
            <span className="stat-value">{stats.bestStreak}</span>
          </div>
          <div className="stat-tile">
            <span className="field-label">Accuracy</span>
            <span className="stat-value">{stats.answered > 0 ? `${accuracy}%` : '—'}</span>
          </div>
        </div>
      </div>

      {/* Drill Card */}
      <div className="quiz-prompt-card">
        {question.mode === 'play-chord' && (
          <>
            <span className="field-label">Play this chord on the piano (any octave or inversion)</span>
            <div className="quiz-target">{question.fullName}</div>
            <p className="muted">Symbol: <strong>{question.symbol}</strong></p>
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
                onClick={() => loadNewQuestion(mode, difficulty, false)}
              >
                Next Question
              </button>
            </div>
          </>
        )}

        {question.mode === 'read-staff' && (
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
                onClick={() => loadNewQuestion(mode, difficulty, false)}
              >
                Next Note
              </button>
            </div>
          </>
        )}

        {question.mode === 'ear-chord' && (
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
                const isSelected = selectedEarOption === opt.qualityId;
                const isRight = status !== 'pending' && opt.qualityId === question.qualityId;
                return (
                  <button
                    key={opt.qualityId}
                    type="button"
                    className={`btn ${isRight ? 'btn-secondary' : ''}`}
                    aria-pressed={isSelected}
                    disabled={status !== 'pending'}
                    onClick={() => handleEarChoice(opt.qualityId)}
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
                onClick={() => loadNewQuestion(mode, difficulty, true)}
              >
                Next Chord ▶
              </button>
            )}
          </>
        )}

        {message && (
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
