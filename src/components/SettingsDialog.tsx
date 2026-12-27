import { useEffect, useState, type RefObject } from 'react';
import { MIDI_CC_MAPPINGS } from '../audio/midiCcMap';
import type { BleMidiStatus, MidiOutTarget, MidiPortInfo, MidiStatus } from '../audio/midiController';
import {
  VAPORWAVE_PALETTES,
  type ResolvedScheme,
  type ThemePreference,
  type ThemeStyle,
  type VaporwavePaletteId,
} from '../hooks/useTheme';
import { KEYBOARD_BINDINGS } from '../hooks/useKeyboardInput';
import type { PracticeAchievement } from '../music/achievements';
import type { KeyboardLayoutMode } from '../music/keyboardLayout';
import { isFm1DeviceName } from '../music/beginnerCoach';
import { QUICK_PROFILES, type QuickProfileId } from '../music/quickProfiles';
import { formatMidiSimple } from '../music/theory';
import { useOfflineStatus } from '../swRegister';

interface SettingsDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  simpleMode?: boolean;
  anyMidiConnected?: boolean;
  activeNotes?: ReadonlySet<number>;
  onSwitchToFullStudio?: () => void;
  themePreference: ThemePreference;
  systemScheme: ResolvedScheme;
  themeStyle: ThemeStyle;
  accentPalette: VaporwavePaletteId;
  onThemeChange: (pref: ThemePreference) => void;
  onThemeStyleChange: (style: ThemeStyle) => void;
  onAccentPaletteChange: (palette: VaporwavePaletteId) => void;
  onApplyQuickProfile: (id: QuickProfileId) => void;
  keyboardLayout: KeyboardLayoutMode;
  onKeyboardLayoutChange: (mode: KeyboardLayoutMode) => void;
  autoOctaveFollow: boolean;
  onAutoOctaveFollowChange: (val: boolean) => void;
  rolledChordGrace: boolean;
  onRolledChordGraceChange: (val: boolean) => void;
  autoAdvance: boolean;
  onAutoAdvanceChange: (val: boolean) => void;
  midiShortcutsEnabled: boolean;
  onMidiShortcutsEnabledChange: (val: boolean) => void;
  midiCcFxEnabled: boolean;
  onMidiCcFxEnabledChange: (val: boolean) => void;
  lastMidiCc: { cc: number; value: number; targetLabel: string } | null;
  synthEnabled: boolean;
  onSynthEnabledChange: (val: boolean) => void;
  midiSupported: boolean;
  midiStatus: MidiStatus;
  midiInputs: readonly MidiPortInfo[];
  midiOutputs: readonly MidiPortInfo[];
  selectedMidiInputId: string;
  selectedMidiOutputId: string;
  onConnectMidi: () => void;
  onSelectMidiInput: (id: string) => void;
  onSelectMidiOutput: (id: string) => void;
  bleSupported: boolean;
  bleStatus: BleMidiStatus;
  bleDeviceName: string;
  bleError: string;
  onConnectBle: () => void;
  onDisconnectBle: () => void;
  midiOutTarget: MidiOutTarget;
  onMidiOutTargetChange: (target: MidiOutTarget) => void;
  completedCount: number;
  quizAnswered: number;
  achievements: readonly PracticeAchievement[];
  onResetProgress: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (jsonText: string) => { ok: boolean; message: string };
}

