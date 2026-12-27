import { useId } from 'react';
import type { SongNoteEvent, SongPedalEvent } from '../music/songs';
import { accidentalSymbol, formatMidiSimple } from '../music/theory';

export interface SheetBarChord {
  startBeat: number;
  symbol: string;
  roman?: string;
}

interface SongSheetViewProps {
  songTitle: string;
  notes: readonly SongNoteEvent[];
  pedalEvents?: readonly SongPedalEvent[];
  barChords?: readonly SheetBarChord[];
  currentBeat: number;
  beatsPerBar: number;
  totalBeats: number;
  loopEnabled: boolean;
  loopStartBeat: number;
  loopEndBeat: number;
  compact?: boolean;
}

const VIEW_W = 1080;
const VIEW_H = 196;
const WINDOW_BEATS = 8;
const AREA_X = 88;
const AREA_W = 960;
const STEP_SPACING = 5;
const TREBLE_TOP_Y = 38; // F5 (step 38)
const BASS_TOP_Y = 116; // A3 (step 26)

function yForStep(step: number, clef: 'treble' | 'bass'): number {
  const topStep = clef === 'treble' ? 38 : 26;
  const topY = clef === 'treble' ? TREBLE_TOP_Y : BASS_TOP_Y;
  return topY + (topStep - step) * STEP_SPACING;
}

function ledgerSteps(step: number, clef: 'treble' | 'bass'): number[] {
  const out: number[] = [];
  if (clef === 'treble') {
    if (step <= 28) {
      for (let s = 28; s >= step; s -= 2) out.push(s);
    } else if (step >= 40) {
      for (let s = 40; s <= step; s += 2) out.push(s);
    }
  } else {
    if (step >= 28) {
      for (let s = 28; s <= step; s += 2) out.push(s);
    } else if (step <= 16) {
      for (let s = 16; s >= step; s -= 2) out.push(s);
    }
  }
  return out;
}

