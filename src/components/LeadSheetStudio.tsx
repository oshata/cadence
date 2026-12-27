import { useEffect, useMemo, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  COMPING_PATTERNS,
  generateCompingEvents,
  progressionToSongDef,
  type CompingPatternId,
} from '../music/comping';
import {
  LEAD_SHEET_TEMPLATES,
  parseLeadSheet,
} from '../music/leadSheet';
import {
  SONGWRITING_MOODS,
  generateProgressionByMood,
  type SongwritingMoodId,
} from '../music/progressionGenerator';
import type { ResolvedProgressionStep } from '../music/progressions';
import { buildShareUrl } from '../music/shareLinks';
import type { SongDef } from '../music/songs';
import { ShareLinkButton } from './ShareLinkButton';

export interface IncomingLeadSheet {
  text: string;
  bpm: number;
  beatsPerBar: number;
  seq: number;
}

interface LeadSheetStudioProps {
  bpm: number;
  incomingLeadSheet?: IncomingLeadSheet | null;
  onBpmChange: (bpm: number) => void;
  onHighlightStep: (step: ResolvedProgressionStep | null) => void;
  onPlaybackNotesChange: (midis: number[]) => void;
  onPracticeAsSong?: (song: SongDef) => void;
  onAnnounce: (msg: string) => void;
}

