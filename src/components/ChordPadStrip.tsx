import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDiatonicChordPads, type ChordPadDef } from '../music/chordPads';
import { CHROMATIC_ROOTS } from '../music/theory';

interface ChordPadStripProps {
  visible: boolean;
  onTriggerPadOn: (midis: number[]) => void;
  onTriggerPadOff: (midis: number[]) => void;
}

export function ChordPadStrip({
  visible,
  onTriggerPadOn,
  onTriggerPadOff,
}: ChordPadStripProps) {
  const [keyRootPc, setKeyRootPc] = useState(0);
  const [mode, setMode] = useState<'major' | 'minor'>('major');
  const [activePadId, setActivePadId] = useState<string | null>(null);
  const heldMidisRef = useRef<number[]>([]);
  const onOffRef = useRef(onTriggerPadOff);
  onOffRef.current = onTriggerPadOff;

  const pads = useMemo(
    () => buildDiatonicChordPads(keyRootPc, mode, 3),
    [keyRootPc, mode],
  );

  useEffect(() => {
    const release = () => {
      if (heldMidisRef.current.length === 0) return;
      onOffRef.current(heldMidisRef.current);
      heldMidisRef.current = [];
      setActivePadId(null);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
    };
  }, []);

  if (!visible) return null;

  const pressPad = (pad: ChordPadDef) => {
    if (heldMidisRef.current.length > 0) {
      onTriggerPadOff(heldMidisRef.current);
    }
    heldMidisRef.current = pad.midis;
    setActivePadId(pad.id);
    onTriggerPadOn(pad.midis);
  };

  const releasePad = (pad: ChordPadDef) => {
    if (activePadId !== pad.id) return;
    onTriggerPadOff(pad.midis);
    heldMidisRef.current = [];
    setActivePadId(null);
  };

  return (
    <div className="chord-pad-strip" aria-label="One-tap diatonic chord pads">
      <div className="chord-pad-controls">
        <label className="control-field" htmlFor="pad-key-select">
          <span>Pads</span>
          <select
            id="pad-key-select"
            value={keyRootPc}
            onChange={(e) => setKeyRootPc(Number(e.target.value))}
          >
            {CHROMATIC_ROOTS.map((r) => (
              <option key={r.pc} value={r.pc}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setMode((m) => (m === 'major' ? 'minor' : 'major'))}
        >
          {mode === 'major' ? 'Maj' : 'Min'}
        </button>
      </div>

      <div className="chord-pads-row" role="group" aria-label="Playable chord pads">
        {pads.map((pad) => {
          const isDown = activePadId === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              className={`chord-pad-btn ${isDown ? 'is-pressed' : ''}`}
              aria-pressed={isDown}
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                pressPad(pad);
              }}
              onPointerUp={() => releasePad(pad)}
              onPointerLeave={() => releasePad(pad)}
              onKeyDown={(e) => {
                if (e.repeat) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pressPad(pad);
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  releasePad(pad);
                }
              }}
            >
              <span className="chord-pad-roman">{pad.roman}</span>
              <strong className="chord-pad-symbol">{pad.symbol}</strong>
            </button>
          );
        })}
      </div>
    </div>
  );
}
