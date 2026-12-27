import { useEffect, useMemo, useRef, useState } from 'react';
import { grooveEngine } from '../audio/grooveEngine';
import { pianoEngine } from '../audio/pianoEngine';
import {
  JAM_VIBES,
  evaluateImprovNote,
  resolveImprovBarGuide,
  type ImprovBarGuide,
} from '../music/improv';
import type { LiveNoteEvent } from './PhraseLooper';

interface ImprovPlaygroundProps {
  lastNoteEvent: LiveNoteEvent | null;
  onHighlightImprov: (guide: ImprovBarGuide | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

export function ImprovPlayground({
  lastNoteEvent,
  onHighlightImprov,
  onPlaybackNotesChange,
  onAnnounce,
}: ImprovPlaygroundProps) {
  const [vibeId, setVibeId] = useState(JAM_VIBES[0].id);
  const [bpm, setBpm] = useState(JAM_VIBES[0].defaultBpm);
  const [withGroove, setWithGroove] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);
  const [isJamming, setIsJamming] = useState(false);
  const [soloStats, setSoloStats] = useState({ total: 0, inScale: 0, guideHits: 0 });
  const [lastHitFeedback, setLastHitFeedback] = useState<'guide' | 'scale' | 'outside' | null>(null);

  const vibe = useMemo(
    () => JAM_VIBES.find((v) => v.id === vibeId) ?? JAM_VIBES[0],
    [vibeId],
  );
  const currentGuide = useMemo(
    () => resolveImprovBarGuide(vibe, stepIdx),
    [vibe, stepIdx],
  );

  const timerRef = useRef<number | null>(null);
  const lastSeqRef = useRef(0);
  const bpmRef = useRef(bpm);
  const vibeRef = useRef(vibe);
  const currentGuideRef = useRef(currentGuide);
  bpmRef.current = bpm;
  vibeRef.current = vibe;
  currentGuideRef.current = currentGuide;

  useEffect(() => {
    onHighlightImprov(currentGuide);
    return () => {
      onHighlightImprov(null);
    };
  }, [currentGuide, onHighlightImprov]);

  const stopJam = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    grooveEngine.stop();
    pianoEngine.releaseAll();
    onPlaybackNotesChange([]);
    setIsJamming(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      grooveEngine.stop();
      onPlaybackNotesChange([]);
    };
  }, [onPlaybackNotesChange]);

  // Evaluate live improv solo notes played by user
  useEffect(() => {
    if (!lastNoteEvent || lastNoteEvent.type !== 'on' || lastNoteEvent.seq === lastSeqRef.current) {
      return;
    }
    lastSeqRef.current = lastNoteEvent.seq;
    const hit = evaluateImprovNote(lastNoteEvent.midi, currentGuideRef.current);
    setLastHitFeedback(hit);
    setSoloStats((prev) => ({
      total: prev.total + 1,
      inScale: prev.inScale + (hit !== 'outside' ? 1 : 0),
      guideHits: prev.guideHits + (hit === 'guide' ? 1 : 0),
    }));
  }, [lastNoteEvent]);

  const runBar = (idx: number) => {
    const activeVibe = vibeRef.current;
    const guide = resolveImprovBarGuide(activeVibe, idx);
    setStepIdx(guide.stepIndex);
    const barMs = (60000 / bpmRef.current) * guide.step.beats;

    // Play warm background backing pad chord quietly so user's solo shines on top
    pianoEngine.playChord(
      [guide.bassMidi, ...guide.rhMidis.slice(0, 3)],
      Math.max(400, barMs - 80),
      22,
    );

    timerRef.current = window.setTimeout(() => {
      runBar((guide.stepIndex + 1) % activeVibe.steps.length);
    }, barMs);
  };

  const toggleJam = () => {
    if (isJamming) {
      stopJam();
      onAnnounce('Stopped improv jam');
      return;
    }
    setSoloStats({ total: 0, inScale: 0, guideHits: 0 });
    setLastHitFeedback(null);
    setIsJamming(true);
    if (withGroove) {
      grooveEngine.start(vibe.recommendedGroove, bpm);
    }
    runBar(stepIdx);
    onAnnounce(`Started ${vibe.name} improv jam`);
  };

  const handleSelectVibe = (id: string) => {
    stopJam();
    const next = JAM_VIBES.find((v) => v.id === id) ?? JAM_VIBES[0];
    setVibeId(next.id);
    setBpm(next.defaultBpm);
    setStepIdx(0);
    setSoloStats({ total: 0, inScale: 0, guideHits: 0 });
    setLastHitFeedback(null);
  };

  const inScalePct =
    soloStats.total > 0 ? Math.round((soloStats.inScale / soloStats.total) * 100) : 100;

  return (
    <div className="section-stack">
      <div className="explorer-grid">
        <div className="section-stack">
          <div className="field-block">
            <span className="field-label">1. Pick a Jam Vibe</span>
            <div className="progression-presets">
              {JAM_VIBES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className="preset-card"
                  aria-pressed={v.id === vibe.id}
                  onClick={() => handleSelectVibe(v.id)}
                >
                  <span className="preset-genre">{v.genre}</span>
                  <span className="preset-name">{v.name}</span>
                  <span className="preset-roman">{v.steps.map((s) => s.symbol).join(' – ')}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="why-box">
            <span className="field-label">
              Active Bar Guide · {currentGuide.step.symbol} ({currentGuide.step.roman})
            </span>
            <p style={{ fontSize: '0.88rem' }}>{currentGuide.step.tip}</p>
            <p className="muted" style={{ fontSize: '0.76rem' }}>
              <strong>Magenta ★ keys</strong> = sweet-spot 3rd &amp; 7th chord tones ·{' '}
              <strong>Cyan keys</strong> = safe {vibe.scaleLabel} solo notes.
            </p>
          </div>
        </div>

        <aside className="info-card" aria-label="Improv jam controls">
          <div>
            <h2 className="chord-title-lg" style={{ fontSize: '1.45rem' }}>
              {vibe.name}
            </h2>
            <p className="muted">
              {vibe.scaleLabel} · {bpm} BPM
            </p>
          </div>

          <p className="muted" style={{ fontSize: '0.82rem' }}>
            {vibe.description}
          </p>

          <div className="controls-row">
            <button type="button" className="btn btn-primary" onClick={toggleJam}>
              {isJamming ? '■ Stop Jam' : '▶ Start Jam'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-toggle"
              aria-pressed={withGroove}
              onClick={() => {
                const next = !withGroove;
                setWithGroove(next);
                if (isJamming) {
                  if (next) grooveEngine.start(vibe.recommendedGroove, bpm);
                  else grooveEngine.stop();
                }
              }}
            >
              Groove {withGroove ? 'On' : 'Off'}
            </button>
          </div>

          <label className="control-field" htmlFor="improv-bpm-slider">
            <span>{bpm} BPM</span>
            <input
              id="improv-bpm-slider"
              style={{ flex: 1 }}
              type="range"
              min="64"
              max="144"
              step="2"
              value={bpm}
              onChange={(e) => {
                const next = Number(e.target.value);
                setBpm(next);
                if (isJamming && withGroove) grooveEngine.setBpm(next);
              }}
            />
          </label>

          <div className="stats-row" aria-label="Live solo metrics">
            <div className="stat-tile">
              <span className="field-label">Solo Notes</span>
              <span className="stat-value">{soloStats.total}</span>
            </div>
            <div className="stat-tile">
              <span className="field-label">In Scale</span>
              <span className="stat-value">{soloStats.total > 0 ? `${inScalePct}%` : '—'}</span>
            </div>
            <div className="stat-tile">
              <span className="field-label">Guide ★</span>
              <span className="stat-value">{soloStats.guideHits}</span>
            </div>
          </div>

          {lastHitFeedback && (
            <div
              className={`feedback-banner ${
                lastHitFeedback === 'guide'
                  ? 'is-success'
                  : lastHitFeedback === 'scale'
                    ? 'is-info'
                    : 'is-error'
              }`}
            >
              <span aria-hidden="true">
                {lastHitFeedback === 'guide' ? '★' : lastHitFeedback === 'scale' ? '♪' : '~'}
              </span>
              <span>
                {lastHitFeedback === 'guide'
                  ? `Sweet-spot guide tone on ${currentGuide.step.symbol}!`
                  : lastHitFeedback === 'scale'
                    ? `In-scale tone (${vibe.scaleLabel})`
                    : 'Chromatic tension — resolve up or down a half-step!'}
              </span>
            </div>
          )}
        </aside>
      </div>

      {/* Live Chord Progression Strip */}
      <div className="timeline-strip">
        {vibe.steps.map((st, idx) => {
          const isActive = idx === currentGuide.stepIndex;
          return (
            <button
              key={`${vibe.id}-${idx}-${st.symbol}`}
              type="button"
              className={`timeline-step ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => {
                setStepIdx(idx);
                const g = resolveImprovBarGuide(vibe, idx);
                pianoEngine.playChord([g.bassMidi, ...g.rhMidis], 900, 18, onPlaybackNotesChange);
              }}
            >
              <span className="step-roman">{st.roman}</span>
              <span className="step-symbol">{st.symbol}</span>
              <span className="step-sub">{st.beats} beats</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
