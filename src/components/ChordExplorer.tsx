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
  simpleMode?: boolean;
  onSwitchToFullStudio?: () => void;
  onAddToDeck: (rootPc: number, qualityId: ChordQualityId) => void;
  onSelectRoot: (pc: number) => void;
  onSelectQuality: (q: ChordQualityId) => void;
  onSelectInversion: (inv: number) => void;
  onSelectVoicingStyle: (style: VoicingStyleId) => void;
  onPlayChord: (midis: number[]) => void;
  onArpeggiate: (midis: number[]) => void;
  onAnnounce: (msg: string) => void;
}

const EASY_MOODS: readonly {
  id: ChordQualityId;
  title: string;
  tag: string;
  desc: string;
}[] = [
  {
    id: 'major',
    title: 'Happy & Bright',
    tag: 'Major',
    desc: 'Warm, sunny, uplifting — great for pop & ballads.',
  },
  {
    id: 'minor',
    title: 'Sad & Emotional',
    tag: 'Minor',
    desc: 'Thoughtful, cinematic, nostalgic — classic RPG themes.',
  },
  {
    id: 'maj7',
    title: 'Dreamy & Chill',
    tag: 'Maj7',
    desc: 'Floating, soft, sunset vaporwave mood.',
  },
  {
    id: 'sus4',
    title: 'Heroic & Hopeful',
    tag: 'Sus4',
    desc: 'Open, soaring sound full of anticipation.',
  },
];