export function SongSheetView({
  songTitle,
  notes,
  pedalEvents,
  barChords,
  currentBeat,
  beatsPerBar,
  totalBeats,
  loopEnabled,
  loopStartBeat,
  loopEndBeat,
  compact = false,
}: SongSheetViewProps) {
  const clipId = useId();
  const safeBpb = Math.max(1, beatsPerBar);
  const windowStart = Math.max(0, currentBeat - 1);
  const windowEnd = windowStart + WINDOW_BEATS;
  const pxPerBeat = AREA_W / WINDOW_BEATS;
  const playheadX = AREA_X + (currentBeat - windowStart) * pxPerBeat;

  const trebleLineYs = [0, 1, 2, 3, 4].map((i) => TREBLE_TOP_Y + i * 10);
  const bassLineYs = [0, 1, 2, 3, 4].map((i) => BASS_TOP_Y + i * 10);

  const firstBeat = Math.ceil(windowStart);
  const lastBeat = Math.min(Math.ceil(totalBeats), Math.floor(windowEnd));
  const beatLines: number[] = [];
  for (let b = firstBeat; b <= lastBeat; b++) {
    beatLines.push(b);
  }

  const visibleNotes = notes.filter(
    (ev) => ev.startBeat >= windowStart - 0.35 && ev.startBeat <= windowEnd + 0.35,
  );

  const ariaLabel = `Scrolling grand staff for ${songTitle}. Current beat ${Math.floor(currentBeat) + 1} of ${totalBeats}.`;

  return (
    <div className={`song-sheet-wrap ${compact ? 'is-compact' : ''}`}>
      <svg
        role="img"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="song-sheet-svg"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        <defs>
          <clipPath id={clipId}>
            <rect x={AREA_X - 18} y={0} width={AREA_W + 38} height={VIEW_H} />
          </clipPath>
        </defs>

        {/* Fixed brace & clefs */}
        <line x1="28" y1={TREBLE_TOP_Y} x2="28" y2={BASS_TOP_Y + 40} className="staff-barline" />
        <line x1={VIEW_W - 14} y1={TREBLE_TOP_Y} x2={VIEW_W - 14} y2={BASS_TOP_Y + 40} className="staff-barline" />
        <path
          d={`M 23 ${TREBLE_TOP_Y} C 14 ${TREBLE_TOP_Y + 22}, 21 ${TREBLE_TOP_Y + 58}, 12 88 C 21 92, 14 128, 23 ${BASS_TOP_Y + 40}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.72"
        />

        {trebleLineYs.map((y) => (
          <line key={`t-${y}`} x1="28" y1={y} x2={VIEW_W - 14} y2={y} className="staff-line" />
        ))}
        {bassLineYs.map((y) => (
          <line key={`b-${y}`} x1="28" y1={y} x2={VIEW_W - 14} y2={y} className="staff-line" />
        ))}

        <text x="36" y={TREBLE_TOP_Y + 37} fontSize="48" fontFamily="Georgia, serif" fill="currentColor" aria-hidden="true">
          𝄞
        </text>
        <text x="36" y={BASS_TOP_Y + 31} fontSize="35" fontFamily="Georgia, serif" fill="currentColor" aria-hidden="true">
          𝄢
        </text>

        <g clipPath={`url(#${clipId})`}>
          {/* Beat / Bar grid lines */}
          {beatLines.map((b) => {
            const x = AREA_X + (b - windowStart) * pxPerBeat;
            const isBar = b % safeBpb === 0;
            return (
              <g key={`b-${b}`}>
                <line
                  x1={x}
                  y1={TREBLE_TOP_Y}
                  x2={x}
                  y2={BASS_TOP_Y + 40}
                  className={isBar ? 'sheet-bar-line' : 'sheet-beat-line'}
                />
                {isBar && b <= windowEnd - 0.35 && (
                  <text x={x + 4} y={13} className="sheet-bar-label">
                    Bar {Math.floor(b / safeBpb) + 1}
                  </text>
                )}
              </g>
            );
          })}

          {/* A-B loop boundaries */}
          {loopEnabled &&
            [
              { beat: loopStartBeat, tag: 'Loop A' },
              { beat: loopEndBeat, tag: 'Loop B' },
            ].map((marker) => {
              if (marker.beat < windowStart - 0.1 || marker.beat > windowEnd + 0.1) return null;
              const x = AREA_X + (marker.beat - windowStart) * pxPerBeat;
              return (
                <g key={marker.tag}>
                  <line
                    x1={x}
                    y1={16}
                    x2={x}
                    y2={BASS_TOP_Y + 48}
                    className="sheet-loop-line"
                  />
                  <text x={x + 4} y={BASS_TOP_Y + 60} className="sheet-loop-label">
                    {marker.tag}
                  </text>
                </g>
              );
            })}

          {/* Playhead */}
          <line
            x1={playheadX}
            y1={16}
            x2={playheadX}
            y2={BASS_TOP_Y + 50}
            className="sheet-playhead"
          />

          {/* Analyzed chord & Roman numeral annotations */}
          {barChords &&
            barChords.map((ch, idx) => {
              if (ch.startBeat < windowStart - 0.1 || ch.startBeat > windowEnd - 0.25) return null;
              const x = AREA_X + (ch.startBeat - windowStart) * pxPerBeat;
              return (
                <text
                  key={`ch-${ch.startBeat}-${idx}`}
                  x={x + 2}
                  y={TREBLE_TOP_Y - 10}
                  textAnchor="start"
                  className="sheet-chord-label"
                >
                  {ch.symbol}
                  {ch.roman ? ` (${ch.roman})` : ''}
                </text>
              );
            })}

          {/* MIDI CC64 Sustain pedal cues */}
          {pedalEvents &&
            pedalEvents.map((p, idx) => {
              if (p.endBeat < windowStart || p.startBeat > windowEnd) return null;
              const x1 = AREA_X + Math.max(0, p.startBeat - windowStart) * pxPerBeat;
              const x2 = AREA_X + Math.min(WINDOW_BEATS, p.endBeat - windowStart) * pxPerBeat;
              if (x2 - x1 < 8) return null;
              const py = BASS_TOP_Y + 62;
              return (
                <g key={`ped-${idx}`} className="sheet-pedal">
                  <text x={x1} y={py} fontSize="10" fontStyle="italic" fontWeight="700">
                    Ped.
                  </text>
                  <line x1={x1 + 24} y1={py - 3} x2={Math.max(x1 + 26, x2 - 8)} y2={py - 3} stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
                  <text x={Math.max(x1 + 26, x2 - 6)} y={py} fontSize="10" fontWeight="700">
                    *
                  </text>
                </g>
              );
            })}

          {/* Notes */}
          {visibleNotes.map((ev, idx) => {
            const spelled = formatMidiSimple(ev.midi, 'sharp');
            const clef: 'treble' | 'bass' =
              ev.hand === 'rh' || ev.midi >= 65 ? 'treble' : 'bass';
            const x = AREA_X + (ev.startBeat - windowStart) * pxPerBeat;
            const y = yForStep(spelled.staffStep, clef);
            const ledgers = ledgerSteps(spelled.staffStep, clef);
            const acc = accidentalSymbol(spelled.accidental);
            const isCurrent = Math.abs(ev.startBeat - currentBeat) <= 0.15;
            const isDone = ev.startBeat < currentBeat - 0.15;
            const isHollow = ev.durationBeats >= 2;
            const midY = clef === 'treble' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20;
            const stemUp = y >= midY;

            const noteClass = isCurrent
              ? 'sheet-note-current'
              : isDone
                ? 'sheet-note-done'
                : ev.hand === 'rh'
                  ? 'sheet-note-rh'
                  : 'sheet-note-lh';

            return (
              <g key={`${ev.midi}-${ev.startBeat}-${ev.hand}-${idx}`}>
                {!barChords &&
                  ev.label &&
                  ev.startBeat >= windowStart - 0.1 &&
                  ev.startBeat <= windowEnd - 0.25 && (
                    <text x={x + 2} y={TREBLE_TOP_Y - 10} textAnchor="start" className="sheet-chord-label">
                      {ev.label}
                    </text>
                  )}
                {ledgers.map((ls) => {
                  const ly = yForStep(ls, clef);
                  return (
                    <line
                      key={`l-${ls}`}
                      x1={x - 10}
                      y1={ly}
                      x2={x + 10}
                      y2={ly}
                      className="staff-ledger"
                    />
                  );
                })}
                {acc && (
                  <text x={x - 14} y={y + 4} className="staff-accidental" textAnchor="middle">
                    {acc}
                  </text>
                )}
                {ev.durationBeats < 4 && (
                  <line
                    x1={stemUp ? x + 5.8 : x - 5.8}
                    y1={y}
                    x2={stemUp ? x + 5.8 : x - 5.8}
                    y2={stemUp ? y - 24 : y + 24}
                    className="staff-barline"
                  />
                )}
                <ellipse
                  cx={x}
                  cy={y}
                  rx="6.4"
                  ry="4.5"
                  transform={`rotate(-16 ${x} ${y})`}
                  className={`${noteClass} ${isHollow ? 'is-hollow' : ''}`}
                />
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
