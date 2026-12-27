import type { DraftRawNote, ParsedScoreDraft, ScoreTrackInfo, TrackHandAssignment } from './scoreImport';
import type { SongDef, SongNoteEvent } from './songs';

export interface MusicXmlParseResult {
  song: SongDef;
  partCount: number;
  trimmedCount: number;
}

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

const MAJOR_KEY_NAMES = [
  'C♭ Major', 'G♭ Major', 'D♭ Major', 'A♭ Major', 'E♭ Major', 'B♭ Major', 'F Major',
  'C Major', 'G Major', 'D Major', 'A Major', 'E Major', 'B Major', 'F♯ Major', 'C♯ Major',
];

const MINOR_KEY_NAMES = [
  'A♭ Minor', 'E♭ Minor', 'B♭ Minor', 'F Minor', 'C Minor', 'G Minor', 'D Minor',
  'A Minor', 'E Minor', 'B Minor', 'F♯ Minor', 'C♯ Minor', 'G♯ Minor', 'D♯ Minor', 'A♯ Minor',
];

const STEP_TO_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const MAX_NOTES = 2500;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#([0-9]+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10)),
    )
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

function parseAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

/**
 * Pure-TypeScript XML tree parser so MusicXML imports work identically
 * in browser runtimes and Node Vitest without DOM/jsdom dependencies.
 */
function parseXmlTree(input: string): XmlNode | null {
  const cleaned = input
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?(?:\[[\s\S]*?\]\s*)?>/gi, '');

  const root: XmlNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];

  let i = 0;
  const len = cleaned.length;

  while (i < len) {
    const lt = cleaned.indexOf('<', i);
    if (lt < 0) {
      const tail = cleaned.slice(i);
      if (tail.trim()) stack[stack.length - 1].text += decodeXmlEntities(tail);
      break;
    }

    if (lt > i) {
      const chunk = cleaned.slice(i, lt);
      if (chunk.trim()) stack[stack.length - 1].text += decodeXmlEntities(chunk);
    }

    if (cleaned.startsWith('<![CDATA[', lt)) {
      const cdataEnd = cleaned.indexOf(']]>', lt + 9);
      if (cdataEnd < 0) break;
      stack[stack.length - 1].text += cleaned.slice(lt + 9, cdataEnd);
      i = cdataEnd + 3;
      continue;
    }

    // Find matching '>' outside quotes
    let gt = lt + 1;
    let quote: string | null = null;
    while (gt < len) {
      const ch = cleaned[gt];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      gt += 1;
    }
    if (gt >= len) break;

    const rawTag = cleaned.slice(lt + 1, gt).trim();
    i = gt + 1;

    if (!rawTag || rawTag.startsWith('!')) continue;

    if (rawTag.startsWith('/')) {
      const closeTag = rawTag.slice(1).trim().split(/\s+/)[0];
      for (let s = stack.length - 1; s >= 1; s--) {
        if (stack[s].tag === closeTag) {
          stack.length = s;
          break;
        }
      }
      continue;
    }

    const selfClosing = rawTag.endsWith('/');
    const body = selfClosing ? rawTag.slice(0, -1).trim() : rawTag;
    const spaceIdx = body.search(/\s/);
    const tag = spaceIdx < 0 ? body : body.slice(0, spaceIdx);
    const attrText = spaceIdx < 0 ? '' : body.slice(spaceIdx + 1);
    const node: XmlNode = {
      tag,
      attrs: parseAttributes(attrText),
      children: [],
      text: '',
    };

    stack[stack.length - 1].children.push(node);
    if (!selfClosing) {
      stack.push(node);
    }
  }

  return root.children[0] ?? null;
}

function getChild(node: XmlNode | undefined, tag: string): XmlNode | undefined {
  return node?.children.find((c) => c.tag === tag);
}

function getChildren(node: XmlNode | undefined, tag: string): XmlNode[] {
  return node ? node.children.filter((c) => c.tag === tag) : [];
}

function getChildText(node: XmlNode | undefined, tag: string): string {
  return getChild(node, tag)?.text.trim() ?? '';
}

function clampToPlayableRange(midi: number): number {
  let out = midi;
  while (out < 36) out += 12;
  while (out > 96) out -= 12;
  return out;
}

