import { useEffect, useRef, useState } from 'react';
import {
  FX_PRESETS,
  getFxPresetSettings,
  type FxPresetId,
  type FxSettings,
} from '../audio/fxPresets';
import {
  GROOVE_PRESETS,
  grooveEngine,
  type GroovePresetId,
} from '../audio/grooveEngine';
import { pianoEngine, type PianoPreset } from '../audio/pianoEngine';
import type { BleMidiStatus, MidiStatus } from '../audio/midiController';
import type { RecordedTake } from '../audio/wavRecorder';
import type { LabelMode } from '../hooks/useLocalProgress';
import type { BeginnerSongLoopChord } from '../music/beginnerCoach';
import { detectChord } from '../music/chordDetector';
import { classifyVelocity } from '../music/dynamics';
import { getLayoutSpan, type KeyboardLayoutMode } from '../music/keyboardLayout';
import { formatMidiSimple, type SpelledNote } from '../music/theory';
import { GrandStaff } from './GrandStaff';

interface LiveHudProps {
  activeNotes: ReadonlySet<number>;
  lastVelocity: number | null;
  targetNotes: readonly SpelledNote[];
  rootPc?: number;
  startMidi: number;
  layoutMode: KeyboardLayoutMode;
  sustainDown: boolean;
  labelMode: LabelMode;
  showFingering: boolean;
  preset: PianoPreset;
  activeDx7VoiceName?: string;
  synthEnabled: boolean;
  volume: number;
  muted: boolean;
  typingEnabled: boolean;
  visualizerEnabled: boolean;
  chordPadsEnabled: boolean;
  fxSettings: FxSettings;
  groovePreset: GroovePresetId;
  grooveBpm: number;
  groovePlaying: boolean;
  midiStatus: MidiStatus;
  bleStatus: BleMidiStatus;
  bleDeviceName: string;
  anyInputConnected: boolean;
  onShiftOctave: (delta: number) => void;
  onToggleLayout: () => void;
  onToggleSynth: () => void;
  onToggleSustain: () => void;
  onLabelModeChange: (mode: LabelMode) => void;
  onToggleFingering: () => void;
  onPresetChange: (preset: PianoPreset) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onStopSound: () => void;
  onToggleTyping: () => void;
  onToggleVisualizer: () => void;
  onToggleChordPads: () => void;
  onFxSettingsChange: (next: FxSettings) => void;
  onGroovePresetChange: (preset: GroovePresetId) => void;
  onGrooveBpmChange: (bpm: number) => void;
  onToggleGroovePlay: () => void;
  onOpenMidi: () => void;
  simpleMode?: boolean;
  bigPianoMode?: boolean;
  onToggleBigPiano?: () => void;
  onSaveCapturedLoop?: (chords: BeginnerSongLoopChord[]) => void;
}

function friendlyMoodTag(fullName: string): string {
  const lower = fullName.toLowerCase();
  if (lower.includes('major 7') || lower.includes('maj7')) return 'Dreamy';
  if (lower.includes('sus4') || lower.includes('suspended 4')) return 'Heroic';
  if (lower.includes('minor')) return 'Sad / Emotional';
  if (lower.includes('major')) return 'Happy';
  return '';
}