const WHITE_KEY_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const WHITE_ROOTS = CHROMATIC_ROOTS.filter((r) => WHITE_KEY_PCS.has(r.pc));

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
  simpleMode = false,
  onSwitchToFullStudio,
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
  const [showBlackRoots, setShowBlackRoots] = useState(false);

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

  const easyNextChords = useMemo(() => {
    if (qualityId === 'minor') {
      return [
        {
          label: 'Bright Cousin',
          hint: 'Turns the mood sunny and hopeful',
          rootPc: (rootPc + 3) % 12,
          qualityId: 'major' as ChordQualityId,
        },
        {
          label: 'Cinematic Lift',
          hint: 'Classic movie & RPG emotional swell',
          rootPc: (rootPc + 8) % 12,
          qualityId: 'major' as ChordQualityId,
        },
        {
          label: 'Heroic Climb',
          hint: 'Adds forward energy toward a chorus',
          rootPc: (rootPc + 10) % 12,
          qualityId: 'major' as ChordQualityId,
        },
      ];
    }
    return [
      {
        label: 'Emotional Cousin',
        hint: 'Shares 2 notes — instant nostalgic mood',
        rootPc: (rootPc + 9) % 12,
        qualityId: 'minor' as ChordQualityId,
      },
      {
        label: 'Big Uplifting Lift',
        hint: 'Feels like stepping into a chorus',
        rootPc: (rootPc + 5) % 12,
        qualityId: 'major' as ChordQualityId,
      },
      {
        label: 'Pull Back Home',
        hint: 'Creates gentle momentum back to your first chord',
        rootPc: (rootPc + 7) % 12,
        qualityId: 'major' as ChordQualityId,
      },
    ];
  }, [qualityId, rootPc]);

  if (simpleMode) {
    const isCurrentBlack = !WHITE_ROOTS.some((r) => r.pc === rootPc);
    const displayedRoots = showBlackRoots || isCurrentBlack ? CHROMATIC_ROOTS : WHITE_ROOTS;
    const activeMood = EASY_MOODS.find((m) => m.id === qualityId);
    const rootNoteName = voicing.notes[0]?.name ?? 'C';
    const otherNoteNames = voicing.notes.slice(1).map((n) => n.name).join(' and ');
    const fingerGuide = voicing.rhFingering.slice(0, voicing.notes.length).join(' – ');

    return (
      <div className="section-stack">
        <div className="explorer-grid">
          <div className="section-stack">
            <div className="field-block">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <span className="field-label">1. Pick a Starting Note</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-pressed={showBlackRoots || isCurrentBlack}
                  onClick={() => setShowBlackRoots((v) => !v)}
                >
                  {showBlackRoots || isCurrentBlack ? 'White Keys Only' : 'Show ♯/♭ Black Keys'}
                </button>
              </div>
              <div className="chip-group" role="group" aria-label="Starting note">
                {displayedRoots.map((r) => (
                  <button
                    key={r.pc}
                    type="button"
                    className="chip"
                    aria-pressed={rootPc === r.pc}
                    onClick={() => {
                      onSelectRoot(r.pc);
                      onSelectInversion(0);
                      onSelectVoicingStyle('close');
                    }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-block">
              <span className="field-label">2. Pick a Mood</span>
              <div className="easy-mood-grid" role="group" aria-label="Chord mood">
                {EASY_MOODS.map((mood) => (
                  <button
                    key={mood.id}
                    type="button"
                    className="easy-mood-card"
                    aria-pressed={qualityId === mood.id}
                    onClick={() => {
                      onSelectQuality(mood.id);
                      onSelectInversion(0);
                      onSelectVoicingStyle('close');
                    }}
                  >
                    <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                      <strong>{mood.title}</strong>
                      <span className="note-pill is-chord">{mood.tag}</span>
                    </div>
                    <span className="muted" style={{ fontSize: '0.78rem' }}>
                      {mood.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <aside className="info-card" aria-label="How to play this chord">
            <div className="info-card-header">
              <div>
                <h2 className="chord-title-lg">{voicing.fullName}</h2>
                <p className="muted">
                  {activeMood ? activeMood.title : voicing.quality.mood}
                </p>
              </div>
              <span className="chord-formula">{voicing.symbol}</span>
            </div>

            <div className="why-box">
              <span className="field-label">How to Play It Below</span>
              <p style={{ fontSize: '0.88rem' }}>
                Start on the glowing <strong>pink {rootNoteName}</strong> key with your thumb
                (finger 1), then press the glowing <strong>blue {otherNoteNames}</strong> keys
                together.
              </p>
            </div>

            <dl className="info-meta-grid">
              <div className="meta-box">
                <dt>Keys to Press</dt>
                <dd>{voicing.notes.map((n) => n.name).join(' – ')}</dd>
              </div>
              <div className="meta-box">
                <dt>Suggested Fingers</dt>
                <dd>{fingerGuide || '1 – 3 – 5'}</dd>
              </div>
            </dl>

            <div className="controls-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onPlayChord(midiList)}
              >
                ▶ Hear Chord
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onArpeggiate(midiList)}
              >
                One Note at a Time
              </button>
              <button
                type="button"
                className="btn btn-toggle"
                aria-pressed={practiceMatch}
                onClick={() => setPracticeMatch((v) => !v)}
              >
                {practiceMatch ? 'Testing: On' : 'Test Myself'}
              </button>
            </div>

            {practiceMatch && (
              <div className={`feedback-banner ${isMatched ? 'is-success' : 'is-info'}`}>
                <span aria-hidden="true">{isMatched ? '✓' : '♪'}</span>
                <span>
                  {isMatched
                    ? `Nice! You played ${voicing.fullName}!`
                    : `Press ${voicing.notes.map((n) => n.name).join(', ')} on the glowing keys below.`}
                </span>
              </div>
            )}
          </aside>
        </div>

        <div className="field-block">
          <span className="field-label">Chords That Sound Great Next</span>
          <div className="subs-grid">
            {easyNextChords.map((next) => {
              const built = buildChordVoicing(next.rootPc, next.qualityId, { baseOctave: 4 });
              return (
                <div key={`${next.label}-${built.symbol}`} className="sub-card">
                  <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <span className="step-roman">{next.label}</span>
                      <div className="preset-name" style={{ fontSize: '1.08rem' }}>
                        {built.fullName}
                      </div>
                    </div>
                    <div className="controls-row">
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        aria-label={`Hear ${built.fullName}`}
                        onClick={() => onPlayChord(built.notes.map((n) => n.midi))}
                      >
                        ▶
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          onSelectRoot(next.rootPc);
                          onSelectQuality(next.qualityId);
                          onSelectInversion(0);
                          onSelectVoicingStyle('close');
                        }}
                      >
                        Try It
                      </button>
                    </div>
                  </div>
                  <p className="muted" style={{ fontSize: '0.8rem' }}>
                    {next.hint}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {onSwitchToFullStudio && (
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Want all 19 jazz chords, slash inversions, pro voicings, or voice-leading arcs?
            </span>
            <button type="button" className="btn btn-sm" onClick={onSwitchToFullStudio}>
              Switch to Full Studio →
            </button>
          </div>
        )}
      </div>
    );
  }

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
