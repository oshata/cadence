import { accidentalSymbol, formatMidiSimple, type SpelledNote } from '../music/theory';

export interface StaffNoteInput {
  note: SpelledNote;
  kind: 'active' | 'target' | 'root';
}

interface GrandStaffProps {
  activeMidis?: ReadonlySet<number>;
  targetNotes?: readonly SpelledNote[];
  rootPc?: number;
  size?: 'compact' | 'large';
  title?: string;
}

// Staff step geometry:
// C4 (Middle C) = 28
// Treble bottom line E4 = 30, top line F5 = 38
// Bass bottom line G2 = 18, top line A3 = 26
const STEP_SPACING = 5; // half-line distance in SVG units
const TREBLE_TOP_Y = 24; // F5 (step 38)
const BASS_TOP_Y = 92; // A3 (step 26)

function yForStep(step: number, clef: 'treble' | 'bass'): number {
  if (clef === 'treble') {
    return TREBLE_TOP_Y + (38 - step) * STEP_SPACING;
  }
  return BASS_TOP_Y + (26 - step) * STEP_SPACING;
}

function chooseClef(step: number): 'treble' | 'bass' {
  return step >= 28 ? 'treble' : 'bass';
}

function computeLedgerSteps(step: number, clef: 'treble' | 'bass'): number[] {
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

interface PositionedNote extends StaffNoteInput {
  clef: 'treble' | 'bass';
  x: number;
  y: number;
  ledgers: number[];
}

function layoutNotes(items: StaffNoteInput[], baseX: number): PositionedNote[] {
  const sorted = [...items].sort((a, b) => a.note.staffStep - b.note.staffStep);
  const placed: PositionedNote[] = [];

  for (const item of sorted) {
    const clef = chooseClef(item.note.staffStep);
    const y = yForStep(item.note.staffStep, clef);
    const prev = placed[placed.length - 1];
    let x = baseX;
    if (prev && prev.clef === clef && Math.abs(prev.note.staffStep - item.note.staffStep) === 1 && prev.x === baseX) {
      x = baseX + 13;
    }
    placed.push({
      ...item,
      clef,
      x,
      y,
      ledgers: computeLedgerSteps(item.note.staffStep, clef),
    });
  }

  return placed;
}

export function GrandStaff({
  activeMidis,
  targetNotes = [],
  rootPc,
  size = 'compact',
  title = 'Grand Staff',
}: GrandStaffProps) {
  const targetMidiMap = new Map<number, SpelledNote>();
  for (const n of targetNotes) {
    targetMidiMap.set(n.midi, n);
  }

  const targetItems: StaffNoteInput[] = targetNotes.map((note) => ({
    note,
    kind: rootPc !== undefined && note.pitchClass === rootPc ? 'root' : 'target',
  }));

  const activeItems: StaffNoteInput[] = [];
  if (activeMidis) {
    for (const midi of Array.from(activeMidis).sort((a, b) => a - b)) {
      const spelled = targetMidiMap.get(midi) ?? formatMidiSimple(midi, 'sharp');
      activeItems.push({ note: spelled, kind: 'active' });
    }
  }

  const hasBothColumns = targetItems.length > 0 && activeItems.length > 0;
  const placedTargets = layoutNotes(targetItems, hasBothColumns ? 128 : 168);
  const placedActive = layoutNotes(activeItems, hasBothColumns ? 216 : 168);
  const allPlaced = [...placedTargets, ...placedActive];

  const trebleLineYs = [0, 1, 2, 3, 4].map((i) => TREBLE_TOP_Y + i * 10);
  const bassLineYs = [0, 1, 2, 3, 4].map((i) => BASS_TOP_Y + i * 10);

  const descriptionParts: string[] = [];
  if (targetItems.length > 0) {
    descriptionParts.push(`Guide notes: ${targetItems.map((t) => t.note.label).join(', ')}`);
  }
  if (activeItems.length > 0) {
    descriptionParts.push(`Playing: ${activeItems.map((a) => a.note.label).join(', ')}`);
  }
  const ariaLabel =
    descriptionParts.length > 0 ? `${title}. ${descriptionParts.join('. ')}` : `${title}. Empty staff.`;

  return (
    <svg
      role="img"
      viewBox="0 0 300 156"
      className={`grand-staff-svg ${size === 'large' ? 'is-large' : ''}`}
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>

      {/* Brace / Left barline */}
      <line x1="22" y1={TREBLE_TOP_Y} x2="22" y2={BASS_TOP_Y + 40} className="staff-barline" />
      <line x1="286" y1={TREBLE_TOP_Y} x2="286" y2={BASS_TOP_Y + 40} className="staff-barline" />
      <path
        d="M 18 24 C 10 42, 16 74, 8 78 C 16 82, 10 114, 18 132"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Treble staff lines */}
      {trebleLineYs.map((y) => (
        <line key={`t-${y}`} x1="22" y1={y} x2="286" y2={y} className="staff-line" />
      ))}

      {/* Bass staff lines */}
      {bassLineYs.map((y) => (
        <line key={`b-${y}`} x1="22" y1={y} x2="286" y2={y} className="staff-line" />
      ))}

      {/* Treble clef */}
      <text x="30" y="61" fontSize="48" fontFamily="Georgia, serif" fill="currentColor" aria-hidden="true">
        𝄞
      </text>

      {/* Bass clef */}
      <text x="30" y="122" fontSize="34" fontFamily="Georgia, serif" fill="currentColor" aria-hidden="true">
        𝄢
      </text>

      {/* Column labels when both guide & live notes appear */}
      {hasBothColumns && (
        <>
          <text x="128" y="14" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.65">
            Guide
          </text>
          <text x="216" y="14" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.65">
            Played
          </text>
        </>
      )}

      {/* Render noteheads + ledger lines + accidentals */}
      {allPlaced.map((p, idx) => {
        const noteClass =
          p.kind === 'active'
            ? 'staff-note-active'
            : p.kind === 'root'
              ? 'staff-note-root'
              : 'staff-note-target';
        const acc = accidentalSymbol(p.note.accidental);
        return (
          <g key={`${p.kind}-${p.note.midi}-${idx}`}>
            {p.ledgers.map((lStep) => {
              const ly = yForStep(lStep, p.clef);
              return (
                <line
                  key={`l-${lStep}`}
                  x1={p.x - 11}
                  y1={ly}
                  x2={p.x + 11}
                  y2={ly}
                  className="staff-ledger"
                />
              );
            })}
            {acc && (
              <text x={p.x - 17} y={p.y + 4.5} className="staff-accidental" textAnchor="middle">
                {acc}
              </text>
            )}
            <ellipse
              cx={p.x}
              cy={p.y}
              rx="6.6"
              ry="4.7"
              transform={`rotate(-16 ${p.x} ${p.y})`}
              className={noteClass}
            />
          </g>
        );
      })}
    </svg>
  );
}
