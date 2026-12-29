import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import { buildSongChunks, getNextSuggestion } from '../music/beginnerCoach';
import {
  computeFlowAccuracy,
  createEmptyFlowScore,
  evaluateFlowTiming,
  type FlowHitRating,
  type FlowScoreSummary,
} from '../music/flowScoring';
import { computeKeyboardLayout, type KeyboardLayoutMode } from '../music/keyboardLayout';
import {
  buildSongFromDraft,
  importScoreFile,
  type ParsedScoreDraft,
  type TrackHandAssignment,
} from '../music/scoreImport';
import { fitNotesToRange } from '../music/smartFit';
import {
  analyzeSongHarmony,
  computeEasyKeyShift,
  transposeSong,
} from '../music/songAnalysis';
import {
  calculateAttemptAccuracy,
  findTrickyBarRange,
  type SongAttemptSummary,
  type SongMasteryRecord,
} from '../music/songMastery';
import {
  SONGS,
  checkSongCheckpoint,
  filterSongNotes,
  getSongBeatsPerBar,
  getSongTotalBars,
  groupSongCheckpoints,
  type HandFilter,
  type SongArrangementMode,
  type SongCheckpoint,
  type SongDef,
  type SongNoteEvent,
} from '../music/songs';
import {
  buildSongTakeReview,
  type CapturedMidiNote,
  type CheckpointTimingRecord,
  type SongTakeReview,
} from '../music/takeReview';
import { formatMidiSimple } from '../music/theory';
import type { LiveNoteEvent } from './PhraseLooper';
import { SongSheetView, type SheetBarChord } from './SongSheetView';

export type SongPracticeMode = 'wait' | 'flow' | 'listen';
export type SongVisualMode = 'roll' | 'staff' | 'split';
type SongCategoryFilter = 'all' | 'favorites' | 'jrpg' | 'vaporwave' | 'classic-jazz' | 'imported';
type SongSortMode = 'default' | 'title' | 'bpm' | 'level';

export interface SongSessionState {
  songId: string;
  mode: SongPracticeMode;
  visualMode: SongVisualMode;
  handFilter: HandFilter;
  arrangement: SongArrangementMode;
  tempoScale: number;
  transposeSemitones: number;
  showHarmony: boolean;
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
  flowScore: FlowScoreSummary | null;
  countInRemaining: number;
}

interface FallingNotesControlsProps {
  session: SongSessionState;
  importedSongs: readonly SongDef[];
  favoriteSongIds?: readonly string[];
  onToggleFavoriteSong?: (songId: string) => void;
  songMastery: Readonly<Record<string, SongMasteryRecord>>;
  smartFitEnabled: boolean;
  smartFitFoldedCount: number;
  layoutMode: KeyboardLayoutMode;
  onToggleSmartFit: () => void;
  onImportMidiSong: (song: SongDef) => void;
  onDeleteImportedSong: (songId: string) => void;
  onSelectSong: (songId: string) => void;
  onModeChange: (mode: SongPracticeMode) => void;
  onVisualModeChange: (mode: SongVisualMode) => void;
  onHandFilterChange: (filter: HandFilter) => void;
  onArrangementChange: (arr: SongArrangementMode) => void;
  onTempoScaleChange: (scale: number) => void;
  onTransposeChange: (semitones: number) => void;
  onToggleHarmony: () => void;
  onOpenChordsInLeadSheet: (text: string, bpm: number, beatsPerBar: number) => void;
  onToggleLoop: () => void;
  onLoopBarsChange: (startBar: number, endBar: number) => void;
  onLoopTrickyBars: (startBar: number, endBar: number) => void;
  onToggleAutoSpeedUp: () => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleFocusMode?: () => void;
  takeReview?: SongTakeReview | null;
  isReplayingTake?: boolean;
  onReplayTake?: (review: SongTakeReview) => void;
  onStopReplayTake?: () => void;
  onDismissTakeReview?: () => void;
  onRecordNewRiff?: () => void;
  simpleMode?: boolean;
  onSwitchToFullStudio?: () => void;
}

