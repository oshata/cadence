import type { DraftRawNote, ParsedScoreDraft, ScoreTrackInfo, TrackHandAssignment } from './scoreImport';
import type { SongDef, SongNoteEvent, SongPedalEvent } from './songs';

export interface MidiParseResult {
  song: SongDef;
  trackCount: number;
  trimmedCount: number;
}

const MAJOR_KEY_NAMES = [
  'C♭ Major', 'G♭ Major', 'D♭ Major', 'A♭ Major', 'E♭ Major', 'B♭ Major', 'F Major',
  'C Major', 'G Major', 'D Major', 'A Major', 'E Major', 'B Major', 'F♯ Major', 'C♯ Major',
];

const MINOR_KEY_NAMES = [
  'A♭ Minor', 'E♭ Minor', 'B♭ Minor', 'F Minor', 'C Minor', 'G Minor', 'D Minor',
  'A Minor', 'E Minor', 'B Minor', 'F♯ Minor', 'C♯ Minor', 'G♯ Minor', 'D♯ Minor', 'A♯ Minor',
];

const MAX_NOTES = 2500;

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  for (let i = 0; i < len && start + i < bytes.length; i++) {
    const code = bytes[start + i];
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out.trim();
}

function readVlq(bytes: Uint8Array, pos: number, end: number): { value: number; next: number } {
  let value = 0;
  let i = pos;
  for (let count = 0; count < 4 && i < end; count++) {
    const b = bytes[i++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return { value, next: i };
}

function clampToPlayableRange(midi: number): number {
  let out = midi;
  while (out < 36) out += 12;
  while (out > 96) out -= 12;
  return out;
}

interface RawNote {
  midi: number;
  startTick: number;
  durationTicks: number;
  trackIndex: number;
}

export function parseMidiFile(
  input: ArrayBuffer | Uint8Array,
  fileName = 'Imported MIDI',
): MidiParseResult {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 14) {
    throw new Error('File is too small to be a valid MIDI (.mid) file.');
  }

  const headerTag = readAscii(bytes, 0, 4);
  if (headerTag !== 'MThd') {
    throw new Error('Invalid MIDI header (expected MThd).');
  }

  const headerLen = readUint32BE(bytes, 4);
  const format = readUint16BE(bytes, 8);
  const declaredTracks = readUint16BE(bytes, 10);
  const division = readUint16BE(bytes, 12);

  if (format > 2) {
    throw new Error(`Unsupported MIDI format (${format}). Only Format 0 and 1 are supported.`);
  }
  if ((division & 0x8000) !== 0 || division === 0) {
    throw new Error('SMPTE timecode MIDI files are not supported (expected PPQ ticks per beat).');
  }

  const ppq = division;
  let pos = 8 + headerLen;
  let bpm = 100;
  let keyLabel = 'C Major';
  let firstTrackName = '';
  let parsedTrackCount = 0;

  const rawNotes: RawNote[] = [];
  const rawPedals: { startTick: number; endTick: number }[] = [];
  const trackNames = new Map<number, string>();

  while (pos + 8 <= bytes.length && parsedTrackCount < Math.max(1, declaredTracks)) {
    const chunkTag = readAscii(bytes, pos, 4);
    const chunkLen = readUint32BE(bytes, pos + 4);
    pos += 8;
    const chunkEnd = Math.min(bytes.length, pos + chunkLen);

    if (chunkTag !== 'MTrk') {
      pos = chunkEnd;
      continue;
    }

    const trackIdx = parsedTrackCount;
    parsedTrackCount += 1;

    let i = pos;
    let absTick = 0;
    let runningStatus = 0;
    const openNotes = new Map<string, number[]>();
    let pedalDownTick: number | null = null;

    while (i < chunkEnd) {
      const vlq = readVlq(bytes, i, chunkEnd);
      absTick += vlq.value;
      i = vlq.next;
      if (i >= chunkEnd) break;

      let status = bytes[i];
      if ((status & 0x80) !== 0) {
        i += 1;
        if (status < 0xf0) {
          runningStatus = status;
        }
      } else {
        if (runningStatus === 0) break;
        status = runningStatus;
      }

      if (status === 0xff) {
        // Meta event
        if (i >= chunkEnd) break;
        const metaType = bytes[i++];
        const lenVlq = readVlq(bytes, i, chunkEnd);
        const metaStart = lenVlq.next;
        const metaEnd = Math.min(chunkEnd, metaStart + lenVlq.value);

        if (metaType === 0x51 && metaEnd - metaStart >= 3) {
          const mpqn =
            (bytes[metaStart] << 16) | (bytes[metaStart + 1] << 8) | bytes[metaStart + 2];
          if (mpqn > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(60_000_000 / mpqn)));
          }
        } else if (metaType === 0x59 && metaEnd - metaStart >= 2) {
          const sf = bytes[metaStart] > 127 ? bytes[metaStart] - 256 : bytes[metaStart];
          const mi = bytes[metaStart + 1];
          const idx = sf + 7;
          if (idx >= 0 && idx < 15) {
            keyLabel = mi === 1 ? MINOR_KEY_NAMES[idx] : MAJOR_KEY_NAMES[idx];
          }
        } else if (metaType === 0x03) {
          const name = readAscii(bytes, metaStart, metaEnd - metaStart);
          if (name) {
            if (!firstTrackName) firstTrackName = name;
            if (!trackNames.has(trackIdx)) trackNames.set(trackIdx, name);
          }
        }

        i = metaEnd;
        if (metaType === 0x2f) break; // End of track
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx event
        const lenVlq = readVlq(bytes, i, chunkEnd);
        i = Math.min(chunkEnd, lenVlq.next + lenVlq.value);
      } else if (status >= 0xf8) {
        // System realtime
        continue;
      } else {
        const command = status & 0xf0;
        const channel = status & 0x0f;
        const isOneByte = command === 0xc0 || command === 0xd0;
        const d1 = bytes[i++] ?? 0;
        const d2 = isOneByte ? 0 : bytes[i++] ?? 0;

        // Skip GM percussion channel 10 (index 9)
        if (channel === 9) continue;

        if (command === 0xb0 && d1 === 64) {
          // Sustain pedal CC64
          if (d2 >= 64 && pedalDownTick === null) {
            pedalDownTick = absTick;
          } else if (d2 < 64 && pedalDownTick !== null) {
            if (absTick > pedalDownTick) {
              rawPedals.push({ startTick: pedalDownTick, endTick: absTick });
            }
            pedalDownTick = null;
          }
          continue;
        }

        if (command === 0x90 && d2 > 0) {
          const key = `${channel}:${d1}`;
          const list = openNotes.get(key) ?? [];
          list.push(absTick);
          openNotes.set(key, list);
        } else if (command === 0x80 || (command === 0x90 && d2 === 0)) {
          const key = `${channel}:${d1}`;
          const list = openNotes.get(key);
          const startTick = list?.shift();
          if (startTick !== undefined) {
            rawNotes.push({
              midi: clampToPlayableRange(d1),
              startTick,
              durationTicks: Math.max(Math.round(ppq * 0.15), absTick - startTick),
              trackIndex: trackIdx,
            });
          }
        }
      }
    }

    pos = chunkEnd;
  }

  if (rawNotes.length === 0) {
    throw new Error('No melodic notes found in this MIDI file.');
  }

  // Determine hand assignment by average pitch per track if 2+ melodic tracks exist
  const trackStats = new Map<number, { sum: number; count: number }>();
  for (const n of rawNotes) {
    const cur = trackStats.get(n.trackIndex) ?? { sum: 0, count: 0 };
    cur.sum += n.midi;
    cur.count += 1;
    trackStats.set(n.trackIndex, cur);
  }
  const trackAverages = Array.from(trackStats.entries())
    .map(([trackIndex, s]) => ({ trackIndex, avg: s.sum / s.count }))
    .sort((a, b) => b.avg - a.avg);

  const hasMultiTracks = trackAverages.length >= 2;
  const highestTrack = trackAverages[0]?.trackIndex;

  const minTick = Math.min(...rawNotes.map((n) => n.startTick));
  rawNotes.sort((a, b) => a.startTick - b.startTick || a.midi - b.midi);

  const trimmedCount = Math.max(0, rawNotes.length - MAX_NOTES);
  const sliced = trimmedCount > 0 ? rawNotes.slice(0, MAX_NOTES) : rawNotes;

  const notes: SongNoteEvent[] = sliced.map((n) => ({
    midi: n.midi,
    startBeat: Math.round(((n.startTick - minTick) / ppq) * 100) / 100,
    durationBeats: Math.max(0.15, Math.round((n.durationTicks / ppq) * 100) / 100),
    hand: hasMultiTracks
      ? n.trackIndex === highestTrack
        ? 'rh'
        : 'lh'
      : n.midi >= 60
        ? 'rh'
        : 'lh',
  }));

  const totalBeats = Math.max(
    4,
    Math.ceil(Math.max(...notes.map((n) => n.startBeat + n.durationBeats))),
  );
  const pedalEvents: SongPedalEvent[] = rawPedals
    .map((p) => ({
      startBeat: Math.max(0, Math.round(((p.startTick - minTick) / ppq) * 100) / 100),
      endBeat: Math.max(0, Math.round(((p.endTick - minTick) / ppq) * 100) / 100),
    }))
    .filter((p) => p.endBeat > p.startBeat);
  const cleanTitle = fileName.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ').trim();

  return {
    song: {
      id: `imported-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: cleanTitle || firstTrackName || 'Imported MIDI',
      composer: 'Imported .mid',
      keyLabel,
      level: notes.length > 80 ? 'Intermediate' : 'Beginner',
      bpm,
      totalBeats,
      notes,
      pedalEvents: pedalEvents.length > 0 ? pedalEvents : undefined,
    },
    trackCount: parsedTrackCount,
    trimmedCount,
  };
}

export function parseMidiDraft(
  input: ArrayBuffer | Uint8Array,
  fileName = 'Imported MIDI',
): ParsedScoreDraft {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 14) {
    throw new Error('File is too small to be a valid MIDI (.mid) file.');
  }

  const headerTag = readAscii(bytes, 0, 4);
  if (headerTag !== 'MThd') {
    throw new Error('Invalid MIDI header (expected MThd).');
  }

  const headerLen = readUint32BE(bytes, 4);
  const format = readUint16BE(bytes, 8);
  const declaredTracks = readUint16BE(bytes, 10);
  const division = readUint16BE(bytes, 12);

  if (format > 2) {
    throw new Error(`Unsupported MIDI format (${format}). Only Format 0 and 1 are supported.`);
  }
  if ((division & 0x8000) !== 0 || division === 0) {
    throw new Error('SMPTE timecode MIDI files are not supported (expected PPQ ticks per beat).');
  }

  const ppq = division;
  let pos = 8 + headerLen;
  let bpm = 100;
  let keyLabel = 'C Major';
  let firstTrackName = '';
  let parsedTrackCount = 0;

  const rawNotes: RawNote[] = [];
  const rawPedals: { startTick: number; endTick: number }[] = [];
  const trackNames = new Map<number, string>();

  while (pos + 8 <= bytes.length && parsedTrackCount < Math.max(1, declaredTracks)) {
    const chunkTag = readAscii(bytes, pos, 4);
    const chunkLen = readUint32BE(bytes, pos + 4);
    pos += 8;
    const chunkEnd = Math.min(bytes.length, pos + chunkLen);

    if (chunkTag !== 'MTrk') {
      pos = chunkEnd;
      continue;
    }

    const trackIdx = parsedTrackCount;
    parsedTrackCount += 1;

    let i = pos;
    let absTick = 0;
    let runningStatus = 0;
    const openNotes = new Map<string, number[]>();
    let pedalDownTick: number | null = null;

    while (i < chunkEnd) {
      const vlq = readVlq(bytes, i, chunkEnd);
      absTick += vlq.value;
      i = vlq.next;
      if (i >= chunkEnd) break;

      let status = bytes[i];
      if ((status & 0x80) !== 0) {
        i += 1;
        if (status < 0xf0) runningStatus = status;
      } else {
        if (runningStatus === 0) break;
        status = runningStatus;
      }

      if (status === 0xff) {
        if (i >= chunkEnd) break;
        const metaType = bytes[i++];
        const lenVlq = readVlq(bytes, i, chunkEnd);
        const metaStart = lenVlq.next;
        const metaEnd = Math.min(chunkEnd, metaStart + lenVlq.value);

        if (metaType === 0x51 && metaEnd - metaStart >= 3) {
          const mpqn =
            (bytes[metaStart] << 16) | (bytes[metaStart + 1] << 8) | bytes[metaStart + 2];
          if (mpqn > 0) bpm = Math.max(40, Math.min(220, Math.round(60_000_000 / mpqn)));
        } else if (metaType === 0x59 && metaEnd - metaStart >= 2) {
          const sf = bytes[metaStart] > 127 ? bytes[metaStart] - 256 : bytes[metaStart];
          const mi = bytes[metaStart + 1];
          const idx = sf + 7;
          if (idx >= 0 && idx < 15) {
            keyLabel = mi === 1 ? MINOR_KEY_NAMES[idx] : MAJOR_KEY_NAMES[idx];
          }
        } else if (metaType === 0x03) {
          const name = readAscii(bytes, metaStart, metaEnd - metaStart);
          if (name) {
            if (!firstTrackName) firstTrackName = name;
            if (!trackNames.has(trackIdx)) trackNames.set(trackIdx, name);
          }
        }

        i = metaEnd;
        if (metaType === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) {
        const lenVlq = readVlq(bytes, i, chunkEnd);
        i = Math.min(chunkEnd, lenVlq.next + lenVlq.value);
      } else if (status >= 0xf8) {
        continue;
      } else {
        const command = status & 0xf0;
        const channel = status & 0x0f;
        const isOneByte = command === 0xc0 || command === 0xd0;
        const d1 = bytes[i++] ?? 0;
        const d2 = isOneByte ? 0 : bytes[i++] ?? 0;
        if (channel === 9) continue;

        if (command === 0xb0 && d1 === 64) {
          // Sustain pedal CC64
          if (d2 >= 64 && pedalDownTick === null) {
            pedalDownTick = absTick;
          } else if (d2 < 64 && pedalDownTick !== null) {
            if (absTick > pedalDownTick) {
              rawPedals.push({ startTick: pedalDownTick, endTick: absTick });
            }
            pedalDownTick = null;
          }
          continue;
        }

        if (command === 0x90 && d2 > 0) {
          const key = `${channel}:${d1}`;
          const list = openNotes.get(key) ?? [];
          list.push(absTick);
          openNotes.set(key, list);
        } else if (command === 0x80 || (command === 0x90 && d2 === 0)) {
          const key = `${channel}:${d1}`;
          const list = openNotes.get(key);
          const startTick = list?.shift();
          if (startTick !== undefined) {
            rawNotes.push({
              midi: clampToPlayableRange(d1),
              startTick,
              durationTicks: Math.max(Math.round(ppq * 0.15), absTick - startTick),
              trackIndex: trackIdx,
            });
          }
        }
      }
    }

    pos = chunkEnd;
  }

  if (rawNotes.length === 0) {
    throw new Error('No melodic notes found in this MIDI file.');
  }

  const stats = new Map<number, { count: number; sum: number; min: number; max: number }>();
  for (const n of rawNotes) {
    const cur = stats.get(n.trackIndex) ?? { count: 0, sum: 0, min: n.midi, max: n.midi };
    cur.count += 1;
    cur.sum += n.midi;
    cur.min = Math.min(cur.min, n.midi);
    cur.max = Math.max(cur.max, n.midi);
    stats.set(n.trackIndex, cur);
  }

  const sortedTrackEntries = Array.from(stats.entries())
    .map(([trackIndex, s]) => ({ trackIndex, ...s, avg: s.sum / s.count }))
    .sort((a, b) => b.avg - a.avg);

  const tracks: ScoreTrackInfo[] = sortedTrackEntries.map((t, idx) => {
    const defaultHand: TrackHandAssignment =
      sortedTrackEntries.length === 1
        ? 'rh'
        : idx === 0
          ? 'rh'
          : idx === 1
            ? 'lh'
            : 'off';
    return {
      id: `trk-${t.trackIndex}`,
      name: trackNames.get(t.trackIndex) || `Track ${t.trackIndex + 1}`,
      noteCount: t.count,
      minMidi: t.min,
      maxMidi: t.max,
      avgMidi: Math.round(t.avg * 10) / 10,
      defaultHand,
    };
  });

  const minTick = Math.min(...rawNotes.map((n) => n.startTick));
  const draftNotes: DraftRawNote[] = rawNotes.map((n) => ({
    midi: n.midi,
    startBeat: Math.round(((n.startTick - minTick) / ppq) * 100) / 100,
    durationBeats: Math.max(0.15, Math.round((n.durationTicks / ppq) * 100) / 100),
    trackId: `trk-${n.trackIndex}`,
  }));

  const cleanTitle = fileName.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ').trim();
  const pedalEvents: SongPedalEvent[] = rawPedals
    .map((p) => ({
      startBeat: Math.max(0, Math.round(((p.startTick - minTick) / ppq) * 100) / 100),
      endBeat: Math.max(0, Math.round(((p.endTick - minTick) / ppq) * 100) / 100),
    }))
    .filter((p) => p.endBeat > p.startBeat);
  return {
    sourceKind: 'midi',
    title: cleanTitle || firstTrackName || 'Imported MIDI',
    composer: 'Imported .mid',
    keyLabel,
    bpm,
    beatsPerBar: 4,
    tracks,
    rawNotes: draftNotes,
    pedalEvents: pedalEvents.length > 0 ? pedalEvents : undefined,
    trimmedCount: Math.max(0, draftNotes.length - MAX_NOTES),
  };
}

/**
 * Generates a small valid Format 0 MIDI file (C major arpeggio) for testing/demos.
 */
export function createDemoMidiBytes(): Uint8Array {
  const track: number[] = [
    // Meta: Tempo 120 BPM (500,000 us/beat)
    0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,
    // Meta: Key Sig C Major
    0x00, 0xff, 0x59, 0x02, 0x00, 0x00,
    // Note On C4 (delta 0)
    0x00, 0x90, 60, 100,
    // Running status E4 at delta 480 (0x83 0x60)
    0x83, 0x60, 64, 96,
    // Note Off C4 (delta 0)
    0x00, 0x80, 60, 0,
    // Note On G4 (delta 480)
    0x83, 0x60, 0x90, 67, 98,
    // Note Off E4 (delta 0)
    0x00, 0x80, 64, 0,
    // Note Off G4 (delta 480)
    0x83, 0x60, 67, 0,
    // End of track
    0x00, 0xff, 0x2f, 0x00,
  ];
  const len = track.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // length 6
    0x00, 0x00, // Format 0
    0x00, 0x01, // 1 track
    0x01, 0xe0, // 480 PPQ
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (len >> 24) & 0xff,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
  ];
  return new Uint8Array([...header, ...track]);
}
