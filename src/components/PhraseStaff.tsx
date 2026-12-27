import type { SightPhrase } from '../music/sightReading';
import { accidentalSymbol } from '../music/theory';

interface PhraseStaffProps {
  phrase: SightPhrase;
  cursorIndex: number;
}

const STEP_SPACING = 6;
const TOP_LINE_Y = 30;

function yForPhraseStep(step: number, clef: 'treble' | 'bass'): number {
  const topStep = clef === 'treble' ? 38 : 26; // F5 or A3
  return TOP_LINE_Y + (topStep - step) * STEP_SPACING;
}

function ledgerStepsForPhrase(step: number, clef: 'treble' | 'bass'): number[] {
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

export function PhraseStaff({ phrase, cursorIndex }: PhraseStaffProps) {
  const lineYs = [0, 1, 2, 3, 4].map((i) => TOP_LINE_Y + i * 12);
  const sigSteps =
    phrase.clef === 'treble' ? phrase.keyDef.trebleAccSteps : phrase.keyDef.bassAccSteps;
  const sigSym =
    phrase.keyDef.accidentalType === 'sharp'
      ? '♯'
      : phrase.keyDef.accidentalType === 'flat'
        ? '♭'
        : '';

  const noteAreaStart = 106 + sigSteps.length * 14;
  const noteAreaEnd = 516;
  const stepX =
    phrase.notes.length > 1
      ? (noteAreaEnd - noteAreaStart) / (phrase.notes.length - 1)
      : 0;

  const ariaLabel = `Sight-reading phrase in ${phrase.keyDef.label}, ${phrase.clef} clef, ${phrase.notes.length} notes. Progress: ${Math.min(cursorIndex, phrase.notes.length)} of ${phrase.notes.length} played.`;

  return (
    <svg
      role="img"
      viewBox="0 0 560 124"
      className="phrase-staff-svg"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>

      {/* Barlines */}
      <line x1="28" y1={TOP_LINE_Y} x2="28" y2={TOP_LINE_Y + 48} className="staff-barline" />
      <line x1="538" y1={TOP_LINE_Y} x2="538" y2={TOP_LINE_Y + 48} className="staff-barline" />
      <line x1="533" y1={TOP_LINE_Y} x2="533" y2={TOP_LINE_Y + 48} className="staff-line" />

      {/* 5 Staff lines */}
      {lineYs.map((y) => (
        <line key={y} x1="28" y1={y} x2="538" y2={y} className="staff-line" />
      ))}

      {/* Clef */}
      <text
        x="40"
        y={phrase.clef === 'treble' ? '69' : '64'}
        fontSize={phrase.clef === 'treble' ? '48' : '38'}
        fontFamily="Georgia, serif"
        fill="currentColor"
        aria-hidden="true"
      >
        {phrase.clef === 'treble' ? '𝄞' : '𝄢'}
      </text>

      {/* Key Signature */}
      {sigSym &&
        sigSteps.map((s, idx) => (
          <text
            key={`sig-${idx}`}
            x={78 + idx * 13}
            y={yForPhraseStep(s, phrase.clef) + 5}
            className="staff-accidental"
            textAnchor="middle"
            aria-hidden="true"
          >
            {sigSym}
          </text>
        ))}

      {/* Phrase notes */}
      {phrase.notes.map((n, idx) => {
        const x = noteAreaStart + idx * stepX;
        const y = yForPhraseStep(n.staffStep, phrase.clef);
        const isDone = idx < cursorIndex;
        const isCurrent = idx === cursorIndex;
        const ledgers = ledgerStepsForPhrase(n.staffStep, phrase.clef);
        const stemUp = y >= TOP_LINE_Y + 24;
        const acc = sigSteps.length === 0 ? accidentalSymbol(n.accidental) : '';

        return (
          <g key={`${n.midi}-${idx}`}>
            {isCurrent && (
              <circle cx={x} cy={y} r="13" className="phrase-cursor-halo" aria-hidden="true" />
            )}
            {ledgers.map((ls) => {
              const ly = yForPhraseStep(ls, phrase.clef);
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
                y={TOP_LINE_Y + 74}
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
    </svg>
  );
}
