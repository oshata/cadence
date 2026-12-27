import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { auditionDx7Voice, stopDx7Audition } from '../audio/dx7PreviewSynth';
import {
  STARTER_DX7_PATCHES,
  getDx7AlgorithmInfo,
  mutateDx7Voice,
  parseDx7Sysex,
  readDx7Operator,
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
  onPlaybackNotesChange?: (midis: number[]) => void;
  activeDx7VoiceName?: string;
  onUseVoiceOnKeyboard?: (voice: Dx7Voice) => void;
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
  onPlaybackNotesChange,
  activeDx7VoiceName,
  onUseVoiceOnKeyboard,
  onAnnounce,
}: Fm1PatchStudioProps) {
  const [subView, setSubView] = useState<'library' | 'editor'>('library');
  const [patchCategory, setPatchCategory] = useState<'all' | 'vaporwave' | 'keys-jrpg'>('all');
  const [bankIndex, setBankIndex] = useState(0);
  const [programNumber, setProgramNumber] = useState(0);
  const [loadedSysex, setLoadedSysex] = useState<ParsedDx7Sysex | null>(null);
  const [loadedFileName, setLoadedFileName] = useState('');
  const [editingVoice, setEditingVoice] = useState<Dx7Voice>(STARTER_DX7_PATCHES[0]);
  const [autoSend, setAutoSend] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'success' | 'error'; text: string } | null>(null);
  const sendDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      stopDx7Audition();
      if (sendDebounceRef.current !== null) window.clearTimeout(sendDebounceRef.current);
    };
  }, []);

  const handleAuditionVoice = (voice: Dx7Voice) => {
    auditionDx7Voice(voice, onPlaybackNotesChange);
    setFeedback({
      kind: 'info',
      text: `Auditioning "${voice.name}" (Alg ${voice.algorithm}) in browser FM synth.`,
    });
    onAnnounce(`Auditioning ${voice.name}`);
  };

  const handleEnableSysex = async () => {
    const ok = await onEnableSysex();
    if (ok) {
      setFeedback({
        kind: 'success',
        text: 'USB MIDI SysEx enabled. Select your FM-1 Output port and send patches or live edits.',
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

  const updateVoice = (next: Dx7Voice) => {
    setEditingVoice(next);
    if (activeDx7VoiceName && next.name === editingVoice.name) {
      onUseVoiceOnKeyboard?.(next);
    }
    if (!autoSend) return;
    if (sendDebounceRef.current !== null) window.clearTimeout(sendDebounceRef.current);
    sendDebounceRef.current = window.setTimeout(() => {
      const res = onSendSysex(next.singleSysex163);
      if (!res.ok) {
        setFeedback({ kind: 'error', text: res.error ?? 'Auto-send failed.' });
      }
    }, 140);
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
      setEditingVoice(parsed.voices[0]);
      setFeedback({
        kind: 'success',
        text:
          parsed.kind === 'bank'
            ? `Loaded 32-voice DX7 bank from ${file.name}. Click any patch to send or edit.`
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

  const algInfo = getDx7AlgorithmInfo(editingVoice.algorithm);

  return (
    <div className="section-stack">
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <div className="sub-switcher" role="group" aria-label="FM-1 studio view">
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'library'}
            onClick={() => setSubView('library')}
          >
            Patch Library
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={subView === 'editor'}
            onClick={() => setSubView('editor')}
          >
            Live DX7 Editor ({editingVoice.name})
          </button>
        </div>
      </div>

      <div className="explorer-grid">
        {subView === 'library' ? (
          <div className="section-stack">
            <div className="field-block">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <span className="field-label">
                  1. Starter DX7 Pack ({STARTER_DX7_PATCHES.length} Patches · Browser Audition + USB SysEx)
                </span>
                <div className="sub-switcher" role="group" aria-label="Filter DX7 starter patches">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={patchCategory === 'all'}
                    onClick={() => setPatchCategory('all')}
                  >
                    All ({STARTER_DX7_PATCHES.length})
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={patchCategory === 'vaporwave'}
                    onClick={() => setPatchCategory('vaporwave')}
                  >
                    Vaporwave &amp; 80s (6)
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={patchCategory === 'keys-jrpg'}
                    onClick={() => setPatchCategory('keys-jrpg')}
                  >
                    Keys &amp; JRPG (9)
                  </button>
                </div>
              </div>
              <div className="progression-presets">
                {STARTER_DX7_PATCHES.filter((v) =>
                  patchCategory === 'all'
                    ? true
                    : patchCategory === 'vaporwave'
                      ? v.index >= 9
                      : v.index < 9,
                ).map((voice) => (
                  <div key={voice.name} className="preset-card syx-card">
                    <span className="preset-genre">
                      Alg {voice.algorithm} · FB {voice.feedback}
                    </span>
                    <span className="preset-name">{voice.name}</span>
                    <div className="controls-row" style={{ marginBlockStart: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleAuditionVoice(voice)}
                        aria-label={`Audition ${voice.name} in browser`}
                      >
                        ▶ Hear
                      </button>
                      {onUseVoiceOnKeyboard && (
                        <button
                          type="button"
                          className="btn btn-sm btn-toggle"
                          aria-pressed={activeDx7VoiceName === voice.name}
                          onClick={() => {
                            onUseVoiceOnKeyboard(voice);
                            setFeedback({
                              kind: 'success',
                              text: `Live Keyboard Tone switched to DX7: "${voice.name}"! Play any keys now.`,
                            });
                          }}
                        >
                          {activeDx7VoiceName === voice.name ? '✓ Live' : 'Play Live'}
                        </button>
                      )}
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
                        onClick={() => {
                          setEditingVoice(voice);
                          setSubView('editor');
                        }}
                      >
                        Edit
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
                        onClick={() => {
                          setEditingVoice(v);
                          handleSendVoice(v);
                        }}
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
        ) : (
          <div className="section-stack">
            <div className="info-card">
              <div className="controls-row">
                <label className="control-field" htmlFor="dx7-name">
                  <span>Voice Name</span>
                  <input
                    id="dx7-name"
                    type="text"
                    className="text-input"
                    style={{ maxInlineSize: '150px' }}
                    maxLength={10}
                    value={editingVoice.name}
                    onChange={(e) => updateVoice(mutateDx7Voice(editingVoice, { name: e.target.value }))}
                  />
                </label>
                <label className="control-field" htmlFor="dx7-alg">
                  <span>Algorithm (1–32)</span>
                  <input
                    id="dx7-alg"
                    type="range"
                    min="1"
                    max="32"
                    value={editingVoice.algorithm}
                    onChange={(e) =>
                      updateVoice(mutateDx7Voice(editingVoice, { algorithm: Number(e.target.value) }))
                    }
                  />
                  <strong>{editingVoice.algorithm}</strong>
                </label>
                <label className="control-field" htmlFor="dx7-fb">
                  <span>Feedback (0–7)</span>
                  <input
                    id="dx7-fb"
                    type="range"
                    min="0"
                    max="7"
                    value={editingVoice.feedback}
                    onChange={(e) =>
                      updateVoice(mutateDx7Voice(editingVoice, { feedback: Number(e.target.value) }))
                    }
                  />
                  <strong>{editingVoice.feedback}</strong>
                </label>
              </div>
              <p className="muted" style={{ fontSize: '0.82rem' }}>
                {algInfo.summary}
              </p>
              <div className="controls-row">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={autoSend}
                    onChange={(e) => setAutoSend(e.target.checked)}
                  />
                  <span>Live Auto-Send edits to FM-1 (USB SysEx)</span>
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleAuditionVoice(editingVoice)}
                >
                  ▶ Audition Edit
                </button>
                {onUseVoiceOnKeyboard && (
                  <button
                    type="button"
                    className="btn btn-sm btn-toggle"
                    aria-pressed={activeDx7VoiceName === editingVoice.name}
                    onClick={() => {
                      onUseVoiceOnKeyboard(editingVoice);
                      setFeedback({
                        kind: 'success',
                        text: `Live Keyboard Tone set to your edited "${editingVoice.name}" patch!`,
                      });
                    }}
                  >
                    Use on Live Keyboard
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleSendVoice(editingVoice)}
                >
                  Push Edit to FM-1
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    downloadSysexFile(
                      editingVoice.singleSysex163,
                      `${editingVoice.name.toLowerCase().replace(/\s+/g, '-') || 'edited'}.syx`,
                    )
                  }
                >
                  Download .syx
                </button>
              </div>
            </div>

            {/* 6 Operators Grid (OP1 displayed first to OP6 -> index 5..0) */}
            <div className="dx7-ops-grid">
              {[5, 4, 3, 2, 1, 0].map((opIdx) => {
                const opNum = 6 - opIdx;
                const isCarrier = algInfo.carriers.includes(opNum);
                const params = readDx7Operator(editingVoice.unpacked155, opIdx);
                return (
                  <div key={opIdx} className={`dx7-op-card ${isCarrier ? 'is-carrier' : ''}`}>
                    <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                      <strong>OP{opNum}</strong>
                      <span className="lesson-status-badge">
                        {isCarrier ? 'Carrier' : 'Mod'}
                      </span>
                    </div>
                    <label className="dx7-slider-row">
                      <span>Level {params.ol}</span>
                      <input
                        type="range"
                        min="0"
                        max="99"
                        value={params.ol}
                        onChange={(e) =>
                          updateVoice(
                            mutateDx7Voice(editingVoice, {
                              operatorIndex: opIdx,
                              operatorPatch: { ol: Number(e.target.value) },
                            }),
                          )
                        }
                      />
                    </label>
                    <label className="dx7-slider-row">
                      <span>Ratio {params.fc}</span>
                      <input
                        type="range"
                        min="0"
                        max="31"
                        value={params.fc}
                        onChange={(e) =>
                          updateVoice(
                            mutateDx7Voice(editingVoice, {
                              operatorIndex: opIdx,
                              operatorPatch: { fc: Number(e.target.value) },
                            }),
                          )
                        }
                      />
                    </label>
                    <label className="dx7-slider-row">
                      <span>Attack {params.r1}</span>
                      <input
                        type="range"
                        min="0"
                        max="99"
                        value={params.r1}
                        onChange={(e) =>
                          updateVoice(
                            mutateDx7Voice(editingVoice, {
                              operatorIndex: opIdx,
                              operatorPatch: { r1: Number(e.target.value) },
                            }),
                          )
                        }
                      />
                    </label>
                    <label className="dx7-slider-row">
                      <span>Decay {params.r2}</span>
                      <input
                        type="range"
                        min="0"
                        max="99"
                        value={params.r2}
                        onChange={(e) =>
                          updateVoice(
                            mutateDx7Voice(editingVoice, {
                              operatorIndex: opIdx,
                              operatorPatch: { r2: Number(e.target.value) },
                            }),
                          )
                        }
                      />
                    </label>
                    <label className="dx7-slider-row">
                      <span>Release {params.r4}</span>
                      <input
                        type="range"
                        min="0"
                        max="99"
                        value={params.r4}
                        onChange={(e) =>
                          updateVoice(
                            mutateDx7Voice(editingVoice, {
                              operatorIndex: opIdx,
                              operatorPatch: { r4: Number(e.target.value) },
                            }),
                          )
                        }
                      />
                    </label>
                    <label className="dx7-slider-row">
                      <span>Vel Sens {params.kvs}</span>
                      <input
                        type="range"
                        min="0"
                        max="7"
                        value={params.kvs}
                        onChange={(e) =>
                          updateVoice(
                            mutateDx7Voice(editingVoice, {
                              operatorIndex: opIdx,
                              operatorPatch: { kvs: Number(e.target.value) },
                            }),
                          )
                        }
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Right Console: USB SysEx Connection & Bank Switcher */}
        <aside className="info-card" aria-label="M-VAVE FM-1 SysEx controls">
          <div>
            <h2 className="chord-title-lg" style={{ fontSize: '1.5rem' }}>
              M-VAVE FM-1 Studio
            </h2>
            <p className="muted">
              Switch hardware banks (A–D) live or edit &amp; send 6-operator DX7{' '}
              <code>.syx</code> patches straight to your FM-1 over USB-C.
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
            Tip: Use a direct <strong>USB-C data cable</strong> for SysEx edits and bank dumps.
            Carriers output sound; Modulators shape their timbre.
          </p>
        </aside>
      </div>
    </div>
  );
}
