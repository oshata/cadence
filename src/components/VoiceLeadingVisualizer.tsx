import { useMemo } from 'react';
import { computeVoiceLeadingArcs } from '../music/voiceLeadingViz';

interface VoiceLeadingVisualizerProps {
  fromLabel: string;
  toLabel: string;
  fromMidis: readonly number[];
  toMidis: readonly number[];
}

export function VoiceLeadingVisualizer({
  fromLabel,
  toLabel,
  fromMidis,
  toMidis,
}: VoiceLeadingVisualizerProps) {
  const analysis = useMemo(
    () => computeVoiceLeadingArcs(fromMidis, toMidis),
    [fromMidis, toMidis],
  );

  if (analysis.arcs.length === 0) return null;

  const allMidis = [...fromMidis, ...toMidis];
  const minM = Math.min(...allMidis);
  const maxM = Math.max(...allMidis);
  const span = Math.max(12, maxM - minM);

  const viewW = 540;
  const viewH = 128;
  const leftX = 96;
  const rightX = 444;
  const yForMidi = (m: number) => {
    const norm = (m - minM) / span;
    return viewH - 22 - norm * (viewH - 46);
  };

  return (
    <section className="vl-card" aria-label={`Voice leading from ${fromLabel} to ${toLabel}`}>
      <div className="controls-row" style={{ justifyContent: 'space-between' }}>
        <span className="field-label">
          Voice-Leading Arcs: {fromLabel} → {toLabel}
        </span>
        <span className="muted" style={{ fontSize: '0.76rem', fontWeight: 600 }}>
          {analysis.summary}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="vl-svg"
        role="img"
        aria-label={`Voice leading from ${fromLabel} to ${toLabel}: ${analysis.summary}`}
      >
        <title>
          Voice Leading: {fromLabel} to {toLabel} ({analysis.summary})
        </title>

        {/* Chord column titles */}
        <text x={leftX} y="15" textAnchor="middle" className="vl-col-title">
          {fromLabel}
        </text>
        <text x={rightX} y="15" textAnchor="middle" className="vl-col-title">
          {toLabel}
        </text>

        {/* Connecting Bezier arcs */}
        {analysis.arcs.map((arc, idx) => {
          const y1 = yForMidi(arc.fromMidi);
          const y2 = yForMidi(arc.toMidi);
          const midX = (leftX + rightX) / 2;
          const midY = (y1 + y2) / 2 - (arc.kind === 'common' ? 0 : 8);
          const d = `M ${leftX + 16} ${y1} C ${leftX + 110} ${y1}, ${rightX - 110} ${y2}, ${rightX - 16} ${y2}`;
          const deltaLabel =
            arc.semitones === 0
              ? '0'
              : arc.semitones > 0
                ? `+${arc.semitones}`
                : `${arc.semitones}`;

          return (
            <g key={`arc-${idx}-${arc.fromMidi}-${arc.toMidi}`}>
              <path d={d} fill="none" className={`vl-arc is-${arc.kind}`} />
              <circle cx={leftX + 12} cy={y1} r="4.5" className={`vl-dot is-${arc.kind}`} />
              <circle cx={rightX - 12} cy={y2} r="4.5" className={`vl-dot is-${arc.kind}`} />
              <text x={leftX - 8} y={y1 + 3.5} textAnchor="end" className="vl-note-text">
                {arc.fromLabel}
              </text>
              <text x={rightX + 8} y={y2 + 3.5} textAnchor="start" className="vl-note-text">
                {arc.toLabel}
              </text>
              <text
                x={midX + (idx % 2 === 0 ? -12 : 12)}
                y={midY - 3}
                textAnchor="middle"
                className={`vl-delta-label is-${arc.kind}`}
              >
                {deltaLabel}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="heatmap-legend" aria-hidden="true">
        <span className="legend-item">
          <span className="vl-swatch is-common" /> Common Tone (0 st)
        </span>
        <span className="legend-item">
          <span className="vl-swatch is-half-step" /> Half-Step Pull (±1 st)
        </span>
        <span className="legend-item">
          <span className="vl-swatch is-whole-step" /> Whole Step (±2 st)
        </span>
        <span className="legend-item">
          <span className="vl-swatch is-leap" /> Leap (3+ st)
        </span>
      </div>
    </section>
  );
}
