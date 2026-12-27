import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  BEGINNER_SONG_LOOPS,
  JAM_SPEEDS,
  deriveSafeScaleForLoop,
  evaluateBeginnerAttempt,
  type BeginnerSongLoop,
  type BeginnerSongLoopChord,
  type JamSpeedId,
  type SafeJamGuide,
} from '../music/beginnerCoach';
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
import { buildShareUrl } from '../music/shareLinks';
import { HandFingerGuide, type ActiveFingerHint } from './HandFingerGuide';
import { ShareLinkButton } from './ShareLinkButton';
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
  onSafeJamGuide?: (guide: SafeJamGuide | null) => void;
  customEasyLoop?: readonly BeginnerSongLoopChord[];
  onChangeCustomEasyLoop?: (chords: BeginnerSongLoopChord[]) => void;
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
  onSafeJamGuide,
  customEasyLoop = [],
  onChangeCustomEasyLoop,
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
  const [activeLoopId, setActiveLoopId] = useState(BEGINNER_SONG_LOOPS[0].id);
  const [loopJamActive, setLoopJamActive] = useState(false);
  const [safeJamRunning, setSafeJamRunning] = useState(false);
  const [jamSpeedId, setJamSpeedId] = useState<JamSpeedId>('medium');
  const [jamBeat, setJamBeat] = useState(0);
  const [handGuideSide, setHandGuideSide] = useState<'right' | 'left'>('right');
  const [loopStepIdx, setLoopStepIdx] = useState(0);
  const [loopDoneMsg, setLoopDoneMsg] = useState<string | null>(null);
  const loopAdvanceLockRef = useRef(false);
  const loopTimersRef = useRef<number[]>([]);
  const safeJamIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      for (const t of loopTimersRef.current) window.clearTimeout(t);
      loopTimersRef.current = [];
      if (safeJamIntervalRef.current !== null) {
        window.clearInterval(safeJamIntervalRef.current);
        safeJamIntervalRef.current = null;
      }
      onSafeJamGuide?.(null);
    };
  }, [onSafeJamGuide]);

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
  const allBeginnerLoops = useMemo<readonly BeginnerSongLoop[]>(() => {
    if (customEasyLoop.length === 0) return BEGINNER_SONG_LOOPS;
    const safe = deriveSafeScaleForLoop(customEasyLoop);
    const customDef: BeginnerSongLoop = {
      id: 'custom-user-loop',
      name: `★ My Custom Loop (${customEasyLoop.length}/4)`,
      vibe: 'Your personal saved chords — jam or play along!',
      homePc: safe.homePc,
      safeScalePcs: safe.safeScalePcs,
      chords: customEasyLoop,
    };
    return [...BEGINNER_SONG_LOOPS, customDef];
  }, [customEasyLoop]);
  const activeLoop =
    allBeginnerLoops.find((l) => l.id === activeLoopId) ?? allBeginnerLoops[0];
  const activeJamSpeed =
    JAM_SPEEDS.find((s) => s.id === jamSpeedId) ?? JAM_SPEEDS[1];

  // No-Wrong-Notes Beginner Jam backing loop synced to 4-beat visual pulse
  useEffect(() => {
    if (!simpleMode || !safeJamRunning) {
      if (safeJamIntervalRef.current !== null) {
        window.clearInterval(safeJamIntervalRef.current);
        safeJamIntervalRef.current = null;
      }
      setJamBeat(0);
      onSafeJamGuide?.(null);
      return;
    }

    let totalBeats = 0;
    const tickBeat = () => {
      const beatInBar = totalBeats % 4;
      const chordIdx = Math.floor(totalBeats / 4) % activeLoop.chords.length;
      setJamBeat(beatInBar);

      if (beatInBar === 0) {
        const ch = activeLoop.chords[chordIdx];
        setLoopStepIdx(chordIdx);
        const built = buildChordVoicing(ch.rootPc, ch.qualityId, { baseOctave: 3 });
        pianoEngine.playChord(
          built.notes.map((n) => n.midi),
          Math.max(900, activeJamSpeed.chordMs - 140),
          24,
        );
        onSafeJamGuide?.({
          rootPc: activeLoop.homePc,
          safePcs: new Set(activeLoop.safeScalePcs),
          loopName: activeLoop.name,
          chordLabel: ch.label,
        });
      }
      totalBeats += 1;
    };

    tickBeat();
    safeJamIntervalRef.current = window.setInterval(tickBeat, activeJamSpeed.beatMs);
    return () => {
      if (safeJamIntervalRef.current !== null) {
        window.clearInterval(safeJamIntervalRef.current);
        safeJamIntervalRef.current = null;
      }
      onSafeJamGuide?.(null);
    };
  }, [activeJamSpeed.beatMs, activeJamSpeed.chordMs, activeLoop, onSafeJamGuide, safeJamRunning, simpleMode]);

  const simpleAttempt = useMemo(
    () => evaluateBeginnerAttempt(midiList, activeNotes, 'chord-pcs'),
    [activeNotes, midiList],
  );

  // Step through the 4-chord beginner song jam automatically as each chord is matched
  useEffect(() => {
    if (!simpleMode || !loopJamActive || loopAdvanceLockRef.current || activeNotes.size === 0) {
      return;
    }
    if (!simpleAttempt.matched) return;
    loopAdvanceLockRef.current = true;
    const isLast = loopStepIdx >= activeLoop.chords.length - 1;
    if (isLast) {
      pianoEngine.playSuccessChime();
      setLoopDoneMsg(`Awesome! You played the full ${activeLoop.name} 4-chord loop!`);
      onAnnounce(`Completed ${activeLoop.name} 4-chord loop`);
      const t = window.setTimeout(() => {
        setLoopStepIdx(0);
        const first = activeLoop.chords[0];
        onSelectRoot(first.rootPc);
        onSelectQuality(first.qualityId);
        onSelectInversion(0);
        onSelectVoicingStyle('close');
        loopAdvanceLockRef.current = false;
      }, 1100);
      loopTimersRef.current.push(t);
    } else {
      const nextIdx = loopStepIdx + 1;
      const nextChord = activeLoop.chords[nextIdx];
      setLoopDoneMsg(`Nice! Next chord: ${nextChord.label}`);
      const t = window.setTimeout(() => {
        setLoopStepIdx(nextIdx);
        onSelectRoot(nextChord.rootPc);
        onSelectQuality(nextChord.qualityId);
        onSelectInversion(0);
        onSelectVoicingStyle('close');
        setLoopDoneMsg(null);
        loopAdvanceLockRef.current = false;
      }, 650);
      loopTimersRef.current.push(t);
    }
  }, [
    activeLoop,
    activeNotes.size,
    loopJamActive,
    loopStepIdx,
    onAnnounce,
    onSelectInversion,
    onSelectQuality,
    onSelectRoot,
    onSelectVoicingStyle,
    simpleAttempt.matched,
    simpleMode,
  ]);

  const loadLoopChord = (loopId: string, idx: number) => {
    const loop = allBeginnerLoops.find((l) => l.id === loopId) ?? allBeginnerLoops[0];
    const ch = loop.chords[idx] ?? loop.chords[0];
    setActiveLoopId(loop.id);
    setLoopStepIdx(idx);
    setLoopDoneMsg(null);
    loopAdvanceLockRef.current = false;
    onSelectRoot(ch.rootPc);
    onSelectQuality(ch.qualityId);
    onSelectInversion(0);
    onSelectVoicingStyle('close');
  };

  const previewLoop = () => {
    for (const t of loopTimersRef.current) window.clearTimeout(t);
    loopTimersRef.current = [];
    activeLoop.chords.forEach((ch, idx) => {
      const t = window.setTimeout(() => {
        setLoopStepIdx(idx);
        onSelectRoot(ch.rootPc);
        onSelectQuality(ch.qualityId);
        onSelectInversion(0);
        onSelectVoicingStyle('close');
        const built = buildChordVoicing(ch.rootPc, ch.qualityId, { baseOctave: 4 });
        onPlayChord(built.notes.map((n) => n.midi));
      }, idx * 950);
      loopTimersRef.current.push(t);
    });
  };

  if (simpleMode) {
    const isCurrentBlack = !WHITE_ROOTS.some((r) => r.pc === rootPc);
    const displayedRoots = showBlackRoots || isCurrentBlack ? CHROMATIC_ROOTS : WHITE_ROOTS;
    const activeMood = EASY_MOODS.find((m) => m.id === qualityId);
    const rootNoteName = voicing.notes[0]?.name ?? 'C';
    const otherNoteNames = voicing.notes.slice(1).map((n) => n.name).join(' and ');
    const chosenFingering =
      handGuideSide === 'left' ? voicing.lhFingering : voicing.rhFingering;
    const fingerHints: ActiveFingerHint[] = voicing.notes.map((n, i) => ({
      finger:
        chosenFingering[i] ??
        (handGuideSide === 'left'
          ? i === 0
            ? 5
            : i === 1
              ? 3
              : 1
          : i === 0
            ? 1
            : i === 1
              ? 3
              : 5),
      role: i === 0 ? 'root' : 'chord',
      noteName: n.name,
    }));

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
                      setLoopJamActive(false);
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
                      setLoopJamActive(false);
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

            <div className="easy-chord-guide-row">
              <div className="why-box" style={{ flex: '1 1 180px' }}>
                <span className="field-label">How to Play It Below</span>
                <p style={{ fontSize: '0.86rem' }}>
                  Start on the glowing <strong>pink {rootNoteName}</strong> key with finger{' '}
                  {fingerHints[0]?.finger ?? 1}, then press the glowing{' '}
                  <strong>blue {otherNoteNames}</strong> keys together.
                </p>
                <div className="note-pills" style={{ marginBlockStart: '0.45rem' }}>
                  {simpleAttempt.noteStates.map((ns, idx) => (
                    <span
                      key={`${ns.midi}-${idx}`}
                      className={`note-pill ${ns.hit ? 'is-hit' : idx === 0 ? 'is-root' : 'is-chord'}`}
                    >
                      {ns.hit ? '✓ ' : ''}
                      {voicing.notes[idx]?.name ?? ns.name}
                    </span>
                  ))}
                </div>
              </div>
              <div className="hand-guide-wrap">
                <div className="sub-switcher hand-side-toggle" role="group" aria-label="Hand diagram side">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={handGuideSide === 'right'}
                    onClick={() => setHandGuideSide('right')}
                  >
                    Right
                  </button>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={handGuideSide === 'left'}
                    onClick={() => setHandGuideSide('left')}
                  >
                    Left
                  </button>
                </div>
                <HandFingerGuide
                  activeFingers={fingerHints}
                  hand={handGuideSide}
                  caption={handGuideSide === 'left' ? 'Left Hand' : 'Right Hand'}
                />
              </div>
            </div>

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
              {onChangeCustomEasyLoop && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const entry: BeginnerSongLoopChord = {
                      rootPc,
                      qualityId,
                      label: voicing.fullName,
                      mood: activeMood ? activeMood.title.split(' ')[0] : 'Custom',
                    };
                    const next =
                      customEasyLoop.length < 4
                        ? [...customEasyLoop, entry]
                        : [...customEasyLoop.slice(0, 3), entry];
                    onChangeCustomEasyLoop(next);
                    setActiveLoopId('custom-user-loop');
                    setLoopStepIdx(next.length - 1);
                    onAnnounce(`Added ${voicing.fullName} to My Custom Loop`);
                  }}
                >
                  ★ Save to My Loop ({customEasyLoop.length}/4)
                </button>
              )}
            </div>

            {(practiceMatch || loopJamActive) && (
              <div
                className={`feedback-banner ${
                  simpleAttempt.matched || loopDoneMsg ? 'is-success' : 'is-info'
                }`}
              >
                <span aria-hidden="true">
                  {simpleAttempt.matched || loopDoneMsg ? '✓' : simpleAttempt.nudge ? '💡' : '♪'}
                </span>
                <span>
                  {loopDoneMsg
                    ? loopDoneMsg
                    : simpleAttempt.matched
                      ? `Nice! You played ${voicing.fullName}!`
                      : simpleAttempt.nudge
                        ? simpleAttempt.nudge
                        : `Press ${voicing.notes.map((n) => n.name).join(', ')} on the glowing keys below.`}
                </span>
              </div>
            )}
          </aside>
        </div>

        {/* 3. Instant 4-Chord Song Mini-Jam */}
        <section className="instant-jam-card" aria-label="Play a 4-chord song loop">
          <div className="controls-row" style={{ justifyContent: 'space-between' }}>
            <div>
              <span className="field-label">3. Play a Real 4-Chord Song Loop</span>
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                {activeLoop.vibe} — tap <strong>Play Along</strong> and match each chord in order!
              </p>
            </div>
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => {
                  setSafeJamRunning(false);
                  previewLoop();
                }}
              >
                ▶ Hear Loop
              </button>
              <button
                type="button"
                className={`btn btn-sm ${loopJamActive ? 'btn-primary' : 'btn-toggle'}`}
                aria-pressed={loopJamActive}
                onClick={() => {
                  const next = !loopJamActive;
                  setSafeJamRunning(false);
                  setLoopJamActive(next);
                  if (next) {
                    loadLoopChord(activeLoop.id, 0);
                  }
                }}
              >
                {loopJamActive ? '● Playing Along' : 'Play Along'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${safeJamRunning ? 'btn-danger' : 'btn-primary'}`}
                aria-pressed={safeJamRunning}
                onClick={() => {
                  const next = !safeJamRunning;
                  setLoopJamActive(false);
                  setSafeJamRunning(next);
                  if (next) {
                    onAnnounce(`Started No-Wrong-Notes Jam over ${activeLoop.name}`);
                  } else {
                    pianoEngine.releaseAll();
                    onAnnounce('Stopped Jam Over Loop');
                  }
                }}
              >
                {safeJamRunning ? '■ Stop Jam' : '✨ Jam Over Loop'}
              </button>
              <div className="sub-switcher jam-speed-pills" role="group" aria-label="Jam speed">
                {JAM_SPEEDS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    className="chip"
                    aria-pressed={jamSpeedId === sp.id}
                    onClick={() => setJamSpeedId(sp.id)}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {safeJamRunning && (
            <div
              className="feedback-banner is-success"
              role="status"
              style={{ justifyContent: 'space-between' }}
            >
              <span>
                <span aria-hidden="true">✨ </span>
                <strong>No-Wrong-Notes Jam!</strong> Tap ANY glowing key below to improvise over{' '}
                <strong>{activeLoop.name}</strong>!
              </span>
              <span className="beat-pulse-dots" aria-label={`Beat ${jamBeat + 1} of 4`}>
                {[0, 1, 2, 3].map((b) => (
                  <span
                    key={b}
                    className={`beat-pulse-dot ${jamBeat === b ? 'is-active' : ''} ${b === 0 ? 'is-downbeat' : ''}`}
                  >
                    {b + 1}
                  </span>
                ))}
              </span>
            </div>
          )}

          <div className="chip-group" role="group" aria-label="4-chord song style">
            {allBeginnerLoops.map((loop) => (
              <button
                key={loop.id}
                type="button"
                className="chip"
                aria-pressed={activeLoop.id === loop.id}
                onClick={() => loadLoopChord(loop.id, 0)}
              >
                {loop.name}
              </button>
            ))}
            {activeLoop.id === 'custom-user-loop' && onChangeCustomEasyLoop && (
              <>
                <ShareLinkButton
                  label="Share My Loop"
                  getShareUrl={() =>
                    buildShareUrl({
                      v: 1,
                      kind: 'easy-loop',
                      chords: [...customEasyLoop],
                    })
                  }
                  onCopied={() => onAnnounce('Copied share link for My Custom Loop')}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    setSafeJamRunning(false);
                    setLoopJamActive(false);
                    onChangeCustomEasyLoop([]);
                    setActiveLoopId(BEGINNER_SONG_LOOPS[0].id);
                    setLoopStepIdx(0);
                  }}
                >
                  Clear Custom
                </button>
              </>
            )}
          </div>

          <div className="instant-jam-steps">
            {activeLoop.chords.map((ch, idx) => (
              <button
                key={`${activeLoop.id}-${idx}`}
                type="button"
                className={`instant-jam-step ${loopStepIdx === idx ? 'is-active' : ''}`}
                aria-pressed={loopStepIdx === idx}
                onClick={() => {
                  loadLoopChord(activeLoop.id, idx);
                  const built = buildChordVoicing(ch.rootPc, ch.qualityId, { baseOctave: 4 });
                  onPlayChord(built.notes.map((n) => n.midi));
                }}
              >
                <span className="step-roman">
                  {idx + 1}. {ch.mood}
                </span>
                <strong>{ch.label}</strong>
              </button>
            ))}
          </div>
        </section>

        <div className="controls-row" style={{ justifyContent: 'space-between' }}>
          <div className="controls-row">
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => window.print()}
            >
              🖨 Print Easy Cheat Sheet
            </button>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Keep a 1-page desk reference right behind your keyboard
            </span>
          </div>
          {onSwitchToFullStudio && (
            <button type="button" className="btn btn-sm" onClick={onSwitchToFullStudio}>
              Switch to Full Studio →
            </button>
          )}
        </div>

        {/* 1-Page Ink-Friendly Printable Beginner Desk Poster (only shown when printing) */}
        <section className="print-only-cheatsheet" aria-hidden="true">
          <h2>Cadence — Beginner Piano &amp; Chord Cheat Sheet</h2>
          <p>
            <strong>Home Anchor (Middle C):</strong> Find the group of 2 black keys in the middle of
            your keyboard — the white key right to its left is <strong>Middle C</strong>.
          </p>
          <div className="print-cheat-grid">
            {[
              { title: 'Happy & Bright (C Major)', notes: 'C – E – G', fingers: 'RH: 1 – 3 – 5', pcs: [0, 4, 7] },
              { title: 'Sad & Emotional (A Minor)', notes: 'A – C – E', fingers: 'RH: 1 – 3 – 5', pcs: [9, 0, 4] },
              { title: 'Dreamy & Chill (F Maj7)', notes: 'F – A – C – E', fingers: 'RH: 1 – 2 – 3 – 5', pcs: [5, 9, 0, 4] },
              { title: 'Heroic & Hopeful (C Sus4)', notes: 'C – F – G', fingers: 'RH: 1 – 4 – 5', pcs: [0, 5, 7] },
            ].map((item) => {
              const whitePcs = [0, 2, 4, 5, 7, 9, 11];
              const blackSlots = [
                { pc: 1, x: 15 },
                { pc: 3, x: 37 },
                { pc: 6, x: 81 },
                { pc: 8, x: 103 },
                { pc: 10, x: 125 },
              ];
              return (
                <div key={item.title} className="print-cheat-card">
                  <strong>{item.title}</strong>
                  <div>
                    Keys: {item.notes} · {item.fingers}
                  </div>
                  <svg viewBox="0 0 156 54" width="156" height="54">
                    {whitePcs.map((pc, i) => (
                      <rect
                        key={pc}
                        x={1 + i * 22}
                        y={1}
                        width={21}
                        height={50}
                        rx={3}
                        fill={item.pcs.includes(pc) ? '#ffd2f4' : '#ffffff'}
                        stroke="#333333"
                        strokeWidth={1.2}
                      />
                    ))}
                    {blackSlots.map((b) => (
                      <rect
                        key={b.pc}
                        x={b.x}
                        y={1}
                        width={13}
                        height={31}
                        rx={2}
                        fill={item.pcs.includes(b.pc) ? '#b81d8a' : '#222222'}
                      />
                    ))}
                  </svg>
                </div>
              );
            })}
          </div>
          <h3>3 Instant 4-Chord Song Loops</h3>
          <ul>
            {BEGINNER_SONG_LOOPS.map((l) => (
              <li key={l.id}>
                <strong>{l.name}:</strong> {l.chords.map((c) => c.label).join(' → ')} ({l.vibe})
              </li>
            ))}
          </ul>
        </section>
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
