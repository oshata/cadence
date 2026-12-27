import type { BeginnerSongLoopChord } from './beginnerCoach';
import type { RecordedNote } from './looper';
import type { ProgressionDef } from './progressions';
import type { ChordQualityId } from './theory';

export type SharePayload =
  | {
      v: 1;
      kind: 'leadsheet';
      title: string;
      text: string;
      bpm: number;
      beatsPerBar: number;
    }
  | {
      v: 1;
      kind: 'progression';
      progression: ProgressionDef;
    }
  | {
      v: 1;
      kind: 'riff';
      title: string;
      bpm: number;
      loopBeats: number;
      notes: { midi: number; startBeat: number; durationBeats: number; velocity: number }[];
    }
  | {
      v: 1;
      kind: 'easy-loop';
      chords: BeginnerSongLoopChord[];
    };

export const SHARE_HASH_PREFIX = '#cadence-share=';
const MAX_HASH_CHARS = 12000;

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSharePayload(payload: SharePayload): string {
  return `${SHARE_HASH_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export function buildShareUrl(payload: SharePayload, originAndPath?: string): string {
  const base =
    originAndPath ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://oshata.github.io/cadence/');
  return `${base}${encodeSharePayload(payload)}`;
}

export function compactRiffNotesForShare(
  notes: readonly RecordedNote[],
): { midi: number; startBeat: number; durationBeats: number; velocity: number }[] {
  return notes.slice(0, 128).map((n) => ({
    midi: Math.max(24, Math.min(108, Math.round(n.midi))),
    startBeat: Math.round(n.startBeat * 100) / 100,
    durationBeats: Math.max(0.2, Math.round(n.durationBeats * 100) / 100),
    velocity: Math.max(0.1, Math.min(1, Math.round(n.velocity * 100) / 100)),
  }));
}

export function decodeShareHash(hash: string): SharePayload | null {
  if (!hash || !hash.startsWith(SHARE_HASH_PREFIX) || hash.length > MAX_HASH_CHARS) {
    return null;
  }
  try {
    const raw = fromBase64Url(hash.slice(SHARE_HASH_PREFIX.length));
    const parsed = JSON.parse(raw) as Partial<SharePayload>;
    if (!parsed || parsed.v !== 1) return null;

    if (
      parsed.kind === 'leadsheet' &&
      typeof parsed.text === 'string' &&
      parsed.text.trim().length > 0
    ) {
      return {
        v: 1,
        kind: 'leadsheet',
        title: typeof parsed.title === 'string' ? parsed.title.slice(0, 60) : 'Shared Chart',
        text: parsed.text.slice(0, 2000),
        bpm: typeof parsed.bpm === 'number' ? Math.max(50, Math.min(180, Math.round(parsed.bpm))) : 96,
        beatsPerBar: parsed.beatsPerBar === 3 ? 3 : 4,
      };
    }

    if (
      parsed.kind === 'progression' &&
      parsed.progression &&
      typeof parsed.progression.name === 'string' &&
      Array.isArray(parsed.progression.steps) &&
      parsed.progression.steps.length > 0
    ) {
      return {
        v: 1,
        kind: 'progression',
        progression: {
          ...parsed.progression,
          id: `custom-shared-${Date.now()}`,
          name: parsed.progression.name.slice(0, 48),
          genre: 'Shared Link',
          steps: parsed.progression.steps.slice(0, 16),
        },
      };
    }

    if (
      parsed.kind === 'riff' &&
      Array.isArray(parsed.notes) &&
      parsed.notes.length > 0
    ) {
      const cleanNotes = parsed.notes
        .filter(
          (n) =>
            n &&
            typeof n.midi === 'number' &&
            typeof n.startBeat === 'number' &&
            typeof n.durationBeats === 'number',
        )
        .slice(0, 128)
        .map((n) => ({
          midi: Math.max(24, Math.min(108, Math.round(n.midi))),
          startBeat: Math.max(0, n.startBeat),
          durationBeats: Math.max(0.2, n.durationBeats),
          velocity: typeof n.velocity === 'number' ? Math.max(0.1, Math.min(1, n.velocity)) : 0.78,
        }));
      if (cleanNotes.length === 0) return null;
      return {
        v: 1,
        kind: 'riff',
        title: typeof parsed.title === 'string' ? parsed.title.slice(0, 48) : 'Shared Riff',
        bpm: typeof parsed.bpm === 'number' ? Math.max(50, Math.min(180, Math.round(parsed.bpm))) : 96,
        loopBeats:
          typeof parsed.loopBeats === 'number'
            ? Math.max(4, Math.min(64, Math.round(parsed.loopBeats)))
            : 16,
        notes: cleanNotes,
      };
    }

    if (
      parsed.kind === 'easy-loop' &&
      Array.isArray(parsed.chords) &&
      parsed.chords.length > 0
    ) {
      const cleanChords: BeginnerSongLoopChord[] = parsed.chords
        .filter(
          (c) =>
            c &&
            typeof c.rootPc === 'number' &&
            typeof c.qualityId === 'string' &&
            typeof c.label === 'string',
        )
        .slice(0, 4)
        .map((c) => ({
          rootPc: ((Math.round(c.rootPc) % 12) + 12) % 12,
          qualityId: c.qualityId as ChordQualityId,
          label: c.label.slice(0, 32),
          mood: typeof c.mood === 'string' ? c.mood.slice(0, 20) : 'Custom',
        }));
      if (cleanChords.length === 0) return null;
      return {
        v: 1,
        kind: 'easy-loop',
        chords: cleanChords,
      };
    }

    return null;
  } catch {
    return null;
  }
}
