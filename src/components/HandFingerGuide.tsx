export interface ActiveFingerHint {
  finger: number; // 1 = thumb, 2 = index, 3 = middle, 4 = ring, 5 = pinky
  role: 'root' | 'chord';
  noteName?: string;
}

interface HandFingerGuideProps {
  activeFingers: readonly ActiveFingerHint[];
  hand?: 'right' | 'left';
  caption?: string;
}

interface FingerGeom {
  finger: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  rotate?: string;
  badgeX: number;
  badgeY: number;
}

const RIGHT_HAND_FINGERS: readonly FingerGeom[] = [
  { finger: 1, label: 'Thumb', x: 18, y: 54, w: 18, h: 36, rx: 9, rotate: 'rotate(-26 27 72)', badgeX: 22, badgeY: 42 },
  { finger: 2, label: 'Index', x: 46, y: 20, w: 17, h: 52, rx: 8.5, badgeX: 54.5, badgeY: 12 },
  { finger: 3, label: 'Middle', x: 70, y: 12, w: 17, h: 58, rx: 8.5, badgeX: 78.5, badgeY: 4 },
  { finger: 4, label: 'Ring', x: 94, y: 18, w: 17, h: 52, rx: 8.5, badgeX: 102.5, badgeY: 10 },
  { finger: 5, label: 'Pinky', x: 118, y: 31, w: 16, h: 42, rx: 8, badgeX: 126, badgeY: 22 },
];

const LEFT_HAND_FINGERS: readonly FingerGeom[] = [
  { finger: 5, label: 'Pinky', x: 20, y: 31, w: 16, h: 42, rx: 8, badgeX: 28, badgeY: 22 },
  { finger: 4, label: 'Ring', x: 43, y: 18, w: 17, h: 52, rx: 8.5, badgeX: 51.5, badgeY: 10 },
  { finger: 3, label: 'Middle', x: 67, y: 12, w: 17, h: 58, rx: 8.5, badgeX: 75.5, badgeY: 4 },
  { finger: 2, label: 'Index', x: 91, y: 20, w: 17, h: 52, rx: 8.5, badgeX: 99.5, badgeY: 12 },
  { finger: 1, label: 'Thumb', x: 118, y: 54, w: 18, h: 36, rx: 9, rotate: 'rotate(26 127 72)', badgeX: 132, badgeY: 42 },
];

export function HandFingerGuide({
  activeFingers,
  hand = 'right',
  caption,
}: HandFingerGuideProps) {
  const byFinger = new Map<number, ActiveFingerHint>();
  for (const hint of activeFingers) {
    byFinger.set(hint.finger, hint);
  }

  const isLeft = hand === 'left';
  const fingers = isLeft ? LEFT_HAND_FINGERS : RIGHT_HAND_FINGERS;
  const resolvedCaption = caption ?? (isLeft ? 'Left Hand Finger Guide' : 'Right Hand Finger Guide');
  const legendText = isLeft ? '5 = Pinky · 1 = Thumb' : '1 = Thumb · 5 = Pinky';

  const ariaSummary = activeFingers
    .map((f) => `finger ${f.finger}${f.noteName ? ` on ${f.noteName}` : ''}`)
    .join(', ');

  return (
    <div className="hand-guide-box">
      <div className="hand-guide-header">
        <span className="field-label">{resolvedCaption}</span>
        <span className="muted" style={{ fontSize: '0.72rem' }}>
          {legendText}
        </span>
      </div>
      <svg
        viewBox="0 -6 154 118"
        className="hand-guide-svg"
        role="img"
        aria-label={`${isLeft ? 'Left' : 'Right'} hand finger guide: ${ariaSummary || 'rest hand gently on keys'}`}
      >
        {/* Palm */}
        <rect
          x={isLeft ? 22 : 36}
          y="58"
          width="96"
          height="46"
          rx="20"
          className="hand-palm"
        />

        {/* Fingers 1–5 */}
        {fingers.map((f) => {
          const hint = byFinger.get(f.finger);
          const cls = hint
            ? `hand-finger is-active is-${hint.role}`
            : 'hand-finger';
          return (
            <g key={f.finger}>
              <rect
                x={f.x}
                y={f.y}
                width={f.w}
                height={f.h}
                rx={f.rx}
                transform={f.rotate}
                className={cls}
              />
              <text
                x={f.x + f.w / 2}
                y={f.y + f.h * 0.56}
                textAnchor="middle"
                dominantBaseline="central"
                className={`hand-finger-num ${hint ? 'is-active' : ''}`}
              >
                {f.finger}
              </text>
              {hint?.noteName && (
                <text
                  x={f.badgeX}
                  y={f.badgeY}
                  textAnchor="middle"
                  className={`hand-note-tag is-${hint.role}`}
                >
                  {hint.noteName}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
