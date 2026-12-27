import type { SightPhrase } from '../music/sightReading';
import { accidentalSymbol, formatMidiSimple } from '../music/theory';

interface PhraseStaffProps {
  phrase: SightPhrase;
  cursorIndex: number;
  wrongMidi?: number | null;
}

const STEP_SPACING = 6;
const TOP_LINE_Y = 30;
const BASS_TOP_LINE_Y = 114;

function yForSingleClef(step: number, clef: 'treble' | 'bass', topLineY: number): number {
  const topStep = clef === 'treble' ? 38 : 26; // F5 or A3
  return topLineY + (topStep - step) * STEP_SPACING;
}

function ledgerStepsForClef(step: number, clef: 'treble' | 'bass'): number[] {
  const ledgers: number[] = [];
  if (clef === 'treble') {
    if (step <= 28) {
      for (let s = 28; s >= step; s -= 2) ledgers.push(s);
    } else if (step >= 40) {
      for (let s = 40; s <= step; s += 2) ledgers.push(s);
    }
  } else {
    if (step >= 28) {
      for (let s = 28; s <= step; s += 2) ledgers.push(s);
    } else if (step <= 16) {
      for (let s = 16; s >= step; s -= 2) ledgers.push(s);
    }
  }
  return ledgers;
}

export function PhraseStaff({ phrase, cursorIndex, wrongMidi = null }: PhraseStaffProps) {
  const isGrand = phrase.clef === 'grand';
  const viewH = isGrand ? 200 : 124;
  const trebleLineYs = [0, 1, 2, 3, 4].map((i) => TOP_LINE_Y + i * 12);
  const bassLineYs = [0, 1, 2, 3, 4].map((i) => BASS_TOP_LINE_Y + i * 12);

  const trebleSigSteps = phrase.keyDef.trebleAccSteps;
  const bassSigSteps = phrase.keyDef.bassAccSteps;
  const maxSigCount = isGrand
    ? Math.max(trebleSigSteps.length, bassSigSteps.length)
    : phrase.clef === 'treble'
      ? trebleSigSteps.length
      : bassSigSteps.length;

  const sigSym =
    phrase.keyDef.accidentalType === 'sharp'
      ? '♯'
      : phrase.keyDef.accidentalType === 'flat'
        ? '♭'
        : '';

  const noteAreaStart = 106 + maxSigCount * 14;
  const noteAreaEnd = 516;
  const stepX =
    phrase.notes.length > 1
      ? (noteAreaEnd - noteAreaStart) / (phrase.notes.length - 1)
      : 0;

  const resolveNoteClef = (midi: number): { clef: 'treble' | 'bass'; topY: number } => {
    if (phrase.clef === 'treble') return { clef: 'treble', topY: TOP_LINE_Y };
    if (phrase.clef === 'bass') return { clef: 'bass', topY: TOP_LINE_Y };
    return midi >= 60
      ? { clef: 'treble', topY: TOP_LINE_Y }
      : { clef: 'bass', topY: BASS_TOP_LINE_Y };
  };

  const clefLabel =
    phrase.clef === 'grand'
      ? 'grand staff'
      : `${phrase.clef} clef`;
  const ariaLabel = `Sight-reading phrase in ${phrase.keyDef.label}, ${clefLabel}, ${phrase.notes.length} notes. Progress: ${Math.min(cursorIndex, phrase.notes.length)} of ${phrase.notes.length} played.`;

  const wrongSpelled = wrongMidi !== null ? formatMidiSimple(wrongMidi) : null;
  const wrongX =
    cursorIndex < phrase.notes.length ? noteAreaStart + cursorIndex * stepX : noteAreaEnd;

  return (
    <svg
      role="img"
      viewBox={`0 0 560 ${viewH}`}
      className="phrase-staff-svg"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>

      {/* Barlines */}
      <line
        x1="28"
        y1={TOP_LINE_Y}
        x2="28"
        y2={isGrand ? BASS_TOP_LINE_Y + 48 : TOP_LINE_Y + 48}
        className="staff-barline"
      />
      <line
        x1="538"
        y1={TOP_LINE_Y}
        x2="538"
        y2={isGrand ? BASS_TOP_LINE_Y + 48 : TOP_LINE_Y + 48}
        className="staff-barline"
      />
      <line
        x1="533"
        y1={TOP_LINE_Y}
        x2="533"
        y2={isGrand ? BASS_TOP_LINE_Y + 48 : TOP_LINE_Y + 48}
        className="staff-line"
      />

      {/* Grand staff brace */}
      {isGrand && (
        <path
          d={`M 24 ${TOP_LINE_Y} C 14 ${TOP_LINE_Y + 34}, 22 ${TOP_LINE_Y + 56}, 12 ${(TOP_LINE_Y + BASS_TOP_LINE_Y + 48) / 2} C 22 ${BASS_TOP_LINE_Y - 12}, 14 ${BASS_TOP_LINE_Y + 14}, 24 ${BASS_TOP_LINE_Y + 48}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          opacity="0.72"
          aria-hidden="true"
        />
      )}

      {/* Top staff lines (Treble for treble/grand, Bass for bass) */}
      {trebleLineYs.map((y) => (
        <line key={`t-${y}`} x1="28" y1={y} x2="538" y2={y} className="staff-line" />
      ))}

      {/* Top clef */}
      <text
        x="40"
        y={phrase.clef === 'bass' ? '64' : '69'}
        fontSize={phrase.clef === 'bass' ? '38' : '48'}
        fontFamily="Georgia, serif"
        fill="currentColor"
        aria-hidden="true"
      >
        {phrase.clef === 'bass' ? '𝄢' : '𝄞'}
      </text>

      {/* Top key signature */}
      {sigSym &&
        (phrase.clef === 'bass' ? bassSigSteps : trebleSigSteps).map((s, idx) => (
          <text
            key={`sig-top-${idx}`}
            x={78 + idx * 13}
            y={yForSingleClef(s, phrase.clef === 'bass' ? 'bass' : 'treble', TOP_LINE_Y) + 5}
            className="staff-accidental"
            textAnchor="middle"
            aria-hidden="true"
          >
            {sigSym}
          </text>
        ))}

      {/* Lower Bass staff when in Grand Staff mode */}
      {isGrand && (
        <>
          {bassLineYs.map((y) => (
            <line key={`b-${y}`} x1="28" y1={y} x2="538" y2={y} className="staff-line" />
          ))}
          <text
            x="40"
            y={BASS_TOP_LINE_Y + 34}
            fontSize="38"
            fontFamily="Georgia, serif"
            fill="currentColor"
            aria-hidden="true"
          >
            𝄢
          </text>
          {sigSym &&
            bassSigSteps.map((s, idx) => (
              <text
                key={`sig-bass-${idx}`}
                x={78 + idx * 13}
                y={yForSingleClef(s, 'bass', BASS_TOP_LINE_Y) + 5}
                className="staff-accidental"
                textAnchor="middle"
                aria-hidden="true"
              >
                {sigSym}
              </text>
            ))}
        </>
      )}

      {/* Phrase notes */}
      {phrase.notes.map((n, idx) => {
        const x = noteAreaStart + idx * stepX;
        const { clef, topY } = resolveNoteClef(n.midi);
        const y = yForSingleClef(n.staffStep, clef, topY);
        const isDone = idx < cursorIndex;
        const isCurrent = idx === cursorIndex;
        const ledgers = ledgerStepsForClef(n.staffStep, clef);
        const stemUp = y >= topY + 24;
        const acc = maxSigCount === 0 ? accidentalSymbol(n.accidental) : '';

        return (
          <g key={`${n.midi}-${idx}`}>
            {isCurrent && (
              <circle cx={x} cy={y} r="13" className="phrase-cursor-halo" aria-hidden="true" />
            )}
            {ledgers.map((ls) => {
              const ly = yForSingleClef(ls, clef, topY);
              return (
                <line
                  key={`l-${ls}`}
                  x1={x - 12}
                  y1={ly}
                  x2={x + 12}
                  y2={ly}
                  className="staff-ledger"
                />
              );
            })}
            {acc && (
              <text x={x - 16} y={y + 4} className="staff-accidental" textAnchor="middle">
                {acc}
              </text>
            )}
            <line
              x1={stemUp ? x + 6.5 : x - 6.5}
              y1={y}
              x2={stemUp ? x + 6.5 : x - 6.5}
              y2={stemUp ? y - 28 : y + 28}
              className="staff-barline"
            />
            <ellipse
              cx={x}
              cy={y}
              rx="7.2"
              ry="5.1"
              transform={`rotate(-16 ${x} ${y})`}
              className={
                isDone
                  ? 'phrase-note-done'
                  : isCurrent
                    ? 'phrase-note-current'
                    : 'phrase-note-upcoming'
              }
            />
            {isDone && (
              <text
                x={x}
                y={isGrand ? BASS_TOP_LINE_Y + 72 : TOP_LINE_Y + 74}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="currentColor"
                opacity="0.72"
              >
                ✓
              </text>
            )}
          </g>
        );
      })}

      {/* Wrong-note ghost marker showing exact pitch the user pressed */}
      {wrongSpelled && cursorIndex < phrase.notes.length && (() => {
        const { clef, topY } = resolveNoteClef(wrongSpelled.midi);
        const wy = Math.max(12, Math.min(viewH - 12, yForSingleClef(wrongSpelled.staffStep, clef, topY)));
        return (
          <g className="phrase-wrong-ghost" aria-hidden="true">
            <ellipse
              cx={wrongX + 18}
              cy={wy}
              rx="6.5"
              ry="4.6"
              transform={`rotate(-16 ${wrongX + 18} ${wy})`}
              className="phrase-note-wrong"
            />
            <text
              x={wrongX + 18}
              y={wy - 8}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              className="phrase-note-wrong-label"
            >
              ✕ {wrongSpelled.label}
            </text>
          </g>
        );
      })()}
    </svg>
  );
}
