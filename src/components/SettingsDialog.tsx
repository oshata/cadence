import { useEffect, useState, type RefObject } from 'react';
import type { BleMidiStatus, MidiOutTarget, MidiPortInfo, MidiStatus } from '../audio/midiController';
import type { ResolvedScheme, ThemePreference, ThemeStyle } from '../hooks/useTheme';
import { KEYBOARD_BINDINGS } from '../hooks/useKeyboardInput';
import type { KeyboardLayoutMode } from '../music/keyboardLayout';
import { useOfflineStatus } from '../swRegister';

interface SettingsDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  themePreference: ThemePreference;
  systemScheme: ResolvedScheme;
  themeStyle: ThemeStyle;
  onThemeChange: (pref: ThemePreference) => void;
  onThemeStyleChange: (style: ThemeStyle) => void;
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
  onResetProgress: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (jsonText: string) => { ok: boolean; message: string };
}

export function SettingsDialog({
  dialogRef,
  themePreference,
  systemScheme,
  themeStyle,
  onThemeChange,
  onThemeStyleChange,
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
  onResetProgress,
  onExportBackup,
  onRestoreBackup,
}: SettingsDialogProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const { online, swReady } = useOfflineStatus();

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
          Settings &amp; Hardware
        </h1>
        <form method="dialog">
          <button type="submit" value="close" className="btn btn-sm" autoFocus>
            Close
          </button>
        </form>
      </div>

      <div className="dialog-body">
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
    </dialog>
  );
}
