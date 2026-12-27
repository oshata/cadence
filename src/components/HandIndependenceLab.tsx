import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  INDEPENDENCE_DRILLS,
  evaluateIndependenceHit,
} from '../music/handIndependence';
import { formatMidiSimple } from '../music/theory';
import type { LiveNoteEvent } from './PhraseLooper';

export interface IndependenceKeyGuide {
  lhMidi?: number;
  rhMidi?: number;
}

interface HandIndependenceLabProps {
  lastNoteEvent: LiveNoteEvent | null;
  onHighlightGuide: (guide: IndependenceKeyGuide | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

export function HandIndependenceLab({
  lastNoteEvent,
  onHighlightGuide,
  onPlaybackNotesChange,
  onAnnounce,
}: HandIndependenceLabProps) {
  const [drillId, setDrillId] = useState(INDEPENDENCE_DRILLS[0].id);
  const [bpm, setBpm] = useState(INDEPENDENCE_DRILLS[0].defaultBpm);
  const [handFocus, setHandFocus] = useState<'both' | 'lh' | 'rh'>('both');
  const [runMode, setRunMode] = useState<'stopped' | 'demo' | 'practice'>('stopped');
  const [activeSub, setActiveSub] = useState(0);
  const [stats, setStats] = useState({ lhHits: 0, lhTotal: 0, rhHits: 0, rhTotal: 0 });
  const [lastFeedback, setLastFeedback] = useState<string>('');

  const drill = useMemo(
    () => INDEPENDENCE_DRILLS.find((d) => d.id === drillId) ?? INDEPENDENCE_DRILLS[0],
    [drillId],
  );

  const timerRef = useRef<number | null>(null);
  const subRef = useRef(0);
  const lastSeqRef = useRef(0);
  const bpmRef = useRef(bpm);
  const drillRef = useRef(drill);
  const focusRef = useRef(handFocus);
  const modeRef = useRef(runMode);

  bpmRef.current = bpm;
  drillRef.current = drill;
  focusRef.current = handFocus;
  modeRef.current = runMode;

  const stop = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setRunMode('stopped');
    pianoEngine.releaseAll();
    onPlaybackNotesChange([]);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      onHighlightGuide(null);
      onPlaybackNotesChange([]);
    };
  }, [onHighlightGuide, onPlaybackNotesChange]);

  // Update highlighted LH (cyan) & RH (magenta) keys on active subdivision
  useEffect(() => {
    const step = drill.steps[activeSub % drill.totalSubdivisions];
    if (!step) {
      onHighlightGuide(null);
      return;
    }
    onHighlightGuide({
      lhMidi: handFocus !== 'rh' ? step.lhMidi : undefined,
      rhMidi: handFocus !== 'lh' ? step.rhMidi : undefined,
    });
  }, [activeSub, drill, handFocus, onHighlightGuide]);

  // Evaluate live user notes in Practice mode
  useEffect(() => {
    if (!lastNoteEvent || lastNoteEvent.type !== 'on' || lastNoteEvent.seq === lastSeqRef.current) {
      return;
    }
    lastSeqRef.current = lastNoteEvent.seq;
    if (modeRef.current !== 'practice') return;

    const evalRes = evaluateIndependenceHit(lastNoteEvent.midi, subRef.current, drillRef.current);
    setStats((prev) => ({
      lhHits: prev.lhHits + (evalRes.hand === 'lh' && evalRes.matched ? 1 : 0),
      lhTotal: prev.lhTotal + (evalRes.hand === 'lh' ? 1 : 0),
      rhHits: prev.rhHits + (evalRes.hand === 'rh' && evalRes.matched ? 1 : 0),
      rhTotal: prev.rhTotal + (evalRes.hand === 'rh' ? 1 : 0),
    }));
    setLastFeedback(
      evalRes.matched
        ? `✓ Clean ${evalRes.hand.toUpperCase()} lock (${formatMidiSimple(lastNoteEvent.midi).label})`
        : `${evalRes.hand.toUpperCase()} timing slip — aim for ${
            evalRes.expectedMidi ? formatMidiSimple(evalRes.expectedMidi).label : 'the highlighted pulse'
          }`,
    );
  }, [lastNoteEvent]);

  const startLoop = (nextMode: 'demo' | 'practice') => {
    stop();
    setStats({ lhHits: 0, lhTotal: 0, rhHits: 0, rhTotal: 0 });
    setLastFeedback('');
    setRunMode(nextMode);
    subRef.current = 0;
    setActiveSub(0);

    const tick = (subIdx: number) => {
      const d = drillRef.current;
      const idx = subIdx % d.totalSubdivisions;
      subRef.current = idx;
      setActiveSub(idx);
      const step = d.steps[idx];

      if (idx % d.subdivisionsPerBeat === 0) {
        pianoEngine.playMetronomeClick(idx === 0);
      }

      if (nextMode === 'demo' && step) {
        const toPlay: number[] = [];
        if (focusRef.current !== 'rh' && step.lhMidi !== undefined) toPlay.push(step.lhMidi);
        if (focusRef.current !== 'lh' && step.rhMidi !== undefined) toPlay.push(step.rhMidi);
        if (toPlay.length > 0) {
          pianoEngine.playChord(
            toPlay,
            Math.max(180, (60000 / bpmRef.current / d.subdivisionsPerBeat) * 0.9),
            0,
            onPlaybackNotesChange,
          );
        }
      }

      const stepMs = 60000 / bpmRef.current / d.subdivisionsPerBeat;
      timerRef.current = window.setTimeout(() => tick(idx + 1), stepMs);
    };

    tick(0);
    onAnnounce(
      nextMode === 'demo'
        ? `Demonstrating ${drill.name}`
        : `Practicing ${drill.name} at ${bpm} BPM`,
    );
  };

  const lhAcc = stats.lhTotal > 0 ? Math.round((stats.lhHits / stats.lhTotal) * 100) : 100;
  const rhAcc = stats.rhTotal > 0 ? Math.round((stats.rhHits / stats.rhTotal) * 100) : 100;

  return (
    <div className="section-stack">
      <div className="explorer-grid">
        <div className="section-stack">
          <div className="field-block">
            <span className="field-label">1. Choose Coordination Drill</span>
            <div className="progression-presets">
              {INDEPENDENCE_DRILLS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="preset-card"
                  aria-pressed={d.id === drill.id}
                  onClick={() => {
                    stop();
                    setDrillId(d.id);
                    setBpm(d.defaultBpm);
                    setActiveSub(0);
                    setStats({ lhHits: 0, lhTotal: 0, rhHits: 0, rhTotal: 0 });
                    setLastFeedback('');
                  }}
                >
                  <span className="preset-genre">
                    {d.level} · {d.feel}
                  </span>
                  <span className="preset-name">{d.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Split-Hand Visual Rhythm Grid */}
          <div className="indep-grid-card" aria-label="Split-hand rhythm coordination lanes">
            <div className="indep-lane">
              <span className="indep-lane-label is-rh">RH</span>
              <div
                className="indep-steps"
                style={{ gridTemplateColumns: `repeat(${drill.totalSubdivisions}, minmax(0, 1fr))` }}
              >
                {drill.steps.map((st) => {
                  const isActive = st.subdivision === activeSub;
                  const hasNote = handFocus !== 'lh' && st.rhMidi !== undefined;
                  return (
                    <div
                      key={`rh-${st.subdivision}`}
                      className={`indep-cell ${hasNote ? 'has-rh' : ''} ${isActive ? 'is-cursor' : ''}`}
                    >
                      <span className="indep-sub-label">{st.label}</span>
                      <strong>
                        {hasNote && st.rhMidi !== undefined ? formatMidiSimple(st.rhMidi).name : '·'}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="indep-lane">
              <span className="indep-lane-label is-lh">LH</span>
              <div
                className="indep-steps"
                style={{ gridTemplateColumns: `repeat(${drill.totalSubdivisions}, minmax(0, 1fr))` }}
              >
                {drill.steps.map((st) => {
                  const isActive = st.subdivision === activeSub;
                  const hasNote = handFocus !== 'rh' && st.lhMidi !== undefined;
                  return (
                    <div
                      key={`lh-${st.subdivision}`}
                      className={`indep-cell ${hasNote ? 'has-lh' : ''} ${isActive ? 'is-cursor' : ''}`}
                    >
                      <span className="indep-sub-label">{st.label}</span>
                      <strong>
                        {hasNote && st.lhMidi !== undefined ? formatMidiSimple(st.lhMidi).name : '·'}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="why-box">
            <span className="field-label">Coordination Tip</span>
            <p style={{ fontSize: '0.86rem' }}>{drill.tip}</p>
          </div>
        </div>

        <aside className="info-card" aria-label="Hand independence controls">
          <div>
            <h2 className="chord-title-lg" style={{ fontSize: '1.4rem' }}>
              {drill.name}
            </h2>
            <p className="muted">{drill.description}</p>
          </div>

          <div className="controls-row">
            <button
              type="button"
              className={`btn btn-sm ${runMode === 'practice' ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => (runMode === 'practice' ? stop() : startLoop('practice'))}
            >
              {runMode === 'practice' ? '■ Stop Practice' : '▶ Practice Drill'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${runMode === 'demo' ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() => (runMode === 'demo' ? stop() : startLoop('demo'))}
            >
              {runMode === 'demo' ? '■ Stop Demo' : '▶ Demo Hands'}
            </button>
          </div>

          <div className="sub-switcher" role="group" aria-label="Isolate hand">
            <button
              type="button"
              className="chip"
              aria-pressed={handFocus === 'both'}
              onClick={() => setHandFocus('both')}
            >
              Both Hands
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={handFocus === 'lh'}
              onClick={() => setHandFocus('lh')}
            >
              LH Only
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={handFocus === 'rh'}
              onClick={() => setHandFocus('rh')}
            >
              RH Only
            </button>
          </div>

          <label className="control-field" htmlFor="indep-bpm-slider">
            <span>{bpm} BPM</span>
            <input
              id="indep-bpm-slider"
              style={{ flex: 1 }}
              type="range"
              min="50"
              max="124"
              step="2"
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
            />
          </label>

          <div className="stats-row" aria-label="Split-hand accuracy">
            <div className="stat-tile">
              <span className="field-label">LH Lock</span>
              <span className="stat-value">{stats.lhTotal > 0 ? `${lhAcc}%` : '—'}</span>
            </div>
            <div className="stat-tile">
              <span className="field-label">RH Lock</span>
              <span className="stat-value">{stats.rhTotal > 0 ? `${rhAcc}%` : '—'}</span>
            </div>
          </div>

          {lastFeedback && (
            <div className="feedback-banner is-info">
              <span aria-hidden="true">♪</span>
              <span>{lastFeedback}</span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