export function LiveHud({
  activeNotes,
  lastVelocity,
  targetNotes,
  rootPc,
  startMidi,
  layoutMode,
  sustainDown,
  labelMode,
  showFingering,
  preset,
  activeDx7VoiceName = 'VAPOR EP',
  synthEnabled,
  volume,
  muted,
  typingEnabled,
  visualizerEnabled,
  chordPadsEnabled,
  fxSettings,
  groovePreset,
  grooveBpm,
  groovePlaying,
  midiStatus,
  bleStatus,
  bleDeviceName,
  anyInputConnected,
  onShiftOctave,
  onToggleLayout,
  onToggleSynth,
  onToggleSustain,
  onLabelModeChange,
  onToggleFingering,
  onPresetChange,
  onVolumeChange,
  onToggleMute,
  onStopSound,
  onToggleTyping,
  onToggleVisualizer,
  onToggleChordPads,
  onFxSettingsChange,
  onGroovePresetChange,
  onGrooveBpmChange,
  onToggleGroovePlay,
  onOpenMidi,
  simpleMode = false,
  bigPianoMode = false,
  onToggleBigPiano,
  onSaveCapturedLoop,
}: LiveHudProps) {
  const [samplerProgress, setSamplerProgress] = useState(() =>
    pianoEngine.getSamplerProgress(),
  );
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedTake, setRecordedTake] = useState<RecordedTake | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [beatPulseOn, setBeatPulseOn] = useState(false);
  const [pulseBeat, setPulseBeat] = useState(0);
  const [capturedTrail, setCapturedTrail] = useState<BeginnerSongLoopChord[]>([]);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const recTimerRef = useRef<number | null>(null);

  useEffect(() => pianoEngine.subscribeSampler(setSamplerProgress), []);

  useEffect(() => {
    if (!beatPulseOn) {
      setPulseBeat(0);
      return;
    }
    const msPerBeat = Math.round(60000 / Math.max(60, grooveBpm));
    let step = 0;
    setPulseBeat(0);
    const id = window.setInterval(() => {
      step = (step + 1) % 4;
      setPulseBeat(step);
    }, msPerBeat);
    return () => window.clearInterval(id);
  }, [beatPulseOn, grooveBpm]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current !== null) window.clearInterval(recTimerRef.current);
      if (replayAudioRef.current) {
        replayAudioRef.current.pause();
        replayAudioRef.current = null;
      }
      if (recordedTake) URL.revokeObjectURL(recordedTake.blobUrl);
    };
  }, [recordedTake]);

  const toggleRecording = () => {
    if (isRecording) {
      if (recTimerRef.current !== null) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      setIsRecording(false);
      const take = pianoEngine.stopRecording();
      if (take) {
        setRecordedTake((prev) => {
          if (prev) URL.revokeObjectURL(prev.blobUrl);
          return take;
        });
      }
      return;
    }

    if (replayAudioRef.current) {
      replayAudioRef.current.pause();
      setIsReplaying(false);
    }
    const ok = pianoEngine.startRecording();
    if (!ok) return;
    setIsRecording(true);
    setRecSeconds(0);
    recTimerRef.current = window.setInterval(() => {
      setRecSeconds((s) => s + 1);
    }, 1000);
  };

  const toggleReplay = () => {
    if (!recordedTake) return;
    if (isReplaying && replayAudioRef.current) {
      replayAudioRef.current.pause();
      replayAudioRef.current.currentTime = 0;
      setIsReplaying(false);
      return;
    }
    const audio = new Audio(recordedTake.blobUrl);
    replayAudioRef.current = audio;
    audio.onended = () => setIsReplaying(false);
    setIsReplaying(true);
    void audio.play().catch(() => setIsReplaying(false));
  };

  const downloadWavTake = () => {
    if (!recordedTake) return;
    const a = document.createElement('a');
    a.href = recordedTake.blobUrl;
    a.download = `cadence-take-${new Date().toISOString().slice(0, 10)}.wav`;
    a.click();
  };

  const sortedActive = Array.from(activeNotes).sort((a, b) => a - b);
  const detected = detectChord(sortedActive);

  // Capture rolling 4-chord history while jamming in Big Piano Zen Mode
  useEffect(() => {
    if (
      !simpleMode ||
      !bigPianoMode ||
      !detected ||
      detected.rootPc === undefined ||
      !detected.qualityId
    ) {
      return;
    }
    const entry: BeginnerSongLoopChord = {
      rootPc: detected.rootPc,
      qualityId: detected.qualityId,
      label: detected.fullName,
      mood: friendlyMoodTag(detected.fullName) || 'Jam',
    };
    setCapturedTrail((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.rootPc === entry.rootPc && last.qualityId === entry.qualityId) {
        return prev;
      }
      return [...prev, entry].slice(-4);
    });
  }, [bigPianoMode, detected, simpleMode]);
  const dynamic = lastVelocity !== null ? classifyVelocity(lastVelocity) : null;
  const endMidi = startMidi + getLayoutSpan(layoutMode);

  const midiBadgeLabel =
    bleStatus === 'connected'
      ? `BLE: ${bleDeviceName}`
      : midiStatus === 'connected'
        ? 'MIDI Ready'
        : midiStatus === 'unsupported' && bleStatus === 'unsupported'
          ? 'No MIDI'
          : 'MIDI / BLE';

  const simpleMood = detected ? friendlyMoodTag(detected.fullName) : '';
  const simpleReadout = detected
    ? `${detected.fullName}${simpleMood ? ` (${simpleMood})` : ''}`
    : sortedActive.length === 1
      ? `Playing ${formatMidiSimple(sortedActive[0]).name}`
      : sortedActive.length > 1
        ? `Playing ${sortedActive.map((m) => formatMidiSimple(m).name).join(' + ')}`
        : 'Press any glowing key below to play';

  return (
    <section
      className={`live-hud ${simpleMode ? 'is-simple' : ''}`}
      aria-label="Live chord detector, staff, and audio controls"
    >
      {simpleMode ? (
        <>
          <div className="hud-detector">
            <div className="controls-row" style={{ gap: '0.6rem' }}>
              <span className="hud-label">What You&apos;re Playing</span>
              {sustainDown && (
                <span className="note-pill is-hit" aria-label="Sustain pedal active">
                  Sustain On
                </span>
              )}
              {beatPulseOn && (
                <span className="beat-pulse-dots" aria-label={`Visual beat pulse, beat ${pulseBeat + 1} of 4`}>
                  {[0, 1, 2, 3].map((b) => (
                    <span
                      key={b}
                      className={`beat-pulse-dot ${pulseBeat === b ? 'is-active' : ''} ${b === 0 ? 'is-downbeat' : ''}`}
                    >
                      {b + 1}
                    </span>
                  ))}
                </span>
              )}
            </div>
            <div className="detected-symbol" style={{ fontSize: 'clamp(1.2rem, 1rem + 0.6vw, 1.5rem)' }}>
              {detected ? detected.fullName : sortedActive.length > 0 ? sortedActive.map((m) => formatMidiSimple(m).name).join(' · ') : 'Ready to Play'}
            </div>
            <div className="detected-name">
              {detected
                ? simpleMood
                  ? `Nice! That's a ${simpleMood.toLowerCase()} chord.`
                  : `Nice! You're playing ${detected.fullName}.`
                : simpleReadout}
            </div>
          </div>

          <div className="hud-controls">
            <div className="controls-row">
              <label className="control-field" htmlFor="preset-select">
                <span>Sound</span>
                <select
                  id="preset-select"
                  value={preset}
                  disabled={!synthEnabled}
                  onChange={(e) => onPresetChange(e.target.value as PianoPreset)}
                >
                  <option value="grand">Grand Piano</option>
                  <option value="sampled">Concert Grand</option>
                  <option value="electric">Electric Piano</option>
                  <option value="felt">Soft Piano</option>
                  <option value="dx7">Vaporwave Synth</option>
                </select>
              </label>

              <button
                type="button"
                className="btn btn-sm btn-secondary hud-popover-trigger"
                popoverTarget="hud-controls-popover"
              >
                Sound &amp; Keys ▾
              </button>

              {onToggleBigPiano && (
                <button
                  type="button"
                  className="btn btn-sm btn-toggle"
                  aria-pressed={bigPianoMode}
                  onClick={onToggleBigPiano}
                >
                  {bigPianoMode ? '✕ Exit Big Piano' : '⛶ Big Piano'}
                </button>
              )}

              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={onStopSound}
                aria-label="Stop all playing sound"
              >
                Stop
              </button>
            </div>
          </div>

          {bigPianoMode && (
            <div className="jam-trail-row" aria-label="Captured Big Piano chord history">
              <div className="jam-trail-chords">
                <span className="field-label">Jam Chord Trail:</span>
                {capturedTrail.length === 0 ? (
                  <span className="muted" style={{ fontSize: '0.8rem' }}>
                    Play any chords below — your last 4 chords will appear here so you can save them!
                  </span>
                ) : (
                  capturedTrail.map((ch, idx) => (
                    <span key={`${ch.rootPc}-${ch.qualityId}-${idx}`} className="note-pill is-chord">
                      {ch.label}
                    </span>
                  ))
                )}
              </div>
              {capturedTrail.length > 0 && (
                <div className="controls-row">
                  {onSaveCapturedLoop && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onSaveCapturedLoop(capturedTrail)}
                    >
                      ★ Save to My Loop
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setCapturedTrail([])}
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Live Chord Detector */}
          <div className="hud-detector">
            <span className="hud-label">Live Chord Detector</span>
            <div className="detected-symbol">{detected ? detected.symbol : '—'}</div>
            <div className="detected-name">
              {detected ? detected.fullName : 'Play keys below or choose a chord above'}
            </div>
            <div className="note-pills">
              {sortedActive.length > 0
                ? sortedActive.map((midi) => {
                    const n = formatMidiSimple(midi);
                    return (
                      <span key={midi} className="note-pill is-root">
                        {n.label}
                      </span>
                    );
                  })
                : targetNotes.map((n) => (
                    <span
                      key={`t-${n.midi}`}
                      className={`note-pill ${rootPc === n.pitchClass ? 'is-root' : 'is-chord'}`}
                    >
                      {n.name}
                    </span>
                  ))}
            </div>
            <div className="velocity-meter" aria-label="Touch dynamics velocity meter">
              <span className="velocity-badge">{dynamic ? dynamic.marking : 'mf'}</span>
              <div className="velocity-track" aria-hidden="true">
                <div
                  className="velocity-fill"
                  style={{ inlineSize: `${dynamic ? dynamic.pct : 0}%` }}
                />
              </div>
              <span className="muted" style={{ fontSize: '0.68rem' }}>
                {dynamic ? dynamic.label : 'Touch'}
              </span>
            </div>
          </div>

          {/* Live Grand Staff */}
          <div className="hud-staff">
            <GrandStaff
              activeMidis={activeNotes}
              targetNotes={targetNotes}
              rootPc={rootPc}
              title="Live grand staff"
            />
          </div>

          {/* Instrument Controls (streamlined 2 rows + native popover for secondary toggles) */}
          <div className="hud-controls">
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-sm btn-icon"
                disabled={startMidi <= 24}
                aria-label="Shift keyboard down one octave"
                onClick={() => onShiftOctave(-12)}
              >
                − Oct
              </button>
              <span className="control-field">
                {formatMidiSimple(startMidi).label}–{formatMidiSimple(endMidi).label}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-icon"
                disabled={startMidi >= 72}
                aria-label="Shift keyboard up one octave"
                onClick={() => onShiftOctave(12)}
              >
                + Oct
              </button>

              <label className="control-field" htmlFor="preset-select">
                <span>Tone</span>
                <select
                  id="preset-select"
                  value={preset}
                  disabled={!synthEnabled}
                  onChange={(e) => onPresetChange(e.target.value as PianoPreset)}
                >
                  <option value="grand">Grand (Synth)</option>
                  <option value="sampled">Concert Grand (Sampled)</option>
                  <option value="electric">Electric</option>
                  <option value="felt">Felt</option>
                  <option value="dx7">DX7: {activeDx7VoiceName}</option>
                </select>
              </label>
              {preset === 'sampled' && synthEnabled && (
                <span className={`sampler-status is-${samplerProgress.status}`} role="status">
                  {samplerProgress.status === 'loading'
                    ? `Loading ${samplerProgress.loaded}/${samplerProgress.total}…`
                    : samplerProgress.status === 'ready'
                      ? 'Sampled Ready'
                      : samplerProgress.status === 'fallback'
                        ? 'Offline · Synth'
                        : 'Loads on play'}
                </span>
              )}
            </div>

            <div className="controls-row">
              <button
                type="button"
                className={`btn btn-sm ${isRecording ? 'btn-danger' : 'btn-toggle'}`}
                aria-pressed={isRecording}
                disabled={!synthEnabled}
                onClick={toggleRecording}
                title="Record live piano audio take to WAV"
              >
                {isRecording
                  ? `■ Stop ${Math.floor(recSeconds / 60)}:${String(recSeconds % 60).padStart(2, '0')}`
                  : '● Rec Take'}
              </button>
              {recordedTake && !isRecording && (
                <>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={toggleReplay}>
                    {isReplaying ? '■ Stop' : `▶ ${recordedTake.durationSec}s`}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={downloadWavTake}
                    aria-label="Download recorded take as WAV"
                  >
                    ↓ .wav
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn btn-sm btn-secondary hud-popover-trigger"
                popoverTarget="hud-controls-popover"
              >
                Controls ▾
              </button>

              {groovePlaying && (
                <button
                  type="button"
                  className="btn btn-sm btn-toggle"
                  aria-pressed="true"
                  onClick={() => {
                    grooveEngine.stop();
                    onToggleGroovePlay();
                  }}
                  title="Stop active backing groove"
                >
                  ♪ {GROOVE_PRESETS.find((g) => g.id === groovePreset)?.label ?? 'Groove'} ■
                </button>
              )}

              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={onStopSound}
                aria-label="Stop all playing sound"
              >
                Stop
              </button>

              <button
                type="button"
                className={`status-pill ${anyInputConnected ? 'is-connected' : ''}`}
                onClick={onOpenMidi}
              >
                <span className="badge-dot" aria-hidden="true" />
                {midiBadgeLabel}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Secondary instrument toggles in native top-layer popover */}
      <div
        id="hud-controls-popover"
        className="hud-popover"
        popover="auto"
      >
        <div className="hud-popover-header">
          <span className="field-label">
            {simpleMode ? 'Sound & Keys' : 'Instrument & Display'}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            popoverTarget="hud-controls-popover"
            popoverTargetAction="hide"
          >
            Done
          </button>
        </div>

        <div className="controls-row">
          <button
            type="button"
            className="btn btn-sm btn-toggle"
            aria-pressed={muted}
            onClick={onToggleMute}
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>
          <label className="control-field" htmlFor="volume-slider" style={{ flex: '1 1 120px' }}>
            <span>Vol</span>
            <input
              id="volume-slider"
              className="volume-slider"
              style={{ inlineSize: '100%' }}
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={muted ? 0 : volume}
              aria-label="Master volume"
              onChange={(e) => onVolumeChange(Number(e.target.value))}
            />
          </label>
        </div>

        {simpleMode ? (
          <>
            <div className="field-block">
              <span className="field-label">Labels on Keys</span>
              <div className="sub-switcher" role="group" aria-label="Labels on piano keys">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={labelMode === 'notes'}
                  onClick={() => onLabelModeChange('notes')}
                >
                  Letters
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={labelMode === 'keys'}
                  onClick={() => onLabelModeChange('keys')}
                >
                  PC Keys
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={labelMode === 'off'}
                  onClick={() => onLabelModeChange('off')}
                >
                  Off
                </button>
              </div>
            </div>

            <div className="field-block">
              <span className="field-label">Keyboard Size &amp; Position</span>
              <div className="controls-row">
                <button
                  type="button"
                  className="btn btn-sm btn-toggle"
                  aria-pressed={layoutMode === '27-fm1'}
                  onClick={onToggleLayout}
                >
                  {layoutMode === '27-fm1' ? '27-Key FM-1' : '37 Keys'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={startMidi <= 24}
                  onClick={() => onShiftOctave(-12)}
                >
                  Lower
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={startMidi === 48}
                  onClick={() => onShiftOctave(48 - startMidi)}
                >
                  Middle C
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={startMidi >= 72}
                  onClick={() => onShiftOctave(12)}
                >
                  Higher
                </button>
              </div>
            </div>

            <div className="hud-popover-divider" />
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="field-label">Sustain (Let Notes Ring Out)</span>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={sustainDown}
                onClick={onToggleSustain}
              >
                {sustainDown ? 'Ring Out: On' : 'Ring Out: Off'}
              </button>
            </div>
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="field-label">Visual Beat Pulse (1–2–3–4)</span>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={beatPulseOn}
                onClick={() => setBeatPulseOn((v) => !v)}
              >
                {beatPulseOn ? 'Pulse: On' : 'Pulse: Off'}
              </button>
            </div>
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="field-label">Chill Backing Beat</span>
              <button
                type="button"
                className={`btn btn-sm ${groovePlaying ? 'btn-danger' : 'btn-secondary'}`}
                onClick={() => {
                  if (!groovePlaying) {
                    onGroovePresetChange('vaporwave');
                  }
                  onToggleGroovePlay();
                }}
              >
                {groovePlaying ? '■ Stop Beat' : '▶ Vaporwave Beat'}
              </button>
            </div>
            <div className="hud-popover-divider" />
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="field-label">Record &amp; Listen Back</span>
              <div className="controls-row">
                <button
                  type="button"
                  className={`btn btn-sm ${isRecording ? 'btn-danger' : 'btn-toggle'}`}
                  aria-pressed={isRecording}
                  disabled={!synthEnabled}
                  onClick={toggleRecording}
                >
                  {isRecording
                    ? `■ Stop ${Math.floor(recSeconds / 60)}:${String(recSeconds % 60).padStart(2, '0')}`
                    : '● Record Clip'}
                </button>
                {recordedTake && !isRecording && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={toggleReplay}
                    >
                      {isReplaying ? '■ Stop' : `▶ ${recordedTake.durationSec}s`}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={downloadWavTake}
                      aria-label="Download recorded clip as WAV"
                    >
                      ↓ .wav
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="controls-row">
              <label className="control-field" htmlFor="label-select">
                <span>Labels</span>
                <select
                  id="label-select"
                  value={labelMode}
                  onChange={(e) => onLabelModeChange(e.target.value as LabelMode)}
                >
                  <option value="notes">Notes</option>
                  <option value="intervals">Intervals</option>
                  <option value="keys">Shortcuts</option>
                  <option value="off">Off</option>
                </select>
              </label>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={showFingering}
                onClick={onToggleFingering}
              >
                Fingers
              </button>
            </div>

            <div className="controls-row">
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={layoutMode === '27-fm1'}
                onClick={onToggleLayout}
                title="Switch between 37-key studio and 27-key M-VAVE FM-1 layout"
              >
                {layoutMode === '27-fm1' ? 'FM-1 (27)' : '37 Keys'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={sustainDown}
                onClick={onToggleSustain}
              >
                Sustain {sustainDown ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={synthEnabled}
                onClick={onToggleSynth}
              >
                Synth {synthEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={typingEnabled}
                onClick={onToggleTyping}
              >
                Keys {typingEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={visualizerEnabled}
                onClick={onToggleVisualizer}
              >
                Visualizer {visualizerEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-toggle"
                aria-pressed={chordPadsEnabled}
                onClick={onToggleChordPads}
              >
                Chord Pads {chordPadsEnabled ? 'On' : 'Off'}
              </button>
            </div>

            <div className="hud-popover-divider" />
            <span className="field-label">Vaporwave FX Rack</span>
            <div className="controls-row">
              <label className="control-field" htmlFor="hud-fx-preset" style={{ flex: '1 1 180px' }}>
                <span>FX</span>
                <select
                  id="hud-fx-preset"
                  value={fxSettings.presetId}
                  onChange={(e) => {
                    const val = e.target.value as FxPresetId;
                    if (val !== 'custom') {
                      onFxSettingsChange(getFxPresetSettings(val));
                    }
                  }}
                >
                  {FX_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  {fxSettings.presetId === 'custom' && <option value="custom">Custom FX</option>}
                </select>
              </label>
            </div>
            <div className="fx-sliders-grid">
              <label className="dx7-slider-row" htmlFor="fx-chorus">
                <span>Chorus {Math.round(fxSettings.chorus * 100)}%</span>
                <input
                  id="fx-chorus"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={fxSettings.chorus}
                  onChange={(e) =>
                    onFxSettingsChange({
                      ...fxSettings,
                      presetId: 'custom',
                      chorus: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="dx7-slider-row" htmlFor="fx-delay">
                <span>Echo {Math.round(fxSettings.delay * 100)}%</span>
                <input
                  id="fx-delay"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={fxSettings.delay}
                  onChange={(e) =>
                    onFxSettingsChange({
                      ...fxSettings,
                      presetId: 'custom',
                      delay: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="dx7-slider-row" htmlFor="fx-reverb">
                <span>Reverb {Math.round(fxSettings.reverb * 100)}%</span>
                <input
                  id="fx-reverb"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={fxSettings.reverb}
                  onChange={(e) =>
                    onFxSettingsChange({
                      ...fxSettings,
                      presetId: 'custom',
                      reverb: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="dx7-slider-row" htmlFor="fx-warmth">
                <span>Warmth {Math.round(fxSettings.warmth * 100)}%</span>
                <input
                  id="fx-warmth"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={fxSettings.warmth}
                  onChange={(e) =>
                    onFxSettingsChange({
                      ...fxSettings,
                      presetId: 'custom',
                      warmth: Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>

            <div className="hud-popover-divider" />
            <span className="field-label">Backing Groove</span>
            <div className="controls-row">
              <label className="control-field" htmlFor="hud-groove-select" style={{ flex: '1 1 140px' }}>
                <span>Beat</span>
                <select
                  id="hud-groove-select"
                  value={groovePreset}
                  onChange={(e) => onGroovePresetChange(e.target.value as GroovePresetId)}
                >
                  {GROOVE_PRESETS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`btn btn-sm ${groovePlaying ? 'btn-danger' : 'btn-primary'}`}
                onClick={onToggleGroovePlay}
              >
                {groovePlaying ? '■ Stop' : '▶ Groove'}
              </button>
            </div>
            <div className="controls-row">
              <label className="control-field" htmlFor="hud-groove-bpm" style={{ flex: '1 1 160px' }}>
                <span>{grooveBpm} BPM</span>
                <input
                  id="hud-groove-bpm"
                  style={{ flex: 1 }}
                  type="range"
                  min="60"
                  max="150"
                  step="2"
                  value={grooveBpm}
                  onChange={(e) => onGrooveBpmChange(Number(e.target.value))}
                />
              </label>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
