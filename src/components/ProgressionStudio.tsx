import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  COMPING_PATTERNS,
  evaluateTimingOffset,
  generateCompingEvents,
  progressionToSongDef,
  type CompingPatternId,
  type TimingFeedback,
} from '../music/comping';
import type { ImprovBarGuide } from '../music/improv';
import {
  PROGRESSIONS,
  createCustomProgressionStep,
  resolveProgressionFromDef,
  type ProgressionDef,
  type ProgressionStepDef,
  type ResolvedProgressionStep,
} from '../music/progressions';
import {
  SONGWRITING_MOODS,
  generateProgressionByMood,
  type SongwritingMoodId,
} from '../music/progressionGenerator';
import { buildShareUrl } from '../music/shareLinks';
import type { SongDef } from '../music/songs';
import { CHROMATIC_ROOTS, type ChordQualityId, normalizePc } from '../music/theory';
import { ImprovPlayground } from './ImprovPlayground';
import { LeadSheetStudio, type IncomingLeadSheet } from './LeadSheetStudio';
import { PhraseLooper, type LiveNoteEvent } from './PhraseLooper';
import { ShareLinkButton } from './ShareLinkButton';
import { VoiceLeadingVisualizer } from './VoiceLeadingVisualizer';

interface ProgressionStudioProps {
  activeNotes: ReadonlySet<number>;
  practiceNotes?: ReadonlySet<number>;
  onConsumeRolledNotes?: () => void;
  lastNoteEvent: LiveNoteEvent | null;
  initialKeyRootPc: number;
  incomingLeadSheet?: IncomingLeadSheet | null;
  incomingLooperSeq?: number;
  customProgressions: readonly ProgressionDef[];
  metronomeEnabled: boolean;
  onToggleMetronome: () => void;
  onSaveCustomProgression: (prog: ProgressionDef) => void;
  onDeleteCustomProgression: (id: string) => void;
  onPracticeLoopAsSong: (song: SongDef) => void;
  onHighlightStep: (step: ResolvedProgressionStep | null) => void;
  onHighlightImprov?: (guide: ImprovBarGuide | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

const BUILDER_DEGREES = [
  { label: 'I (1)', semitones: 0 },
  { label: '♭II', semitones: 1 },
  { label: 'II (2)', semitones: 2 },
  { label: '♭III', semitones: 3 },
  { label: 'III (3)', semitones: 4 },
  { label: 'IV (4)', semitones: 5 },
  { label: 'V (5)', semitones: 7 },
  { label: '♭VI', semitones: 8 },
  { label: 'VI (6)', semitones: 9 },
  { label: '♭VII', semitones: 10 },
  { label: 'VII (7)', semitones: 11 },
];

const BUILDER_QUALITIES: { id: ChordQualityId; label: string }[] = [
  { id: 'major', label: 'Major' },
  { id: 'minor', label: 'Minor' },
  { id: 'dim', label: 'Dim' },
  { id: 'aug', label: 'Aug' },
  { id: 'sus4', label: 'Sus4' },
  { id: 'maj7', label: 'Maj7' },
  { id: 'dom7', label: 'Dom7' },
  { id: 'min7', label: 'Min7' },
  { id: 'm7b5', label: 'm7♭5' },
  { id: 'add9', label: 'Add9' },
];

export function ProgressionStudio({
  activeNotes,
  practiceNotes,
  onConsumeRolledNotes,
  lastNoteEvent,
  initialKeyRootPc,
  incomingLeadSheet,
  incomingLooperSeq = 0,
  customProgressions,
  metronomeEnabled,
  onToggleMetronome,
  onSaveCustomProgression,
  onDeleteCustomProgression,
  onPracticeLoopAsSong,
  onHighlightStep,
  onHighlightImprov,
  onPlaybackNotesChange,
  onAnnounce,
}: ProgressionStudioProps) {
  const [subView, setSubView] = useState<'presets' | 'leadsheet' | 'improv' | 'builder' | 'looper'>(
    incomingLeadSheet ? 'leadsheet' : incomingLooperSeq > 0 ? 'looper' : 'presets',
  );
  const lastIncomingSeqRef = useRef(incomingLeadSheet?.seq ?? 0);
  const lastLooperSeqRef = useRef(incomingLooperSeq);
  const [progressionId, setProgressionId] = useState(PROGRESSIONS[0].id);
  const [keyRootPc, setKeyRootPc] = useState(initialKeyRootPc);
  const [voiceLed, setVoiceLed] = useState(true);
  const [patternId, setPatternId] = useState<CompingPatternId>('ballad');
  const [bpm, setBpm] = useState(PROGRESSIONS[0].defaultBpm);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [currentBeatInBar, setCurrentBeatInBar] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [metronomeOnly, setMetronomeOnly] = useState(false);
  const [playAlong, setPlayAlong] = useState(false);
  const [completedIndices, setCompletedIndices] = useState<number[]>([]);
  const [timingFb, setTimingFb] = useState<TimingFeedback | null>(null);
  const [timingStats, setTimingStats] = useState<{ total: number; onBeat: number }>({
    total: 0,
    onBeat: 0,
  });

  // Custom builder draft state
  const [draftName, setDraftName] = useState('My Custom Loop');
  const [draftMode, setDraftMode] = useState<'major' | 'minor'>('major');
  const [inspireMood, setInspireMood] = useState<SongwritingMoodId>('vaporwave');
  const [inspireBars, setInspireBars] = useState<4 | 8>(4);
  const [draftDegree, setDraftDegree] = useState(0);
  const [draftQuality, setDraftQuality] = useState<ChordQualityId>('major');
  const [draftBeats, setDraftBeats] = useState(4);
  const [draftSteps, setDraftSteps] = useState<ProgressionStepDef[]>([
    createCustomProgressionStep(0, 'maj7', 4),
    createCustomProgressionStep(9, 'min7', 4),
    createCustomProgressionStep(2, 'min7', 4),
    createCustomProgressionStep(7, 'dom7', 4),
  ]);

  const loopTimerRef = useRef<number | null>(null);
  const compingTimersRef = useRef<number[]>([]);
  const metroTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const lastBeatTimestampRef = useRef<number>(0);
  const lastNoteSeqRef = useRef<number>(0);
  const bpmRef = useRef(bpm);
  const metronomeRef = useRef(metronomeEnabled);
  const patternRef = useRef(patternId);
  const advanceLockRef = useRef(false);

  bpmRef.current = bpm;
  metronomeRef.current = metronomeEnabled;
  patternRef.current = patternId;

  useEffect(() => {
    setKeyRootPc(initialKeyRootPc);
  }, [initialKeyRootPc]);

  useEffect(() => {
    if (!incomingLeadSheet || incomingLeadSheet.seq === lastIncomingSeqRef.current) return;
    lastIncomingSeqRef.current = incomingLeadSheet.seq;
    setSubView('leadsheet');
    setBpm(incomingLeadSheet.bpm);
  }, [incomingLeadSheet]);

  useEffect(() => {
    if (incomingLooperSeq === 0 || incomingLooperSeq === lastLooperSeqRef.current) return;
    lastLooperSeqRef.current = incomingLooperSeq;
    setSubView('looper');
  }, [incomingLooperSeq]);

  const allProgressions = useMemo(
    () => [...PROGRESSIONS, ...customProgressions],
    [customProgressions],
  );

  const activeDef = useMemo<ProgressionDef>(() => {
    if (subView === 'builder') {
      return {
        id: 'draft',
        name: draftName.trim() || 'Draft Progression',
        genre: 'Custom',
        mode: draftMode,
        description: 'Build your own Roman-numeral chord loop and transpose it into any key.',
        defaultBpm: bpm,
        steps:
          draftSteps.length > 0 ? draftSteps : [createCustomProgressionStep(0, 'major', 4)],
      };
    }
    return allProgressions.find((p) => p.id === progressionId) ?? PROGRESSIONS[0];
  }, [allProgressions, bpm, draftMode, draftName, draftSteps, progressionId, subView]);

  const resolved = useMemo(
    () => resolveProgressionFromDef(activeDef, keyRootPc, voiceLed),
    [activeDef, keyRootPc, voiceLed],
  );

  const rootPosComparison = useMemo(
    () => resolveProgressionFromDef(activeDef, keyRootPc, false),
    [activeDef, keyRootPc],
  );

  const safeSelectedIndex = Math.min(selectedIndex, Math.max(0, resolved.steps.length - 1));
  const currentStep = resolved.steps[safeSelectedIndex] ?? resolved.steps[0];

  useEffect(() => {
    if (subView !== 'leadsheet' && subView !== 'improv') {
      onHighlightStep(currentStep);
    }
    if (subView !== 'improv') {
      onHighlightImprov?.(null);
    }
  }, [currentStep, onHighlightImprov, onHighlightStep, subView]);

  // Evaluate user rhythm timing when playing alongside an active loop or metronome
  useEffect(() => {
    if (!lastNoteEvent || lastNoteEvent.type !== 'on' || lastNoteEvent.seq === lastNoteSeqRef.current) {
      return;
    }
    lastNoteSeqRef.current = lastNoteEvent.seq;
    if ((!isPlaying && !metronomeOnly) || lastBeatTimestampRef.current === 0) return;

    const beatMs = 60000 / bpmRef.current;
    const elapsed = performance.now() - lastBeatTimestampRef.current;
    const offset = elapsed > beatMs / 2 ? elapsed - beatMs : elapsed;
    const fb = evaluateTimingOffset(offset);
    setTimingFb(fb);
    setTimingStats((prev) => ({
      total: prev.total + 1,
      onBeat: prev.onBeat + (fb.rating === 'perfect' || fb.rating === 'on-beat' ? 1 : 0),
    }));
  }, [isPlaying, lastNoteEvent, metronomeOnly]);

  const clearCompingTimers = () => {
    for (const id of compingTimersRef.current) window.clearTimeout(id);
    compingTimersRef.current = [];
  };

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  const stopMetronomeOnly = () => {
    if (metroTimerRef.current !== null) {
      window.clearTimeout(metroTimerRef.current);
      metroTimerRef.current = null;
    }
    setMetronomeOnly(false);
    setCurrentBeatInBar(-1);
  };

  const stopLoop = () => {
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    clearCompingTimers();
    clearAdvanceTimer();
    stopMetronomeOnly();
    setIsPlaying(false);
    setCurrentBeatInBar(-1);
    pianoEngine.releaseAll();
    onPlaybackNotesChange([]);
  };

  useEffect(() => {
    return () => {
      if (loopTimerRef.current !== null) window.clearTimeout(loopTimerRef.current);
      if (metroTimerRef.current !== null) window.clearTimeout(metroTimerRef.current);
      clearCompingTimers();
      clearAdvanceTimer();
      onPlaybackNotesChange([]);
    };
  }, [onPlaybackNotesChange]);

  const previewStep = (step: ResolvedProgressionStep) => {
    const midis = [step.bassMidi, ...step.rhMidis];
    pianoEngine.playChord(midis, 950, 20, onPlaybackNotesChange);
  };

  const runLoopBeat = (stepIdx: number, beatIdx: number) => {
    const step = resolved.steps[stepIdx % resolved.steps.length];
    const nextStep = resolved.steps[(stepIdx + 1) % resolved.steps.length];
    if (!step) return;
    const beatMs = 60000 / bpmRef.current;

    lastBeatTimestampRef.current = performance.now();
    setSelectedIndex(step.index);
    setCurrentBeatInBar(beatIdx);

    if (metronomeRef.current) {
      pianoEngine.playMetronomeClick(beatIdx === 0);
    }

    if (beatIdx === 0) {
      clearCompingTimers();
      const events = generateCompingEvents(
        step.bassMidi,
        step.rhMidis,
        nextStep.bassMidi,
        patternRef.current,
        step.beats,
      );
      events.forEach((ev) => {
        const tOn = window.setTimeout(() => {
          for (const m of ev.midis) pianoEngine.noteOn(m, ev.velocity);
          onPlaybackNotesChange(ev.midis);
        }, ev.beatOffset * beatMs);
        const tOff = window.setTimeout(() => {
          for (const m of ev.midis) pianoEngine.noteOff(m);
        }, (ev.beatOffset + ev.durationBeats) * beatMs);
        compingTimersRef.current.push(tOn, tOff);
      });
    }

    const nextBeat = beatIdx + 1;
    const nextStepIdx = nextBeat >= step.beats ? (stepIdx + 1) % resolved.steps.length : stepIdx;
    const wrappedBeat = nextBeat >= step.beats ? 0 : nextBeat;

    loopTimerRef.current = window.setTimeout(() => {
      runLoopBeat(nextStepIdx, wrappedBeat);
    }, beatMs);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopLoop();
      onAnnounce('Progression loop stopped');
      return;
    }
    stopMetronomeOnly();
    setPlayAlong(false);
    setCompletedIndices([]);
    setTimingFb(null);
    setTimingStats({ total: 0, onBeat: 0 });
    setIsPlaying(true);
    onAnnounce(`Playing ${resolved.progression.name} in ${resolved.keyRootName}`);
    runLoopBeat(safeSelectedIndex, 0);
  };

  const toggleStandaloneMetronome = () => {
    if (metronomeOnly) {
      stopMetronomeOnly();
      return;
    }
    if (isPlaying) return;
    setTimingFb(null);
    setTimingStats({ total: 0, onBeat: 0 });
    setMetronomeOnly(true);
    const tickMetro = (beat: number) => {
      lastBeatTimestampRef.current = performance.now();
      setCurrentBeatInBar(beat);
      pianoEngine.playMetronomeClick(beat === 0);
      metroTimerRef.current = window.setTimeout(() => {
        tickMetro((beat + 1) % 4);
      }, 60000 / bpmRef.current);
    };
    tickMetro(0);
  };

  const handleSelectProgression = (id: string) => {
    stopLoop();
    const def = allProgressions.find((p) => p.id === id);
    setProgressionId(id);
    if (def) setBpm(def.defaultBpm);
    setSelectedIndex(0);
    setCompletedIndices([]);
    setPlayAlong(false);
  };

  const handleSelectKey = (pc: number) => {
    stopLoop();
    setKeyRootPc(pc);
    setCompletedIndices([]);
  };

  const togglePlayAlong = () => {
    stopLoop();
    const next = !playAlong;
    setPlayAlong(next);
    setSelectedIndex(0);
    setCompletedIndices([]);
    advanceLockRef.current = false;
    if (next) {
      onAnnounce(`Play-along started. First chord: ${resolved.steps[0].symbol}`);
    }
  };

  const effectiveNotes = practiceNotes ?? activeNotes;

  useEffect(() => {
    if (!playAlong || subView === 'leadsheet' || !currentStep || effectiveNotes.size === 0) {
      if (activeNotes.size === 0) advanceLockRef.current = false;
      return;
    }
    if (advanceLockRef.current) return;

    const activePcs = new Set<number>(Array.from(effectiveNotes).map((m) => normalizePc(m)));
    const allPresent = Array.from(currentStep.pitchClasses).every((pc) => activePcs.has(pc));
    if (allPresent && activePcs.size === currentStep.pitchClasses.size) {
      advanceLockRef.current = true;
      onConsumeRolledNotes?.();
      setCompletedIndices((prev) =>
        prev.includes(currentStep.index) ? prev : [...prev, currentStep.index],
      );
      const nextIdx = (currentStep.index + 1) % resolved.steps.length;
      if (nextIdx === 0) {
        onAnnounce(`Completed ${resolved.progression.name}! Restarting loop.`);
      } else {
        onAnnounce(`Matched ${currentStep.symbol}. Next: ${resolved.steps[nextIdx].symbol}`);
      }
      clearAdvanceTimer();
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        setSelectedIndex(nextIdx);
        if (nextIdx === 0) setCompletedIndices([]);
      }, 420);
    }
  }, [activeNotes, currentStep, effectiveNotes, onAnnounce, onConsumeRolledNotes, playAlong, resolved.progression.name, resolved.steps, subView]);

  const addDraftStep = () => {
    setDraftSteps((prev) => [
      ...prev,
      createCustomProgressionStep(draftDegree, draftQuality, draftBeats),
    ]);
  };

  const moveDraftStep = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= draftSteps.length) return;
    setDraftSteps((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeDraftStep = (idx: number) => {
    if (draftSteps.length <= 1) return;
    setDraftSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveDraft = () => {
    const name = draftName.trim() || 'Untitled Loop';
    const id = `custom-${Date.now()}`;
    const newProg: ProgressionDef = {
      id,
      name,
      genre: 'Saved Custom',
      mode: draftMode,
      description: `Custom ${draftSteps.length}-chord progression.`,
      defaultBpm: bpm,
      steps: draftSteps,
    };
    onSaveCustomProgression(newProg);
    setProgressionId(id);
    setSubView('presets');
    onAnnounce(`Saved custom progression ${name}`);
  };

  const savedSemitones = Math.max(0, rootPosComparison.totalMovement - resolved.totalMovement);
  const beatCount = Math.max(4, currentStep?.beats ?? 4);
  const onBeatPct =
    timingStats.total > 0 ? Math.round((timingStats.onBeat / timingStats.total) * 100) : 0;

  return (
    <div className="section-stack">
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div className="sub-switcher" role="group" aria-label="Progression view" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'presets'}
            onClick={() => {
              stopLoop();
              setSubView('presets');
            }}
          >
            Presets &amp; Saved ({allProgressions.length})
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'leadsheet'}
            onClick={() => {
              stopLoop();
              setSubView('leadsheet');
            }}
          >
            Lead Sheets
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'improv'}
            onClick={() => {
              stopLoop();
              setSubView('improv');
            }}
          >
            Improv Jam
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'builder'}
            onClick={() => {
              stopLoop();
              setSubView('builder');
              setSelectedIndex(0);
            }}
          >
            Custom Builder
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'looper'}
            onClick={() => {
              stopLoop();
              setSubView('looper');
            }}
          >
            Phrase Looper
          </button>
        </div>

        <div className="metro-strip" aria-label="Metronome beat indicator">
          <span className="field-label">Beat</span>
          <div className="beat-dots" aria-hidden="true">
            {Array.from({ length: Math.min(8, beatCount) }, (_, i) => (
              <span
                key={i}
                className={`beat-dot ${i === 0 ? 'is-accent' : ''} ${currentBeatInBar === i ? 'is-active' : ''}`}
              />
            ))}
          </div>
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
            className="btn btn-sm btn-toggle"
            disabled={isPlaying}
            aria-pressed={metronomeOnly}
            onClick={toggleStandaloneMetronome}
          >
            {metronomeOnly ? 'Stop Metro' : 'Metronome'}
          </button>
        </div>
      </div>

      {subView === 'leadsheet' ? (
        <LeadSheetStudio
          bpm={bpm}
          incomingLeadSheet={incomingLeadSheet}
          onBpmChange={setBpm}
          onHighlightStep={onHighlightStep}
          onPlaybackNotesChange={onPlaybackNotesChange}
          onPracticeAsSong={onPracticeLoopAsSong}
          onAnnounce={onAnnounce}
        />
      ) : subView === 'improv' ? (
        <ImprovPlayground
          lastNoteEvent={lastNoteEvent}
          onHighlightImprov={(g) => onHighlightImprov?.(g)}
          onPlaybackNotesChange={onPlaybackNotesChange}
          onAnnounce={onAnnounce}
        />
      ) : subView === 'looper' ? (
        <PhraseLooper
          bpm={bpm}
          metronomeEnabled={metronomeEnabled}
          onToggleMetronome={onToggleMetronome}
          lastNoteEvent={lastNoteEvent}
          onPlaybackNotesChange={onPlaybackNotesChange}
          onPracticeAsSong={onPracticeLoopAsSong}
          onAnnounce={onAnnounce}
        />
      ) : (
        <>
          <div className="explorer-grid">
            <div className="section-stack">
              {subView === 'presets' ? (
                <div className="field-block">
                  <span className="field-label">1. Choose Progression</span>
                  <div className="progression-presets">
                    {allProgressions.map((p) => {
                      const isCustom = p.id.startsWith('custom-');
                      return (
                        <div key={p.id} className="preset-card-wrap">
                          <button
                            type="button"
                            className="preset-card"
                            aria-pressed={progressionId === p.id}
                            onClick={() => handleSelectProgression(p.id)}
                          >
                            <span className="preset-genre">{p.genre}</span>
                            <span className="preset-name">{p.name}</span>
                            <span className="preset-roman">
                              {p.steps.map((s) => s.roman).join(' – ')}
                            </span>
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger preset-del-btn"
                              aria-label={`Delete ${p.name}`}
                              onClick={() => {
                                onDeleteCustomProgression(p.id);
                                if (progressionId === p.id) {
                                  setProgressionId(PROGRESSIONS[0].id);
                                }
                              }}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="info-card builder-card">
                  <div className="controls-row inspire-bar" aria-label="Inspire Me progression generator">
                    <span className="field-label">✨ Inspire Me</span>
                    <label className="control-field" htmlFor="builder-mood-select">
                      <span>Mood</span>
                      <select
                        id="builder-mood-select"
                        value={inspireMood}
                        onChange={(e) => setInspireMood(e.target.value as SongwritingMoodId)}
                      >
                        {SONGWRITING_MOODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="control-field" htmlFor="builder-bars-select">
                      <span>Length</span>
                      <select
                        id="builder-bars-select"
                        value={inspireBars}
                        onChange={(e) => setInspireBars(Number(e.target.value) as 4 | 8)}
                      >
                        <option value={4}>4 Bars</option>
                        <option value={8}>8 Bars</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        stopLoop();
                        const gen = generateProgressionByMood(inspireMood, keyRootPc, inspireBars);
                        setDraftName(gen.name);
                        setDraftMode(gen.mode);
                        setDraftSteps(gen.steps);
                        setBpm(gen.bpm);
                        setSelectedIndex(0);
                        onAnnounce(`Generated ${gen.name}`);
                      }}
                    >
                      Generate Loop
                    </button>
                  </div>

                  <div className="controls-row">
                    <label className="control-field" htmlFor="draft-name" style={{ flex: '1 1 180px' }}>
                      <span>Name</span>
                      <input
                        id="draft-name"
                        type="text"
                        className="text-input"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        maxLength={40}
                      />
                    </label>
                    <label className="control-field" htmlFor="draft-mode">
                      <span>Mode</span>
                      <select
                        id="draft-mode"
                        value={draftMode}
                        onChange={(e) => setDraftMode(e.target.value as 'major' | 'minor')}
                      >
                        <option value="major">Major</option>
                        <option value="minor">Minor</option>
                      </select>
                    </label>
                  </div>

                  <div className="controls-row">
                    <label className="control-field" htmlFor="builder-degree">
                      <span>Degree</span>
                      <select
                        id="builder-degree"
                        value={draftDegree}
                        onChange={(e) => setDraftDegree(Number(e.target.value))}
                      >
                        {BUILDER_DEGREES.map((d) => (
                          <option key={d.semitones} value={d.semitones}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="control-field" htmlFor="builder-quality">
                      <span>Quality</span>
                      <select
                        id="builder-quality"
                        value={draftQuality}
                        onChange={(e) => setDraftQuality(e.target.value as ChordQualityId)}
                      >
                        {BUILDER_QUALITIES.map((q) => (
                          <option key={q.id} value={q.id}>
                            {q.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="control-field" htmlFor="builder-beats">
                      <span>Beats</span>
                      <select
                        id="builder-beats"
                        value={draftBeats}
                        onChange={(e) => setDraftBeats(Number(e.target.value))}
                      >
                        <option value={2}>2</option>
                        <option value={4}>4</option>
                        <option value={8}>8</option>
                      </select>
                    </label>

                    <button type="button" className="btn btn-secondary btn-sm" onClick={addDraftStep}>
                      + Add Chord
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveDraft}>
                      Save Loop
                    </button>
                  </div>

                  <div className="builder-steps-list">
                    {draftSteps.map((st, idx) => (
                      <div key={`${idx}-${st.roman}`} className="builder-step-pill">
                        <strong>{st.roman}</strong>
                        <span className="muted">{st.beats}b</span>
                        <button
                          type="button"
                          className="mini-icon-btn"
                          aria-label={`Move step ${idx + 1} left`}
                          disabled={idx === 0}
                          onClick={() => moveDraftStep(idx, -1)}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="mini-icon-btn"
                          aria-label={`Move step ${idx + 1} right`}
                          disabled={idx === draftSteps.length - 1}
                          onClick={() => moveDraftStep(idx, 1)}
                        >
                          →
                        </button>
                        <button
                          type="button"
                          className="mini-icon-btn"
                          aria-label={`Remove step ${idx + 1}`}
                          disabled={draftSteps.length <= 1}
                          onClick={() => removeDraftStep(idx)}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="field-block">
                <span className="field-label">2. Key Center</span>
                <div className="chip-group" role="group" aria-label="Progression key">
                  {CHROMATIC_ROOTS.map((r) => (
                    <button
                      key={r.pc}
                      type="button"
                      className="chip"
                      aria-pressed={keyRootPc === r.pc}
                      onClick={() => handleSelectKey(r.pc)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <aside className="info-card" aria-label="Progression controls">
              <div>
                <h2 className="chord-title-lg" style={{ fontSize: '1.5rem' }}>
                  {resolved.progression.name} in {resolved.keyRootName}
                  {resolved.progression.mode === 'minor' ? 'm' : ''}
                </h2>
                <p className="muted">{resolved.progression.description}</p>
              </div>

              <div className="controls-row">
                <button type="button" className="btn btn-primary" onClick={togglePlay}>
                  {isPlaying ? '■ Stop Loop' : '▶ Play Loop'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-toggle"
                  aria-pressed={playAlong}
                  onClick={togglePlayAlong}
                >
                  {playAlong ? 'Exit Play-Along' : 'Wait-for-Me Play-Along'}
                </button>
              </div>

              <div className="controls-row">
                <label className="control-field" htmlFor="comping-select">
                  <span>Rhythm</span>
                  <select
                    id="comping-select"
                    value={patternId}
                    onChange={(e) => setPatternId(e.target.value as CompingPatternId)}
                  >
                    {COMPING_PATTERNS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} ({p.feel})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="control-field" htmlFor="bpm-slider">
                  <span>{bpm} BPM</span>
                  <input
                    id="bpm-slider"
                    type="range"
                    min="60"
                    max="160"
                    step="2"
                    value={bpm}
                    onChange={(e) => setBpm(Number(e.target.value))}
                  />
                </label>
              </div>

              <div className="controls-row">
                <button
                  type="button"
                  className="btn btn-sm btn-toggle"
                  aria-pressed={voiceLed}
                  onClick={() => {
                    stopLoop();
                    setVoiceLed((v) => !v);
                  }}
                >
                  Smooth Voice Leading: {voiceLed ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    stopLoop();
                    const keyLabel = `${resolved.keyRootName}${resolved.progression.mode === 'minor' ? ' Minor' : ' Major'}`;
                    const song = progressionToSongDef({
                      title: resolved.progression.name,
                      keyLabel,
                      bpm,
                      patternId,
                      steps: resolved.steps.map((st) => ({
                        symbol: st.symbol,
                        bassMidi: st.bassMidi,
                        rhMidis: st.rhMidis,
                        beats: st.beats,
                      })),
                    });
                    onPracticeLoopAsSong(song);
                    onAnnounce(`Opened ${song.title} in Songs Studio`);
                  }}
                >
                  Practice Pattern in Songs →
                </button>
                <ShareLinkButton
                  label="Share Loop"
                  getShareUrl={() =>
                    buildShareUrl({
                      v: 1,
                      kind: 'progression',
                      progression: activeDef,
                    })
                  }
                  onCopied={() => onAnnounce(`Copied share link for ${activeDef.name}`)}
                />
              </div>

              <p className="muted" style={{ fontSize: '0.78rem' }}>
                <strong>{COMPING_PATTERNS.find((p) => p.id === patternId)?.label}:</strong>{' '}
                {COMPING_PATTERNS.find((p) => p.id === patternId)?.description}
              </p>

              {(isPlaying || metronomeOnly) && timingFb && (
                <div className={`timing-pill is-${timingFb.rating}`}>
                  <span>{timingFb.label}</span>
                  <span className="muted">· {onBeatPct}% on-beat</span>
                </div>
              )}

              <p className="muted" style={{ fontSize: '0.8rem' }}>
                {voiceLed
                  ? `Right-hand travel: ${resolved.totalMovement} semitones (saves ${savedSemitones} vs root position).`
                  : `Root-position travel: ${resolved.totalMovement} semitones. Turn on Smooth Voice Leading to reduce jumps.`}
              </p>

              {playAlong && currentStep && (
                <div className="feedback-banner is-info">
                  <span aria-hidden="true">♪</span>
                  <span>
                    Step {currentStep.index + 1}/{resolved.steps.length}: Play{' '}
                    <strong>{currentStep.symbol}</strong> ({currentStep.roman}) on the highlighted keys.
                  </span>
                </div>
              )}
            </aside>
          </div>

          <div className="field-block">
            <span className="field-label">Chord Sequence (click any bar to preview)</span>
            <div className="timeline-strip">
              {resolved.steps.map((step) => {
                const isActive = step.index === safeSelectedIndex;
                const isDone = completedIndices.includes(step.index);
                return (
                  <button
                    key={`${step.index}-${step.roman}`}
                    type="button"
                    className={`timeline-step ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => {
                      stopLoop();
                      setSelectedIndex(step.index);
                      previewStep(step);
                    }}
                  >
                    <span className="step-roman">
                      {isDone ? '✓ ' : ''}
                      {step.roman}
                    </span>
                    <span className="step-symbol">{step.symbol}</span>
                    <span className="step-sub">
                      {step.inversion > 0 ? `Inv ${step.inversion}` : 'Root'} · {step.beats} beats
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {resolved.steps.length >= 2 && currentStep && (() => {
            const nextStep = resolved.steps[(safeSelectedIndex + 1) % resolved.steps.length];
            return (
              <VoiceLeadingVisualizer
                fromLabel={`${currentStep.symbol} (${currentStep.roman})`}
                toLabel={`${nextStep.symbol} (${nextStep.roman})`}
                fromMidis={currentStep.rhMidis}
                toMidis={nextStep.rhMidis}
              />
            );
          })()}
        </>
      )}
    </div>
  );
}
