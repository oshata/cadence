import type { SongDef, SongNoteEvent } from './songs';

export interface RecordedNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  takeId: number;
}

export type QuantizeGrid = 0 | 2 | 4; // 0 = off, 2 = 1/8 note, 4 = 1/16 note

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

export function recordedNotesToSongDef(
  notes: readonly RecordedNote[],
  bpm: number,
  loopBeats: number,
  title = 'Recorded Loop',
): SongDef {
  const songNotes: SongNoteEvent[] = [...notes]
    .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi)
    .map((n) => ({
      midi: Math.max(48, Math.min(84, n.midi)),
      startBeat: n.startBeat,
      durationBeats: Math.max(0.2, n.durationBeats),
      hand: n.midi >= 60 ? 'rh' : 'lh',
    }));

  return {
    id: `imported-loop-${Date.now()}`,
    title,
    composer: 'My Loop',
    keyLabel: 'Custom',
    level: 'Beginner',
    bpm: Math.round(bpm),
    totalBeats: Math.max(4, loopBeats),
    notes: songNotes,
  };
}
