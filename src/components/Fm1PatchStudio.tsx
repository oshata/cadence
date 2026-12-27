import { useState, type ChangeEvent } from 'react';
import {
  STARTER_DX7_PATCHES,
  parseDx7Sysex,
  type Dx7Voice,
  type ParsedDx7Sysex,
} from '../audio/dx7Sysex';
import type { MidiPortInfo } from '../audio/midiController';

interface Fm1PatchStudioProps {
  midiSupported: boolean;
  sysexGranted: boolean;
  outputs: readonly MidiPortInfo[];
  selectedOutputId: string;
  onEnableSysex: () => Promise<boolean>;
  onSelectOutput: (id: string) => void;
  onSendSysex: (bytes: Uint8Array) => { ok: boolean; error?: string };
  onSendProgramChange: (bankIndex: number, programNumber: number) => boolean;
  onAnnounce: (msg: string) => void;
}

const BANKS = [
  { label: 'Bank A', index: 0 },
  { label: 'Bank B', index: 1 },
  { label: 'Bank C', index: 2 },
  { label: 'Bank D', index: 3 },
];

function downloadSysexFile(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Fm1PatchStudio({
  midiSupported,
  sysexGranted,
  outputs,
  selectedOutputId,
  onEnableSysex,
  onSelectOutput,
  onSendSysex,
  onSendProgramChange,
  onAnnounce,
}: Fm1PatchStudioProps) {
  const [bankIndex, setBankIndex] = useState(0);
  const [programNumber, setProgramNumber] = useState(0);
  const [loadedSysex, setLoadedSysex] = useState<ParsedDx7Sysex | null>(null);
  const [loadedFileName, setLoadedFileName] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'success' | 'error'; text: string } | null>(null);

  const handleEnableSysex = async () => {
    const ok = await onEnableSysex();
    if (ok) {
      setFeedback({
        kind: 'success',
        text: 'USB MIDI SysEx enabled. Select your FM-1 Output port and send any patch or 32-voice bank.',
      });
      onAnnounce('USB MIDI SysEx enabled');
    } else {
      setFeedback({
        kind: 'error',
        text: 'Could not enable SysEx permission. Use Chrome or Edge with a USB-C data cable.',
      });
    }
  };

  const handleProgramPick = (nextBank: number, nextProg: number) => {
    setBankIndex(nextBank);
    setProgramNumber(nextProg);
    const ok = onSendProgramChange(nextBank, nextProg);
    const bankLabel = BANKS[nextBank]?.label ?? 'Bank A';
    if (ok) {
      setFeedback({
        kind: 'success',
        text: `Switched FM-1 to ${bankLabel} · Patch ${nextProg + 1}.`,
      });
    } else {
      setFeedback({
        kind: 'info',
        text: 'Connect USB MIDI or Bluetooth BLE-MIDI first to switch hardware patches live.',
      });
    }
  };

  const handleSendVoice = (voice: Dx7Voice) => {
    const res = onSendSysex(voice.singleSysex163);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: `Sent "${voice.name}" (Algorithm ${voice.algorithm}) to FM-1 edit buffer!`,
      });
      onAnnounce(`Sent DX7 patch ${voice.name}`);
    } else {
      setFeedback({ kind: 'error', text: res.error ?? 'Failed to send voice.' });
    }
  };

  const handleSendFullBank = () => {
    if (!loadedSysex?.rawBankSysex) return;
    const res = onSendSysex(loadedSysex.rawBankSysex);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: `Sent 32-voice bank "${loadedFileName}". Check your FM-1 screen to choose Bank A, B, C, or D to save.`,
      });
      onAnnounce('Sent 32-voice DX7 bank to FM-1');
    } else {
      setFeedback({ kind: 'error', text: res.error ?? 'Failed to send bank dump.' });
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseDx7Sysex(new Uint8Array(buf));
      setLoadedSysex(parsed);
      setLoadedFileName(file.name);
      setFeedback({
        kind: 'success',
        text:
          parsed.kind === 'bank'
            ? `Loaded 32-voice DX7 bank from ${file.name}. Click any patch to audition or send the full bank.`
            : `Loaded single DX7 voice "${parsed.voices[0].name}" from ${file.name}.`,
      });
      onAnnounce(`Loaded ${file.name}`);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not parse .syx file.',
      });
    }
  };

  return (
    <div className="section-stack">
      <div className="explorer-grid">
        <div className="section-stack">
          {/* Starter DX7 Keys Pack */}
          <div className="field-block">
            <span className="field-label">1. Starter DX7 Piano &amp; Keys Pack</span>
            <div className="progression-presets">
              {STARTER_DX7_PATCHES.map((voice) => (
                <div key={voice.name} className="preset-card syx-card">
                  <span className="preset-genre">Alg {voice.algorithm} · FB {voice.feedback}</span>
                  <span className="preset-name">{voice.name}</span>
                  <div className="controls-row" style={{ marginBlockStart: '0.35rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleSendVoice(voice)}
                    >
                      Send
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        downloadSysexFile(
                          voice.singleSysex163,
                          `${voice.name.toLowerCase().replace(/\s+/g, '-')}.syx`,
                        )
                      }
                    >
                      .syx
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Load Custom .syx File */}
          <div className="field-block">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="field-label">2. Load Any DX7 .syx File (163B voice or 4,104B bank)</span>
              <label className="btn btn-secondary btn-sm">
                Import .syx File
                <input
                  type="file"
                  accept=".syx,.SYX"
                  className="visually-hidden"
                  onChange={(e) => void handleFileChange(e)}
                />
              </label>
            </div>

            {loadedSysex && (
              <div className="info-card">
                <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>{loadedFileName}</strong>{' '}
                    <span className="muted">
                      ({loadedSysex.voices.length}{' '}
                      {loadedSysex.voices.length === 1 ? 'voice' : 'voices'})
                    </span>
                  </div>
                  {loadedSysex.kind === 'bank' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleSendFullBank}
                    >
                      Send Full 32-Voice Bank to FM-1
                    </button>
                  )}
                </div>

                <div className="syx-bank-grid">
                  {loadedSysex.voices.map((v) => (
                    <button
                      key={`${v.index}-${v.name}`}
                      type="button"
                      className="diatonic-card"
                      onClick={() => handleSendVoice(v)}
                    >
                      <span className="step-roman">
                        #{v.index + 1} · A{v.algorithm}
                      </span>
                      <strong style={{ fontSize: '0.78rem' }}>{v.name}</strong>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Console: USB SysEx Connection & Bank Switcher */}
        <aside className="info-card" aria-label="M-VAVE FM-1 SysEx controls">
          <div>
            <h2 className="chord-title-lg" style={{ fontSize: '1.5rem' }}>
              M-VAVE FM-1 Studio
            </h2>
            <p className="muted">
              Switch hardware banks (A–D) live or send classic 6-operator DX7 <code>.syx</code>{' '}
              patches straight to your FM-1 over USB-C.
            </p>
          </div>

          <div className="controls-row">
            {midiSupported ? (
              <button
                type="button"
                className={`btn btn-sm ${sysexGranted ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => void handleEnableSysex()}
              >
                {sysexGranted ? '✓ USB SysEx Ready' : 'Enable USB SysEx'}
              </button>
            ) : (
              <span className="muted">Web MIDI requires Chrome, Edge, or Opera.</span>
            )}
          </div>

          {outputs.length > 0 && (
            <label className="control-field" htmlFor="fm1-out-select">
              <span>Output Port</span>
              <select
                id="fm1-out-select"
                value={selectedOutputId}
                onChange={(e) => onSelectOutput(e.target.value)}
              >
                {outputs.map((out) => (
                  <option key={out.id} value={out.id}>
                    {out.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="field-block">
            <span className="field-label">Quick Bank &amp; Patch Switcher</span>
            <div className="chip-group" role="group" aria-label="FM-1 Bank">
              {BANKS.map((b) => (
                <button
                  key={b.index}
                  type="button"
                  className="chip"
                  aria-pressed={bankIndex === b.index}
                  onClick={() => handleProgramPick(b.index, programNumber)}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <label className="control-field" htmlFor="fm1-prog-select">
              <span>Patch Slot (1–32)</span>
              <select
                id="fm1-prog-select"
                value={programNumber}
                onChange={(e) => handleProgramPick(bankIndex, Number(e.target.value))}
              >
                {Array.from({ length: 32 }, (_, i) => (
                  <option key={i} value={i}>
                    Slot {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {feedback && (
            <div
              className={`feedback-banner ${
                feedback.kind === 'success'
                  ? 'is-success'
                  : feedback.kind === 'error'
                    ? 'is-error'
                    : 'is-info'
              }`}
            >
              <span aria-hidden="true">
                {feedback.kind === 'success' ? '✓' : feedback.kind === 'error' ? '✕' : '♪'}
              </span>
              <span>{feedback.text}</span>
            </div>
          )}

          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Tip: Always use a direct <strong>USB-C data cable</strong> for full 32-voice bank dumps.
            Back up your current banks first before overwriting A, B, C, or D.
          </p>
        </aside>
      </div>
    </div>
  );
}
