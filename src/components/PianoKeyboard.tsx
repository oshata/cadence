import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import type { LabelMode } from '../hooks/useLocalProgress';
import { getKeyLabelForMidi } from '../hooks/useKeyboardInput';
import {
  computeKeyboardLayout,
  type KeyboardLayoutMode,
  type KeyGeom,
} from '../music/keyboardLayout';
import { formatMidiSimple } from '../music/theory';

export interface KeyHighlight {
  role: 'root' | 'chord' | 'scale' | 'bass' | 'wrong';
  intervalLabel?: string;
  finger?: number;
  noteLabel?: string;
}

interface PianoKeyboardProps {
  startMidi: number;
  layoutMode: KeyboardLayoutMode;
  activeNotes: ReadonlySet<number>;
  highlightedNotes: ReadonlyMap<number, KeyHighlight>;
  labelMode: LabelMode;
  showFingering: boolean;
  typingBaseMidi: number;
  typingEnabled: boolean;
  simpleMode?: boolean;
  showShortcutHints?: boolean;
  visualizerSlot?: ReactNode;
  topSlot?: ReactNode;
  onNoteOn: (midi: number, source: 'pointer') => void;
  onNoteOff: (midi: number, source: 'pointer') => void;
}

export function PianoKeyboard({
  startMidi,
  layoutMode,
  activeNotes,
  highlightedNotes,
  labelMode,
  showFingering,
  typingBaseMidi,
  typingEnabled,
  simpleMode = false,
  showShortcutHints = true,
  visualizerSlot,
  topSlot,
  onNoteOn,
  onNoteOff,
}: PianoKeyboardProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef(false);
  const pointerHeldRef = useRef<Set<number>>(new Set());
  const onNoteOffRef = useRef(onNoteOff);
  onNoteOffRef.current = onNoteOff;

  const layout = useMemo(
    () => computeKeyboardLayout(startMidi, layoutMode),
    [startMidi, layoutMode],
  );

  // On narrow viewports where the keyboard scrolls horizontally, center Middle C (MIDI 60) cleanly
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 4) return;
    const middleC = scroller.querySelector<HTMLElement>('[data-midi="60"]');
    if (!middleC) return;
    const targetLeft =
      middleC.offsetLeft - scroller.clientWidth / 2 + middleC.offsetWidth / 2;
    scroller.scrollLeft = Math.max(0, Math.min(targetLeft, scroller.scrollWidth - scroller.clientWidth));
  }, [layoutMode, simpleMode]);

  useEffect(() => {
    const releasePointerNotes = () => {
      pointerDownRef.current = false;
      if (pointerHeldRef.current.size === 0) return;
      for (const midi of pointerHeldRef.current) {
        onNoteOffRef.current(midi, 'pointer');
      }
      pointerHeldRef.current.clear();
    };
    window.addEventListener('pointerup', releasePointerNotes);
    window.addEventListener('pointercancel', releasePointerNotes);
    window.addEventListener('blur', releasePointerNotes);
    return () => {
      window.removeEventListener('pointerup', releasePointerNotes);
      window.removeEventListener('pointercancel', releasePointerNotes);
      window.removeEventListener('blur', releasePointerNotes);
    };
  }, []);

  const minWidth = layoutMode === '27-fm1' ? '540px' : '720px';
  const trackStyle = {
    '--track-min-w': minWidth,
  } as CSSProperties;
  const containerStyle = {
    '--black-key-w': String(layout.blackKeyWidthFraction),
  } as CSSProperties;

  const rangeLabel = `${formatMidiSimple(layout.startMidi).label} – ${formatMidiSimple(layout.endMidi).label}`;
  const layoutBadge = layoutMode === '27-fm1' ? '27-Key FM-1' : '37-Key Studio';

  const renderKey = (k: KeyGeom) => {
    const isPressed = activeNotes.has(k.midi);
    const hl = highlightedNotes.get(k.midi);
    const keyHint = typingEnabled ? getKeyLabelForMidi(k.midi, typingBaseMidi) : undefined;
    const displayNote =
      hl?.noteLabel ??
      (simpleMode || k.isBlack
        ? formatMidiSimple(k.midi, 'sharp').name
        : formatMidiSimple(k.midi, 'sharp').label);

    const roleLabel =
      hl?.role === 'root'
        ? ', root note'
        : hl?.role === 'bass'
          ? ', bass note'
          : hl?.role === 'chord'
            ? ', chord tone'
            : hl?.role === 'scale'
              ? ', scale tone'
              : hl?.role === 'wrong'
                ? ', try again'
                : '';

    const classNames = [
      k.isBlack ? 'piano-key-black' : 'piano-key-white',
      hl ? `is-highlighted is-role-${hl.role}` : '',
      isPressed ? 'is-pressed' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const keyStyle = k.isBlack
      ? ({ '--key-pos': String(k.leftFraction) } as CSSProperties)
      : undefined;

    const showIntervalBadge = Boolean(
      hl && (hl.intervalLabel || hl.finger !== undefined || hl.role === 'root' || hl.role === 'bass'),
    );
    const badgeText =
      isPressed && hl
        ? '✓'
        : simpleMode && hl
          ? hl.finger !== undefined
            ? String(hl.finger)
            : hl.role === 'root'
              ? '★'
              : '•'
          : hl?.intervalLabel ?? (hl?.role === 'root' ? 'R' : hl?.role === 'bass' ? 'B' : '');

    let primaryLabel: string | undefined;
    if (labelMode === 'notes') {
      primaryLabel = displayNote;
    } else if (labelMode === 'keys') {
      primaryLabel = keyHint;
    } else if (labelMode === 'intervals') {
      primaryLabel = hl?.intervalLabel ?? (k.midi % 12 === 0 ? displayNote : undefined);
    }

    const showSecondaryHint = labelMode === 'notes' && keyHint && showShortcutHints;
    const isMiddleC = simpleMode && k.midi === 60 && !hl;

    return (
      <button
        key={k.midi}
        type="button"
        data-midi={k.midi}
        className={classNames}
        style={keyStyle}
        aria-pressed={isPressed}
        aria-label={`${displayNote}${k.midi === 60 ? ', Middle C' : ''}${roleLabel}${isPressed ? ', pressed' : ''}${
          keyHint ? `, shortcut ${keyHint}` : ''
        }`}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          pointerDownRef.current = true;
          pointerHeldRef.current.add(k.midi);
          onNoteOn(k.midi, 'pointer');
        }}
        onPointerEnter={() => {
          if (pointerDownRef.current && !pointerHeldRef.current.has(k.midi)) {
            pointerHeldRef.current.add(k.midi);
            onNoteOn(k.midi, 'pointer');
          }
        }}
        onPointerLeave={() => {
          if (pointerHeldRef.current.has(k.midi)) {
            pointerHeldRef.current.delete(k.midi);
            onNoteOff(k.midi, 'pointer');
          }
        }}
        onPointerUp={() => {
          if (pointerHeldRef.current.has(k.midi)) {
            pointerHeldRef.current.delete(k.midi);
            onNoteOff(k.midi, 'pointer');
          }
        }}
        onKeyDown={(e) => {
          if (e.repeat) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onNoteOn(k.midi, 'pointer');
          }
        }}
        onKeyUp={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onNoteOff(k.midi, 'pointer');
          }
        }}
      >
        {showIntervalBadge && badgeText && (
          <span
            className={`key-badge role-${hl?.role ?? 'chord'} ${isPressed ? 'is-matched' : ''}`}
            aria-hidden="true"
          >
            {badgeText}
          </span>
        )}
        {isMiddleC && (
          <span className="key-middle-c-tag" aria-hidden="true">
            Home
          </span>
        )}
        {showFingering && !simpleMode && hl?.finger !== undefined && (
          <span className="key-finger" aria-hidden="true">
            {hl.finger}
          </span>
        )}
        {primaryLabel && (
          <span className="key-label" aria-hidden="true">
            {primaryLabel}
          </span>
        )}
        {showSecondaryHint && (
          <span className="key-hint" aria-hidden="true">
            {keyHint}
          </span>
        )}
      </button>
    );
  };

  const whiteKeys = layout.keys.filter((k) => !k.isBlack);
  const blackKeys = layout.keys.filter((k) => k.isBlack);

  return (
    <section
      className="piano-cabinet"
      aria-label={`Interactive piano keyboard, ${layoutBadge}, ${rangeLabel}`}
    >
      <div className="piano-fallboard">
        <span>
          {rangeLabel} · {layoutBadge}
        </span>
        <div className="piano-legend" aria-hidden="true">
          <span className="legend-item">
            <span className="legend-swatch root" />
            {simpleMode ? 'Start Key' : 'Root'}
          </span>
          <span className="legend-item">
            <span className="legend-swatch chord" />
            {simpleMode ? 'Press These' : 'Guide'}
          </span>
          <span className="legend-item">
            <span className="legend-swatch pressed" />
            {simpleMode ? 'Got It!' : 'Matched'}
          </span>
        </div>
      </div>
      {visualizerSlot}
      <div className="piano-scroller" ref={scrollerRef}>
        <div className="piano-stage-track" style={trackStyle}>
          {topSlot}
          <div className="piano-keys" style={containerStyle}>
            {whiteKeys.map(renderKey)}
            {blackKeys.map(renderKey)}
          </div>
        </div>
      </div>
    </section>
  );
}
