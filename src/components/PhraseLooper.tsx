import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  buildMidiFileFromLoop,
  quantizeBeat,
  recordedNotesToSongDef,
  type QuantizeGrid,
  type RecordedNote,
} from '../music/looper';
import type { SongDef } from '../music/songs';

export interface LiveNoteEvent {
  midi: number;
  type: 'on' | 'off';
  velocity: number;
  seq: number;
}

interface PhraseLooperProps {
  bpm: number;
  metronomeEnabled: boolean;
  onToggleMetronome: () => void;
  lastNoteEvent: LiveNoteEvent | null;
  onPlaybackNotesChange: (midis: number[]) => void;
  onPracticeAsSong: (song: SongDef) => void;
  onAnnounce: (msg: string) => void;
}

export function PhraseLooper({
  bpm,
  metronomeEnabled,
  onToggleMetronome,
  lastNoteEvent,
  onPlaybackNotesChange,
  onPracticeAsSong,
  onAnnounce,
}: PhraseLooperProps) {
  const [bars, setBars] = useState(4);
  const [quantize, setQuantize] = useState<QuantizeGrid>(2);
  const [notes, setNotes] = useState<RecordedNote[]>([]);
  const [status, setStatus] = useState<'stopped' | 'playing' | 'recording'>('stopped');
  const [playheadBeat, setPlayheadBeat] = useState(0);
  const [takeCounter, setTakeCounter] = useState(1);

  const loopBeats = bars * 4;
  const rafRef = useRef(0);
  const lastSeqRef = useRef(0);
  const loopBeatRef = useRef(0);
  const activeHeldRef = useRef<Map<number, { startBeat: number; velocity: number }>>(new Map());
  const soundingIdsRef = useRef<Map<string, number>>(new Map());
  const lastMetroBeatRef = useRef(-1);
  const notesRef = useRef(notes);
  const bpmRef = useRef(bpm);
  const metroRef = useRef(metronomeEnabled);
  const loopBeatsRef = useRef(loopBeats);
  const quantizeRef = useRef(quantize);
  const statusRef = useRef(status);
  const takeRef = useRef(takeCounter);

  notesRef.current = notes;
  bpmRef.current = bpm;
  metroRef.current = metronomeEnabled;
  loopBeatsRef.current = loopBeats;
  quantizeRef.current = quantize;
  statusRef.current = status;
  takeRef.current = takeCounter;

  const stopSounding = () => {
    for (const midi of soundingIdsRef.current.values()) {
      pianoEngine.noteOff(midi);
    }
    soundingIdsRef.current.clear();
    onPlaybackNotesChange([]);
  };

  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      stopSounding();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Capture live notes from FM-1 / keyboard / pointer during Recording
  useEffect(() => {
    if (!lastNoteEvent || lastNoteEvent.seq === lastSeqRef.current) return;
    lastSeqRef.current = lastNoteEvent.seq;
    if (statusRef.current !== 'recording') return;

    if (lastNoteEvent.type === 'on') {
      activeHeldRef.current.set(lastNoteEvent.midi, {
        startBeat: loopBeatRef.current,
        velocity: lastNoteEvent.velocity,
      });
    } else {
      const started = activeHeldRef.current.get(lastNoteEvent.midi);
      if (!started) return;
      activeHeldRef.current.delete(lastNoteEvent.midi);

      const qStart = quantizeBeat(started.startBeat, quantizeRef.current, loopBeatsRef.current);
      let rawDur = loopBeatRef.current - started.startBeat;
      if (rawDur < 0) rawDur += loopBeatsRef.current;
      const durationBeats = Math.max(0.25, Math.round(rawDur * 100) / 100);

      const rec: RecordedNote = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        midi: lastNoteEvent.midi,
        startBeat: qStart,
        durationBeats,
        velocity: started.velocity,
        takeId: takeRef.current,
      };
      setNotes((prev) => [...prev, rec]);
    }
  }, [lastNoteEvent]);

  // Transport loop
  useEffect(() => {
    if (status === 'stopped') {
      window.cancelAnimationFrame(rafRef.current);
      stopSounding();
      activeHeldRef.current.clear();
      lastMetroBeatRef.current = -1;
      return;
    }

    let lastTs = 0;
    const tick = (ts: number) => {
      if (lastTs === 0) lastTs = ts;
      const dtSec = Math.min(0.08, (ts - lastTs) / 1000);
      lastTs = ts;

      const totalBeats = loopBeatsRef.current;
      const nextBeat = (loopBeatRef.current + (dtSec * bpmRef.current) / 60) % totalBeats;
      loopBeatRef.current = nextBeat;
      setPlayheadBeat(nextBeat);

      // Metronome click on integer beat crossings
      const intBeat = Math.floor(nextBeat);
      if (intBeat !== lastMetroBeatRef.current) {
        lastMetroBeatRef.current = intBeat;
        if (metroRef.current) {
          pianoEngine.playMetronomeClick(intBeat % 4 === 0);
        }
      }

      // Trigger recorded notes
      let changed = false;
      for (const n of notesRef.current) {
        const end = n.startBeat + Math.min(n.durationBeats, totalBeats - 0.1);
        const isActive =
          end <= totalBeats
            ? nextBeat >= n.startBeat && nextBeat < end
            : nextBeat >= n.startBeat || nextBeat < end - totalBeats;
        const already = soundingIdsRef.current.has(n.id);
        if (isActive && !already) {
          pianoEngine.noteOn(n.midi, n.velocity);
          soundingIdsRef.current.set(n.id, n.midi);
          changed = true;
        } else if (!isActive && already) {
          pianoEngine.noteOff(n.midi);
          soundingIdsRef.current.delete(n.id);
          changed = true;
        }
      }
      if (changed) {
        onPlaybackNotesChange(Array.from(soundingIdsRef.current.values()));
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      stopSounding();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const toggleRecord = () => {
    if (status === 'recording') {
      setStatus('playing');
      onAnnounce('Stopped recording, continuing loop playback');
    } else {
      if (status === 'stopped') {
        loopBeatRef.current = 0;
        setPlayheadBeat(0);
      }
      setTakeCounter((t) => t + 1);
      setStatus('recording');
      onAnnounce('Recording phrase loop');
    }
  };

  const togglePlay = () => {
    if (status !== 'stopped') {
      setStatus('stopped');
    } else {
      loopBeatRef.current = 0;
      setPlayheadBeat(0);
      setStatus('playing');
    }
  };

  const undoLastTake = () => {
    if (notes.length === 0) return;
    const maxTake = Math.max(...notes.map((n) => n.takeId));
    setNotes((prev) => prev.filter((n) => n.takeId !== maxTake));
    onAnnounce('Undid last recorded take');
  };

  const exportMidi = () => {
    if (notes.length === 0) return;
    const bytes = buildMidiFileFromLoop(notes, bpm, 'Cadence Loop');
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-loop-${bpm}bpm.mid`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onAnnounce('Exported loop as .mid file');
  };

  const { minMidi, maxMidi } = useMemo(() => {
    if (notes.length === 0) return { minMidi: 48, maxMidi: 72 };
    const vals = notes.map((n) => n.midi);
    return {
      minMidi: Math.max(24, Math.min(...vals) - 2),
      maxMidi: Math.min(96, Math.max(...vals) + 2),
    };
  }, [notes]);
  const pitchSpan = Math.max(12, maxMidi - minMidi + 1);

  return (
    <div className="info-card">
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 className="chord-title-lg" style={{ fontSize: '1.35rem' }}>
            Phrase Looper &amp; Recorder
          </h2>
          <p className="muted" style={{ fontSize: '0.82rem' }}>
            Record chords from your FM-1 or keyboard, loop them to jam scales over, or export as{' '}
            <code>.mid</code>.
          </p>
        </div>
        <div className="controls-row">
          <button
            type="button"
            className={`btn btn-sm ${status === 'recording' ? 'btn-danger' : 'btn-primary'}`}
            aria-pressed={status === 'recording'}
            onClick={toggleRecord}
          >
            {status === 'recording' ? '■ Stop Rec' : '● Record / Overdub'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            disabled={notes.length === 0 && status === 'stopped'}
            onClick={togglePlay}
          >
            {status === 'playing' ? '■ Stop' : '▶ Play Loop'}
          </button>
        </div>
      </div>

      <div className="controls-row">
        <label className="control-field" htmlFor="loop-bars">
          <span>Bars</span>
          <select
            id="loop-bars"
            value={bars}
            disabled={status !== 'stopped'}
            onChange={(e) => setBars(Number(e.target.value))}
          >
            <option value={2}>2 Bars (8 beats)</option>
            <option value={4}>4 Bars (16 beats)</option>
            <option value={8}>8 Bars (32 beats)</option>
          </select>
        </label>

        <label className="control-field" htmlFor="loop-quant">
          <span>Quantize</span>
          <select
            id="loop-quant"
            value={quantize}
            onChange={(e) => setQuantize(Number(e.target.value) as QuantizeGrid)}
          >
            <option value={0}>Off (Free feel)</option>
            <option value={2}>1/8 Notes</option>
            <option value={4}>1/16 Notes</option>
          </select>
        </label>

        <button
          type="button"
          className="btn btn-sm btn-toggle"
          aria-pressed={metronomeEnabled}
          onClick={onToggleMetronome}
        >
          Click {metronomeEnabled ? 'On' : 'Off'}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          disabled={notes.length === 0}
          onClick={undoLastTake}
        >
          Undo Take
        </button>
        <button
          type="button"
          className="btn btn-sm btn-danger"
          disabled={notes.length === 0}
          onClick={() => {
            setStatus('stopped');
            setNotes([]);
          }}
        >
          Clear
        </button>
      </div>

      {/* SVG Piano-Roll Loop Timeline */}
      <svg
        viewBox="0 0 600 130"
        className="looper-svg"
        role="img"
        aria-label={`Phrase looper timeline, ${notes.length} recorded notes across ${bars} bars`}
      >
        <title>Phrase Looper Piano Roll</title>
        <rect x="0" y="0" width="600" height="130" rx="8" className="looper-bg" />
        {/* Vertical beat & bar lines */}
        {Array.from({ length: loopBeats + 1 }, (_, b) => {
          const x = (b / loopBeats) * 600;
          const isBar = b % 4 === 0;
          return (
            <line
              key={`b-${b}`}
              x1={x}
              y1={0}
              x2={x}
              y2={130}
              className={isBar ? 'looper-bar-line' : 'looper-beat-line'}
            />
          );
        })}
        {/* Recorded note rectangles */}
        {notes.map((n) => {
          const x = (n.startBeat / loopBeats) * 600;
          const w = Math.max(6, (n.durationBeats / loopBeats) * 600);
          const normY = 1 - (n.midi - minMidi) / pitchSpan;
          const y = 10 + normY * 104;
          return (
            <rect key={n.id} x={x} y={y} width={w} height={8} rx={3} className="looper-note" />
          );
        })}
        {/* Playhead */}
        {status !== 'stopped' && (
          <line
            x1={(playheadBeat / loopBeats) * 600}
            y1={0}
            x2={(playheadBeat / loopBeats) * 600}
            y2={130}
            className="looper-playhead"
          />
        )}
      </svg>

      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <span className="muted" style={{ fontSize: '0.8rem' }}>
          {notes.length} note{notes.length === 1 ? '' : 's'} recorded · {bpm} BPM
        </span>
        <div className="controls-row">
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            disabled={notes.length === 0}
            onClick={() => onPracticeAsSong(recordedNotesToSongDef(notes, bpm, loopBeats))}
          >
            Practice in Songs
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={notes.length === 0}
            onClick={exportMidi}
          >
            Export .mid
          </button>
        </div>
      </div>
    </div>
  );
}
