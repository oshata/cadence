import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import { CIRCLE_OF_FIFTHS, getCircleNeighborhood } from '../music/circleOfFifths';
import type { BuiltScale } from '../music/scales';
import { buildChordVoicing, type ChordQualityId } from '../music/theory';

interface CircleOfFifthsProps {
  onHighlightScale: (scale: BuiltScale | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onOpenInChords: (rootPc: number, qualityId: ChordQualityId) => void;
  onOpenInProgressions: (keyRootPc: number) => void;
  onAnnounce: (msg: string) => void;
}

const CX = 210;
const CY = 210;
const OUTER_R = 192;
const MID_R = 128;
const INNER_R = 72;

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function wedgePath(innerR: number, outerR: number, startAngle: number, endAngle: number): string {
  const p1 = polarPoint(CX, CY, outerR, startAngle);
  const p2 = polarPoint(CX, CY, outerR, endAngle);
  const p3 = polarPoint(CX, CY, innerR, endAngle);
  const p4 = polarPoint(CX, CY, innerR, startAngle);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function CircleOfFifths({
  onHighlightScale,
  onPlaybackNotesChange,
  onOpenInChords,
  onOpenInProgressions,
  onAnnounce,
}: CircleOfFifthsProps) {
  const [position, setPosition] = useState(0);
  const [mode, setMode] = useState<'major' | 'minor'>('major');

  const neighborhood = useMemo(
    () => getCircleNeighborhood(position, mode),
    [position, mode],
  );

  useEffect(() => {
    onHighlightScale(neighborhood.scale);
  }, [neighborhood.scale, onHighlightScale]);

  const handleSelectWedge = (pos: number, nextMode: 'major' | 'minor') => {
    setPosition(pos);
    setMode(nextMode);
    const info = CIRCLE_OF_FIFTHS[pos];
    const keyName = nextMode === 'major' ? `${info.majorName} Major` : `${info.minorName} Natural Minor`;
    onAnnounce(`Selected ${keyName}, ${info.signatureLabel}`);
  };

  const handleKeyDown = (e: KeyboardEvent<SVGGElement>, pos: number, nextMode: 'major' | 'minor') => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelectWedge(pos, nextMode);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleSelectWedge((pos + 1) % 12, nextMode);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleSelectWedge((pos + 11) % 12, nextMode);
    }
  };

  const activeKeyName =
    mode === 'major'
      ? `${neighborhood.selected.majorName} Major`
      : `${neighborhood.selected.minorName.replace('m', '')} Minor`;
  const activeRootPc =
    mode === 'major' ? neighborhood.selected.majorPc : neighborhood.selected.minorPc;

  const playTonic = () => {
    const v = buildChordVoicing(activeRootPc, mode === 'major' ? 'major' : 'minor', {
      baseOctave: 4,
    });
    pianoEngine.playChord(v.notes.map((n) => n.midi), 1100, 24, onPlaybackNotesChange);
  };

  const playScale = () => {
    pianoEngine.playScale(
      neighborhood.scale.notes.map((n) => n.midi),
      false,
      215,
      onPlaybackNotesChange,
    );
  };

