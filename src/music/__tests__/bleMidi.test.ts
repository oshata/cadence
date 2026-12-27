import { describe, expect, it } from 'vitest';
import { encodeBleMidiPacket, parseBleMidiPacket } from '../../audio/bleMidi';

describe('BLE-MIDI codec', () => {
  it('round-trips single Note On and Note Off packets', () => {
    const onPacket = encodeBleMidiPacket(0x90, 60, 102, 1234);
    expect(onPacket[0] & 0x80).toBe(0x80);
    expect(onPacket[1] & 0x80).toBe(0x80);
    const parsedOn = parseBleMidiPacket(onPacket);
    expect(parsedOn).toEqual([
      { status: 0x90, command: 0x90, channel: 0, data1: 60, data2: 102 },
    ]);

    const offPacket = encodeBleMidiPacket(0x80, 60, 0, 1250);
    const parsedOff = parseBleMidiPacket(offPacket);
    expect(parsedOff).toEqual([
      { status: 0x80, command: 0x80, channel: 0, data1: 60, data2: 0 },
    ]);
  });

  it('parses multi-note chords using running status inside a single BLE packet', () => {
    // Header 0x80, ts 0x81, NoteOn 0x90, C4(60) 100, E4(64) 98, G4(67) 96
    const chordBytes = new Uint8Array([0x80, 0x81, 0x90, 60, 100, 64, 98, 67, 96]);
    const parsed = parseBleMidiPacket(chordBytes);
    expect(parsed).toEqual([
      { status: 0x90, command: 0x90, channel: 0, data1: 60, data2: 100 },
      { status: 0x90, command: 0x90, channel: 0, data1: 64, data2: 98 },
      { status: 0x90, command: 0x90, channel: 0, data1: 67, data2: 96 },
    ]);
  });

  it('parses CC64 sustain and skips SysEx and realtime bytes', () => {
    const packet = new Uint8Array([
      0x80,
      0x82,
      0xf0,
      0x7e,
      0x7f,
      0x06,
      0x01,
      0xf7,
      0xf8, // timing clock realtime
      0x83,
      0xb0,
      64,
      127,
    ]);
    const parsed = parseBleMidiPacket(packet);
    expect(parsed).toEqual([
      { status: 0xb0, command: 0xb0, channel: 0, data1: 64, data2: 127 },
    ]);
  });
});