interface RawXmlNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  staff: number;
  partIdx: number;
}

export function parseMusicXmlFile(
  xmlText: string,
  fileName = 'Imported Score',
): MusicXmlParseResult {
  if (fileName.toLowerCase().endsWith('.mxl') || xmlText.startsWith('PK')) {
    throw new Error(
      "Compressed .mxl files require async import (importScoreFile / unpackMxlArchive) — or export Uncompressed MusicXML (.musicxml) from MuseScore.",
    );
  }

  const root = parseXmlTree(xmlText);
  if (!root || root.tag !== 'score-partwise') {
    throw new Error(
      'Invalid MusicXML file (expected a <score-partwise> document). Export uncompressed .musicxml from MuseScore or Finale.',
    );
  }

  const workTitle = getChildText(getChild(root, 'work'), 'work-title');
  const movementTitle = getChildText(root, 'movement-title');
  const identification = getChild(root, 'identification');
  const composerNode = getChildren(identification, 'creator').find(
    (c) => !c.attrs.type || c.attrs.type === 'composer',
  );
  const composer = composerNode?.text.trim() || 'Imported .musicxml';

  const parts = getChildren(root, 'part');
  if (parts.length === 0) {
    throw new Error('No musical <part> elements found in this MusicXML file.');
  }

  let bpm = 100;
  let keyLabel = 'C Major';
  let globalBeatsPerBar = 4;
  let sawStaff2 = false;
  const rawNotes: RawXmlNote[] = [];

  parts.forEach((part, partIdx) => {
    let divisions = 1;
    let beatsPerBar = 4;
    let measureOriginBeats = 0;
    const activeTies = new Map<string, RawXmlNote>();

    const measures = getChildren(part, 'measure');
    for (const measure of measures) {
      let cursorDiv = 0;
      let lastNoteStartDiv = 0;
      let maxCursorDiv = 0;

      for (const el of measure.children) {
        if (el.tag === 'attributes') {
          const divVal = Number(getChildText(el, 'divisions'));
          if (Number.isFinite(divVal) && divVal > 0) {
            divisions = divVal;
          }

          const timeNode = getChild(el, 'time');
          if (timeNode) {
            const beatsVal = Number(getChildText(timeNode, 'beats'));
            const beatType = Number(getChildText(timeNode, 'beat-type'));
            if (Number.isFinite(beatsVal) && beatsVal > 0) {
              if (beatType === 8 && beatsVal % 3 === 0) {
                beatsPerBar = Math.max(2, Math.round(beatsVal / 2));
              } else {
                beatsPerBar = Math.max(1, Math.round(beatsVal));
              }
              if (partIdx === 0) globalBeatsPerBar = beatsPerBar;
            }
          }

          const keyNode = getChild(el, 'key');
          if (keyNode) {
            const fifthsVal = Number(getChildText(keyNode, 'fifths'));
            const mode = getChildText(keyNode, 'mode').toLowerCase();
            if (Number.isFinite(fifthsVal)) {
              const idx = Math.round(fifthsVal) + 7;
              if (idx >= 0 && idx < 15) {
                keyLabel = mode === 'minor' ? MINOR_KEY_NAMES[idx] : MAJOR_KEY_NAMES[idx];
              }
            }
          }
        } else if (el.tag === 'sound') {
          const tempoVal = Number(el.attrs.tempo);
          if (Number.isFinite(tempoVal) && tempoVal > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(tempoVal)));
          }
        } else if (el.tag === 'direction') {
          const soundNode = getChild(el, 'sound');
          const tempoVal = Number(soundNode?.attrs.tempo);
          if (Number.isFinite(tempoVal) && tempoVal > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(tempoVal)));
          } else {
            const dirType = getChild(el, 'direction-type');
            const metro = getChild(dirType, 'metronome');
            const perMin = Number(getChildText(metro, 'per-minute'));
            if (Number.isFinite(perMin) && perMin > 0) {
              bpm = Math.max(40, Math.min(220, Math.round(perMin)));
            }
          }
        } else if (el.tag === 'backup') {
          const dur = Number(getChildText(el, 'duration')) || 0;
          cursorDiv = Math.max(0, cursorDiv - dur);
        } else if (el.tag === 'forward') {
          const dur = Number(getChildText(el, 'duration')) || 0;
          cursorDiv += dur;
          maxCursorDiv = Math.max(maxCursorDiv, cursorDiv);
        } else if (el.tag === 'note') {
          if (getChild(el, 'grace')) continue;

          const durDiv = Number(getChildText(el, 'duration')) || 0;
          const isChord = Boolean(getChild(el, 'chord'));
          const isRest = Boolean(getChild(el, 'rest'));
          const staff = Number(getChildText(el, 'staff')) || 1;
          if (staff >= 2) sawStaff2 = true;

          const noteStartDiv = isChord ? lastNoteStartDiv : cursorDiv;
          if (!isChord) {
            lastNoteStartDiv = cursorDiv;
            cursorDiv += durDiv;
            maxCursorDiv = Math.max(maxCursorDiv, cursorDiv);
          }

          if (isRest) continue;
          const pitchNode = getChild(el, 'pitch');
          if (!pitchNode) continue; // skips <unpitched> percussion

          const step = getChildText(pitchNode, 'step').toUpperCase();
          const stepPc = STEP_TO_PC[step];
          const octave = Number(getChildText(pitchNode, 'octave'));
          if (stepPc === undefined || !Number.isFinite(octave)) continue;

          const alter = Number(getChildText(pitchNode, 'alter')) || 0;
          const midi = clampToPlayableRange((octave + 1) * 12 + stepPc + Math.round(alter));
          const durBeats = Math.max(0.15, durDiv / divisions);

          const ties = getChildren(el, 'tie');
          const hasTieStart = ties.some((t) => t.attrs.type === 'start');
          const hasTieStop = ties.some((t) => t.attrs.type === 'stop');
          const tieKey = `${partIdx}:${staff}:${midi}`;

          if (hasTieStop && activeTies.has(tieKey)) {
            const existing = activeTies.get(tieKey)!;
            existing.durationBeats += durBeats;
            if (!hasTieStart) activeTies.delete(tieKey);
            continue;
          }

          const rawNote: RawXmlNote = {
            midi,
            startBeat: measureOriginBeats + noteStartDiv / divisions,
            durationBeats: durBeats,
            staff,
            partIdx,
          };
          rawNotes.push(rawNote);
          if (hasTieStart) {
            activeTies.set(tieKey, rawNote);
          }
        }
      }

      measureOriginBeats += maxCursorDiv > 0 ? maxCursorDiv / divisions : beatsPerBar;
    }
  });

  if (rawNotes.length === 0) {
    throw new Error('No pitched notes found in this MusicXML score.');
  }

  // Hand assignment: prefer explicit staff 1/2, else highest-average part, else C4 split
  const partStats = new Map<number, { sum: number; count: number }>();
  for (const n of rawNotes) {
    const s = partStats.get(n.partIdx) ?? { sum: 0, count: 0 };
    s.sum += n.midi;
    s.count += 1;
    partStats.set(n.partIdx, s);
  }
  const partAvgs = Array.from(partStats.entries())
    .map(([partIdx, s]) => ({ partIdx, avg: s.sum / s.count }))
    .sort((a, b) => b.avg - a.avg);
  const hasMultiParts = !sawStaff2 && partAvgs.length >= 2;
  const highestPart = partAvgs[0]?.partIdx;

  const minBeat = Math.min(...rawNotes.map((n) => n.startBeat));
  rawNotes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  const trimmedCount = Math.max(0, rawNotes.length - MAX_NOTES);
  const sliced = trimmedCount > 0 ? rawNotes.slice(0, MAX_NOTES) : rawNotes;

  const notes: SongNoteEvent[] = sliced.map((n) => ({
    midi: n.midi,
    startBeat: Math.round((n.startBeat - minBeat) * 100) / 100,
    durationBeats: Math.max(0.15, Math.round(n.durationBeats * 100) / 100),
    hand: sawStaff2
      ? n.staff === 1
        ? 'rh'
        : 'lh'
      : hasMultiParts
        ? n.partIdx === highestPart
          ? 'rh'
          : 'lh'
        : n.midi >= 60
          ? 'rh'
          : 'lh',
  }));

  const totalBeats = Math.max(
    globalBeatsPerBar,
    Math.ceil(Math.max(...notes.map((n) => n.startBeat + n.durationBeats))),
  );
  const cleanFileName = fileName
    .replace(/\.(musicxml|xml|mxl)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    song: {
      id: `imported-mxml-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: workTitle || movementTitle || cleanFileName || 'Imported Score',
      composer,
      keyLabel,
      level: notes.length > 80 ? 'Intermediate' : 'Beginner',
      bpm,
      beatsPerBar: globalBeatsPerBar,
      totalBeats,
      notes,
    },
    partCount: parts.length,
    trimmedCount,
  };
}

export function parseMusicXmlDraft(
  xmlText: string,
  fileName = 'Imported Score',
  sourceKind: 'musicxml' | 'mxl' = 'musicxml',
): ParsedScoreDraft {
  const root = parseXmlTree(xmlText);
  if (!root || root.tag !== 'score-partwise') {
    throw new Error(
      'Invalid MusicXML file (expected a <score-partwise> document). Export uncompressed .musicxml from MuseScore or Finale.',
    );
  }

  const workTitle = getChildText(getChild(root, 'work'), 'work-title');
  const movementTitle = getChildText(root, 'movement-title');
  const identification = getChild(root, 'identification');
  const composerNode = getChildren(identification, 'creator').find(
    (c) => !c.attrs.type || c.attrs.type === 'composer',
  );
  const composer = composerNode?.text.trim() || `Imported .${sourceKind}`;

  // Map score-part id -> display name
  const partList = getChild(root, 'part-list');
  const partNameById = new Map<string, string>();
  for (const sp of getChildren(partList, 'score-part')) {
    const id = sp.attrs.id ?? '';
    const name = getChildText(sp, 'part-name');
    if (id && name) partNameById.set(id, name);
  }

  const parts = getChildren(root, 'part');
  if (parts.length === 0) {
    throw new Error('No musical <part> elements found in this MusicXML file.');
  }

  let bpm = 100;
  let keyLabel = 'C Major';
  let globalBeatsPerBar = 4;
  let sawMultiStaff = false;
  const rawNotes: RawXmlNote[] = [];

  parts.forEach((part, partIdx) => {
    let divisions = 1;
    let beatsPerBar = 4;
    let measureOriginBeats = 0;
    const activeTies = new Map<string, RawXmlNote>();

    for (const measure of getChildren(part, 'measure')) {
      let cursorDiv = 0;
      let lastNoteStartDiv = 0;
      let maxCursorDiv = 0;

      for (const el of measure.children) {
        if (el.tag === 'attributes') {
          const divVal = Number(getChildText(el, 'divisions'));
          if (Number.isFinite(divVal) && divVal > 0) divisions = divVal;

          const timeNode = getChild(el, 'time');
          if (timeNode) {
            const beatsVal = Number(getChildText(timeNode, 'beats'));
            const beatType = Number(getChildText(timeNode, 'beat-type'));
            if (Number.isFinite(beatsVal) && beatsVal > 0) {
              beatsPerBar =
                beatType === 8 && beatsVal % 3 === 0
                  ? Math.max(2, Math.round(beatsVal / 2))
                  : Math.max(1, Math.round(beatsVal));
              if (partIdx === 0) globalBeatsPerBar = beatsPerBar;
            }
          }

          const keyNode = getChild(el, 'key');
          if (keyNode) {
            const fifthsVal = Number(getChildText(keyNode, 'fifths'));
            const mode = getChildText(keyNode, 'mode').toLowerCase();
            if (Number.isFinite(fifthsVal)) {
              const idx = Math.round(fifthsVal) + 7;
              if (idx >= 0 && idx < 15) {
                keyLabel = mode === 'minor' ? MINOR_KEY_NAMES[idx] : MAJOR_KEY_NAMES[idx];
              }
            }
          }
        } else if (el.tag === 'sound') {
          const tempoVal = Number(el.attrs.tempo);
          if (Number.isFinite(tempoVal) && tempoVal > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(tempoVal)));
          }
        } else if (el.tag === 'direction') {
          const soundNode = getChild(el, 'sound');
          const tempoVal = Number(soundNode?.attrs.tempo);
          if (Number.isFinite(tempoVal) && tempoVal > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(tempoVal)));
          } else {
            const perMin = Number(
              getChildText(getChild(getChild(el, 'direction-type'), 'metronome'), 'per-minute'),
            );
            if (Number.isFinite(perMin) && perMin > 0) {
              bpm = Math.max(40, Math.min(220, Math.round(perMin)));
            }
          }
        } else if (el.tag === 'backup') {
          cursorDiv = Math.max(0, cursorDiv - (Number(getChildText(el, 'duration')) || 0));
        } else if (el.tag === 'forward') {
          cursorDiv += Number(getChildText(el, 'duration')) || 0;
          maxCursorDiv = Math.max(maxCursorDiv, cursorDiv);
        } else if (el.tag === 'note') {
          if (getChild(el, 'grace')) continue;
          const durDiv = Number(getChildText(el, 'duration')) || 0;
          const isChord = Boolean(getChild(el, 'chord'));
          const isRest = Boolean(getChild(el, 'rest'));
          const staff = Number(getChildText(el, 'staff')) || 1;
          if (staff >= 2) sawMultiStaff = true;

          const noteStartDiv = isChord ? lastNoteStartDiv : cursorDiv;
          if (!isChord) {
            lastNoteStartDiv = cursorDiv;
            cursorDiv += durDiv;
            maxCursorDiv = Math.max(maxCursorDiv, cursorDiv);
          }

          if (isRest) continue;
          const pitchNode = getChild(el, 'pitch');
          if (!pitchNode) continue;

          const step = getChildText(pitchNode, 'step').toUpperCase();
          const stepPc = STEP_TO_PC[step];
          const octave = Number(getChildText(pitchNode, 'octave'));
          if (stepPc === undefined || !Number.isFinite(octave)) continue;

          const alter = Number(getChildText(pitchNode, 'alter')) || 0;
          const midi = clampToPlayableRange((octave + 1) * 12 + stepPc + Math.round(alter));
          const durBeats = Math.max(0.15, durDiv / divisions);

          const ties = getChildren(el, 'tie');
          const hasTieStart = ties.some((t) => t.attrs.type === 'start');
          const hasTieStop = ties.some((t) => t.attrs.type === 'stop');
          const tieKey = `${partIdx}:${staff}:${midi}`;

          if (hasTieStop && activeTies.has(tieKey)) {
            activeTies.get(tieKey)!.durationBeats += durBeats;
            if (!hasTieStart) activeTies.delete(tieKey);
            continue;
          }

          const rawNote: RawXmlNote = {
            midi,
            startBeat: measureOriginBeats + noteStartDiv / divisions,
            durationBeats: durBeats,
            staff,
            partIdx,
          };
          rawNotes.push(rawNote);
          if (hasTieStart) activeTies.set(tieKey, rawNote);
        }
      }

      measureOriginBeats += maxCursorDiv > 0 ? maxCursorDiv / divisions : beatsPerBar;
    }
  });

  if (rawNotes.length === 0) {
    throw new Error('No pitched notes found in this MusicXML score.');
  }

  const groupKey = (n: RawXmlNote) =>
    sawMultiStaff ? `p${n.partIdx}:s${n.staff}` : `p${n.partIdx}`;

  const stats = new Map<
    string,
    { partIdx: number; staff: number; count: number; sum: number; min: number; max: number }
  >();
  for (const n of rawNotes) {
    const id = groupKey(n);
    const cur = stats.get(id) ?? {
      partIdx: n.partIdx,
      staff: n.staff,
      count: 0,
      sum: 0,
      min: n.midi,
      max: n.midi,
    };
    cur.count += 1;
    cur.sum += n.midi;
    cur.min = Math.min(cur.min, n.midi);
    cur.max = Math.max(cur.max, n.midi);
    stats.set(id, cur);
  }

  const sortedGroups = Array.from(stats.entries())
    .map(([id, s]) => ({ id, ...s, avg: s.sum / s.count }))
    .sort((a, b) => (sawMultiStaff ? a.partIdx - b.partIdx || a.staff - b.staff : b.avg - a.avg));

  const tracks: ScoreTrackInfo[] = sortedGroups.map((g, idx) => {
    const partIdAttr = parts[g.partIdx]?.attrs.id ?? '';
    const partLabel = partNameById.get(partIdAttr) || `Part ${g.partIdx + 1}`;
    const name = sawMultiStaff
      ? `${partLabel} — Staff ${g.staff} (${g.staff === 1 ? 'Treble' : 'Bass'})`
      : partLabel;
    const defaultHand: TrackHandAssignment = sawMultiStaff
      ? g.staff === 1
        ? 'rh'
        : 'lh'
      : sortedGroups.length === 1
        ? 'rh'
        : idx === 0
          ? 'rh'
          : idx === 1
            ? 'lh'
            : 'off';

    return {
      id: g.id,
      name,
      noteCount: g.count,
      minMidi: g.min,
      maxMidi: g.max,
      avgMidi: Math.round(g.avg * 10) / 10,
      defaultHand,
    };
  });

  const minBeat = Math.min(...rawNotes.map((n) => n.startBeat));
  const draftNotes: DraftRawNote[] = rawNotes.map((n) => ({
    midi: n.midi,
    startBeat: Math.round((n.startBeat - minBeat) * 100) / 100,
    durationBeats: Math.max(0.15, Math.round(n.durationBeats * 100) / 100),
    trackId: groupKey(n),
  }));

  const cleanFileName = fileName
    .replace(/\.(musicxml|xml|mxl)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    sourceKind,
    title: workTitle || movementTitle || cleanFileName || 'Imported Score',
    composer,
    keyLabel,
    bpm,
    beatsPerBar: globalBeatsPerBar,
    tracks,
    rawNotes: draftNotes,
    trimmedCount: Math.max(0, draftNotes.length - MAX_NOTES),
  };
}

/**
 * Generates a small 2-measure grand-staff MusicXML score for testing/demos:
 * G Major, 108 BPM, RH chord + F# sharp + tied note across barline, LH bass via <backup>.
 */
export function createDemoMusicXml(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work>
    <work-title>Crystal Demo Score</work-title>
  </work>
  <identification>
    <creator type="composer">Cadence Test Composer</creator>
  </identification>
  <part-list>
    <score-part id="P1"><part-name>Piano</part-name></score-part>
  </part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>4</divisions>
        <key><fifths>1</fifths><mode>major</mode></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
      </attributes>
      <direction placement="above">
        <sound tempo="108"/>
      </direction>
      <!-- RH: G4 + B4 simultaneous chord (2 beats), F#4 (1 beat), G4 tied into bar 2 (1 beat) -->
      <note>
        <pitch><step>G</step><octave>4</octave></pitch>
        <duration>8</duration><staff>1</staff>
      </note>
      <note>
        <chord/>
        <pitch><step>B</step><octave>4</octave></pitch>
        <duration>8</duration><staff>1</staff>
      </note>
      <note>
        <pitch><step>F</step><alter>1</alter><octave>4</octave></pitch>
        <duration>4</duration><staff>1</staff>
      </note>
      <note>
        <pitch><step>G</step><octave>4</octave></pitch>
        <duration>4</duration><tie type="start"/><staff>1</staff>
      </note>
      <backup><duration>16</duration></backup>
      <!-- LH: G3 whole note -->
      <note>
        <pitch><step>G</step><octave>3</octave></pitch>
        <duration>16</duration><staff>2</staff>
      </note>
    </measure>
    <measure number="2">
      <!-- Tied G4 continues 2 beats, then D5 2 beats -->
      <note>
        <pitch><step>G</step><octave>4</octave></pitch>
        <duration>8</duration><tie type="stop"/><staff>1</staff>
      </note>
      <note>
        <pitch><step>D</step><octave>5</octave></pitch>
        <duration>8</duration><staff>1</staff>
      </note>
      <backup><duration>16</duration></backup>
      <note>
        <pitch><step>D</step><octave>3</octave></pitch>
        <duration>16</duration><staff>2</staff>
      </note>
    </measure>
  </part>
</score-partwise>`;
}