export function FallingNotesControls({
  session,
  importedSongs,
  favoriteSongIds = [],
  onToggleFavoriteSong,
  songMastery,
  smartFitEnabled,
  smartFitFoldedCount,
  layoutMode,
  onToggleSmartFit,
  onImportMidiSong,
  onDeleteImportedSong,
  onSelectSong,
  onModeChange,
  onVisualModeChange,
  onHandFilterChange,
  onArrangementChange,
  onTempoScaleChange,
  onTransposeChange,
  onToggleHarmony,
  onOpenChordsInLeadSheet,
  onToggleLoop,
  onLoopBarsChange,
  onLoopTrickyBars,
  onToggleAutoSpeedUp,
  onTogglePlay,
  onRestart,
  onToggleFocusMode,
  takeReview = null,
  isReplayingTake = false,
  onReplayTake,
  onStopReplayTake,
  onDismissTakeReview,
  onRecordNewRiff,
  simpleMode = false,
  onSwitchToFullStudio,
}: FallingNotesControlsProps) {
  const [importNotice, setImportNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [pendingDraft, setPendingDraft] = useState<ParsedScoreDraft | null>(null);
  const [draftAssignments, setDraftAssignments] = useState<Record<string, TrackHandAssignment>>({});
  const [categoryFilter, setCategoryFilter] = useState<SongCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SongSortMode>('default');
  const [simpleFilter, setSimpleFilter] = useState<'starters' | 'saved' | 'all'>('starters');
  const [doneChunksBySong, setDoneChunksBySong] = useState<Record<string, number[]>>({});
  const [previewingSongId, setPreviewingSongId] = useState<string | null>(null);
  const previewTimersRef = useRef<number[]>([]);
  const wasFinishedRef = useRef(false);
  const prevPassRef = useRef(0);

  const stopSongPreview = () => {
    for (const id of previewTimersRef.current) window.clearTimeout(id);
    previewTimersRef.current = [];
    setPreviewingSongId(null);
    pianoEngine.releaseAll();
  };

  useEffect(() => {
    return () => {
      for (const id of previewTimersRef.current) window.clearTimeout(id);
      previewTimersRef.current = [];
    };
  }, []);

  const toggleSongPreview = (target: SongDef) => {
    if (previewingSongId === target.id) {
      stopSongPreview();
      return;
    }
    stopSongPreview();
    setPreviewingSongId(target.id);
    const msPerBeat = 60000 / Math.max(55, target.bpm);
    const sampleNotes = target.notes.filter((n) => n.startBeat < 8);
    let maxEndMs = 0;

    for (const n of sampleNotes) {
      const startMs = Math.round(n.startBeat * msPerBeat);
      const durMs = Math.max(140, Math.round(Math.min(n.durationBeats, 2.5) * msPerBeat));
      const endMs = startMs + durMs;
      if (endMs > maxEndMs) maxEndMs = endMs;

      const tOn = window.setTimeout(() => {
        pianoEngine.noteOn(n.midi, n.hand === 'rh' ? 0.78 : 0.56);
      }, startMs);
      const tOff = window.setTimeout(() => {
        pianoEngine.noteOff(n.midi);
      }, endMs);
      previewTimersRef.current.push(tOn, tOff);
    }

    const tDone = window.setTimeout(() => {
      setPreviewingSongId(null);
    }, maxEndMs + 120);
    previewTimersRef.current.push(tDone);
  };

  useEffect(() => {
    if (simpleMode && session.finished && !wasFinishedRef.current) {
      pianoEngine.playSuccessChime();
    }
    wasFinishedRef.current = session.finished;
  }, [session.finished, simpleMode]);

  useEffect(() => {
    if (simpleMode && session.loopEnabled && session.loopPassCount > prevPassRef.current) {
      const partIdx = Math.max(0, Math.floor((session.loopStartBar - 1) / 4));
      setDoneChunksBySong((prev) => {
        const list = prev[session.songId] ?? [];
        if (list.includes(partIdx)) return prev;
        return { ...prev, [session.songId]: [...list, partIdx] };
      });
      pianoEngine.playSuccessChime();
    }
    prevPassRef.current = session.loopPassCount;
  }, [session.loopEnabled, session.loopPassCount, session.loopStartBar, session.songId, simpleMode]);
  const allSongs = useMemo(() => [...importedSongs, ...SONGS], [importedSongs]);
  const favoriteSet = useMemo(() => new Set(favoriteSongIds), [favoriteSongIds]);
  const visibleSongs = useMemo(() => {
    let list: readonly SongDef[] = allSongs;
    if (categoryFilter === 'favorites') {
      list = allSongs.filter((s) => favoriteSet.has(s.id));
    } else if (categoryFilter === 'imported') {
      list = importedSongs;
    } else if (categoryFilter === 'jrpg') {
      list = allSongs.filter((s) => s.category === 'jrpg');
    } else if (categoryFilter === 'vaporwave') {
      list = allSongs.filter((s) => s.category === 'vaporwave');
    } else if (categoryFilter === 'classic-jazz') {
      list = allSongs.filter((s) => s.category === 'classic' || s.category === 'jazz');
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.composer.toLowerCase().includes(q) ||
          s.keyLabel.toLowerCase().includes(q) ||
          s.level.toLowerCase().includes(q),
      );
    }

    if (sortMode === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortMode === 'bpm') {
      return [...list].sort((a, b) => a.bpm - b.bpm);
    }
    if (sortMode === 'level') {
      const rank = (lvl: string) => (lvl === 'Beginner' ? 0 : 1);
      return [...list].sort((a, b) => rank(a.level) - rank(b.level) || a.title.localeCompare(b.title));
    }
    return list;
  }, [allSongs, categoryFilter, favoriteSet, importedSongs, searchQuery, sortMode]);

  const baseSong = allSongs.find((s) => s.id === session.songId) ?? SONGS[0];
  const song = useMemo(
    () => transposeSong(baseSong, session.transposeSemitones),
    [baseSong, session.transposeSemitones],
  );
  const harmony = useMemo(() => analyzeSongHarmony(song), [song]);
  const easyKeyShift = useMemo(() => computeEasyKeyShift(baseSong.keyLabel), [baseSong.keyLabel]);
  const totalBars = getSongTotalBars(song);
  const mastery = songMastery[song.id];
  const trickyRange = findTrickyBarRange(mastery, totalBars);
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

  const finalizeDraft = (
    draft: ParsedScoreDraft,
    assignments: Record<string, TrackHandAssignment>,
  ) => {
    try {
      const built = buildSongFromDraft(draft, assignments);
      onImportMidiSong(built);
      onSelectSong(built.id);
      setPendingDraft(null);
      setDraftAssignments({});
      setImportNotice({
        kind: 'success',
        text: `Imported "${built.title}" (${built.notes.length} notes${
          draft.trimmedCount > 0 ? `, trimmed ${draft.trimmedCount}` : ''
        }).`,
      });
    } catch (err) {
      setImportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not build song from selected tracks.',
      });
    }
  };

  const handleScoreUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const draft = await importScoreFile(file);
      const defaults: Record<string, TrackHandAssignment> = {};
      for (const trk of draft.tracks) {
        defaults[trk.id] = trk.defaultHand;
      }
      if (draft.tracks.length <= 1) {
        finalizeDraft(draft, defaults);
        return;
      }
      setPendingDraft(draft);
      setDraftAssignments(defaults);
      setImportNotice({
        kind: 'success',
        text: `Parsed "${draft.title}" (${draft.tracks.length} tracks). Choose Right Hand, Left Hand, or Skip below.`,
      });
    } catch (err) {
      setPendingDraft(null);
      setImportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not parse score file.',
      });
    }
  };

  if (simpleMode) {
    const starterSongs = allSongs.filter((s) => s.level === 'Beginner');
    const savedSongs = allSongs.filter((s) => favoriteSet.has(s.id));
    const simpleList =
      simpleFilter === 'saved'
        ? savedSongs
        : simpleFilter === 'all'
          ? allSongs
          : starterSongs.length > 0
            ? starterSongs
            : allSongs;
    const speedWord =
      session.tempoScale <= 0.75
        ? 'Slow & Relaxed'
        : session.tempoScale <= 0.95
          ? 'Gentle'
          : session.tempoScale <= 1.05
            ? 'Normal'
            : 'Brisk';

    return (
      <div className="section-stack">
        <div className="explorer-grid">
          <div className="section-stack">
            <div className="field-block">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <span className="field-label">1. Pick a Song to Play</span>
                <div className="sub-switcher" role="group" aria-label="Song difficulty filter">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={simpleFilter === 'starters'}
                    onClick={() => setSimpleFilter('starters')}
                  >
                    Easy Starters ({starterSongs.length})
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={simpleFilter === 'saved'}
                    onClick={() => setSimpleFilter('saved')}
                  >
                    ★ Saved ({savedSongs.length})
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={simpleFilter === 'all'}
                    onClick={() => setSimpleFilter('all')}
                  >
                    All Songs ({allSongs.length})
                  </button>
                </div>
              </div>
              <p className="muted" style={{ fontSize: '0.82rem' }}>
                No sheet music needed — press <strong>▶ Play Song</strong> and the glowing bars
                will pause at the green line until you press the matching key!
              </p>

              <div className="progression-presets songs-grid-scroll songs-grid-simple">
                {simpleList.length === 0 && (
                  <p className="muted" style={{ fontSize: '0.84rem', padding: '0.5rem' }}>
                    No saved songs yet — click the <strong>☆</strong> icon on any song card to pin
                    your favorites here!
                  </p>
                )}
                {simpleList.map((s) => {
                  const stars = songMastery[s.id]?.stars ?? 0;
                  const isPreviewing = previewingSongId === s.id;
                  const isFav = favoriteSet.has(s.id);
                  return (
                    <div key={s.id} className="preset-card-wrap">
                      <button
                        type="button"
                        className="preset-card"
                        aria-pressed={session.songId === s.id}
                        onClick={() => {
                          stopSongPreview();
                          onSelectSong(s.id);
                        }}
                      >
                        <span className="preset-genre">
                          {s.level === 'Beginner' ? 'Easy' : 'Medium'}
                          {stars > 0 && (
                            <>
                              {' · '}
                              <span className="song-stars" aria-label={`${stars} of 3 stars`}>
                                {'★'.repeat(stars)}
                                {'☆'.repeat(3 - stars)}
                              </span>
                            </>
                          )}
                        </span>
                        <span className="preset-name">{s.title}</span>
                        <span className="preset-roman">{s.composer}</span>
                      </button>
                      {onToggleFavoriteSong && (
                        <button
                          type="button"
                          className={`mini-icon-btn song-fav-btn ${isFav ? 'is-fav' : ''}`}
                          aria-pressed={isFav}
                          aria-label={isFav ? `Remove ${s.title} from Saved` : `Save ${s.title}`}
                          title={isFav ? 'Saved' : 'Save song'}
                          style={{ insetInlineEnd: '2.15rem' }}
                          onClick={() => onToggleFavoriteSong(s.id)}
                        >
                          {isFav ? '★' : '☆'}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`mini-icon-btn song-preview-btn ${isPreviewing ? 'is-active' : ''}`}
                        aria-pressed={isPreviewing}
                        aria-label={isPreviewing ? `Stop preview of ${s.title}` : `Preview ${s.title}`}
                        title={isPreviewing ? 'Stop preview' : 'Preview song'}
                        onClick={() => toggleSongPreview(s)}
                      >
                        {isPreviewing ? '■' : '♪'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="info-card" aria-label="Song playback controls">
            <div>
              <h2 className="chord-title-lg" style={{ fontSize: '1.5rem' }}>
                {song.title}
              </h2>
              <p className="muted">
                {song.composer} · {song.level === 'Beginner' ? 'Easy' : 'Medium'} · {song.keyLabel}
              </p>
            </div>

            <div className="controls-row">
              <button type="button" className="btn btn-primary" onClick={onTogglePlay}>
                {session.isPlaying ? '❚❚ Pause' : session.finished ? '↻ Play Again' : '▶ Play Song'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={onRestart}>
                Start Over
              </button>
              {(easyKeyShift !== 0 || session.transposeSemitones !== 0) && (
                <button
                  type="button"
                  className="btn btn-sm btn-toggle"
                  aria-pressed={session.transposeSemitones !== 0}
                  onClick={() =>
                    onTransposeChange(session.transposeSemitones === 0 ? easyKeyShift : 0)
                  }
                >
                  {session.transposeSemitones !== 0
                    ? '✓ White Keys Only'
                    : 'White Keys Only'}
                </button>
              )}
            </div>

            <div className="field-block">
              <span className="field-label">How Should It Play?</span>
              <div className="sub-switcher" role="group" aria-label="Practice mode">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={session.mode === 'wait'}
                  onClick={() => onModeChange('wait')}
                >
                  Wait for Me
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={session.mode === 'listen'}
                  onClick={() => onModeChange('listen')}
                >
                  Just Listen
                </button>
              </div>
            </div>

            <div className="field-block">
              <span className="field-label">Hands</span>
              <div className="sub-switcher" role="group" aria-label="Hands to practice">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={session.handFilter === 'rh'}
                  onClick={() => onHandFilterChange('rh')}
                >
                  One Hand (Easiest)
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={session.handFilter === 'both'}
                  onClick={() => {
                    onArrangementChange('easy');
                    onHandFilterChange('both');
                  }}
                >
                  Both Hands (Easy Bass)
                </button>
              </div>
              {session.handFilter === 'both' && (
                <div className="hand-roll-legend" aria-label="Falling note hand colors">
                  <span className="legend-item">
                    <span className="legend-swatch chord" />
                    Left Hand (Blue bars)
                  </span>
                  <span className="legend-item">
                    <span className="legend-swatch root" />
                    Right Hand (Pink bars)
                  </span>
                </div>
              )}
            </div>

            {(() => {
              const chunks = buildSongChunks(totalBars, 4);
              if (chunks.length <= 1) return null;
              const doneParts = doneChunksBySong[song.id] ?? [];
              return (
                <div className="field-block">
                  <span className="field-label">Learn 4 Bars at a Time</span>
                  <div className="sub-switcher chunk-parts-row" role="group" aria-label="Practice song in 4-bar parts">
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={!session.loopEnabled}
                      onClick={() => {
                        if (session.loopEnabled) onToggleLoop();
                      }}
                    >
                      Full Song
                    </button>
                    {chunks.map((chunk) => {
                      const active =
                        session.loopEnabled &&
                        safeStartBar === chunk.startBar &&
                        safeEndBar === chunk.endBar;
                      const done = doneParts.includes(chunk.index);
                      return (
                        <button
                          key={chunk.label}
                          type="button"
                          className="chip"
                          aria-pressed={active}
                          onClick={() => {
                            onLoopBarsChange(chunk.startBar, chunk.endBar);
                            if (!session.loopEnabled) onToggleLoop();
                          }}
                        >
                          {done ? '✓ ' : ''}
                          {chunk.label}
                        </button>
                      );
                    })}
                  </div>
                  {session.loopEnabled && session.mode === 'wait' && (
                    <div className="controls-row" style={{ marginBlockStart: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-toggle"
                        aria-pressed={session.autoSpeedUp}
                        onClick={() => {
                          if (!session.autoSpeedUp && session.tempoScale >= 0.9) {
                            onTempoScaleChange(0.75);
                          }
                          onToggleAutoSpeedUp();
                        }}
                      >
                        {session.autoSpeedUp
                          ? '✓ Building Speed (+5% each pass)'
                          : 'Build Speed Automatically (+5%)'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="field-block">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <span className="field-label">
                  Speed: {Math.round(session.tempoScale * 100)}% ({speedWord})
                </span>
                <div className="controls-row">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onTempoScaleChange(0.75)}
                  >
                    Slow
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onTempoScaleChange(1)}
                  >
                    Normal
                  </button>
                </div>
              </div>
              <input
                id="simple-tempo-slider"
                aria-label="Song speed"
                style={{ inlineSize: '100%' }}
                type="range"
                min="0.5"
                max="1.15"
                step="0.05"
                value={session.tempoScale}
                onChange={(e) => onTempoScaleChange(Number(e.target.value))}
              />
            </div>

            <div>
              <div className="muted" style={{ fontSize: '0.78rem', marginBlockEnd: '0.2rem' }}>
                {session.mode === 'wait'
                  ? `Progress: ${session.matchedCount} of ${session.totalCheckpoints} steps (${pct}%)`
                  : `Playing along…`}
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Song progress"
              >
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
                  ? `Awesome job finishing ${song.title}!`
                  : session.currentCheckpoint
                    ? `Press the glowing ${session.currentCheckpoint.midis
                        .map((m) => formatMidiSimple(m).name)
                        .join(' + ')} key${session.currentCheckpoint.midis.length > 1 ? 's' : ''} below`
                    : 'Press ▶ Play Song above — the song waits patiently for every note.'}
              </span>
            </div>

            {session.finished && (() => {
              const nextSong = getNextSuggestion(song.id, simpleList);
              if (!nextSong) return null;
              return (
                <div className="why-box">
                  <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <span className="field-label">What&apos;s Next?</span>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        Try {nextSong.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onSelectSong(nextSong.id)}
                    >
                      Play Next →
                    </button>
                  </div>
                </div>
              );
            })()}
          </aside>
        </div>

        {onSwitchToFullStudio && (
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Want Sheet Music, Flow Mode, A–B Section Loops, Transpose, or MIDI/MusicXML import?
            </span>
            <button type="button" className="btn btn-sm" onClick={onSwitchToFullStudio}>
              Switch to Full Studio →
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="explorer-grid">
      <div className="section-stack">
        <div className="field-block">
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <span className="field-label">1. Select Song or Import .mid / .musicxml / .mxl</span>
            <div className="controls-row">
              {onRecordNewRiff && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onRecordNewRiff}
                >
                  ● Record Riff
                </button>
              )}
              <label className="btn btn-secondary btn-sm">
                Import .mid / .musicxml / .mxl
                <input
                  type="file"
                  accept=".mid,.midi,.musicxml,.xml,.mxl,audio/midi,application/xml,text/xml,application/zip"
                  className="visually-hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleScoreUpload(file);
                  }}
                />
              </label>
            </div>
          </div>
          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Includes 12 original JRPG etudes (Final Fantasy, Chrono Trigger, and Chrono Cross
            styles) plus 2 Vaporwave / City Pop etudes. To learn exact official arrangements, import
            any local <code>.mid</code>, <code>.musicxml</code>, or compressed MuseScore{' '}
            <code>.mxl</code> file above — it stays private in your browser with Track Picker,
            Wait-for-Me, Sheet Music, A–B Loop, and 27-Key Smart Fit.
          </p>
          {importNotice && (
            <div className={`feedback-banner ${importNotice.kind === 'success' ? 'is-success' : 'is-error'}`}>
              <span aria-hidden="true">{importNotice.kind === 'success' ? '✓' : '✕'}</span>
              <span>{importNotice.text}</span>
            </div>
          )}

          {pendingDraft && (
            <section className="track-picker-card" aria-label="Track and hand assignment">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="field-label">Track &amp; Hand Assignment</span>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {pendingDraft.title} · {pendingDraft.keyLabel} · {pendingDraft.bpm} BPM
                  </div>
                </div>
                <div className="controls-row">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => finalizeDraft(pendingDraft, draftAssignments)}
                  >
                    Import Selected Tracks
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setPendingDraft(null);
                      setDraftAssignments({});
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>

              <div className="track-picker-list">
                {pendingDraft.tracks.map((trk) => {
                  const selId = `track-assign-${trk.id}`;
                  return (
                    <div key={trk.id} className="track-picker-row">
                      <div className="track-picker-meta">
                        <strong style={{ fontSize: '0.86rem' }}>{trk.name}</strong>
                        <span className="muted" style={{ fontSize: '0.75rem' }}>
                          {trk.noteCount} notes · {formatMidiSimple(trk.minMidi).label}–
                          {formatMidiSimple(trk.maxMidi).label}
                        </span>
                      </div>
                      <label className="control-field" htmlFor={selId}>
                        <span className="visually-hidden">Hand for {trk.name}</span>
                        <select
                          id={selId}
                          value={draftAssignments[trk.id] ?? trk.defaultHand}
                          onChange={(e) =>
                            setDraftAssignments((prev) => ({
                              ...prev,
                              [trk.id]: e.target.value as TrackHandAssignment,
                            }))
                          }
                        >
                          <option value="rh">Right Hand</option>
                          <option value="lh">Left Hand</option>
                          <option value="off">Skip</option>
                        </select>
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="controls-row song-search-row">
            <label className="control-field" htmlFor="song-search-input" style={{ flex: '1 1 200px' }}>
              <span>Search</span>
              <input
                id="song-search-input"
                type="search"
                className="text-input"
                placeholder="Song, key, style…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
            <label className="control-field" htmlFor="song-sort-select">
              <span>Sort</span>
              <select
                id="song-sort-select"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SongSortMode)}
              >
                <option value="default">Curated</option>
                <option value="title">Title A–Z</option>
                <option value="bpm">Tempo (BPM ↑)</option>
                <option value="level">Beginner First</option>
              </select>
            </label>
          </div>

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
              aria-pressed={categoryFilter === 'favorites'}
              onClick={() => setCategoryFilter('favorites')}
            >
              ★ Favorites ({allSongs.filter((s) => favoriteSet.has(s.id)).length})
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
              aria-pressed={categoryFilter === 'vaporwave'}
              onClick={() => setCategoryFilter('vaporwave')}
            >
              Vaporwave ({allSongs.filter((s) => s.category === 'vaporwave').length})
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

          <div className="progression-presets songs-grid-scroll">
            {visibleSongs.length === 0 && (
              <p className="muted" style={{ fontSize: '0.82rem', padding: '0.5rem' }}>
                No songs match this filter. Clear search or star songs to build your Favorites list.
              </p>
            )}
            {visibleSongs.map((s) => {
              const isImported = s.id.startsWith('imported-');
              const isFav = favoriteSet.has(s.id);
              const stars = songMastery[s.id]?.stars ?? 0;
              return (
                <div key={s.id} className="preset-card-wrap">
                  <button
                    type="button"
                    className="preset-card"
                    aria-pressed={session.songId === s.id}
                    onClick={() => onSelectSong(s.id)}
                  >
                    <span className="preset-genre">
                      {s.level} · {s.keyLabel} · {s.bpm} BPM
                      {stars > 0 && (
                        <>
                          {' · '}
                          <span className="song-stars" aria-label={`${stars} of 3 stars`}>
                            {'★'.repeat(stars)}
                            {'☆'.repeat(3 - stars)}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="preset-name">{s.title}</span>
                    <span className="preset-roman">{s.composer}</span>
                  </button>
                  {onToggleFavoriteSong && (
                    <button
                      type="button"
                      className={`mini-icon-btn song-fav-btn ${isFav ? 'is-fav' : ''}`}
                      aria-pressed={isFav}
                      aria-label={isFav ? `Unfavorite ${s.title}` : `Favorite ${s.title}`}
                      onClick={() => onToggleFavoriteSong(s.id)}
                      style={isImported ? { insetInlineEnd: '2.1rem' } : undefined}
                    >
                      {isFav ? '★' : '☆'}
                    </button>
                  )}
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
              aria-pressed={session.mode === 'flow'}
              onClick={() => onModeChange('flow')}
            >
              Flow Mode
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

          <div className="sub-switcher" role="group" aria-label="Arrangement difficulty">
            <button
              type="button"
              className="chip"
              aria-pressed={session.arrangement === 'full'}
              onClick={() => onArrangementChange('full')}
            >
              Full
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={session.arrangement === 'easy'}
              onClick={() => onArrangementChange('easy')}
            >
              Easy Bass
            </button>
          </div>

          <div className="sub-switcher" role="group" aria-label="Visual display mode">
            <button
              type="button"
              className="chip"
              aria-pressed={session.visualMode === 'roll'}
              onClick={() => onVisualModeChange('roll')}
            >
              Falling Notes
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={session.visualMode === 'staff'}
              onClick={() => onVisualModeChange('staff')}
            >
              Sheet Music
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={session.visualMode === 'split'}
              onClick={() => onVisualModeChange('split')}
            >
              Split View
            </button>
          </div>
        </div>

        {session.showHarmony && (
          <section className="harmony-panel" aria-label="Song harmony analysis">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <div>
                <span className="field-label">Why This Song Works · {harmony.keyLabel}</span>
                <p style={{ fontSize: '0.84rem', marginBlockStart: '0.15rem' }}>{harmony.summary}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onOpenChordsInLeadSheet(
                    harmony.leadSheetText,
                    Math.round(song.bpm * session.tempoScale),
                    getSongBeatsPerBar(song),
                  )
                }
              >
                Open Chords in Lead Sheets
              </button>
            </div>
            <div className="harmony-bar-pills">
              {harmony.bars.map((bar) => (
                <span key={bar.bar} className="note-pill is-chord">
                  B{bar.bar}: <strong>{bar.symbol}</strong> ({bar.roman})
                </span>
              ))}
            </div>
          </section>
        )}

        {takeReview && takeReview.songId === song.id && (
          <section className="take-review-card" aria-label="Post-take MIDI review and timing heatmap">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <div>
                <span className="field-label">
                  Post-Take Review ({takeReview.mode === 'flow' ? 'Flow Mode' : 'Wait-for-Me'})
                </span>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  {takeReview.accuracyPct}% accuracy · {takeReview.biasLabel}
                </div>
              </div>
              <div className="controls-row">
                {takeReview.capturedNotes.length > 0 && onReplayTake && (
                  <button
                    type="button"
                    className={`btn btn-sm ${isReplayingTake ? 'btn-danger' : 'btn-primary'}`}
                    onClick={() =>
                      isReplayingTake ? onStopReplayTake?.() : onReplayTake(takeReview)
                    }
                  >
                    {isReplayingTake ? '■ Stop Replay' : '▶ Replay My Take'}
                  </button>
                )}
                {takeReview.weakestRange && (
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() =>
                      onLoopTrickyBars(
                        takeReview.weakestRange!.startBar,
                        takeReview.weakestRange!.endBar,
                      )
                    }
                  >
                    Loop Weakest (B{takeReview.weakestRange.startBar}–B
                    {takeReview.weakestRange.endBar})
                  </button>
                )}
                {onDismissTakeReview && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={onDismissTakeReview}
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>

            <div className="heatmap-grid" role="group" aria-label="Bar-by-bar timing heatmap">
              {takeReview.heatmap.map((cell) => {
                const detail =
                  cell.bias === 'rushed'
                    ? `${cell.avgDeltaMs}ms rushed`
                    : cell.bias === 'dragged'
                      ? `+${cell.avgDeltaMs}ms dragged`
                      : cell.bias === 'missed'
                        ? `${cell.missed} missed`
                        : `${cell.accuracyPct}% clean`;
                return (
                  <button
                    key={`hm-${cell.bar}`}
                    type="button"
                    className={`heatmap-cell is-${cell.bias}`}
                    title={`Bar ${cell.bar}: ${detail} — click to loop`}
                    aria-label={`Bar ${cell.bar}: ${detail}. Click to loop bar ${cell.bar}.`}
                    onClick={() => onLoopTrickyBars(cell.bar, Math.min(totalBars, cell.bar + 1))}
                  >
                    <span className="heatmap-bar-num">B{cell.bar}</span>
                    <span className="heatmap-bar-stat">
                      {cell.avgDeltaMs !== null && cell.bias !== 'missed'
                        ? `${cell.avgDeltaMs >= 0 ? '+' : ''}${cell.avgDeltaMs}ms`
                        : `${cell.accuracyPct}%`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="heatmap-legend" aria-hidden="true">
              <span className="legend-item">
                <span className="heatmap-dot is-on-beat" /> On Beat
              </span>
              <span className="legend-item">
                <span className="heatmap-dot is-rushed" /> Rushed
              </span>
              <span className="legend-item">
                <span className="heatmap-dot is-dragged" /> Dragged
              </span>
              <span className="legend-item">
                <span className="heatmap-dot is-missed" /> Missed
              </span>
            </div>
          </section>
        )}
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

        {mastery && (
          <div className="song-mastery-box">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span>
                <strong>Best:</strong> {mastery.bestAccuracyPct}% · {mastery.bestTempoPct}% speed
              </span>
              <span className="song-stars" aria-label={`${mastery.stars} of 3 stars`}>
                {'★'.repeat(mastery.stars)}
                {'☆'.repeat(3 - mastery.stars)}
              </span>
            </div>
            {mastery.history && mastery.history.length >= 2 && (() => {
              const pts = mastery.history!;
              const poly = pts
                .map((p, i) => {
                  const x = 6 + (i / Math.max(1, pts.length - 1)) * 188;
                  const y = 30 - (Math.max(0, Math.min(100, p.accuracyPct)) / 100) * 24;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <div className="history-spark-wrap">
                  <span className="muted" style={{ fontSize: '0.68rem' }}>
                    Last {pts.length} runs ({pts[0].accuracyPct}% → {pts[pts.length - 1].accuracyPct}%)
                  </span>
                  <svg
                    viewBox="0 0 200 34"
                    className="history-sparkline"
                    role="img"
                    aria-label={`Recent accuracy history across ${pts.length} runs`}
                  >
                    <polyline points={poly} fill="none" className="history-spark-line" />
                  </svg>
                </div>
              );
            })()}
            {trickyRange && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onLoopTrickyBars(trickyRange.startBar, trickyRange.endBar)}
              >
                Loop Tricky Bars (B{trickyRange.startBar}–B{trickyRange.endBar})
              </button>
            )}
          </div>
        )}

        <div className="controls-row">
          <button type="button" className="btn btn-primary" onClick={onTogglePlay}>
            {session.isPlaying ? '❚❚ Pause' : session.finished ? '↻ Play Again' : '▶ Start'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onRestart}>
            Restart
          </button>
          {onToggleFocusMode && (
            <button type="button" className="btn btn-sm" onClick={onToggleFocusMode}>
              Focus Mode
            </button>
          )}
        </div>

        <div className="controls-row">
          <label className="control-field" htmlFor="tempo-scale-slider" style={{ flex: '1 1 180px' }}>
            <span>Speed: {Math.round(session.tempoScale * 100)}%</span>
            <input
              id="tempo-scale-slider"
              style={{ flex: 1 }}
              type="range"
              min="0.5"
              max="1.25"
              step="0.05"
              value={session.tempoScale}
              onChange={(e) => onTempoScaleChange(Number(e.target.value))}
            />
          </label>
        </div>

        {/* Progressive disclosure for secondary Practice Tools */}
        <details className="tools-disclosure">
          <summary>
            <span>
              Practice Tools
              {session.loopEnabled ? ` · Loop B${safeStartBar}–B${safeEndBar}` : ''}
              {session.transposeSemitones !== 0
                ? ` · ${session.transposeSemitones > 0 ? '+' : ''}${session.transposeSemitones} st`
                : ''}
              {session.showHarmony ? ' · Harmony' : ''}
            </span>
            <span aria-hidden="true">▾</span>
          </summary>

          <div className="tools-disclosure-body">
            <div className="controls-row" aria-label="Song transpose controls">
              <span className="field-label">Key</span>
              <button
                type="button"
                className="btn btn-sm btn-icon"
                disabled={session.transposeSemitones <= -6}
                aria-label="Transpose song down 1 semitone"
                onClick={() => onTransposeChange(Math.max(-6, session.transposeSemitones - 1))}
              >
                −1
              </button>
              <span className="control-field" style={{ minInlineSize: '3rem', justifyContent: 'center' }}>
                {session.transposeSemitones > 0
                  ? `+${session.transposeSemitones} st`
                  : `${session.transposeSemitones} st`}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-icon"
                disabled={session.transposeSemitones >= 6}
                aria-label="Transpose song up 1 semitone"
                onClick={() => onTransposeChange(Math.min(6, session.transposeSemitones + 1))}
              >
                +1
              </button>
              {session.transposeSemitones !== 0 ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onTransposeChange(0)}
                >
                  Original
                </button>
              ) : (
                easyKeyShift !== 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onTransposeChange(easyKeyShift)}
                  >
                    Easy Key
                  </button>
                )
              )}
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

            <div className="controls-row">
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={smartFitEnabled}
                onClick={onToggleSmartFit}
              >
                {layoutMode === '27-fm1' ? 'FM-1 Smart Fit' : 'Range Smart Fit'}:{' '}
                {smartFitEnabled ? 'On' : 'Off'}
                {smartFitEnabled && smartFitFoldedCount > 0 ? ` (${smartFitFoldedCount})` : ''}
              </button>

              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={session.showHarmony}
                onClick={onToggleHarmony}
              >
                Harmony Analyzer: {session.showHarmony ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </details>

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

        {session.mode === 'flow' && session.flowScore && (
          <div className="flow-score-bar" aria-live="polite">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <strong>
                {session.isPlaying && session.countInRemaining > 0
                  ? `Count-in: ${session.countInRemaining}…`
                  : session.flowScore.lastLabel || 'Flow Mode Ready'}
              </strong>
              <span>{session.flowScore.accuracyPct}% flow</span>
            </div>
            <div className="muted" style={{ fontSize: '0.73rem' }}>
              Perfect {session.flowScore.perfect} · On Beat {session.flowScore.good} · Early/Late{' '}
              {session.flowScore.offTiming} · Missed {session.flowScore.missed}
            </div>
          </div>
        )}

        <div className={`feedback-banner ${session.finished ? 'is-success' : 'is-info'}`}>
          <span aria-hidden="true">{session.finished ? '✓' : '♪'}</span>
          <span>
            {session.finished
              ? `Finished ${song.title}! Click Play Again to replay.`
              : session.isPlaying && session.countInRemaining > 0
                ? `Get ready — count-in beat ${session.countInRemaining}…`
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
  visualMode: SongVisualMode;
  handFilter: HandFilter;
  smartFitEnabled: boolean;
  showHarmony: boolean;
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
  lastPressedMidi: { midi: number; seq: number } | null;
  lastNoteEvent?: LiveNoteEvent | null;
  onSmartFitInfo?: (foldedCount: number) => void;
  onLoopPassComplete?: () => void;
  onConsumeRolledNotes?: () => void;
  onSongMasteryRecorded?: (attempt: SongAttemptSummary) => void;
  onTakeReviewReady?: (review: SongTakeReview) => void;
  onProgressUpdate: (update: {
    currentBeat: number;
    matchedCount: number;
    totalCheckpoints: number;
    finished: boolean;
    currentCheckpoint: SongCheckpoint | null;
    flowScore?: FlowScoreSummary | null;
    countInRemaining?: number;
  }) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onFinished: () => void;
  onAnnounce: (msg: string) => void;
}

const LOOKAHEAD_BEATS = 3.6;

export function FallingNotesRoll({
  song,
  mode,
  visualMode,
  handFilter,
  smartFitEnabled,
  showHarmony,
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
  lastPressedMidi,
  lastNoteEvent = null,
  onSmartFitInfo,
  onLoopPassComplete,
  onConsumeRolledNotes,
  onSongMasteryRecorded,
  onTakeReviewReady,
  onProgressUpdate,
  onPlaybackNotesChange,
  onFinished,
  onAnnounce,
}: FallingNotesRollProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderVisible, setRenderVisible] = useState(true);
  const [sheetBeat, setSheetBeat] = useState(0);

  const layout = useMemo(() => computeKeyboardLayout(startMidi, layoutMode), [startMidi, layoutMode]);
  const beatsPerBar = getSongBeatsPerBar(song);
  const sheetBarChords = useMemo<SheetBarChord[] | undefined>(() => {
    if (!showHarmony) return undefined;
    return analyzeSongHarmony(song).bars.map((b) => ({
      startBeat: b.startBeat,
      symbol: b.symbol,
      roman: b.roman,
    }));
  }, [showHarmony, song]);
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
  const wrongPressCountRef = useRef(0);
  const attemptMissedBarsRef = useRef<Record<number, number>>({});
  const timingRecordsRef = useRef<CheckpointTimingRecord[]>([]);
  const capturedNotesRef = useRef<CapturedMidiNote[]>([]);
  const heldCaptureRef = useRef<Map<number, { startBeat: number; velocity: number }>>(new Map());
  const lastCaptureSeqRef = useRef(0);
  const lastPressSeqRef = useRef(0);
  const flowJudgedRef = useRef<Map<number, FlowHitRating>>(new Map());
  const flowScoreRef = useRef<FlowScoreSummary>(createEmptyFlowScore(0));
  const lastCountInBeatRef = useRef<number | null>(null);
  const playingSoundSetRef = useRef<Set<SongNoteEvent>>(new Set());
  const activeNotesRef = useRef(activeNotes);
  const practiceNotesRef = useRef(practiceNotes);
  const isPlayingRef = useRef(isPlaying);
  const tempoScaleRef = useRef(tempoScale);
  const loopEnabledRef = useRef(loopEnabled);
  const loopStartBeatRef = useRef(loopStartBeat);
  const loopEndBeatRef = useRef(loopEndBeat);
  const modeRef = useRef(mode);
  const visualModeRef = useRef(visualMode);
  const layoutRef = useRef(layout);
  const onProgressRef = useRef(onProgressUpdate);
  const onPlaybackRef = useRef(onPlaybackNotesChange);
  const onLoopPassRef = useRef(onLoopPassComplete);
  const onConsumeRolledRef = useRef(onConsumeRolledNotes);
  const onMasteryRef = useRef(onSongMasteryRecorded);
  const onTakeReviewRef = useRef(onTakeReviewReady);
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
  visualModeRef.current = visualMode;
  layoutRef.current = layout;
  onProgressRef.current = onProgressUpdate;
  onPlaybackRef.current = onPlaybackNotesChange;
  onLoopPassRef.current = onLoopPassComplete;
  onConsumeRolledRef.current = onConsumeRolledNotes;
  onMasteryRef.current = onSongMasteryRecorded;
  onTakeReviewRef.current = onTakeReviewReady;
  onFinishedRef.current = onFinished;
  onAnnounceRef.current = onAnnounce;

  const stopAllListenVoices = () => {
    for (const ev of playingSoundSetRef.current) {
      pianoEngine.noteOff(ev.midi);
    }
    playingSoundSetRef.current.clear();
    onPlaybackRef.current([]);
  };

  // Capture live MIDI notes played during Wait or Flow mode for Post-Take Replay
  useEffect(() => {
    if (!lastNoteEvent || lastNoteEvent.seq === lastCaptureSeqRef.current) return;
    lastCaptureSeqRef.current = lastNoteEvent.seq;
    if (!isPlayingRef.current || finishedRef.current || modeRef.current === 'listen') return;

    const currentB = Math.max(0, beatRef.current);
    if (lastNoteEvent.type === 'on') {
      heldCaptureRef.current.set(lastNoteEvent.midi, {
        startBeat: currentB,
        velocity: lastNoteEvent.velocity,
      });
    } else {
      const started = heldCaptureRef.current.get(lastNoteEvent.midi);
      if (!started) return;
      heldCaptureRef.current.delete(lastNoteEvent.midi);
      capturedNotesRef.current.push({
        midi: lastNoteEvent.midi,
        startBeat: started.startBeat,
        durationBeats: Math.max(0.25, Math.round((currentB - started.startBeat) * 100) / 100),
        velocity: started.velocity,
      });
    }
  }, [lastNoteEvent]);

  // Track missed notes per bar during Wait-for-Me mode
  useEffect(() => {
    if (!lastPressedMidi || lastPressedMidi.seq === lastPressSeqRef.current) return;
    lastPressSeqRef.current = lastPressedMidi.seq;
    if (!isPlayingRef.current || modeRef.current !== 'wait' || finishedRef.current) return;
    const cp = activeCheckpoints[checkpointIdxRef.current];
    if (!cp || Math.abs(beatRef.current - cp.beat) > 0.2) return;
    if (!cp.midis.includes(lastPressedMidi.midi)) {
      wrongPressCountRef.current += 1;
      const bar = Math.min(getSongTotalBars(song), Math.floor(cp.beat / beatsPerBar) + 1);
      attemptMissedBarsRef.current[bar] = (attemptMissedBarsRef.current[bar] ?? 0) + 1;
    }
  }, [activeCheckpoints, beatsPerBar, lastPressedMidi, song]);

  // Reset state whenever song / handFilter / mode / restartToken / loop bounds change
  useEffect(() => {
    stopAllListenVoices();
    const startAt = loopEnabled ? loopStartBeat : 0;
    const initialBeat = mode === 'flow' ? startAt - beatsPerBar : startAt;
    beatRef.current = initialBeat;
    setSheetBeat(startAt);
    checkpointIdxRef.current = 0;
    matchedCountRef.current = 0;
    wrongPressCountRef.current = 0;
    attemptMissedBarsRef.current = {};
    timingRecordsRef.current = [];
    capturedNotesRef.current = [];
    heldCaptureRef.current.clear();
    flowJudgedRef.current.clear();
    const emptyFlow = createEmptyFlowScore(activeCheckpoints.length);
    flowScoreRef.current = emptyFlow;
    lastCountInBeatRef.current = null;
    finishedRef.current = false;
    loopCooldownUntilRef.current = 0;
    onProgressRef.current({
      currentBeat: startAt,
      matchedCount: 0,
      totalCheckpoints: activeCheckpoints.length,
      finished: false,
      currentCheckpoint: activeCheckpoints[0] ?? null,
      flowScore: mode === 'flow' ? emptyFlow : null,
      countInRemaining: mode === 'flow' ? beatsPerBar : 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id, song.keyLabel, handFilter, mode, restartToken, loopEnabled, loopStartBeat, loopEndBeat, activeCheckpoints.length]);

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
    let lastSheetBeat = -1;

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
      const bg = styles.getPropertyValue('--roll-bg').trim() || '#0b0618';
      const bgMid = styles.getPropertyValue('--roll-bg-mid').trim() || '#160c2e';
      const bgHorizon = styles.getPropertyValue('--roll-bg-horizon').trim() || '#291145';
      const rhColor = styles.getPropertyValue('--roll-rh').trim() || '#ff5fd2';
      const lhColor = styles.getPropertyValue('--roll-lh').trim() || '#32e8f0';
      const gridColor = styles.getPropertyValue('--roll-grid').trim() || 'rgba(164,130,255,0.14)';
      const hitColor = styles.getPropertyValue('--roll-hit').trim() || '#4df7b4';
      const isReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      // Subtle Vaporwave twilight sky + sunset horizon gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ch);
      bgGrad.addColorStop(0, bg);
      bgGrad.addColorStop(0.62, bgMid);
      bgGrad.addColorStop(1, bgHorizon);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Soft magenta/cyan ambient horizon glow above the strike line
      const horizonGlow = ctx.createRadialGradient(cw * 0.5, strikeY, 10, cw * 0.5, strikeY, cw * 0.55);
      horizonGlow.addColorStop(0, 'rgba(255, 95, 210, 0.12)');
      horizonGlow.addColorStop(0.5, 'rgba(50, 232, 240, 0.06)');
      horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = horizonGlow;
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
        const barColor =
          isDue && modeRef.current === 'wait' ? hitColor : ev.hand === 'rh' ? rhColor : lhColor;
        const r = Math.min(5, noteW / 3, noteH / 3);
        ctx.save();
        if (!isReducedMotion) {
          ctx.shadowColor = barColor;
          ctx.shadowBlur = isDue ? 12 : 6;
        }
        ctx.fillStyle = barColor;
        ctx.beginPath();
        ctx.roundRect(x, topY, noteW, noteH, r);
        ctx.fill();
        ctx.restore();

        // Crisp luminous top edge highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x + 0.5, topY + 0.5, noteW - 1, noteH - 1, r);
        ctx.stroke();

        if (noteH >= 16 && noteW >= 18) {
          ctx.fillStyle = '#0e071a';
          ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(ev.label ?? formatMidiSimple(ev.midi).name, x + noteW / 2, clampedBottom - 2);
        }
      }

      // Glowing neon strike line
      ctx.save();
      if (!isReducedMotion) {
        ctx.shadowColor = hitColor;
        ctx.shadowBlur = 10;
      }
      ctx.strokeStyle = hitColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, strikeY);
      ctx.lineTo(cw, strikeY);
      ctx.stroke();
      ctx.restore();

      // Count-in overlay in Flow Mode (only while actively playing count-in)
      const startAnchor = loopEnabledRef.current ? loopStartBeatRef.current : 0;
      if (isPlayingRef.current && modeRef.current === 'flow' && nowBeat < startAnchor) {
        const rem = Math.max(1, Math.ceil(startAnchor - nowBeat));
        ctx.fillStyle = 'rgba(23, 19, 16, 0.56)';
        ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = rhColor;
        ctx.font = 'bold 34px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Count-in: ${rem}`, cw / 2, ch / 2);
      }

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
        } else if (modeRef.current === 'flow') {
          // Flow Mode: 1-bar metronome count-in then continuous tempo-locked scrolling + timing grading
          const startAnchor = loopEnabledRef.current ? loopStartBeatRef.current : 0;
          beatRef.current += dtSec * beatsPerSec;
          const nowBeat = beatRef.current;

          if (nowBeat < startAnchor) {
            const countBeatIdx = Math.floor(nowBeat - (startAnchor - beatsPerBar));
            if (countBeatIdx >= 0 && countBeatIdx !== lastCountInBeatRef.current) {
              lastCountInBeatRef.current = countBeatIdx;
              pianoEngine.playMetronomeClick(countBeatIdx === 0);
              onProgressRef.current({
                currentBeat: startAnchor,
                matchedCount: matchedCountRef.current,
                totalCheckpoints: activeCheckpoints.length,
                finished: false,
                currentCheckpoint: activeCheckpoints[0] ?? null,
                flowScore: { ...flowScoreRef.current },
                countInRemaining: Math.max(1, beatsPerBar - countBeatIdx),
              });
            }
          } else {
            let flowDirty = false;
            if (lastCountInBeatRef.current !== -1) {
              lastCountInBeatRef.current = -1;
              flowDirty = true;
            }

            // Check live hits within ±0.48 beats & mark expired checkpoints missed
            for (let idx = 0; idx < activeCheckpoints.length; idx++) {
              if (flowJudgedRef.current.has(idx)) continue;
              const cp = activeCheckpoints[idx];
              const diffBeats = nowBeat - cp.beat;
              if (Math.abs(diffBeats) <= 0.48) {
                if (checkSongCheckpoint(cp, practiceNotesRef.current, false)) {
                  onConsumeRolledRef.current?.();
                  const deltaMs = (diffBeats / beatsPerSec) * 1000;
                  const judged = evaluateFlowTiming(deltaMs);
                  flowJudgedRef.current.set(idx, judged.rating);
                  const bar = Math.min(getSongTotalBars(song), Math.floor(cp.beat / beatsPerBar) + 1);
                  timingRecordsRef.current.push({
                    beat: cp.beat,
                    bar,
                    deltaMs: Math.round(deltaMs),
                    status: judged.rating,
                  });
                  matchedCountRef.current += 1;
                  const fs = flowScoreRef.current;
                  if (judged.rating === 'perfect') fs.perfect += 1;
                  else if (judged.rating === 'good') fs.good += 1;
                  else fs.offTiming += 1;
                  fs.lastRating = judged.rating;
                  fs.lastLabel = judged.label;
                  fs.accuracyPct = computeFlowAccuracy(fs);
                  flowDirty = true;
                }
              } else if (diffBeats > 0.5) {
                flowJudgedRef.current.set(idx, 'missed');
                const fs = flowScoreRef.current;
                fs.missed += 1;
                fs.lastRating = 'missed';
                fs.lastLabel = 'Missed';
                fs.accuracyPct = computeFlowAccuracy(fs);
                const bar = Math.min(getSongTotalBars(song), Math.floor(cp.beat / beatsPerBar) + 1);
                attemptMissedBarsRef.current[bar] = (attemptMissedBarsRef.current[bar] ?? 0) + 1;
                timingRecordsRef.current.push({
                  beat: cp.beat,
                  bar,
                  deltaMs: null,
                  status: 'missed',
                });
                flowDirty = true;
              }
            }

            const endTargetBeat = loopEnabledRef.current ? loopEndBeatRef.current : song.totalBeats;
            if (nowBeat >= endTargetBeat) {
              if (loopEnabledRef.current) {
                beatRef.current = startAnchor;
                flowJudgedRef.current.clear();
                matchedCountRef.current = 0;
                const resetFlow = createEmptyFlowScore(activeCheckpoints.length);
                flowScoreRef.current = resetFlow;
                onLoopPassRef.current?.();
                onProgressRef.current({
                  currentBeat: startAnchor,
                  matchedCount: 0,
                  totalCheckpoints: activeCheckpoints.length,
                  finished: false,
                  currentCheckpoint: activeCheckpoints[0] ?? null,
                  flowScore: { ...resetFlow },
                  countInRemaining: 0,
                });
              } else {
                finishedRef.current = true;
                const finalFlow = { ...flowScoreRef.current };
                // Flush any still-held captured notes
                for (const [midi, held] of heldCaptureRef.current.entries()) {
                  capturedNotesRef.current.push({
                    midi,
                    startBeat: held.startBeat,
                    durationBeats: Math.max(0.25, song.totalBeats - held.startBeat),
                    velocity: held.velocity,
                  });
                }
                heldCaptureRef.current.clear();
                onTakeReviewRef.current?.(
                  buildSongTakeReview({
                    songId: song.id,
                    songTitle: song.title,
                    mode: 'flow',
                    bpm: song.bpm,
                    tempoScale: tempoScaleRef.current,
                    totalBars: getSongTotalBars(song),
                    records: timingRecordsRef.current,
                    capturedNotes: capturedNotesRef.current,
                    accuracyPct: finalFlow.accuracyPct,
                  }),
                );
                onMasteryRef.current?.({
                  songId: song.id,
                  accuracyPct: finalFlow.accuracyPct,
                  tempoPct: Math.round(tempoScaleRef.current * 100),
                  missedBars: { ...attemptMissedBarsRef.current },
                });
                onProgressRef.current({
                  currentBeat: song.totalBeats,
                  matchedCount: matchedCountRef.current,
                  totalCheckpoints: activeCheckpoints.length,
                  finished: true,
                  currentCheckpoint: null,
                  flowScore: finalFlow,
                  countInRemaining: 0,
                });
                onFinishedRef.current();
                onAnnounceRef.current(
                  `Finished ${song.title} in Flow Mode (${finalFlow.accuracyPct}% accuracy)!`,
                );
              }
            } else if (flowDirty || Math.abs(nowBeat - lastReportedBeat) > 0.25) {
              lastReportedBeat = nowBeat;
              const nextCp = activeCheckpoints.find((_, idx) => !flowJudgedRef.current.has(idx)) ?? null;
              onProgressRef.current({
                currentBeat: nowBeat,
                matchedCount: matchedCountRef.current,
                totalCheckpoints: activeCheckpoints.length,
                finished: false,
                currentCheckpoint: nextCp,
                flowScore: { ...flowScoreRef.current },
                countInRemaining: 0,
              });
            }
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
              onMasteryRef.current?.({
                songId: song.id,
                accuracyPct: calculateAttemptAccuracy(
                  matchedCountRef.current,
                  wrongPressCountRef.current,
                ),
                tempoPct: Math.round(tempoScaleRef.current * 100),
                missedBars: { ...attemptMissedBarsRef.current },
              });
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
                const bar = Math.min(getSongTotalBars(song), Math.floor(cp.beat / beatsPerBar) + 1);
                timingRecordsRef.current.push({
                  beat: cp.beat,
                  bar,
                  deltaMs: 0,
                  status: 'perfect',
                });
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
                    const waitAcc = calculateAttemptAccuracy(
                      matchedCountRef.current,
                      wrongPressCountRef.current,
                    );
                    for (const [midi, held] of heldCaptureRef.current.entries()) {
                      capturedNotesRef.current.push({
                        midi,
                        startBeat: held.startBeat,
                        durationBeats: Math.max(0.3, beatRef.current - held.startBeat),
                        velocity: held.velocity,
                      });
                    }
                    heldCaptureRef.current.clear();
                    onTakeReviewRef.current?.(
                      buildSongTakeReview({
                        songId: song.id,
                        songTitle: song.title,
                        mode: 'wait',
                        bpm: song.bpm,
                        tempoScale: tempoScaleRef.current,
                        totalBars: getSongTotalBars(song),
                        records: timingRecordsRef.current,
                        wrongPressesByBar: attemptMissedBarsRef.current,
                        capturedNotes: capturedNotesRef.current,
                        accuracyPct: waitAcc,
                      }),
                    );
                    onMasteryRef.current?.({
                      songId: song.id,
                      accuracyPct: waitAcc,
                      tempoPct: Math.round(tempoScaleRef.current * 100),
                      missedBars: { ...attemptMissedBarsRef.current },
                    });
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

      if (visualModeRef.current !== 'roll' && Math.abs(Math.max(0, beatRef.current) - lastSheetBeat) > 0.08) {
        lastSheetBeat = Math.max(0, beatRef.current);
        setSheetBeat(lastSheetBeat);
      }
      if (visualModeRef.current !== 'staff') {
        const startAnchor = loopEnabledRef.current ? loopStartBeatRef.current : 0;
        const drawBeat =
          !isPlayingRef.current && modeRef.current === 'flow' && beatRef.current < startAnchor
            ? startAnchor
            : beatRef.current;
        draw(drawBeat);
      }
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
  }, [renderVisible, filteredNotes, activeCheckpoints, beatsPerBar, song.bpm, song.title, song.totalBeats, visualMode]);

  return (
    <div ref={wrapRef}>
      {(visualMode === 'staff' || visualMode === 'split') && (
        <SongSheetView
          songTitle={song.title}
          notes={filteredNotes}
          pedalEvents={song.pedalEvents}
          barChords={sheetBarChords}
          currentBeat={sheetBeat}
          beatsPerBar={beatsPerBar}
          totalBeats={song.totalBeats}
          loopEnabled={loopEnabled}
          loopStartBeat={loopStartBeat}
          loopEndBeat={loopEndBeat}
          compact={visualMode === 'split'}
        />
      )}
      {(visualMode === 'roll' || visualMode === 'split') && (
        <div className={`falling-notes-wrap ${visualMode === 'split' ? 'is-compact' : ''}`}>
          <canvas
            ref={canvasRef}
            className="falling-notes-canvas"
            aria-label={`Falling notes guide for ${song.title}`}
          />
        </div>
      )}
    </div>
  );
}
