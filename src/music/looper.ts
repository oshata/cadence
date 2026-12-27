import { analyzeSongHarmony } from './songAnalysis';
import type { SongDef, SongNoteEvent } from './songs';

export interface RecordedNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  takeId: number;
  hand?: 'rh' | 'lh';
}

export function toggleGridNote(
  notes: readonly RecordedNote[],
  midi: number,
  startBeat: number,
  durationBeats: number,
  hand: 'rh' | 'lh',
  takeId = 1,
): { notes: RecordedNote[]; added: boolean } {
  const roundedStart = Math.round(startBeat * 100) / 100;
  const existing = notes.find(
    (n) => n.midi === midi && Math.abs(n.startBeat - roundedStart) < 0.05,
  );
  if (existing) {
    return {
      notes: notes.filter((n) => n.id !== existing.id),
      added: false,
    };
  }
  const nextNote: RecordedNote = {
    id: `grid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    midi,
    startBeat: roundedStart,
    durationBeats: Math.max(0.25, durationBeats),
    velocity: hand === 'rh' ? 0.8 : 0.68,
    takeId,
    hand,
  };
  return {
    notes: [...notes, nextNote].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi),
    added: true,
  };
}

export function flipRecordedNoteHand(
  notes: readonly RecordedNote[],
  noteId: string,
): RecordedNote[] {
  return notes.map((n) => {
    if (n.id !== noteId) return n;
    const current = n.hand ?? (n.midi >= 60 ? 'rh' : 'lh');
    return { ...n, hand: current === 'rh' ? 'lh' : 'rh' };
  });
}

export type QuantizeGrid = 0 | 2 | 4; // 0 = off, 2 = 1/8 note, 4 = 1/16 note

export interface RiffSummary {
  keyLabel: string;
  detectedChords: { bar: number; symbol: string; roman: string }[];
  noteCount: number;
  barCount: number;
}

export function quantizeBeat(beat: number, grid: QuantizeGrid, loopBeats: number): number {
  const wrapped = ((beat % loopBeats) + loopBeats) % loopBeats;
  if (grid === 0) return Math.round(wrapped * 100) / 100;
  const snapped = Math.round(wrapped * grid) / grid;
  return snapped >= loopBeats ? 0 : snapped;
}

function writeVlq(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function encodeAsciiBytes(text: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 32 && c <= 126) out.push(c);
  }
  return out;
}

/**
 * Encodes recorded loop notes into a standard Format 0 MIDI file (.mid) at 480 PPQ.
 */
export function buildMidiFileFromLoop(
  notes: readonly RecordedNote[],
  bpm: number,
  trackName = 'Cadence Loop',
): Uint8Array {
  const ppq = 480;
  const safeBpm = Math.max(40, Math.min(220, Math.round(bpm)));
  const mpqn = Math.round(60_000_000 / safeBpm);

  const trackData: number[] = [];

  // Track name meta event
  const nameBytes = encodeAsciiBytes(trackName.slice(0, 48));
  trackData.push(0x00, 0xff, 0x03, ...writeVlq(nameBytes.length), ...nameBytes);

  // Set Tempo meta event
  trackData.push(0x00, 0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff);

  interface RawEvent {
    tick: number;
    priority: number; // Note Off before Note On at identical tick
    bytes: number[];
  }
  const events: RawEvent[] = [];

  for (const n of notes) {
    const startTick = Math.max(0, Math.round(n.startBeat * ppq));
    const endTick = Math.max(startTick + 60, Math.round((n.startBeat + n.durationBeats) * ppq));
    const velByte = Math.max(1, Math.min(127, Math.round(n.velocity * 127)));
    const midi = Math.max(0, Math.min(127, n.midi));
    events.push({ tick: startTick, priority: 1, bytes: [0x90, midi, velByte] });
    events.push({ tick: endTick, priority: 0, bytes: [0x80, midi, 0] });
  }

  events.sort((a, b) => a.tick - b.tick || a.priority - b.priority);

  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    trackData.push(...writeVlq(delta), ...ev.bytes);
    prevTick = ev.tick;
  }

  // End of track
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  const len = trackData.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, // Format 0
    0x00, 0x01, // 1 track
    (ppq >> 8) & 0xff,
    ppq & 0xff,
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (len >> 24) & 0xff,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
  ];

  return new Uint8Array([...header, ...trackData]);
}

export function detectRiffSummary(
  notes: readonly RecordedNote[],
  loopBeats: number,
  bpm = 96,
): RiffSummary {
  const safeBeats = Math.max(4, loopBeats);
  const barCount = Math.max(1, Math.ceil(safeBeats / 4));
  if (notes.length === 0) {
    return {
      keyLabel: 'C Major',
      detectedChords: [],
      noteCount: 0,
      barCount,
    };
  }
  const tempSong: SongDef = {
    id: 'temp-riff-analysis',
    title: 'Riff',
    composer: 'My Riff',
    keyLabel: 'C Major',
    level: 'Beginner',
    bpm: Math.round(bpm),
    beatsPerBar: 4,
    totalBeats: safeBeats,
    notes: notes.map((n) => ({
      midi: n.midi,
      startBeat: n.startBeat,
      durationBeats: Math.max(0.2, n.durationBeats),
      hand: n.midi >= 60 ? 'rh' : 'lh',
    })),
  };
  const analysis = analyzeSongHarmony(tempSong);
  return {
    keyLabel: analysis.keyLabel || 'C Major',
    detectedChords: analysis.bars.map((b) => ({
      bar: b.bar,
      symbol: b.symbol,
      roman: b.roman,
    })),
    noteCount: notes.length,
    barCount,
  };
}

export function recordedNotesToSongDef(
  notes: readonly RecordedNote[],
  bpm: number,
  loopBeats: number,
  title = 'Recorded Riff',
): SongDef {
  const safeTitle = title.trim() || 'Recorded Riff';
  const safeBeats = Math.max(4, loopBeats);
  const summary = detectRiffSummary(notes, safeBeats, bpm);
  const barChordMap = new Map(summary.detectedChords.map((c) => [c.bar, c.symbol]));
  const taggedBars = new Set<number>();

  const songNotes: SongNoteEvent[] = [...notes]
    .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi)
    .map((n) => {
      const bar = Math.floor(n.startBeat / 4) + 1;
      const chordSymbol = !taggedBars.has(bar) ? barChordMap.get(bar) : undefined;
      if (chordSymbol) taggedBars.add(bar);
      return {
        midi: Math.max(36, Math.min(96, n.midi)),
        startBeat: n.startBeat,
        durationBeats: Math.max(0.2, n.durationBeats),
        hand: n.hand ?? (n.midi >= 60 ? 'rh' : 'lh'),
        ...(chordSymbol ? { label: chordSymbol } : {}),
      };
    });

  return {
    id: `imported-loop-${Date.now()}`,
    title: safeTitle,
    composer: 'My Riff',
    keyLabel: summary.keyLabel,
    level: 'Beginner',
    bpm: Math.round(bpm),
    beatsPerBar: 4,
    totalBeats: safeBeats,
    notes: songNotes,
  };
}
