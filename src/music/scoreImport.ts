import { parseMidiDraft } from './midiFileParser';
import { parseMusicXmlDraft } from './musicXmlParser';
import { unpackMxlArchive } from './mxlUnpacker';
import type { SongDef, SongNoteEvent, SongPedalEvent } from './songs';

export type TrackHandAssignment = 'rh' | 'lh' | 'off';

export interface ScoreTrackInfo {
  id: string;
  name: string;
  noteCount: number;
  minMidi: number;
  maxMidi: number;
  avgMidi: number;
  defaultHand: TrackHandAssignment;
}

export interface DraftRawNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  trackId: string;
}

export interface ParsedScoreDraft {
  sourceKind: 'midi' | 'musicxml' | 'mxl';
  title: string;
  composer: string;
  keyLabel: string;
  bpm: number;
  beatsPerBar: number;
  tracks: ScoreTrackInfo[];
  rawNotes: DraftRawNote[];
  pedalEvents?: SongPedalEvent[];
  trimmedCount: number;
}

const MAX_NOTES = 2500;

export function buildSongFromDraft(
  draft: ParsedScoreDraft,
  assignments: Readonly<Record<string, TrackHandAssignment>>,
): SongDef {
  const included = draft.rawNotes.filter((n) => (assignments[n.trackId] ?? 'off') !== 'off');
  if (included.length === 0) {
    throw new Error('Select at least one track for Right Hand or Left Hand.');
  }

  included.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const minBeat = Math.min(...included.map((n) => n.startBeat));
  const sliced = included.length > MAX_NOTES ? included.slice(0, MAX_NOTES) : included;

  const notes: SongNoteEvent[] = sliced.map((n) => ({
    midi: n.midi,
    startBeat: Math.round((n.startBeat - minBeat) * 100) / 100,
    durationBeats: Math.max(0.15, Math.round(n.durationBeats * 100) / 100),
    hand: assignments[n.trackId] === 'lh' ? 'lh' : 'rh',
  }));

  const totalBeats = Math.max(
    draft.beatsPerBar,
    Math.ceil(Math.max(...notes.map((n) => n.startBeat + n.durationBeats))),
  );

  const pedalEvents = draft.pedalEvents
    ?.map((p) => ({
      startBeat: Math.max(0, Math.round((p.startBeat - minBeat) * 100) / 100),
      endBeat: Math.max(0, Math.round((p.endBeat - minBeat) * 100) / 100),
    }))
    .filter((p) => p.endBeat > p.startBeat);

  return {
    id: `imported-${draft.sourceKind}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: draft.title,
    composer: draft.composer,
    keyLabel: draft.keyLabel,
    level: notes.length > 80 ? 'Intermediate' : 'Beginner',
    bpm: draft.bpm,
    beatsPerBar: draft.beatsPerBar,
    totalBeats,
    notes,
    pedalEvents: pedalEvents && pedalEvents.length > 0 ? pedalEvents : undefined,
  };
}

export async function importScoreFile(file: {
  name: string;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}): Promise<ParsedScoreDraft> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.mxl')) {
    const buf = await file.arrayBuffer();
    const { xmlText } = await unpackMxlArchive(buf);
    return parseMusicXmlDraft(xmlText, file.name, 'mxl');
  }

  if (lower.endsWith('.musicxml') || lower.endsWith('.xml')) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      const { xmlText } = await unpackMxlArchive(bytes);
      return parseMusicXmlDraft(xmlText, file.name, 'mxl');
    }
    const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
    return parseMusicXmlDraft(text, file.name, 'musicxml');
  }

  const buf = await file.arrayBuffer();
  return parseMidiDraft(buf, file.name);
}
