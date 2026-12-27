import { describe, expect, it } from 'vitest';
import { createDemoMidiBytes, parseMidiFile } from '../midiFileParser';

describe('midiFileParser', () => {
  it('parses Format 0 MIDI file with VLQ, running status, tempo, and key signature', () => {
    const bytes = createDemoMidiBytes();
    const res = parseMidiFile(bytes, 'my_arpeggio.mid');

    expect(res.trackCount).toBe(1);
    expect(res.song.title).toBe('my arpeggio');
    expect(res.song.bpm).toBe(120);
    expect(res.song.keyLabel).toBe('C Major');
    expect(res.song.notes.map((n) => n.midi)).toEqual([60, 64, 67]);
    expect(res.song.notes[0].startBeat).toBe(0);
    expect(res.song.notes[1].startBeat).toBe(1);
    expect(res.song.notes[2].startBeat).toBe(2);
    expect(res.trimmedCount).toBe(0);
  });

  it('rejects invalid headers and filters GM percussion channel 10', () => {
    expect(() => parseMidiFile(new Uint8Array([0, 1, 2, 3]))).toThrow();
    expect(() =>
      parseMidiFile(new TextEncoder().encode('RIFF0000WAVEfmt ')),
    ).toThrow(/Invalid MIDI header/);

    // Format 1 with drum track (channel 9) + melodic track (channel 0) + bass track (channel 1)
    const trkRh = [
      0x00, 0x90, 72, 100, 0x83, 0x60, 0x80, 72, 0, // C5
      0x00, 0x99, 36, 110, 0x83, 0x60, 0x89, 36, 0, // Drum kick (ignored)
      0x00, 0xff, 0x2f, 0x00,
    ];
    const trkLh = [
      0x00, 0x91, 48, 90, 0x83, 0x60, 0x81, 48, 0, // C3
      0x00, 0xff, 0x2f, 0x00,
    ];
    const makeTrack = (data: number[]) => [
      0x4d, 0x54, 0x72, 0x6b,
      0, 0, (data.length >> 8) & 0xff, data.length & 0xff,
      ...data,
    ];
    const midi = new Uint8Array([
      0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, 0x01, 0xe0,
      ...makeTrack(trkRh),
      ...makeTrack(trkLh),
    ]);

    const res = parseMidiFile(midi, 'duo.mid');
    expect(res.trackCount).toBe(2);
    expect(res.song.notes.length).toBe(2); // Drum filtered out
    const high = res.song.notes.find((n) => n.midi === 72)!;
    const low = res.song.notes.find((n) => n.midi === 48)!;
    expect(high.hand).toBe('rh');
    expect(low.hand).toBe('lh');
  });
});
