import { describe, expect, it } from 'vitest';
import { buildSongChunks, JAM_SPEEDS } from '../beginnerCoach';
import { SONGS } from '../songs';

describe('Wave-18 Chunk Coach, Jam Speeds & New Starter Songs', () => {
  it('splits songs cleanly into 4-bar learning chunks', () => {
    expect(buildSongChunks(8, 4)).toEqual([
      { index: 0, label: 'Part 1', startBar: 1, endBar: 4 },
      { index: 1, label: 'Part 2', startBar: 5, endBar: 8 },
    ]);
    expect(buildSongChunks(10, 4)).toEqual([
      { index: 0, label: 'Part 1', startBar: 1, endBar: 4 },
      { index: 1, label: 'Part 2', startBar: 5, endBar: 8 },
      { index: 2, label: 'Part 3', startBar: 9, endBar: 10 },
    ]);
  });

  it('defines Slow, Medium, and Upbeat jam speeds in descending millisecond order', () => {
    expect(JAM_SPEEDS.map((s) => s.id)).toEqual(['slow', 'medium', 'upbeat']);
    expect(JAM_SPEEDS[0].chordMs).toBeGreaterThan(JAM_SPEEDS[1].chordMs);
    expect(JAM_SPEEDS[1].chordMs).toBeGreaterThan(JAM_SPEEDS[2].chordMs);
  });

  it('includes Starlight Fountain, Windmill Meadow Waltz, and Rainy Window Lo-Fi as Beginner songs', () => {
    for (const id of ['starlight-fountain', 'windmill-meadow-waltz', 'rainy-window-lofi']) {
      const song = SONGS.find((s) => s.id === id);
      expect(song).toBeDefined();
      expect(song?.level).toBe('Beginner');
    }
  });
});