export function LeadSheetStudio({
  bpm,
  incomingLeadSheet,
  onBpmChange,
  onHighlightStep,
  onPlaybackNotesChange,
  onPracticeAsSong,
  onAnnounce,
}: LeadSheetStudioProps) {
  const [templateId, setTemplateId] = useState(LEAD_SHEET_TEMPLATES[0].id);
  const [chartText, setChartText] = useState(
    incomingLeadSheet ? incomingLeadSheet.text : LEAD_SHEET_TEMPLATES[0].text,
  );
  const [beatsPerBar, setBeatsPerBar] = useState(
    incomingLeadSheet ? incomingLeadSheet.beatsPerBar : LEAD_SHEET_TEMPLATES[0].beatsPerBar,
  );
  const lastIncomingSeqRef = useRef(incomingLeadSheet?.seq ?? 0);
  const [transpose, setTranspose] = useState(0);
  const [voiceLed, setVoiceLed] = useState(true);
  const [patternId, setPatternId] = useState<CompingPatternId>('crystal-rpg');
  const [inspireMood, setInspireMood] = useState<SongwritingMoodId>('vaporwave');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const timersRef = useRef<number[]>([]);
  const playingRef = useRef(false);
  playingRef.current = isPlaying;

  const parsed = useMemo(
    () => parseLeadSheet(chartText, transpose, voiceLed, beatsPerBar),
    [chartText, transpose, voiceLed, beatsPerBar],
  );

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const stop = () => {
    clearTimers();
    setIsPlaying(false);
    pianoEngine.releaseAll();
    onPlaybackNotesChange([]);
  };

  useEffect(() => {
    return () => {
      clearTimers();
      onPlaybackNotesChange([]);
    };
  }, [onPlaybackNotesChange]);

  useEffect(() => {
    if (!incomingLeadSheet || incomingLeadSheet.seq === lastIncomingSeqRef.current) return;
    lastIncomingSeqRef.current = incomingLeadSheet.seq;
    clearTimers();
    setIsPlaying(false);
    setTemplateId('imported-from-song');
    setChartText(incomingLeadSheet.text);
    setBeatsPerBar(incomingLeadSheet.beatsPerBar);
    setTranspose(0);
    setActiveStepIdx(0);
    onBpmChange(incomingLeadSheet.bpm);
  }, [incomingLeadSheet, onBpmChange]);

  useEffect(() => {
    const step = parsed.flatSteps[activeStepIdx] ?? parsed.flatSteps[0] ?? null;
    onHighlightStep(step);
  }, [activeStepIdx, onHighlightStep, parsed.flatSteps]);

  const scheduleStep = (idx: number) => {
    const steps = parsed.flatSteps;
    if (steps.length === 0) return;
    const step = steps[idx % steps.length];
    const nextStep = steps[(idx + 1) % steps.length];
    setActiveStepIdx(idx % steps.length);

    const beatMs = 60000 / bpm;
    const events = generateCompingEvents(
      step.bassMidi,
      step.rhMidis,
      nextStep.bassMidi,
      patternId,
      step.beats,
    );

    events.forEach((ev) => {
      const tOn = window.setTimeout(() => {
        if (!playingRef.current) return;
        for (const m of ev.midis) pianoEngine.noteOn(m, ev.velocity);
        onPlaybackNotesChange(ev.midis);
      }, ev.beatOffset * beatMs);
      const tOff = window.setTimeout(() => {
        for (const m of ev.midis) pianoEngine.noteOff(m);
      }, (ev.beatOffset + ev.durationBeats) * beatMs);
      timersRef.current.push(tOn, tOff);
    });

    const tNext = window.setTimeout(() => {
      if (!playingRef.current) return;
      scheduleStep((idx + 1) % steps.length);
    }, step.beats * beatMs);
    timersRef.current.push(tNext);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stop();
      onAnnounce('Stopped lead sheet playback');
      return;
    }
    if (parsed.flatSteps.length === 0) return;
    setIsPlaying(true);
    playingRef.current = true;
    scheduleStep(activeStepIdx);
    onAnnounce('Playing chord chart');
  };

  return (
    <div className="section-stack">
      <div className="explorer-grid">
        <div className="section-stack">
          <div className="field-block">
            <div className="controls-row" style={{ justifyContent: 'space-between' }}>
              <span className="field-label">1. Starter Chord Charts or ✨ Inspire Me</span>
              <div className="controls-row">
                <label className="control-field" htmlFor="ls-mood-select">
                  <span>Mood</span>
                  <select
                    id="ls-mood-select"
                    value={inspireMood}
                    onChange={(e) => setInspireMood(e.target.value as SongwritingMoodId)}
                  >
                    {SONGWRITING_MOODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    stop();
                    const gen = generateProgressionByMood(inspireMood, Math.floor(Math.random() * 12), 4);
                    setTemplateId(`gen-${gen.mood.id}`);
                    setChartText(gen.leadSheetText);
                    setBeatsPerBar(gen.beatsPerBar);
                    onBpmChange(gen.bpm);
                    setTranspose(0);
                    setActiveStepIdx(0);
                    onAnnounce(`Generated ${gen.name} chord chart`);
                  }}
                >
                  ✨ Generate Chart
                </button>
              </div>
            </div>
            <div className="chip-group" role="group" aria-label="Lead sheet templates">
              {LEAD_SHEET_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="chip chip-secondary"
                  aria-pressed={templateId === tpl.id}
                  onClick={() => {
                    stop();
                    setTemplateId(tpl.id);
                    setChartText(tpl.text);
                    setBeatsPerBar(tpl.beatsPerBar);
                    onBpmChange(tpl.bpm);
                    setPatternId(tpl.id === 'time-waltz' ? 'waltz' : tpl.id === 'rpg-crystal' ? 'crystal-rpg' : 'ballad');
                    setActiveStepIdx(0);
                  }}
                >
                  {tpl.title}
                </button>
              ))}
            </div>
          </div>

          <div className="field-block">
            <label className="field-label" htmlFor="lead-sheet-textarea">
              2. Paste or Edit Chord Chart (<code>| C | G/B | Am7 | Fmaj7 |</code>)
            </label>
            <textarea
              id="lead-sheet-textarea"
              className="lead-sheet-input"
              rows={6}
              value={chartText}
              onChange={(e) => {
                stop();
                setChartText(e.target.value);
                setActiveStepIdx(0);
              }}
            />
            {parsed.warnings.length > 0 && (
              <p className="muted" style={{ fontSize: '0.78rem' }}>
                {parsed.warnings.join(' · ')}
              </p>
            )}
          </div>
        </div>

        <aside className="info-card" aria-label="Lead sheet playback controls">
          <div>
            <h2 className="chord-title-lg" style={{ fontSize: '1.45rem' }}>
              Interactive Lead Sheet
            </h2>
            <p className="muted">
              {parsed.bars.length} bars · {parsed.flatSteps.length} chords · Transpose{' '}
              {transpose >= 0 ? `+${transpose}` : transpose} st
            </p>
          </div>

          <div className="controls-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={parsed.flatSteps.length === 0}
              onClick={togglePlay}
            >
              {isPlaying ? '■ Stop Chart' : '▶ Play Chart'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-toggle"
              aria-pressed={voiceLed}
              onClick={() => {
                stop();
                setVoiceLed((v) => !v);
              }}
            >
              Voice Lead {voiceLed ? 'On' : 'Off'}
            </button>
          </div>

          <div className="controls-row">
            <button
              type="button"
              className="btn btn-sm"
              disabled={transpose <= -6}
              onClick={() => setTranspose((t) => Math.max(-6, t - 1))}
            >
              −1 st
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setTranspose(0)}>
              Reset Key
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={transpose >= 6}
              onClick={() => setTranspose((t) => Math.min(6, t + 1))}
            >
              +1 st
            </button>
          </div>

          <label className="control-field" htmlFor="lead-pattern-select">
            <span>Pattern</span>
            <select
              id="lead-pattern-select"
              value={patternId}
              onChange={(e) => {
                stop();
                setPatternId(e.target.value as CompingPatternId);
              }}
            >
              {COMPING_PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.feel})
                </option>
              ))}
            </select>
          </label>

          <p className="muted" style={{ fontSize: '0.78rem' }}>
            {COMPING_PATTERNS.find((p) => p.id === patternId)?.description}
          </p>

          {onPracticeAsSong && (
            <div className="controls-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={parsed.flatSteps.length === 0}
                onClick={() => {
                  stop();
                  const activeTpl = LEAD_SHEET_TEMPLATES.find((t) => t.id === templateId);
                  const song = progressionToSongDef({
                    title: activeTpl?.title ?? 'Lead Sheet',
                    keyLabel: parsed.flatSteps[0]?.symbol ?? 'Custom',
                    bpm,
                    patternId,
                    steps: parsed.flatSteps.map((st) => ({
                      symbol: st.symbol,
                      bassMidi: st.bassMidi,
                      rhMidis: st.rhMidis,
                      beats: st.beats,
                    })),
                  });
                  onPracticeAsSong(song);
                  onAnnounce(`Opened ${song.title} in Songs Studio`);
                }}
              >
                Practice Pattern in Songs →
              </button>
              <ShareLinkButton
                label="Share Chart"
                disabled={parsed.flatSteps.length === 0}
                getShareUrl={() => {
                  const activeTpl = LEAD_SHEET_TEMPLATES.find((t) => t.id === templateId);
                  return buildShareUrl({
                    v: 1,
                    kind: 'leadsheet',
                    title: activeTpl?.title ?? 'Shared Lead Sheet',
                    text: chartText,
                    bpm,
                    beatsPerBar,
                  });
                }}
                onCopied={() => onAnnounce('Copied Lead Sheet share link')}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => window.print()}
              >
                Print / PDF
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Parsed Chart Bars */}
      <div className="timeline-strip">
        {parsed.flatSteps.map((step) => (
          <button
            key={`ls-${step.index}-${step.symbol}`}
            type="button"
            className={`timeline-step ${step.index === activeStepIdx ? 'is-active' : ''}`}
            onClick={() => {
              stop();
              setActiveStepIdx(step.index);
              pianoEngine.playChord(
                [step.bassMidi, ...step.rhMidis],
                900,
                18,
                onPlaybackNotesChange,
              );
            }}
          >
            <span className="step-roman">{step.roman}</span>
            <span className="step-symbol">{step.symbol}</span>
            <span className="step-sub">{step.beats} beats</span>
          </button>
        ))}
      </div>
    </div>
  );
}
