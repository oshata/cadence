export type CompingPatternId =
  | 'block'
  | 'ballad'
  | 'alberti'
  | 'crystal-rpg'
  | 'synthwave'
  | 'bossa'
  | 'waltz'
  | 'walking';

export interface CompingPatternDef {
  id: CompingPatternId;
  label: string;
  feel: string;
  beatsPerBar: number;
  description: string;
}

export interface CompingEvent {
  beatOffset: number;
  durationBeats: number;
  midis: number[];
  hand: 'rh' | 'lh';
  velocity: number;
}

export const COMPING_PATTERNS: readonly CompingPatternDef[] = [
  {
    id: 'block',
    label: 'Block Chords',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Sustained full chord hits on beat 1 — best for ear checks and smooth voice leading.',
  },
  {
    id: 'ballad',
    label: 'Pop Ballad',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Steady bass anchor with gentle pulsing right-hand chord strikes every beat.',
  },
  {
    id: 'alberti',
    label: 'Alberti Bass',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Classic low–high–middle–high broken accompaniment heard in Mozart & RPG piano pieces.',
  },
  {
    id: 'crystal-rpg',
    label: 'Crystal RPG',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Sweeping upward-and-downward sparkling arpeggios inspired by 16-bit fantasy preludes.',
  },
  {
    id: 'synthwave',
    label: 'Synthwave Pulse',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Driving 80s neon 16th-note arpeggios anchored by a pulsing octave bass.',
  },
  {
    id: 'bossa',
    label: 'Bossa Nova',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Warm syncopated Brazilian groove pushing offbeat chords against a gentle bass.',
  },
  {
    id: 'waltz',
    label: '3/4 Waltz',
    feel: '3/4',
    beatsPerBar: 3,
    description: 'Oom–pah–pah dance feel: deep bass on beat 1, light upper chords on beats 2 & 3.',
  },
  {
    id: 'walking',
    label: 'Walking Bass',
    feel: '4/4',
    beatsPerBar: 4,
    description: 'Stepwise jazz bass line leading into the next chord while RH comps light offbeat shells.',
  },
];

export function generateCompingEvents(
  bassMidi: number,
  rhMidis: readonly number[],
  nextBassMidi: number,
  patternId: CompingPatternId,
  beats = 4,
): CompingEvent[] {
  const sortedRh = [...rhMidis].sort((a, b) => a - b);
  const ev: CompingEvent[] = [];

  if (patternId === 'block' || sortedRh.length === 0) {
    ev.push({
      beatOffset: 0,
      durationBeats: Math.max(0.5, beats * 0.9),
      midis: [bassMidi, ...sortedRh],
      hand: 'rh',
      velocity: 0.78,
    });
    return ev;
  }

  if (patternId === 'ballad') {
    ev.push({
      beatOffset: 0,
      durationBeats: Math.max(1, beats * 0.92),
      midis: [bassMidi],
      hand: 'lh',
      velocity: 0.76,
    });
    for (let b = 0; b < beats; b++) {
      ev.push({
        beatOffset: b,
        durationBeats: 0.78,
        midis: sortedRh,
        hand: 'rh',
        velocity: b === 0 ? 0.74 : 0.6,
      });
    }
  } else if (patternId === 'alberti') {
    const low = sortedRh[0];
    const mid = sortedRh[1] ?? sortedRh[0];
    const high = sortedRh[sortedRh.length - 1];
    const cycle = [low, high, mid, high];
    ev.push({
      beatOffset: 0,
      durationBeats: Math.max(1, beats * 0.9),
      midis: [bassMidi],
      hand: 'lh',
      velocity: 0.7,
    });
    const steps = Math.max(4, Math.floor(beats * 2));
    for (let i = 0; i < steps; i++) {
      ev.push({
        beatOffset: i * 0.5,
        durationBeats: 0.45,
        midis: [cycle[i % 4]],
        hand: 'rh',
        velocity: i % 4 === 0 ? 0.74 : 0.58,
      });
    }
  } else if (patternId === 'crystal-rpg') {
    const arp = [...sortedRh, ...sortedRh.slice(0, -1).reverse()];
    ev.push({
      beatOffset: 0,
      durationBeats: Math.max(1, beats * 0.92),
      midis: [bassMidi],
      hand: 'lh',
      velocity: 0.72,
    });
    const steps = Math.max(4, Math.floor(beats * 4));
    for (let i = 0; i < steps; i++) {
      ev.push({
        beatOffset: i * 0.25,
        durationBeats: 0.42,
        midis: [arp[i % arp.length]],
        hand: 'rh',
        velocity: i % 4 === 0 ? 0.78 : 0.6,
      });
    }
  } else if (patternId === 'synthwave') {
    const bassOct = bassMidi + 12 <= 60 ? bassMidi + 12 : bassMidi;
    const eighthSteps = Math.max(2, Math.floor(beats * 2));
    for (let i = 0; i < eighthSteps; i++) {
      ev.push({
        beatOffset: i * 0.5,
        durationBeats: 0.4,
        midis: [i % 2 === 0 ? bassMidi : bassOct],
        hand: 'lh',
        velocity: i % 2 === 0 ? 0.78 : 0.62,
      });
    }
    const arp = [...sortedRh];
    const sixteenthSteps = Math.max(4, Math.floor(beats * 4));
    for (let i = 0; i < sixteenthSteps; i++) {
      ev.push({
        beatOffset: i * 0.25,
        durationBeats: 0.22,
        midis: [arp[i % arp.length]],
        hand: 'rh',
        velocity: i % 4 === 0 ? 0.8 : 0.58,
      });
    }
  } else if (patternId === 'bossa') {
    ev.push({ beatOffset: 0, durationBeats: 1.4, midis: [bassMidi], hand: 'lh', velocity: 0.74 });
    if (beats >= 3) {
      ev.push({ beatOffset: 1.5, durationBeats: 0.45, midis: [bassMidi + 7 > 60 ? bassMidi - 5 : bassMidi + 7], hand: 'lh', velocity: 0.66 });
      ev.push({ beatOffset: 2, durationBeats: 1.4, midis: [bassMidi], hand: 'lh', velocity: 0.7 });
    }
    const rhHits = beats >= 4 ? [0, 1.5, 2.5] : [0, 1.5];
    for (const beatOffset of rhHits) {
      ev.push({
        beatOffset,
        durationBeats: beatOffset === 1.5 ? 0.85 : 0.65,
        midis: sortedRh,
        hand: 'rh',
        velocity: 0.68,
      });
    }
  } else if (patternId === 'waltz') {
    ev.push({ beatOffset: 0, durationBeats: 0.9, midis: [bassMidi], hand: 'lh', velocity: 0.78 });
    for (let b = 1; b < Math.max(2, beats); b++) {
      ev.push({
        beatOffset: b,
        durationBeats: 0.62,
        midis: sortedRh,
        hand: 'rh',
        velocity: 0.62,
      });
    }
  } else if (patternId === 'walking') {
    const dir = nextBassMidi >= bassMidi ? 1 : -1;
    const approach = nextBassMidi - dir;
    const walkLine = [
      bassMidi,
      bassMidi + 2 * dir,
      bassMidi + 4 * dir,
      approach,
    ];
    const barBeats = Math.max(1, Math.floor(beats));
    for (let b = 0; b < barBeats; b++) {
      const m = Math.max(36, Math.min(60, walkLine[b % walkLine.length]));
      ev.push({ beatOffset: b, durationBeats: 0.88, midis: [m], hand: 'lh', velocity: 0.76 });
    }
    ev.push({ beatOffset: 0, durationBeats: 0.9, midis: sortedRh, hand: 'rh', velocity: 0.64 });
    if (beats >= 3) {
      ev.push({ beatOffset: 2.5, durationBeats: 0.9, midis: sortedRh, hand: 'rh', velocity: 0.6 });
    }
  }

  return ev.sort((a, b) => a.beatOffset - b.beatOffset);
}

