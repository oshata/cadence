import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import { computeKeyboardLayout, type KeyboardLayoutMode } from '../music/keyboardLayout';
import { parseMidiFile } from '../music/midiFileParser';
import { fitNotesToRange } from '../music/smartFit';
import {
  SONGS,
  checkSongCheckpoint,
  filterSongNotes,
  groupSongCheckpoints,
  type HandFilter,
  type SongCheckpoint,
  type SongDef,
  type SongNoteEvent,
} from '../music/songs';
import { formatMidiSimple } from '../music/theory';

export type SongPracticeMode = 'wait' | 'listen';

export interface SongSessionState {
  songId: string;
  mode: SongPracticeMode;
  handFilter: HandFilter;
  tempoScale: number;
  isPlaying: boolean;
  currentBeat: number;
  matchedCount: number;
  totalCheckpoints: number;
  finished: boolean;
  currentCheckpoint: SongCheckpoint | null;
}

interface FallingNotesControlsProps {
  session: SongSessionState;
  importedSongs: readonly SongDef[];
  smartFitEnabled: boolean;
  smartFitFoldedCount: number;
  layoutMode: KeyboardLayoutMode;
  onToggleSmartFit: () => void;
  onImportMidiSong: (song: SongDef) => void;
  onDeleteImportedSong: (songId: string) => void;
  onSelectSong: (songId: string) => void;
  onModeChange: (mode: SongPracticeMode) => void;
  onHandFilterChange: (filter: HandFilter) => void;
  onTempoScaleChange: (scale: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
}

export function FallingNotesControls({
  session,
  importedSongs,
  smartFitEnabled,
  smartFitFoldedCount,
  layoutMode,
  onToggleSmartFit,
  onImportMidiSong,
  onDeleteImportedSong,
  onSelectSong,
  onModeChange,
  onHandFilterChange,
  onTempoScaleChange,
  onTogglePlay,
  onRestart,
}: FallingNotesControlsProps) {
  const [importNotice, setImportNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const allSongs = useMemo(() => [...importedSongs, ...SONGS], [importedSongs]);
  const song = allSongs.find((s) => s.id === session.songId) ?? SONGS[0];
  const pct =
    session.totalCheckpoints > 0
      ? Math.round((session.matchedCount / session.totalCheckpoints) * 100)
      : 0;

  const handleMidiUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const result = parseMidiFile(buf, file.name);
      onImportMidiSong(result.song);
      onSelectSong(result.song.id);
      setImportNotice({
        kind: 'success',
        text: `Imported "${result.song.title}" (${result.song.notes.length} notes${
          result.trimmedCount > 0 ? `, trimmed ${result.trimmedCount}` : ''
        }).`,
      });
    } catch (err) {
      setImportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not parse MIDI file.',
      });
    }
  };

  return (
    <div className="explorer-grid">
      <div className="section-stack">
        <div className="field-block">
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <span className="field-label">1. Select Song or Import .mid</span>
            <label className="btn btn-secondary btn-sm">
              Import .mid File
              <input
                type="file"
                accept=".mid,.midi,audio/midi"
                className="visually-hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleMidiUpload(file);
                }}
              />
            </label>
          </div>
          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Want to learn Final Fantasy, Chrono Trigger, or pop piano songs? Import any local{' '}
            <code>.mid</code> arrangement above — it stays private in your browser and works with
            Wait-for-Me &amp; 27-Key Smart Fit.
          </p>
          {importNotice && (
            <div className={`feedback-banner ${importNotice.kind === 'success' ? 'is-success' : 'is-error'}`}>
              <span aria-hidden="true">{importNotice.kind === 'success' ? '✓' : '✕'}</span>
              <span>{importNotice.text}</span>
            </div>
          )}
          <div className="progression-presets">
            {allSongs.map((s) => {
              const isImported = s.id.startsWith('imported-');
              return (
                <div key={s.id} className="preset-card-wrap">
                  <button
                    type="button"
                    className="preset-card"
                    aria-pressed={session.songId === s.id}
                    onClick={() => onSelectSong(s.id)}
                  >
                    <span className="preset-genre">
                      {s.level} · {s.keyLabel}
                    </span>
                    <span className="preset-name">{s.title}</span>
                    <span className="preset-roman">{s.composer}</span>
                  </button>
                  {isImported && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger preset-del-btn"
                      aria-label={`Delete ${s.title}`}
                      onClick={() => onDeleteImportedSong(s.id)}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="controls-row">
          <div className="sub-switcher" role="group" aria-label="Practice mode">
            <button
              type="button"
              className="chip"
              aria-pressed={session.mode === 'wait'}
              onClick={() => onModeChange('wait')}
            >
              Wait-for-Me
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={session.mode === 'listen'}
              onClick={() => onModeChange('listen')}
            >
              Watch &amp; Listen
            </button>
          </div>

          <div className="sub-switcher" role="group" aria-label="Hand filter">
            <button
              type="button"
              className="chip"
              aria-pressed={session.handFilter === 'both'}
              onClick={() => onHandFilterChange('both')}
            >
              Both Hands
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={session.handFilter === 'rh'}
              onClick={() => onHandFilterChange('rh')}
            >
              Right Hand
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={session.handFilter === 'lh'}
              onClick={() => onHandFilterChange('lh')}
            >
              Left Hand
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-toggle"
            aria-pressed={smartFitEnabled}
            onClick={onToggleSmartFit}
          >
            {layoutMode === '27-fm1' ? 'FM-1 Smart Fit' : 'Range Smart Fit'}:{' '}
            {smartFitEnabled ? 'On' : 'Off'}
            {smartFitEnabled && smartFitFoldedCount > 0 ? ` (${smartFitFoldedCount} folded)` : ''}
          </button>
        </div>
      </div>

      <aside className="info-card" aria-label="Song playback controls">
        <div>
          <h2 className="chord-title-lg" style={{ fontSize: '1.5rem' }}>
            {song.title}
          </h2>
          <p className="muted">
            {song.composer} · {song.keyLabel} · {Math.round(song.bpm * session.tempoScale)} BPM
          </p>
        </div>

        <div className="controls-row">
          <button type="button" className="btn btn-primary" onClick={onTogglePlay}>
            {session.isPlaying ? '❚❚ Pause' : session.finished ? '↻ Play Again' : '▶ Start'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onRestart}>
            Restart
          </button>
        </div>

        <div className="controls-row">
          <label className="control-field" htmlFor="tempo-scale-slider">
            <span>Speed: {Math.round(session.tempoScale * 100)}%</span>
            <input
              id="tempo-scale-slider"
              type="range"
              min="0.5"
              max="1.25"
              step="0.05"
              value={session.tempoScale}
              onChange={(e) => onTempoScaleChange(Number(e.target.value))}
            />
          </label>
        </div>

        <div>
          <div className="muted" style={{ fontSize: '0.76rem', marginBlockEnd: '0.2rem' }}>
            {session.mode === 'wait'
              ? `Matched ${session.matchedCount} of ${session.totalCheckpoints} steps (${pct}%)`
              : `Beat ${Math.min(song.totalBeats, Math.floor(session.currentBeat) + 1)} / ${song.totalBeats}`}
          </div>
          <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Song progress">
            <div
              className="progress-fill"
              style={{
                inlineSize: `${
                  session.mode === 'wait'
                    ? pct
                    : Math.min(100, Math.round((session.currentBeat / song.totalBeats) * 100))
                }%`,
              }}
            />
          </div>
        </div>

        <div className={`feedback-banner ${session.finished ? 'is-success' : 'is-info'}`}>
          <span aria-hidden="true">{session.finished ? '✓' : '♪'}</span>
          <span>
            {session.finished
              ? `Finished ${song.title}! Click Play Again to replay.`
              : session.currentCheckpoint
                ? `Next: ${session.currentCheckpoint.chordLabel ? `${session.currentCheckpoint.chordLabel} · ` : ''}${session.currentCheckpoint.midis
                    .map((m) => formatMidiSimple(m).label)
                    .join(', ')}`
                : 'Press Start to guide falling notes onto your keys.'}
          </span>
        </div>
      </aside>
    </div>
  );
}

interface FallingNotesRollProps {
  song: SongDef;
  mode: SongPracticeMode;
  handFilter: HandFilter;
  smartFitEnabled: boolean;
  tempoScale: number;
  isPlaying: boolean;
  restartToken: number;
  startMidi: number;
  layoutMode: KeyboardLayoutMode;
  activeNotes: ReadonlySet<number>;
  onSmartFitInfo?: (foldedCount: number) => void;
  onProgressUpdate: (update: {
    currentBeat: number;
    matchedCount: number;
    totalCheckpoints: number;
    finished: boolean;
    currentCheckpoint: SongCheckpoint | null;
  }) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onFinished: () => void;
  onAnnounce: (msg: string) => void;
}

const LOOKAHEAD_BEATS = 3.6;

export function FallingNotesRoll({
  song,
  mode,
  handFilter,
  smartFitEnabled,
  tempoScale,
  isPlaying,
  restartToken,
  startMidi,
  layoutMode,
  activeNotes,
  onSmartFitInfo,
  onProgressUpdate,
  onPlaybackNotesChange,
  onFinished,
  onAnnounce,
}: FallingNotesRollProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderVisible, setRenderVisible] = useState(true);

  const layout = useMemo(() => computeKeyboardLayout(startMidi, layoutMode), [startMidi, layoutMode]);
  const { filteredNotes, foldedCount } = useMemo(() => {
    const base = filterSongNotes(song, handFilter);
    if (!smartFitEnabled) return { filteredNotes: base, foldedCount: 0 };
    const fitted = fitNotesToRange(base, layout.startMidi, layout.endMidi);
    return { filteredNotes: fitted.notes, foldedCount: fitted.foldedCount };
  }, [song, handFilter, smartFitEnabled, layout.startMidi, layout.endMidi]);

  useEffect(() => {
    onSmartFitInfo?.(foldedCount);
  }, [foldedCount, onSmartFitInfo]);

  const checkpoints = useMemo(() => groupSongCheckpoints(filteredNotes), [filteredNotes]);

  const beatRef = useRef(0);
  const checkpointIdxRef = useRef(0);
  const matchedCountRef = useRef(0);
  const finishedRef = useRef(false);
  const playingSoundSetRef = useRef<Set<SongNoteEvent>>(new Set());
  const activeNotesRef = useRef(activeNotes);
  const isPlayingRef = useRef(isPlaying);
  const tempoScaleRef = useRef(tempoScale);
  const modeRef = useRef(mode);
  const layoutRef = useRef(layout);
  const onProgressRef = useRef(onProgressUpdate);
  const onPlaybackRef = useRef(onPlaybackNotesChange);
  const onFinishedRef = useRef(onFinished);
  const onAnnounceRef = useRef(onAnnounce);

  activeNotesRef.current = activeNotes;
  isPlayingRef.current = isPlaying;
  tempoScaleRef.current = tempoScale;
  modeRef.current = mode;
  layoutRef.current = layout;
  onProgressRef.current = onProgressUpdate;
  onPlaybackRef.current = onPlaybackNotesChange;
  onFinishedRef.current = onFinished;
  onAnnounceRef.current = onAnnounce;

  const stopAllListenVoices = () => {
    for (const ev of playingSoundSetRef.current) {
      pianoEngine.noteOff(ev.midi);
    }
    playingSoundSetRef.current.clear();
    onPlaybackRef.current([]);
  };

  // Reset state whenever song / handFilter / mode / restartToken changes
  useEffect(() => {
    stopAllListenVoices();
    beatRef.current = 0;
    checkpointIdxRef.current = 0;
    matchedCountRef.current = 0;
    finishedRef.current = false;
    onProgressRef.current({
      currentBeat: 0,
      matchedCount: 0,
      totalCheckpoints: checkpoints.length,
      finished: false,
      currentCheckpoint: checkpoints[0] ?? null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id, handFilter, mode, restartToken, checkpoints.length]);

  // Pause RAF when scrolled off-screen using contentvisibilityautostatechange + IO fallback
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const handleVisibility = () => {
      if (document.hidden) setRenderVisible(false);
      else setRenderVisible(true);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const isCvSupported =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('content-visibility', 'auto');

    if (isCvSupported) {
      const onState = (event: Event) => {
        const skipped = (event as Event & { skipped?: boolean }).skipped;
        setRenderVisible(!skipped && !document.hidden);
      };
      el.addEventListener('contentvisibilityautostatechange', onState);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        el.removeEventListener('contentvisibilityautostatechange', onState);
      };
    }

    if (typeof IntersectionObserver !== 'undefined') {
      const obs = new IntersectionObserver(
        (entries) => {
          const hit = entries.some((entry) => entry.isIntersecting);
          setRenderVisible(hit && !document.hidden);
        },
        { rootMargin: '180px' },
      );
      obs.observe(el);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        obs.disconnect();
      };
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Main animation & playback loop
  useEffect(() => {
    if (!renderVisible) return;
    let rafId = 0;
    let lastTs = 0;
    let lastReportedBeat = -1;

    const draw = (nowBeat: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const cw = rect.width;
      const ch = rect.height;
      const strikeY = ch - 12;

      const styles = getComputedStyle(canvas);
      const bg = styles.getPropertyValue('--roll-bg').trim() || '#1c1714';
      const rhColor = styles.getPropertyValue('--roll-rh').trim() || '#f2a65a';
      const lhColor = styles.getPropertyValue('--roll-lh').trim() || '#67c7db';
      const gridColor = styles.getPropertyValue('--roll-grid').trim() || 'rgba(255,255,255,0.08)';
      const hitColor = styles.getPropertyValue('--roll-hit').trim() || '#6fd19f';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      const lay = layoutRef.current;
      const keyMap = new Map(lay.keys.map((k) => [k.midi, k]));

      // Vertical octave guide lines aligned to C keys
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      for (const k of lay.keys) {
        if (k.midi % 12 === 0) {
          const x = k.leftFraction * cw;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, ch);
          ctx.stroke();
        }
      }

      // Beat horizontal grid lines
      const firstBeatLine = Math.ceil(nowBeat);
      const lastBeatLine = Math.floor(nowBeat + LOOKAHEAD_BEATS);
      for (let b = firstBeatLine; b <= lastBeatLine; b++) {
        const y = strikeY - ((b - nowBeat) / LOOKAHEAD_BEATS) * (strikeY - 8);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cw, y);
        ctx.stroke();
      }

      // Draw falling note bars
      const pxPerBeat = (strikeY - 8) / LOOKAHEAD_BEATS;
      for (const ev of filteredNotes) {
        const endBeat = ev.startBeat + ev.durationBeats;
        if (endBeat < nowBeat - 0.1 || ev.startBeat > nowBeat + LOOKAHEAD_BEATS + 0.1) continue;
        const geom = keyMap.get(ev.midi);
        if (!geom) continue;

        const x = geom.leftFraction * cw + 1.5;
        const noteW = Math.max(8, geom.widthFraction * cw - 3);
        const bottomY = strikeY - (ev.startBeat - nowBeat) * pxPerBeat;
        const topY = strikeY - (endBeat - nowBeat) * pxPerBeat;
        const clampedBottom = Math.min(strikeY, bottomY);
        const noteH = Math.max(12, clampedBottom - topY);

        const isDue = Math.abs(ev.startBeat - nowBeat) <= 0.12;
        ctx.fillStyle = isDue && modeRef.current === 'wait' ? hitColor : ev.hand === 'rh' ? rhColor : lhColor;
        const r = Math.min(5, noteW / 3, noteH / 3);
        ctx.beginPath();
        ctx.roundRect(x, topY, noteW, noteH, r);
        ctx.fill();

        if (noteH >= 16 && noteW >= 18) {
          ctx.fillStyle = '#151210';
          ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(ev.label ?? formatMidiSimple(ev.midi).name, x + noteW / 2, clampedBottom - 2);
        }
      }

      // Bottom strike line
      ctx.strokeStyle = hitColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, strikeY);
      ctx.lineTo(cw, strikeY);
      ctx.stroke();

      ctx.restore();
    };

    const tick = (ts: number) => {
      if (lastTs === 0) lastTs = ts;
      const dtSec = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;

      if (isPlayingRef.current && !finishedRef.current) {
        const beatsPerSec = (song.bpm * tempoScaleRef.current) / 60;

        if (modeRef.current === 'listen') {
          beatRef.current += dtSec * beatsPerSec;
          const nowBeat = beatRef.current;

          // Update audio events crossing strike line
          let changed = false;
          for (const ev of filteredNotes) {
            const active = playingSoundSetRef.current.has(ev);
            const shouldPlay = nowBeat >= ev.startBeat && nowBeat < ev.startBeat + ev.durationBeats * 0.94;
            if (shouldPlay && !active) {
              pianoEngine.noteOn(ev.midi, ev.hand === 'rh' ? 0.8 : 0.62);
              playingSoundSetRef.current.add(ev);
              changed = true;
            } else if (!shouldPlay && active) {
              pianoEngine.noteOff(ev.midi);
              playingSoundSetRef.current.delete(ev);
              changed = true;
            }
          }
          if (changed) {
            onPlaybackRef.current(Array.from(playingSoundSetRef.current).map((e) => e.midi));
          }

          if (nowBeat >= song.totalBeats) {
            stopAllListenVoices();
            finishedRef.current = true;
            onProgressRef.current({
              currentBeat: song.totalBeats,
              matchedCount: matchedCountRef.current,
              totalCheckpoints: checkpoints.length,
              finished: true,
              currentCheckpoint: null,
            });
            onFinishedRef.current();
            onAnnounceRef.current(`Finished playing ${song.title}`);
          } else if (Math.abs(nowBeat - lastReportedBeat) > 0.25) {
            lastReportedBeat = nowBeat;
            const nextCp = checkpoints.find((cp) => cp.beat >= nowBeat) ?? null;
            onProgressRef.current({
              currentBeat: nowBeat,
              matchedCount: matchedCountRef.current,
              totalCheckpoints: checkpoints.length,
              finished: false,
              currentCheckpoint: nextCp,
            });
          }
        } else {
          // Wait-for-Me mode: advance gently up to next checkpoint beat, then wait for user keys
          const cp = checkpoints[checkpointIdxRef.current];
          if (!cp) {
            finishedRef.current = true;
            onProgressRef.current({
              currentBeat: song.totalBeats,
              matchedCount: matchedCountRef.current,
              totalCheckpoints: checkpoints.length,
              finished: true,
              currentCheckpoint: null,
            });
            onFinishedRef.current();
            onAnnounceRef.current(`Completed ${song.title}!`);
          } else {
            if (beatRef.current < cp.beat) {
              beatRef.current = Math.min(cp.beat, beatRef.current + dtSec * beatsPerSec);
            }
            if (Math.abs(beatRef.current - cp.beat) < 0.01) {
              if (checkSongCheckpoint(cp, activeNotesRef.current, false)) {
                matchedCountRef.current += 1;
                checkpointIdxRef.current += 1;
                const nextCp = checkpoints[checkpointIdxRef.current] ?? null;
                onProgressRef.current({
                  currentBeat: beatRef.current,
                  matchedCount: matchedCountRef.current,
                  totalCheckpoints: checkpoints.length,
                  finished: !nextCp,
                  currentCheckpoint: nextCp,
                });
                if (!nextCp) {
                  finishedRef.current = true;
                  onFinishedRef.current();
                  onAnnounceRef.current(`Completed ${song.title}!`);
                }
              }
            }
          }
        }
      }

      draw(beatRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (modeRef.current === 'listen') {
        stopAllListenVoices();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderVisible, filteredNotes, checkpoints, song.bpm, song.title, song.totalBeats]);

  return (
    <div ref={wrapRef} className="falling-notes-wrap">
      <canvas
        ref={canvasRef}
        className="falling-notes-canvas"
        aria-label={`Falling notes guide for ${song.title}`}
      />
    </div>
  );
}
