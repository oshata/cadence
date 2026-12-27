import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SongSheetView } from '../../components/SongSheetView';
import { sanitizePersistedState } from '../../hooks/useLocalProgress';
import { createDemoMusicXml, parseMusicXmlDraft } from '../musicXmlParser';
import { createDemoMxlBytes, unpackMxlArchive } from '../mxlUnpacker';
import { parseProfileBackup, serializeProfileBackup } from '../profileBackup';
import { buildSongFromDraft } from '../scoreImport';
import {
  calculateAttemptAccuracy,
  computeSongStars,
  findTopTrickySong,
  findTrickyBarRange,
  mergeSongMastery,
} from '../songMastery';
import { SONGS } from '../songs';

describe('Wave-6: compressed .mxl unpacker & multi-track hand picker', () => {
  it('unpacks both deflate-raw compressed and stored .mxl archives into multi-track drafts', async () => {
    const demoXml = createDemoMusicXml();

    for (const compressed of [true, false]) {
      const mxlBytes = await createDemoMxlBytes(demoXml, compressed);
      const unpacked = await unpackMxlArchive(mxlBytes);
      expect(unpacked.entryName).toBe('score.musicxml');
      expect(unpacked.xmlText).toContain('<work-title>Crystal Demo Score</work-title>');

      const draft = parseMusicXmlDraft(unpacked.xmlText, 'crystal.mxl', 'mxl');
      expect(draft.sourceKind).toBe('mxl');
      expect(draft.tracks.length).toBe(2);
      expect(draft.tracks[0].defaultHand).toBe('rh');
      expect(draft.tracks[1].defaultHand).toBe('lh');

      // Flip assignment / skip one track
      const rhOnly = buildSongFromDraft(draft, {
        [draft.tracks[0].id]: 'off',
        [draft.tracks[1].id]: 'rh',
      });
      expect(rhOnly.notes.length).toBe(draft.tracks[1].noteCount);
      expect(rhOnly.notes.every((n) => n.hand === 'rh')).toBe(true);

      // Skipping all tracks throws clear validation error
      expect(() =>
        buildSongFromDraft(draft, {
          [draft.tracks[0].id]: 'off',
          [draft.tracks[1].id]: 'off',
        }),
      ).toThrow(/at least one track/i);
    }
  });
});

describe('Wave-6: song mastery & tricky-bar coaching', () => {
  it('computes accuracy, stars, miss decay, and tricky bar ranges cleanly', () => {
    expect(calculateAttemptAccuracy(19, 1)).toBe(95);
    expect(calculateAttemptAccuracy(0, 0)).toBe(100);
    expect(computeSongStars(96, 100)).toBe(3);
    expect(computeSongStars(88, 90)).toBe(2);
    expect(computeSongStars(75, 70)).toBe(1);

    const first = mergeSongMastery(
      undefined,
      {
        songId: 'shoreline-celtic-waltz',
        accuracyPct: 82,
        tempoPct: 85,
        missedBars: { 4: 5, 1: 1 },
      },
      1000,
    );
    expect(first.completions).toBe(1);
    expect(first.stars).toBe(1);
    expect(first.missedByBar).toEqual({ 4: 5, 1: 1 });

    // Second run decays prior bar misses by floor(v * 0.6) -> bar 4 becomes 3, bar 1 becomes 0 (pruned)
    const second = mergeSongMastery(
      first,
      {
        songId: 'shoreline-celtic-waltz',
        accuracyPct: 97,
        tempoPct: 100,
        missedBars: { 4: 1 },
      },
      2000,
    );
    expect(second.completions).toBe(2);
    expect(second.stars).toBe(3);
    expect(second.bestAccuracyPct).toBe(97);
    expect(second.bestTempoPct).toBe(100);
    expect(second.missedByBar).toEqual({ 4: 4 });

    expect(findTrickyBarRange(second, 8)).toEqual({
      startBar: 3,
      endBar: 4,
      topBar: 4,
      misses: 4,
    });
    expect(
      findTopTrickySong({ 'shoreline-celtic-waltz': second }, SONGS),
    ).toMatchObject({
      songId: 'shoreline-celtic-waltz',
      startBar: 3,
      endBar: 4,
      misses: 4,
    });
  });
});

describe('Wave-6: profile backup & restore', () => {
  it('round-trips full persisted state and rejects invalid JSON/headers', () => {
    const sample = sanitizePersistedState({
      completedLessonIds: ['ff-descending-bass'],
      preset: 'sampled',
      rolledChordGrace: true,
      songMastery: {
        'crystal-prelude': {
          songId: 'crystal-prelude',
          completions: 1,
          bestAccuracyPct: 96,
          bestTempoPct: 100,
          stars: 3,
          missedByBar: { 2: 1 },
          lastPlayedAt: 12345,
        },
      },
    });

    const json = serializeProfileBackup(sample);
    const restored = parseProfileBackup(json, sanitizePersistedState);
    expect(restored.completedLessonIds).toEqual(['ff-descending-bass']);
    expect(restored.preset).toBe('sampled');
    expect(restored.songMastery['crystal-prelude']?.stars).toBe(3);

    expect(() => parseProfileBackup('{bad', sanitizePersistedState)).toThrow(/not valid JSON/i);
    expect(() => parseProfileBackup('{"app":"other","state":{}}', sanitizePersistedState)).toThrow(
      /not a Cadence profile backup/i,
    );
  });
});

describe('Wave-6: SongSheetView SSR smoke test', () => {
  it('renders accessible scrolling grand staff SVG cleanly', () => {
    const song = SONGS.find((s) => s.id === 'shoreline-celtic-waltz')!;
    const html = renderToStaticMarkup(
      <SongSheetView
        songTitle={song.title}
        notes={song.notes}
        currentBeat={0}
        beatsPerBar={3}
        totalBeats={song.totalBeats}
        loopEnabled={true}
        loopStartBeat={0}
        loopEndBeat={6}
        compact={true}
      />,
    );
    expect(html).toContain('class="song-sheet-svg"');
    expect(html).toContain('Bar 1');
    expect(html).toContain('Loop A');
  });
});