  return (
    <div className="explorer-grid circle-layout">
      <div className="circle-wheel-wrap">
        <svg
          viewBox="0 0 420 420"
          className="circle-svg"
          role="group"
          aria-label="Interactive Circle of Fifths wheel"
        >
          {/* Outer Major Keys Ring */}
          {CIRCLE_OF_FIFTHS.map((info) => {
            const startAngle = info.position * 30 - 15;
            const endAngle = info.position * 30 + 15;
            const labelPt = polarPoint(CX, CY, (OUTER_R + MID_R) / 2, info.position * 30);
            const rolePt = polarPoint(CX, CY, OUTER_R - 14, info.position * 30);
            const role = neighborhood.tonicRoleMap.get(`maj-${info.position}`);
            const isSelected = info.position === position && mode === 'major';
            const isNeighbor = Boolean(role) && !isSelected;
            return (
              <g
                key={`maj-${info.position}`}
                className={`circle-wedge ${isSelected ? 'is-selected' : isNeighbor ? 'is-neighbor' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`${info.majorName} Major, ${info.signatureLabel}${role ? `, role ${role}` : ''}`}
                onClick={() => handleSelectWedge(info.position, 'major')}
                onKeyDown={(e) => handleKeyDown(e, info.position, 'major')}
              >
                <path d={wedgePath(MID_R, OUTER_R, startAngle, endAngle)} className="wedge-path" />
                <text x={labelPt.x} y={labelPt.y + 5} textAnchor="middle" className="wedge-label-major">
                  {info.majorName}
                </text>
                {role && (
                  <text x={rolePt.x} y={rolePt.y + 3} textAnchor="middle" className="wedge-role">
                    {role}
                  </text>
                )}
              </g>
            );
          })}

          {/* Inner Minor Keys Ring */}
          {CIRCLE_OF_FIFTHS.map((info) => {
            const startAngle = info.position * 30 - 15;
            const endAngle = info.position * 30 + 15;
            const labelPt = polarPoint(CX, CY, (MID_R + INNER_R) / 2, info.position * 30);
            const role = neighborhood.tonicRoleMap.get(`min-${info.position}`);
            const isSelected = info.position === position && mode === 'minor';
            const isNeighbor = Boolean(role) && !isSelected;
            return (
              <g
                key={`min-${info.position}`}
                className={`circle-wedge is-minor-ring ${isSelected ? 'is-selected' : isNeighbor ? 'is-neighbor' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`${info.minorName}, relative minor of ${info.majorName} Major${role ? `, role ${role}` : ''}`}
                onClick={() => handleSelectWedge(info.position, 'minor')}
                onKeyDown={(e) => handleKeyDown(e, info.position, 'minor')}
              >
                <path d={wedgePath(INNER_R, MID_R, startAngle, endAngle)} className="wedge-path" />
                <text x={labelPt.x} y={labelPt.y + 4} textAnchor="middle" className="wedge-label-minor">
                  {info.minorName}
                </text>
              </g>
            );
          })}

          {/* Center Emblem */}
          <circle cx={CX} cy={CY} r={INNER_R - 4} className="circle-center-bg" />
          <text x={CX} y={CY - 10} textAnchor="middle" className="circle-center-key">
            {mode === 'major' ? neighborhood.selected.majorName : neighborhood.selected.minorName}
          </text>
          <text x={CX} y={CY + 12} textAnchor="middle" className="circle-center-sig">
            {neighborhood.selected.accidentals === 0
              ? '0 ♯/♭'
              : neighborhood.selected.accidentals > 0
                ? `${neighborhood.selected.accidentals} ♯`
                : `${Math.abs(neighborhood.selected.accidentals)} ♭`}
          </text>
          <text x={CX} y={CY + 28} textAnchor="middle" className="circle-center-sub">
            {mode === 'major' ? 'Major' : 'Minor'}
          </text>
        </svg>

        <p className="muted circle-caption">
          Click any outer (Major) or inner (Minor) wedge. Highlighted neighbors share the closest
          diatonic chords (I, IV, V, ii, iii, vi).
        </p>
      </div>

      {/* Inspector Card */}
      <aside className="info-card" aria-label="Selected key details">
        <div className="info-card-header">
          <div>
            <h2 className="chord-title-lg" style={{ fontSize: '1.65rem' }}>
              {activeKeyName}
            </h2>
            <p className="muted">
              Relative {mode === 'major' ? 'minor' : 'major'}:{' '}
              <strong>
                {mode === 'major'
                  ? neighborhood.selected.minorName
                  : `${neighborhood.selected.majorName} Major`}
              </strong>
            </p>
          </div>
          <span className="chord-formula">{neighborhood.selected.signatureLabel}</span>
        </div>

        <dl className="info-meta-grid">
          <div className="meta-box">
            <dt>Key Signature</dt>
            <dd>
              {neighborhood.selected.accidentalNotes.length > 0
                ? neighborhood.selected.accidentalNotes.join(' · ')
                : 'All natural notes'}
            </dd>
          </div>
          <div className="meta-box">
            <dt>Neighbors (IV / V)</dt>
            <dd>
              {neighborhood.counterClockwise.majorName} · {neighborhood.clockwise.majorName}
            </dd>
          </div>
          <div className="meta-box" style={{ gridColumn: '1 / -1' }}>
            <dt>Scale Notes</dt>
            <dd>{neighborhood.scale.notes.slice(0, -1).map((n) => n.name).join(' – ')}</dd>
          </div>
        </dl>

        <div className="field-block">
          <span className="field-label">Diatonic Chords (click to preview)</span>
          <div className="diatonic-grid">
            {neighborhood.scale.diatonicChords.map((dc) => (
              <button
                key={dc.degree}
                type="button"
                className="diatonic-card"
                onClick={() => {
                  const v = buildChordVoicing(dc.rootPc, dc.qualityId, { baseOctave: 4 });
                  pianoEngine.playChord(v.notes.map((n) => n.midi), 950, 20, onPlaybackNotesChange);
                  onAnnounce(`Played ${dc.symbol} (${dc.roman})`);
                }}
              >
                <span className="step-roman">{dc.roman}</span>
                <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem' }}>
                  {dc.symbol}
                </strong>
                <span className="muted" style={{ fontSize: '0.7rem' }}>
                  {dc.seventhSymbol}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="controls-row">
          <button type="button" className="btn btn-primary" onClick={playTonic}>
            ▶ Play Tonic
          </button>
          <button type="button" className="btn btn-secondary" onClick={playScale}>
            Play Scale
          </button>
        </div>

        <div className="controls-row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenInChords(activeRootPc, mode === 'major' ? 'major' : 'minor')}
          >
            Open in Chords
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenInProgressions(activeRootPc)}
          >
            Open in Progressions
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => window.print()}
          >
            Print Map
          </button>
        </div>
      </aside>
    </div>
  );
}