export function SettingsDialog({
  dialogRef,
  simpleMode = false,
  anyMidiConnected = false,
  activeNotes,
  onSwitchToFullStudio,
  themePreference,
  systemScheme,
  themeStyle,
  accentPalette,
  onThemeChange,
  onThemeStyleChange,
  onAccentPaletteChange,
  onApplyQuickProfile,
  keyboardLayout,
  onKeyboardLayoutChange,
  autoOctaveFollow,
  onAutoOctaveFollowChange,
  rolledChordGrace,
  onRolledChordGraceChange,
  autoAdvance,
  onAutoAdvanceChange,
  midiShortcutsEnabled,
  onMidiShortcutsEnabledChange,
  midiCcFxEnabled,
  onMidiCcFxEnabledChange,
  lastMidiCc,
  synthEnabled,
  onSynthEnabledChange,
  midiSupported,
  midiStatus,
  midiInputs,
  midiOutputs,
  selectedMidiInputId,
  selectedMidiOutputId,
  onConnectMidi,
  onSelectMidiInput,
  onSelectMidiOutput,
  bleSupported,
  bleStatus,
  bleDeviceName,
  bleError,
  onConnectBle,
  onDisconnectBle,
  midiOutTarget,
  onMidiOutTargetChange,
  completedCount,
  quizAnswered,
  achievements,
  onResetProgress,
  onExportBackup,
  onRestoreBackup,
}: SettingsDialogProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [hasTestedKey, setHasTestedKey] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const { online, swReady } = useOfflineStatus();

  useEffect(() => {
    if (activeNotes && activeNotes.size > 0) {
      setHasTestedKey(true);
    }
  }, [activeNotes]);

  const fm1Detected =
    isFm1DeviceName(bleDeviceName) || midiInputs.some((inp) => isFm1DeviceName(inp.name));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setConfirmingReset(false);
      setBackupNotice(null);
    };
    dialog.addEventListener('close', handleClose);

    // Fallback light-dismiss for browsers without closedBy (e.g. Safari)
    let cleanupPointer: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer?.();
    };
  }, [dialogRef]);

  const activeKeyLabels = activeNotes
    ? Array.from(activeNotes)
        .sort((a, b) => a - b)
        .map((m) => formatMidiSimple(m).label)
    : [];

  return (
    <dialog
      ref={dialogRef}
      id="settings-dialog"
      className="settings-dialog"
      aria-labelledby="settings-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id="settings-title" className="dialog-title">
          {simpleMode ? 'Connect Keyboard & Settings' : 'Settings & Hardware'}
        </h1>
        <form method="dialog">
          <button type="submit" value="close" className="btn btn-sm" autoFocus>
            {simpleMode ? 'Done' : 'Close'}
          </button>
        </form>
      </div>

      {simpleMode ? (
        <div className="dialog-body">
          {/* 1. Connect Keyboard — 3-Step M-VAVE FM-1 Setup Check */}
          <section className="dialog-section" aria-labelledby="simple-connect-heading">
            <h2 id="simple-connect-heading" className="field-label">
              1. Connect Your Keyboard (3-Step FM-1 / MIDI Setup)
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Plug in your M-VAVE FM-1 via USB-C or pair wirelessly over Bluetooth so real keys light
              up here.
            </p>

            {/* Step 1: Connect */}
            <div className="setup-step-row">
              <span className={`setup-step-num ${anyMidiConnected ? 'is-done' : ''}`}>
                {anyMidiConnected ? '✓' : '1'}
              </span>
              <div className="setup-step-body">
                <strong>Connect USB-C or Bluetooth</strong>
                <div className="controls-row" style={{ marginBlockStart: '0.35rem' }}>
                  {midiSupported && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={onConnectMidi}
                    >
                      {midiStatus === 'connected'
                        ? '✓ USB Connected (Refresh)'
                        : 'Connect USB MIDI'}
                    </button>
                  )}
                  {bleSupported &&
                    (bleStatus === 'connected' ? (
                      <>
                        <span className="status-pill is-connected">
                          <span className="badge-dot" aria-hidden="true" />
                          Paired: {bleDeviceName}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={onDisconnectBle}
                        >
                          Disconnect
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={bleStatus === 'connecting'}
                        onClick={onConnectBle}
                      >
                        {bleStatus === 'connecting' ? 'Pairing…' : 'Pair Bluetooth MIDI (FM-1)'}
                      </button>
                    ))}
                </div>
                {!midiSupported && !bleSupported && (
                  <p className="muted" style={{ fontSize: '0.78rem', marginBlockStart: '0.25rem' }}>
                    For USB or Bluetooth MIDI keyboards, open Cadence in Chrome, Edge, or Opera.
                  </p>
                )}
                {bleError && (
                  <p className="muted" style={{ fontSize: '0.78rem', marginBlockStart: '0.25rem' }}>
                    {bleError}
                  </p>
                )}
                {fm1Detected && keyboardLayout !== '27-fm1' && (
                  <div className="feedback-banner is-success" style={{ marginBlockStart: '0.4rem' }}>
                    <span>M-VAVE FM-1 detected!</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onKeyboardLayoutChange('27-fm1')}
                    >
                      Switch to 27-Key FM-1 View
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Press any key to test */}
            <div className="setup-step-row">
              <span className={`setup-step-num ${hasTestedKey ? 'is-done' : ''}`}>
                {hasTestedKey ? '✓' : '2'}
              </span>
              <div className="setup-step-body">
                <strong>Press Any Key to Test</strong>
                <span className="muted" style={{ fontSize: '0.78rem', display: 'block' }}>
                  {activeKeyLabels.length > 0
                    ? `Hearing ${activeKeyLabels.join(' + ')} — your keys work great!`
                    : hasTestedKey
                      ? 'Key signal confirmed! Ready to play.'
                      : 'Press a key on your MIDI keyboard (or tap a key on screen) to test.'}
                </span>
              </div>
            </div>

            {/* Step 3: Audio routing & Keyboard Size */}
            <div className="setup-step-row">
              <span className="setup-step-num is-done">3</span>
              <div className="setup-step-body">
                <strong>Choose Your Sound &amp; Key View</strong>
                <div
                  className="radio-cards"
                  style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginBlockStart: '0.35rem' }}
                >
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="simple-audio-route"
                      checked={synthEnabled}
                      onChange={() => onSynthEnabledChange(true)}
                    />
                    <span>Hear Cadence Piano</span>
                  </label>
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="simple-audio-route"
                      checked={!synthEnabled}
                      onChange={() => onSynthEnabledChange(false)}
                    />
                    <span>Hear FM-1 Speakers Only</span>
                  </label>
                </div>
                <div
                  className="radio-cards"
                  style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginBlockStart: '0.35rem' }}
                >
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="simple-keyboard-layout"
                      value="37-keys"
                      checked={keyboardLayout === '37-keys'}
                      onChange={() => onKeyboardLayoutChange('37-keys')}
                    />
                    <span>37 Keys (Full View)</span>
                  </label>
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="simple-keyboard-layout"
                      value="27-fm1"
                      checked={keyboardLayout === '27-fm1'}
                      onChange={() => onKeyboardLayoutChange('27-fm1')}
                    />
                    <span>27 Keys (M-VAVE FM-1)</span>
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Look & Feel */}
          <section className="dialog-section" aria-labelledby="simple-look-heading">
            <h2 id="simple-look-heading" className="field-label">
              2. Look &amp; Feel
            </h2>
            <div className="radio-cards" role="radiogroup" aria-labelledby="simple-look-heading">
              <label className="radio-card">
                <input
                  type="radio"
                  name="simple-scheme-pref"
                  value="system"
                  checked={themePreference === 'system'}
                  onChange={() => onThemeChange('system')}
                />
                <span>Auto ({systemScheme === 'dark' ? 'Dark' : 'Light'})</span>
              </label>
              <label className="radio-card">
                <input
                  type="radio"
                  name="simple-scheme-pref"
                  value="light"
                  checked={themePreference === 'light'}
                  onChange={() => onThemeChange('light')}
                />
                <span>Light</span>
              </label>
              <label className="radio-card">
                <input
                  type="radio"
                  name="simple-scheme-pref"
                  value="dark"
                  checked={themePreference === 'dark'}
                  onChange={() => onThemeChange('dark')}
                />
                <span>Dark</span>
              </label>
            </div>
            <div className="radio-cards" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <label className="radio-card">
                <input
                  type="radio"
                  name="simple-style-pref"
                  value="vaporwave"
                  checked={themeStyle === 'vaporwave'}
                  onChange={() => onThemeStyleChange('vaporwave')}
                />
                <span>Vaporwave</span>
              </label>
              <label className="radio-card">
                <input
                  type="radio"
                  name="simple-style-pref"
                  value="studio"
                  checked={themeStyle === 'studio'}
                  onChange={() => onThemeStyleChange('studio')}
                />
                <span>Classic Piano</span>
              </label>
            </div>
            {themeStyle === 'vaporwave' && (
              <div className="palette-swatches" role="group" aria-label="Accent color">
                {VAPORWAVE_PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="chip palette-chip"
                    aria-pressed={accentPalette === p.id}
                    onClick={() => onAccentPaletteChange(p.id)}
                  >
                    <span
                      className="palette-dot"
                      style={{ backgroundColor: p.swatch }}
                      aria-hidden="true"
                    />
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 3. Progress & Full Studio */}
          <section className="dialog-section" aria-labelledby="simple-progress-heading">
            <h2 id="simple-progress-heading" className="field-label">
              3. Progress &amp; Advanced Tools
            </h2>
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="muted" style={{ fontSize: '0.82rem' }}>
                {completedCount} lesson{completedCount === 1 ? '' : 's'} completed ·{' '}
                {swReady ? 'Offline Ready' : online ? 'Online' : 'Offline'}
              </span>
              {!confirmingReset ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  disabled={completedCount === 0 && quizAnswered === 0}
                  onClick={() => setConfirmingReset(true)}
                >
                  Reset Progress
                </button>
              ) : (
                <div className="controls-row">
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      onResetProgress();
                      setConfirmingReset(false);
                    }}
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setConfirmingReset(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {onSwitchToFullStudio && (
              <div className="why-box">
                <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong style={{ fontSize: '0.88rem' }}>Need Pro Studio Controls?</strong>
                    <p className="muted" style={{ fontSize: '0.78rem' }}>
                      Switch to Full Studio for MIDI Out routing, CC FX mapping, JSON backups, and
                      all 7 studios.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      onSwitchToFullStudio();
                      dialogRef.current?.close();
                    }}
                  >
                    Open Full Studio →
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
      <div className="dialog-body">
        {/* 1-Click Quick-Start Studio Profiles */}
        <section className="dialog-section" aria-labelledby="profiles-heading">
          <h2 id="profiles-heading" className="field-label">
            Quick-Start Studio Profiles (1-Click Setup)
          </h2>
          <div className="profiles-grid">
            {QUICK_PROFILES.map((prof) => (
              <div key={prof.id} className="sub-card">
                <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <span className="step-roman">{prof.badge}</span>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{prof.name}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onApplyQuickProfile(prof.id);
                      dialogRef.current?.close();
                    }}
                  >
                    Apply
                  </button>
                </div>
                <p className="muted" style={{ fontSize: '0.75rem' }}>
                  {prof.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Theme Preference */}
        <section className="dialog-section" aria-labelledby="appearance-heading">
          <h2 id="appearance-heading" className="field-label">
            Appearance
          </h2>
          <div className="radio-cards" role="radiogroup" aria-labelledby="appearance-heading">
            <label className="radio-card">
              <input
                type="radio"
                name="color-scheme-pref"
                value="system"
                checked={themePreference === 'system'}
                onChange={() => onThemeChange('system')}
              />
              <span>System ({systemScheme === 'dark' ? 'Dark' : 'Light'})</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="color-scheme-pref"
                value="light"
                checked={themePreference === 'light'}
                onChange={() => onThemeChange('light')}
              />
              <span>Light</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="color-scheme-pref"
                value="dark"
                checked={themePreference === 'dark'}
                onChange={() => onThemeChange('dark')}
              />
              <span>Dark</span>
            </label>
          </div>
          <div className="radio-cards" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <label className="radio-card">
              <input
                type="radio"
                name="theme-style-pref"
                value="vaporwave"
                checked={themeStyle === 'vaporwave'}
                onChange={() => onThemeStyleChange('vaporwave')}
              />
              <span>Vaporwave (Default)</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="theme-style-pref"
                value="studio"
                checked={themeStyle === 'studio'}
                onChange={() => onThemeStyleChange('studio')}
              />
              <span>Classic Studio</span>
            </label>
          </div>
          {themeStyle === 'vaporwave' && (
            <div className="field-block" style={{ marginBlockStart: '0.25rem' }}>
              <span className="field-label">Vaporwave Accent Palette</span>
              <div className="palette-swatches" role="group" aria-label="Vaporwave accent palette">
                {VAPORWAVE_PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="chip palette-chip"
                    aria-pressed={accentPalette === p.id}
                    onClick={() => onAccentPaletteChange(p.id)}
                  >
                    <span
                      className="palette-dot"
                      style={{ backgroundColor: p.swatch }}
                      aria-hidden="true"
                    />
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Keyboard Layout & FM-1 Ergonomics */}
        <section className="dialog-section" aria-labelledby="layout-heading">
          <h2 id="layout-heading" className="field-label">
            Keyboard View &amp; FM-1 Ergonomics
          </h2>
          <div className="radio-cards" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <label className="radio-card">
              <input
                type="radio"
                name="keyboard-layout"
                value="37-keys"
                checked={keyboardLayout === '37-keys'}
                onChange={() => onKeyboardLayoutChange('37-keys')}
              />
              <span>37 Keys (3 Octaves)</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="keyboard-layout"
                value="27-fm1"
                checked={keyboardLayout === '27-fm1'}
                onChange={() => onKeyboardLayoutChange('27-fm1')}
              />
              <span>27 Keys (M-VAVE FM-1)</span>
            </label>
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={autoOctaveFollow}
              onChange={(e) => onAutoOctaveFollowChange(e.target.checked)}
            />
            <span>Auto-shift keyboard range when pressing OCT− / OCT+ on MIDI</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={rolledChordGrace}
              onChange={(e) => onRolledChordGraceChange(e.target.checked)}
            />
            <span>
              Rolled-chord grace window (220ms) — lets you roll 3–4 note chords cleanly on compact keys
            </span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={autoAdvance}
              onChange={(e) => onAutoAdvanceChange(e.target.checked)}
            />
            <span>
              Hands-free Auto-Advance — automatically loads the next Sight-Reading phrase, quiz prompt, or lesson
            </span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={midiShortcutsEnabled}
              onChange={(e) => onMidiShortcutsEnabledChange(e.target.checked)}
            />
            <span>
              MIDI Hardware Shortcuts — double-tap Sustain pedal for Next/Restart; hold lowest 2 keys for Play/Pause
            </span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={midiCcFxEnabled}
              onChange={(e) => onMidiCcFxEnabledChange(e.target.checked)}
            />
            <span>
              Live MIDI CC → FX Rack ({MIDI_CC_MAPPINGS.map((m) => `CC${m.cc} ${m.label}`).join(' · ')})
            </span>
          </label>
          {lastMidiCc && (
            <span className="note-pill is-chord">
              Last MIDI CC: CC{lastMidiCc.cc} ({lastMidiCc.value}) → {lastMidiCc.targetLabel}
            </span>
          )}
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={synthEnabled}
              onChange={(e) => onSynthEnabledChange(e.target.checked)}
            />
            <span>Enable local browser piano synth (turn off when listening directly to FM-1)</span>
          </label>
        </section>

        {/* USB MIDI & Bluetooth BLE-MIDI */}
        <section className="dialog-section" aria-labelledby="midi-heading">
          <h2 id="midi-heading" className="field-label">
            M-VAVE FM-1 / MIDI (USB &amp; Bluetooth BLE)
          </h2>

          {/* USB MIDI */}
          {!midiSupported ? (
            <p className="muted">
              USB Web MIDI is unavailable in this browser. Try Chrome, Edge, or Opera.
            </p>
          ) : (
            <div className="section-stack" style={{ gap: '0.5rem' }}>
              <div className="controls-row">
                <button type="button" className="btn btn-secondary btn-sm" onClick={onConnectMidi}>
                  {midiStatus === 'connected' ? 'Refresh USB MIDI' : 'Connect USB MIDI'}
                </button>
                {midiStatus === 'denied' && (
                  <span className="muted">MIDI permission denied in browser settings.</span>
                )}
                {midiStatus === 'idle' && (
                  <span className="muted">No USB MIDI device detected yet.</span>
                )}
              </div>

              {midiInputs.length > 0 && (
                <label className="control-field" htmlFor="midi-in-select">
                  <span>USB In</span>
                  <select
                    id="midi-in-select"
                    value={selectedMidiInputId}
                    onChange={(e) => onSelectMidiInput(e.target.value)}
                  >
                    {midiInputs.map((inp) => (
                      <option key={inp.id} value={inp.id}>
                        {inp.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {midiOutputs.length > 0 && (
                <label className="control-field" htmlFor="midi-out-select">
                  <span>USB Out</span>
                  <select
                    id="midi-out-select"
                    value={selectedMidiOutputId}
                    onChange={(e) => onSelectMidiOutput(e.target.value)}
                  >
                    {midiOutputs.map((out) => (
                      <option key={out.id} value={out.id}>
                        {out.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {/* Bluetooth BLE-MIDI */}
          <div className="controls-row">
            {!bleSupported ? (
              <p className="muted">
                Web Bluetooth BLE-MIDI requires Chrome/Edge over HTTPS or localhost.
              </p>
            ) : bleStatus === 'connected' ? (
              <>
                <span className="status-pill is-connected">
                  <span className="badge-dot" aria-hidden="true" />
                  Paired: {bleDeviceName}
                </span>
                <button type="button" className="btn btn-sm btn-danger" onClick={onDisconnectBle}>
                  Disconnect BLE
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={bleStatus === 'connecting'}
                onClick={onConnectBle}
              >
                {bleStatus === 'connecting' ? 'Pairing…' : 'Pair Bluetooth MIDI (FM-1)'}
              </button>
            )}
          </div>
          {bleError && <p className="muted" style={{ fontSize: '0.8rem' }}>{bleError}</p>}

          {/* MIDI Out Routing */}
          <label className="control-field" htmlFor="midi-route-select">
            <span>Send Play-Back / Chords to MIDI Out</span>
            <select
              id="midi-route-select"
              value={midiOutTarget}
              onChange={(e) => onMidiOutTargetChange(e.target.value as MidiOutTarget)}
            >
              <option value="off">Off (browser audio only)</option>
              <option value="usb">USB MIDI Out</option>
              <option value="ble">Bluetooth BLE-MIDI Out</option>
              <option value="all">USB + Bluetooth Out</option>
            </select>
          </label>
          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Notes pressed on your FM-1 are never echoed back to MIDI Out, preventing feedback loops.
          </p>
        </section>

        {/* Computer Keyboard Shortcuts */}
        <section className="dialog-section" aria-labelledby="shortcuts-heading">
          <h2 id="shortcuts-heading" className="field-label">
            Computer Keyboard Map
          </h2>
          <table className="shortcut-table">
            <thead>
              <tr>
                <th scope="col">Action</th>
                <th scope="col">Keys</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>White keys (C → F+1)</td>
                <td>
                  {KEYBOARD_BINDINGS.filter(
                    (b) => ![1, 3, 6, 8, 10, 13, 15].includes(b.semitoneOffset),
                  ).map((b) => (
                    <span key={b.key}>
                      <kbd>{b.label}</kbd>{' '}
                    </span>
                  ))}
                </td>
              </tr>
              <tr>
                <td>Black keys (♯ / ♭)</td>
                <td>
                  {KEYBOARD_BINDINGS.filter((b) =>
                    [1, 3, 6, 8, 10, 13, 15].includes(b.semitoneOffset),
                  ).map((b) => (
                    <span key={b.key}>
                      <kbd>{b.label}</kbd>{' '}
                    </span>
                  ))}
                </td>
              </tr>
              <tr>
                <td>Shift octave down / up</td>
                <td>
                  <kbd>Z</kbd> / <kbd>X</kbd>
                </td>
              </tr>
              <tr>
                <td>Hold sustain pedal</td>
                <td>
                  <kbd>Space</kbd>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Learning Progress & Offline Status */}
        <section className="dialog-section" aria-labelledby="progress-heading">
          <h2 id="progress-heading" className="field-label">
            Local Progress &amp; Offline Mode
          </h2>
          <div className="controls-row">
            <span className={`status-pill ${swReady ? 'is-connected' : ''}`}>
              <span className="badge-dot" aria-hidden="true" />
              {swReady ? 'Offline Ready (Cached)' : online ? 'Online' : 'Offline'}
            </span>
          </div>
          <p className="muted">
            {completedCount} lesson{completedCount === 1 ? '' : 's'} completed · {quizAnswered} quiz
            question{quizAnswered === 1 ? '' : 's'} answered. Stored only in this browser.
          </p>
          <div className="achievements-grid" aria-label="Practice milestones">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`achievement-badge ${ach.unlocked ? 'is-unlocked' : ''}`}
              >
                <span className="achievement-icon" aria-hidden="true">
                  {ach.icon}
                </span>
                <div>
                  <strong style={{ fontSize: '0.8rem', display: 'block' }}>{ach.title}</strong>
                  <span className="muted" style={{ fontSize: '0.7rem' }}>
                    {ach.unlocked ? 'Unlocked' : ach.progressText}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="controls-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportBackup}>
              Export Backup (.json)
            </button>
            <label className="btn btn-sm">
              Restore Backup (.json)
              <input
                type="file"
                accept=".json,application/json"
                className="visually-hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const text = await file.text();
                  const res = onRestoreBackup(text);
                  setBackupNotice({
                    kind: res.ok ? 'success' : 'error',
                    text: res.message,
                  });
                }}
              />
            </label>
          </div>
          {backupNotice && (
            <div
              className={`feedback-banner ${backupNotice.kind === 'success' ? 'is-success' : 'is-error'}`}
            >
              <span aria-hidden="true">{backupNotice.kind === 'success' ? '✓' : '✕'}</span>
              <span>{backupNotice.text}</span>
            </div>
          )}
          <div className="controls-row">
            {!confirmingReset ? (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                disabled={completedCount === 0 && quizAnswered === 0}
                onClick={() => setConfirmingReset(true)}
              >
                Reset Progress
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onResetProgress();
                    setConfirmingReset(false);
                  }}
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setConfirmingReset(false)}
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </section>
      </div>
      )}
    </dialog>
  );
}