export interface TimingFeedback {
  rating: 'perfect' | 'on-beat' | 'early' | 'late';
  offsetMs: number;
  label: string;
}

export function evaluateTimingOffset(offsetMs: number): TimingFeedback {
  const rounded = Math.round(offsetMs);
  const abs = Math.abs(rounded);
  if (abs <= 45) {
    return { rating: 'perfect', offsetMs: rounded, label: `Perfect (${rounded >= 0 ? `+${rounded}` : rounded}ms)` };
  }
  if (abs <= 95) {
    return { rating: 'on-beat', offsetMs: rounded, label: `On Beat (${rounded >= 0 ? `+${rounded}` : rounded}ms)` };
  }
  if (rounded < 0) {
    return { rating: 'early', offsetMs: rounded, label: `Early (${rounded}ms)` };
  }
  return { rating: 'late', offsetMs: rounded, label: `Late (+${rounded}ms)` };
}

export interface ProgressionSongStepInput {
  symbol: string;
  bassMidi: number;
  rhMidis: readonly number[];
  beats: number;
}

/**
 * Converts a resolved chord progression or lead sheet + accompaniment pattern
 * into a beat-by-beat playable SongDef for the Falling Notes & Sheet Music Studio.
 */
export function progressionToSongDef(params: {
  title: string;
  keyLabel: string;
  bpm: number;
  patternId: CompingPatternId;
  steps: readonly ProgressionSongStepInput[];
}): {
  id: string;
  title: string;
  composer: string;
  keyLabel: string;
  level: 'Beginner' | 'Intermediate';
  bpm: number;
  beatsPerBar: number;
  totalBeats: number;
  notes: {
    midi: number;
    startBeat: number;
    durationBeats: number;
    hand: 'rh' | 'lh';
    label?: string;
  }[];
} {
  const patternDef = COMPING_PATTERNS.find((p) => p.id === params.patternId) ?? COMPING_PATTERNS[0];
  const notes: {
    midi: number;
    startBeat: number;
    durationBeats: number;
    hand: 'rh' | 'lh';
    label?: string;
  }[] = [];

  let cursorBeat = 0;
  for (let i = 0; i < params.steps.length; i++) {
    const step = params.steps[i];
    const nextStep = params.steps[(i + 1) % params.steps.length];
    const beats = Math.max(1, step.beats);
    const events = generateCompingEvents(
      step.bassMidi,
      step.rhMidis,
      nextStep.bassMidi,
      params.patternId,
      beats,
    );

    let taggedStep = false;
    for (const ev of events) {
      for (const midi of ev.midis) {
        notes.push({
          midi,
          startBeat: Math.round((cursorBeat + ev.beatOffset) * 1000) / 1000,
          durationBeats: Math.max(0.2, Math.round(ev.durationBeats * 1000) / 1000),
          hand: ev.hand,
          ...(taggedStep ? {} : { label: step.symbol }),
        });
        taggedStep = true;
      }
    }
    cursorBeat += beats;
  }

  notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  return {
    id: `imported-pattern-${Date.now()}`,
    title: `${params.title} (${patternDef.label})`,
    composer: `${patternDef.label} Coach`,
    keyLabel: params.keyLabel,
    level: params.patternId === 'block' || params.patternId === 'ballad' ? 'Beginner' : 'Intermediate',
    bpm: Math.max(50, Math.min(180, Math.round(params.bpm))),
    beatsPerBar: patternDef.beatsPerBar,
    totalBeats: Math.max(4, cursorBeat),
    notes,
  };
}
