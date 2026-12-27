import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import { computeKeyboardLayout, type KeyboardLayoutMode } from '../music/keyboardLayout';
import { parseMidiFile } from '../music/midiFileParser';
import { parseMusicXmlFile } from '../music/musicXmlParser';
import { fitNotesToRange } from '../music/smartFit';
import {
  SONGS,
  checkSongCheckpoint,
  filterSongNotes,
  getSongBeatsPerBar,
  getSongTotalBars,
  groupSongCheckpoints,
  type HandFilter,
  type SongCheckpoint,
  type SongDef,
  type SongNoteEvent,
} from '../music/songs';
import { formatMidiSimple } from '../music/theory';

export type SongPracticeMode = 'wait' | 'listen';
type SongCategoryFilter = 'all' | 'jrpg' | 'classic-jazz' | 'imported';

export interface SongSessionState {
  songId: string;
  mode: SongPracticeMode;
  handFilter: HandFilter;
  tempoScale: number;
  loopEnabled: boolean;
  loopStartBar: number;
  loopEndBar: number;
  autoSpeedUp: boolean;
  loopPassCount: number;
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
  onToggleLoop: () => void;
  onLoopBarsChange: (startBar: number, endBar: number) => void;
  onToggleAutoSpeedUp: () => void;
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
  onToggleLoop,
  onLoopBarsChange,
  onToggleAutoSpeedUp,
  onTogglePlay,
  onRestart,
}: FallingNotesControlsProps) {
  const [importNotice, setImportNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<SongCategoryFilter>('all');
  const allSongs = useMemo(() => [...importedSongs, ...SONGS], [importedSongs]);
  const visibleSongs = useMemo(() => {
    if (categoryFilter === 'all') return allSongs;
    if (categoryFilter === 'imported') return importedSongs;
    if (categoryFilter === 'jrpg') {
      return allSongs.filter((s) => s.category === 'jrpg');
    }
    return allSongs.filter((s) => s.category === 'classic' || s.category === 'jazz');
  }, [allSongs, categoryFilter, importedSongs]);

  const song = allSongs.find((s) => s.id === session.songId) ?? SONGS[0];
  const totalBars = getSongTotalBars(song);
  const safeStartBar = Math.max(1, Math.min(totalBars, session.loopStartBar));
  const safeEndBar = Math.max(safeStartBar, Math.min(totalBars, session.loopEndBar));
  const barOptions = useMemo(
    () => Array.from({ length: totalBars }, (_, i) => i + 1),
    [totalBars],
  );
  const pct =
    session.totalCheckpoints > 0
      ? Math.round((session.matchedCount / session.totalCheckpoints) * 100)
      : 0;

  const handleScoreUpload = async (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.mxl')) {
        const text = await file.text();
        parseMusicXmlFile(text, file.name);
        return;
      }
      if (lower.endsWith('.musicxml') || lower.endsWith('.xml')) {
        const text = await file.text();
        const result = parseMusicXmlFile(text, file.name);
        onImportMidiSong(result.song);
        onSelectSong(result.song.id);
        setImportNotice({
          kind: 'success',
          text: `Imported "${result.song.title}" from MusicXML (${result.song.notes.length} notes${
            result.trimmedCount > 0 ? `, trimmed ${result.trimmedCount}` : ''
          }).`,
        });
        return;
      }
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
        text: err instanceof Error ? err.message : 'Could not parse score file.',
      });
    }
  };

  return (
    <div className="explorer-grid">
      <div className="section-stack">
        <div className="field-block">
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <span className="field-label">1. Select Song or Import .mid / .musicxml</span>
            <label className="btn btn-secondary btn-sm">
              Import .mid / .musicxml
              <input
                type="file"
                accept=".mid,.midi,.musicxml,.xml,.mxl,audio/midi,application/xml,text/xml"
                className="visually-hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleScoreUpload(file);
                }}
              />
            </label>
          </div>
          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Includes 9 original JRPG etudes inspired by Final Fantasy, Chrono Trigger, and Chrono
            Cross. To learn exact official arrangements, import any local <code>.mid</code> or{' '}
            <code>.musicxml</code> file above — it stays private in your browser with Wait-for-Me,
            A–B Loop, and 27-Key Smart Fit.
          </p>
          {importNotice && (
            <div className={`feedback-banner ${importNotice.kind === 'success' ? 'is-success' : 'is-error'}`}>
              <span aria-hidden="true">{importNotice.kind === 'success' ? '✓' : '✕'}</span>
              <span>{importNotice.text}</span>
            </div>
          )}

          <div className="sub-switcher song-filter-row" role="group" aria-label="Filter songs by style">
            <button
              type="button"
              className="chip"
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
            >
              All ({allSongs.length})
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={categoryFilter === 'jrpg'}
              onClick={() => setCategoryFilter('jrpg')}
            >
              JRPG Etudes ({allSongs.filter((s) => s.category === 'jrpg').length})
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={categoryFilter === 'classic-jazz'}
              onClick={() => setCategoryFilter('classic-jazz')}
            >
              Classical &amp; Jazz (
              {allSongs.filter((s) => s.category === 'classic' || s.category === 'jazz').length})
            </button>
            {importedSongs.length > 0 && (
              <button
                type="button"
                className="chip"
                aria-pressed={categoryFilter === 'imported'}
                onClick={() => setCategoryFilter('imported')}
              >
                Imported ({importedSongs.length})
              </button>
            )}
          </div>

          <div className="progression-presets">
            {visibleSongs.map((s) => {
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

        <fieldset className="ab-loop-box">
          <legend className="field-label">A–B Section Loop</legend>
          <div className="controls-row">
            <button
              type="button"
              className="btn btn-sm btn-toggle"
              aria-pressed={session.loopEnabled}
              onClick={onToggleLoop}
            >
              A–B Loop: {session.loopEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-toggle"
              aria-pressed={session.autoSpeedUp}
              disabled={!session.loopEnabled || session.mode !== 'wait'}
              onClick={onToggleAutoSpeedUp}
            >
              Auto +5% Speed
            </button>
            {session.loopEnabled && session.loopPassCount > 0 && (
              <span className="muted" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                Pass #{session.loopPassCount}
              </span>
            )}
          </div>
          <div className="controls-row">
            <label className="control-field" htmlFor="loop-bar-a">
              <span>Bar A</span>
              <select
                id="loop-bar-a"
                value={safeStartBar}
                onChange={(e) => {
                  const nextA = Number(e.target.value);
                  onLoopBarsChange(nextA, Math.max(nextA, safeEndBar));
                }}
              >
                {barOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="control-field" htmlFor="loop-bar-b">
              <span>Bar B</span>
              <select
                id="loop-bar-b"
                value={safeEndBar}
                onChange={(e) => onLoopBarsChange(safeStartBar, Number(e.target.value))}
              >
                {barOptions
                  .filter((b) => b >= safeStartBar)
                  .map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </fieldset>

        <div>
          <div className="muted" style={{ fontSize: '0.76rem', marginBlockEnd: '0.2rem' }}>
            {session.mode === 'wait'
              ? `Matched ${session.matchedCount} of ${session.totalCheckpoints} steps (${pct}%)`
              : `Beat ${Math.min(song.totalBeats, Math.floor(session.currentBeat) + 1)} / ${song.totalBeats}`}
            {session.loopEnabled ? ` · Bars ${safeStartBar}–${safeEndBar}` : ''}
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
  loopEnabled: boolean;
  loopStartBeat: number;
  loopEndBeat: number;
  isPlaying: boolean;
  restartToken: number;
  startMidi: number;
  layoutMode: KeyboardLayoutMode;
  activeNotes: ReadonlySet<number>;
  practiceNotes: ReadonlySet<number>;
  onSmartFitInfo?: (foldedCount: number) => void;
  onLoopPassComplete?: () => void;
  onConsumeRolledNotes?: () => void;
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
  loopEnabled,
  loopStartBeat,
  loopEndBeat,
  isPlaying,
  restartToken,
  startMidi,
  layoutMode,
  activeNotes,
  practiceNotes,
  onSmartFitInfo,
  onLoopPassComplete,
  onConsumeRolledNotes,
  onProgressUpdate,
  onPlaybackNotesChange,
  onFinished,
  onAnnounce,
}: FallingNotesRollProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderVisible, setRenderVisible] = useState(true);

  const layout = useMemo(() => computeKeyboardLayout(startMidi, layoutMode), [startMidi, layoutMode]);
  const beatsPerBar = getSongBeatsPerBar(song);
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
  const activeCheckpoints = useMemo(() => {
    if (!loopEnabled) return checkpoints;
    const sliced = checkpoints.filter(
      (cp) => cp.beat >= loopStartBeat - 0.001 && cp.beat < loopEndBeat - 0.001,
    );
    return sliced.length > 0 ? sliced : checkpoints;
  }, [checkpoints, loopEnabled, loopStartBeat, loopEndBeat]);

  const beatRef = useRef(0);
  const checkpointIdxRef = useRef(0);
  const matchedCountRef = useRef(0);
  const finishedRef = useRef(false);
  const loopCooldownUntilRef = useRef(0);
  const playingSoundSetRef = useRef<Set<SongNoteEvent>>(new Set());
  const activeNotesRef = useRef(activeNotes);
  const practiceNotesRef = useRef(practiceNotes);
  const isPlayingRef = useRef(isPlaying);
  const tempoScaleRef = useRef(tempoScale);
  const loopEnabledRef = useRef(loopEnabled);
  const loopStartBeatRef = useRef(loopStartBeat);
  const loopEndBeatRef = useRef(loopEndBeat);
  const modeRef = useRef(mode);
  const layoutRef = useRef(layout);
  const onProgressRef = useRef(onProgressUpdate);
  const onPlaybackRef = useRef(onPlaybackNotesChange);
  const onLoopPassRef = useRef(onLoopPassComplete);
  const onConsumeRolledRef = useRef(onConsumeRolledNotes);
  const onFinishedRef = useRef(onFinished);
  const onAnnounceRef = useRef(onAnnounce);

  activeNotesRef.current = activeNotes;
  practiceNotesRef.current = practiceNotes;
  isPlayingRef.current = isPlaying;
  tempoScaleRef.current = tempoScale;
  loopEnabledRef.current = loopEnabled;
  loopStartBeatRef.current = loopStartBeat;
  loopEndBeatRef.current = loopEndBeat;
  modeRef.current = mode;
  layoutRef.current = layout;
  onProgressRef.current = onProgressUpdate;
  onPlaybackRef.current = onPlaybackNotesChange;
  onLoopPassRef.current = onLoopPassComplete;
  onConsumeRolledRef.current = onConsumeRolledNotes;
  onFinishedRef.current = onFinished;
  onAnnounceRef.current = onAnnounce;

  const stopAllListenVoices = () => {
    for (const ev of playingSoundSetRef.current) {
      pianoEngine.noteOff(ev.midi);
    }
    playingSoundSetRef.current.clear();
    onPlaybackRef.current([]);
  };

  // Reset state whenever song / handFilter / mode / restartToken / loop bounds change
  useEffect(() => {
    stopAllListenVoices();
    const initialBeat = loopEnabled ? loopStartBeat : 0;
    beatRef.current = initialBeat;
    checkpointIdxRef.current = 0;
    matchedCountRef.current = 0;
    finishedRef.current = false;
    loopCooldownUntilRef.current = 0;
    onProgressRef.current({
      currentBeat: initialBeat,
      matchedCount: 0,
      totalCheckpoints: activeCheckpoints.length,
      finished: false,
      currentCheckpoint: activeCheckpoints[0] ?? null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id, handFilter, mode, restartToken, loopEnabled, loopStartBeat, loopEndBeat, activeCheckpoints.length]);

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

      // Beat horizontal grid lines & bar numbers
      const firstBeatLine = Math.ceil(nowBeat);
      const lastBeatLine = Math.floor(nowBeat + LOOKAHEAD_BEATS);
      const pxPerBeat = (strikeY - 8) / LOOKAHEAD_BEATS;
      for (let b = firstBeatLine; b <= lastBeatLine; b++) {
        const y = strikeY - (b - nowBeat) * pxPerBeat;
        const isBarLine = b >= 0 && b % beatsPerBar === 0;
        ctx.strokeStyle = isBarLine ? 'rgba(255,255,255,0.2)' : gridColor;
        ctx.lineWidth = isBarLine ? 1.25 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cw, y);
        ctx.stroke();

        if (isBarLine) {
          ctx.fillStyle = 'rgba(255,255,255,0.58)';
          ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`Bar ${Math.floor(b / beatsPerBar) + 1}`, 8, y - 3);
        }
      }

      // A-B loop boundary lines
      if (loopEnabledRef.current) {
        const markers: { beat: number; tag: string }[] = [
          { beat: loopStartBeatRef.current, tag: 'A' },
          { beat: loopEndBeatRef.current, tag: 'B' },
        ];
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = rhColor;
        ctx.lineWidth = 1.6;
        for (const marker of markers) {
          if (marker.beat < nowBeat - 0.05 || marker.beat > nowBeat + LOOKAHEAD_BEATS + 0.05) {
            continue;
          }
          const y = strikeY - (marker.beat - nowBeat) * pxPerBeat;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(cw, y);
          ctx.stroke();
          ctx.fillStyle = rhColor;
          ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`Loop ${marker.tag}`, cw - 8, y - 3);
        }
        ctx.restore();
      }

      // Draw falling note bars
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

          const endTargetBeat = loopEnabledRef.current ? loopEndBeatRef.current : song.totalBeats;
          if (nowBeat >= endTargetBeat) {
            stopAllListenVoices();
            if (loopEnabledRef.current) {
              beatRef.current = loopStartBeatRef.current;
              lastReportedBeat = -1;
              onLoopPassRef.current?.();
              onProgressRef.current({
                currentBeat: loopStartBeatRef.current,
                matchedCount: matchedCountRef.current,
                totalCheckpoints: activeCheckpoints.length,
                finished: false,
                currentCheckpoint: activeCheckpoints[0] ?? null,
              });
            } else {
              finishedRef.current = true;
              onProgressRef.current({
                currentBeat: song.totalBeats,
                matchedCount: matchedCountRef.current,
                totalCheckpoints: activeCheckpoints.length,
                finished: true,
                currentCheckpoint: null,
              });
              onFinishedRef.current();
              onAnnounceRef.current(`Finished playing ${song.title}`);
            }
          } else if (Math.abs(nowBeat - lastReportedBeat) > 0.25) {
            lastReportedBeat = nowBeat;
            const nextCp = activeCheckpoints.find((cp) => cp.beat >= nowBeat) ?? null;
            onProgressRef.current({
              currentBeat: nowBeat,
              matchedCount: matchedCountRef.current,
              totalCheckpoints: activeCheckpoints.length,
              finished: false,
              currentCheckpoint: nextCp,
            });
          }
        } else {
          // Wait-for-Me mode: advance gently up to next checkpoint beat, then wait for user keys
          const cp = activeCheckpoints[checkpointIdxRef.current];
          if (!cp) {
            if (loopEnabledRef.current && activeCheckpoints.length > 0) {
              beatRef.current = loopStartBeatRef.current;
              checkpointIdxRef.current = 0;
              matchedCountRef.current = 0;
              loopCooldownUntilRef.current = performance.now() + 320;
              onLoopPassRef.current?.();
              onProgressRef.current({
                currentBeat: loopStartBeatRef.current,
                matchedCount: 0,
                totalCheckpoints: activeCheckpoints.length,
                finished: false,
                currentCheckpoint: activeCheckpoints[0] ?? null,
              });
            } else {
              finishedRef.current = true;
              onProgressRef.current({
                currentBeat: song.totalBeats,
                matchedCount: matchedCountRef.current,
                totalCheckpoints: activeCheckpoints.length,
                finished: true,
                currentCheckpoint: null,
              });
              onFinishedRef.current();
              onAnnounceRef.current(`Completed ${song.title}!`);
            }
          } else {
            if (beatRef.current < cp.beat) {
              beatRef.current = Math.min(cp.beat, beatRef.current + dtSec * beatsPerSec);
            }
            if (
              Math.abs(beatRef.current - cp.beat) < 0.01 &&
              performance.now() >= loopCooldownUntilRef.current
            ) {
              if (checkSongCheckpoint(cp, practiceNotesRef.current, false)) {
                onConsumeRolledRef.current?.();
                matchedCountRef.current += 1;
                checkpointIdxRef.current += 1;
                const nextCp = activeCheckpoints[checkpointIdxRef.current] ?? null;
                if (!nextCp) {
                  if (loopEnabledRef.current) {
                    beatRef.current = loopStartBeatRef.current;
                    checkpointIdxRef.current = 0;
                    matchedCountRef.current = 0;
                    loopCooldownUntilRef.current = performance.now() + 320;
                    onLoopPassRef.current?.();
                    onProgressRef.current({
                      currentBeat: loopStartBeatRef.current,
                      matchedCount: 0,
                      totalCheckpoints: activeCheckpoints.length,
                      finished: false,
                      currentCheckpoint: activeCheckpoints[0] ?? null,
                    });
                  } else {
                    finishedRef.current = true;
                    onProgressRef.current({
                      currentBeat: beatRef.current,
                      matchedCount: matchedCountRef.current,
                      totalCheckpoints: activeCheckpoints.length,
                      finished: true,
                      currentCheckpoint: null,
                    });
                    onFinishedRef.current();
                    onAnnounceRef.current(`Completed ${song.title}!`);
                  }
                } else {
                  onProgressRef.current({
                    currentBeat: beatRef.current,
                    matchedCount: matchedCountRef.current,
                    totalCheckpoints: activeCheckpoints.length,
                    finished: false,
                    currentCheckpoint: nextCp,
                  });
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
  }, [renderVisible, filteredNotes, activeCheckpoints, beatsPerBar, song.bpm, song.title, song.totalBeats]);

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
