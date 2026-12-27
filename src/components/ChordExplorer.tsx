import { useEffect, useState } from 'react';
import {
  CHROMATIC_ROOTS,
  CHORD_QUALITIES,
  type ChordCategory,
  type ChordQualityId,
  type ChordVoicing,
  normalizePc,
} from '../music/theory';

interface ChordExplorerProps {
  rootPc: number;
  qualityId: ChordQualityId;
  inversion: number;
  voicing: ChordVoicing;
  activeNotes: ReadonlySet<number>;
  isInDeck: boolean;
  onAddToDeck: (rootPc: number, qualityId: ChordQualityId) => void;
  onSelectRoot: (pc: number) => void;
  onSelectQuality: (q: ChordQualityId) => void;
  onSelectInversion: (inv: number) => void;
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
  voicing,
  activeNotes,
  isInDeck,
  onAddToDeck,
  onSelectRoot,
  onSelectQuality,
  onSelectInversion,
  onPlayChord,
  onArpeggiate,
  onAnnounce,
}: ChordExplorerProps) {
  const [practiceMatch, setPracticeMatch] = useState(false);

  const maxInversions = voicing.notes.length;
  const targetPcs = new Set(voicing.notes.map((n) => n.pitchClass));
  const activePcs = new Set(Array.from(activeNotes).map((m) => normalizePc(m)));
  const isMatched =
    practiceMatch &&
    activePcs.size === targetPcs.size &&
    Array.from(targetPcs).every((pc) => activePcs.has(pc));

  useEffect(() => {
    if (isMatched) {
      onAnnounce(`Matched ${voicing.fullName}`);
    }
  }, [isMatched, onAnnounce, voicing.fullName]);

  const midiList = voicing.notes.map((n) => n.midi);

  return (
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

        {/* Inversion Selector */}
        <div className="field-block">
          <span className="field-label">3. Inversion</span>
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
      </div>

      {/* Selected Chord Theory Card */}
      <aside className="info-card" aria-label="Selected chord details">
        <div className="info-card-header">
          <div>
            <h2 className="chord-title-lg">{voicing.slashSymbol}</h2>
            <p className="muted">
              {voicing.fullName} · {voicing.inversionName}
            </p>
          </div>
          <span className="chord-formula">{voicing.quality.formula}</span>
        </div>

        <p>{voicing.quality.mood}</p>

        <dl className="info-meta-grid">
          <div className="meta-box">
            <dt>Notes (low → high)</dt>
            <dd>{voicing.notes.map((n) => n.name).join(' – ')}</dd>
          </div>
          <div className="meta-box">
            <dt>Voicing</dt>
            <dd>{voicing.notes.map((n) => n.label).join(' · ')}</dd>
          </div>
          <div className="meta-box">
            <dt>Right Hand</dt>
            <dd>{voicing.rhFingering.join(' – ')}</dd>
          </div>
          <div className="meta-box">
            <dt>Left Hand</dt>
            <dd>{voicing.lhFingering.join(' – ')}</dd>
          </div>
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
  );
}
