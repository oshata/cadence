import { useEffect, useMemo, useState } from 'react';
import {
  CHROMATIC_ROOTS,
  CHORD_QUALITIES,
  buildChordVoicing,
  type ChordCategory,
  type ChordQualityId,
  normalizePc,
} from '../music/theory';
import {
  VOICING_STYLES,
  getChordSubstitutions,
  type StyledChordVoicing,
  type VoicingStyleId,
} from '../music/voicings';
import { VoiceLeadingVisualizer } from './VoiceLeadingVisualizer';

interface ChordExplorerProps {
  rootPc: number;
  qualityId: ChordQualityId;
  inversion: number;
  voicingStyle: VoicingStyleId;
  voicing: StyledChordVoicing;
  activeNotes: ReadonlySet<number>;
  isInDeck: boolean;
  onAddToDeck: (rootPc: number, qualityId: ChordQualityId) => void;
  onSelectRoot: (pc: number) => void;
  onSelectQuality: (q: ChordQualityId) => void;
  onSelectInversion: (inv: number) => void;
  onSelectVoicingStyle: (style: VoicingStyleId) => void;
  onPlayChord: (midis: number[]) => void;
  onArpeggiate: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

const CATEGORY_ORDER: { id: ChordCategory; title: string }[] = [
  { id: 'triads', title: 'Triads' },
  { id: 'sevenths', title: 'Sevenths' },
  { id: 'extended', title: 'Color & Extensions' },
];

export function ChordExplorer({
  rootPc,
  qualityId,
  inversion,
  voicingStyle,
  voicing,
  activeNotes,
  isInDeck,
  onAddToDeck,
  onSelectRoot,
  onSelectQuality,
  onSelectInversion,
  onSelectVoicingStyle,
  onPlayChord,
  onArpeggiate,
  onAnnounce,
}: ChordExplorerProps) {
  const [practiceMatch, setPracticeMatch] = useState(false);
  const [compareSubIdx, setCompareSubIdx] = useState<number | null>(null);

  const maxInversions = voicing.notes.length;
  const targetPcs = new Set(voicing.notes.map((n) => n.pitchClass));
  const activePcs = new Set(Array.from(activeNotes).map((m) => normalizePc(m)));
  const isMatched =
    practiceMatch &&
    activePcs.size === targetPcs.size &&
    Array.from(targetPcs).every((pc) => activePcs.has(pc));

  const substitutions = useMemo(
    () => getChordSubstitutions(rootPc, qualityId),
    [rootPc, qualityId],
  );

  useEffect(() => {
    if (isMatched) {
      onAnnounce(`Matched ${voicing.fullName}`);
    }
  }, [isMatched, onAnnounce, voicing.fullName]);

  const midiList = voicing.notes.map((n) => n.midi);

  return (
    <div className="section-stack">
      <div className="explorer-grid">
        <div className="section-stack">
          {/* Root Selector */}
          <div className="field-block">
            <span className="field-label">1. Root Note</span>
            <div className="chip-group" role="group" aria-label="Root note">
              {CHROMATIC_ROOTS.map((r) => (
                <button
                  key={r.pc}
                  type="button"
                  className="chip"
                  aria-pressed={rootPc === r.pc}
                  onClick={() => onSelectRoot(r.pc)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chord Quality Selector */}
          <div className="field-block">
            <span className="field-label">2. Chord Quality</span>
            {CATEGORY_ORDER.map((cat) => (
              <div key={cat.id} className="field-block">
                <span className="category-label">{cat.title}</span>
                <div className="chip-group" role="group" aria-label={`${cat.title} chord qualities`}>
                  {CHORD_QUALITIES.filter((q) => q.category === cat.id).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      className="chip chip-secondary"
                      aria-pressed={qualityId === q.id}
                      onClick={() => onSelectQuality(q.id)}
                    >
                      {q.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Voicing Coach Selector */}
          <div className="field-block">
            <span className="field-label">3. Pro Voicing Style</span>
            <div className="chip-group" role="group" aria-label="Voicing style">
              {VOICING_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="chip"
                  aria-pressed={voicingStyle === st.id}
                  onClick={() => onSelectVoicingStyle(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Inversion Selector (close voicing only) */}
          {voicingStyle === 'close' && (
            <div className="field-block">
              <span className="field-label">4. Inversion</span>
              <div className="chip-group" role="group" aria-label="Chord inversion">
                {Array.from({ length: maxInversions }, (_, idx) => {
                  const label =
                    idx === 0
                      ? 'Root'
                      : idx === 1
                        ? '1st Inv'
                        : idx === 2
                          ? '2nd Inv'
                          : `${idx}th Inv`;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className="chip"
                      aria-pressed={inversion === idx}
                      onClick={() => onSelectInversion(idx)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Selected Chord Theory Card */}
        <aside className="info-card" aria-label="Selected chord details">
          <div className="info-card-header">
            <div>
              <h2 className="chord-title-lg">{voicing.slashSymbol}</h2>
              <p className="muted">
                {voicing.fullName} ·{' '}
                {voicingStyle === 'close' ? voicing.inversionName : voicing.styleLabel}
              </p>
            </div>
            <span className="chord-formula">{voicing.quality.formula}</span>
          </div>

          <p>{voicing.quality.mood}</p>

          <div className="why-box">
            <span className="field-label">Voicing Coach: {voicing.styleLabel}</span>
            <p style={{ fontSize: '0.86rem' }}>{voicing.styleNote}</p>
          </div>

          <dl className="info-meta-grid">
            <div className="meta-box">
              <dt>Notes (low → high)</dt>
              <dd>{voicing.notes.map((n) => n.name).join(' – ')}</dd>
            </div>
            <div className="meta-box">
              <dt>Voicing</dt>
              <dd>{voicing.notes.map((n) => n.label).join(' · ')}</dd>
            </div>
            {voicingStyle === 'close' && (
              <>
                <div className="meta-box">
                  <dt>Right Hand</dt>
                  <dd>{voicing.rhFingering.join(' – ')}</dd>
                </div>
                <div className="meta-box">
                  <dt>Left Hand</dt>
                  <dd>{voicing.lhFingering.join(' – ')}</dd>
                </div>
              </>
            )}
          </dl>

          <div className="controls-row">
            <button type="button" className="btn btn-primary" onClick={() => onPlayChord(midiList)}>
              ▶ Play Chord
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onArpeggiate(midiList)}>
              Arpeggiate
            </button>
            <button
              type="button"
              className="btn btn-toggle"
              aria-pressed={practiceMatch}
              onClick={() => setPracticeMatch((v) => !v)}
            >
              Practice Match
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isInDeck}
              onClick={() => {
                onAddToDeck(rootPc, qualityId);
                onAnnounce(`Added ${voicing.fullName} to flashcards`);
              }}
            >
              {isInDeck ? '✓ In Flashcards' : '+ Add to Flashcards'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => window.print()}
            >
              Print Card
            </button>
          </div>

          {practiceMatch && (
            <div className={`feedback-banner ${isMatched ? 'is-success' : 'is-info'}`}>
              <span aria-hidden="true">{isMatched ? '✓' : '♪'}</span>
              <span>
                {isMatched
                  ? `Nice! You matched ${voicing.slashSymbol}.`
                  : `Play ${voicing.notes.map((n) => n.name).join(', ')} together on the keys below.`}
              </span>
            </div>
          )}
        </aside>
      </div>

      {/* Harmony Coach: Chord Substitutions */}
      <div className="field-block">
        <span className="field-label">Try These Substitutions (reharmonize {voicing.symbol})</span>
        <div className="subs-grid">
          {substitutions.map((sub, subIdx) => (
            <div key={`${sub.title}-${sub.symbol}`} className="sub-card">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="step-roman">
                    {sub.title} ({sub.relation})
                  </span>
                  <div className="preset-name" style={{ fontSize: '1.15rem', fontFamily: 'var(--font-serif)' }}>
                    {sub.symbol}
                  </div>
                </div>
                <div className="controls-row">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    aria-label={`Preview ${sub.symbol}`}
                    onClick={() => {
                      const v = buildChordVoicing(sub.rootPc, sub.qualityId, { baseOctave: 4 });
                      onPlayChord(v.notes.map((n) => n.midi));
                    }}
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-toggle"
                    aria-pressed={compareSubIdx === subIdx}
                    onClick={() =>
                      setCompareSubIdx((curr) => (curr === subIdx ? null : subIdx))
                    }
                  >
                    Arcs
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setCompareSubIdx(null);
                      onSelectRoot(sub.rootPc);
                      onSelectQuality(sub.qualityId);
                      onSelectInversion(0);
                    }}
                  >
                    Load
                  </button>
                </div>
              </div>
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                {sub.whyItWorks}
              </p>
            </div>
          ))}
        </div>

        {compareSubIdx !== null && substitutions[compareSubIdx] && (() => {
          const targetSub = substitutions[compareSubIdx];
          const fromMidis = voicing.notes.map((n) => n.midi);
          const avgFrom =
            fromMidis.reduce((s, m) => s + m, 0) / Math.max(1, fromMidis.length);
          const targetVoicing = buildChordVoicing(targetSub.rootPc, targetSub.qualityId, {
            baseOctave: 4,
          });
          // Voice-lead each substitution note into the nearest octave to the active chord
          const alignedToMidis = targetVoicing.notes.map((n) => {
            let best = n.midi;
            for (const shift of [-24, -12, 0, 12]) {
              const cand = n.midi + shift;
              if (Math.abs(cand - avgFrom) < Math.abs(best - avgFrom)) best = cand;
            }
            return best;
          });
          return (
            <VoiceLeadingVisualizer
              fromLabel={voicing.symbol}
              toLabel={`${targetSub.symbol} (${targetSub.relation})`}
              fromMidis={fromMidis}
              toMidis={alignedToMidis}
            />
          );
        })()}
      </div>
    </div>
  );
}
