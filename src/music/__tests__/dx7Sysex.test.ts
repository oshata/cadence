import { describe, expect, it } from 'vitest';
import {
  STARTER_DX7_PATCHES,
  buildBankSysex,
  dx7Checksum,
  packDx7Voice,
  parseDx7Sysex,
  unpackDx7Voice,
} from '../../audio/dx7Sysex';

describe('dx7Sysex', () => {
  it('verifies all 15 starter patches (including JRPG & Vaporwave packs) have valid 163-byte framing and checksums', () => {
    expect(STARTER_DX7_PATCHES.length).toBe(15);
    const names = STARTER_DX7_PATCHES.map((p) => p.name);
    expect(names).toContain('CRYS BELL');
    expect(names).toContain('CELT HARP');
    expect(names).toContain('CHRONO PAD');

    for (const v of STARTER_DX7_PATCHES) {
      expect(v.singleSysex163.length).toBe(163);
      expect(v.singleSysex163[0]).toBe(0xf0);
      expect(v.singleSysex163[1]).toBe(0x43);
      expect(v.singleSysex163[3]).toBe(0x00);
      expect(v.singleSysex163[4]).toBe(0x01);
      expect(v.singleSysex163[5]).toBe(0x1b);
      expect(v.singleSysex163[162]).toBe(0xf7);
      expect(v.singleSysex163[161]).toBe(dx7Checksum(v.unpacked155));

      const reparsed = parseDx7Sysex(v.singleSysex163);
      expect(reparsed.kind).toBe('single');
      expect(reparsed.voices[0].name).toBe(v.name);
      expect(reparsed.voices[0].algorithm).toBe(v.algorithm);
    }
  });

  it('round-trips pack/unpack and 4,104-byte 32-voice bank parsing accurately', () => {
    const sample = STARTER_DX7_PATCHES[0];
    const packed = packDx7Voice(sample.unpacked155);
    expect(packed.length).toBe(128);
    const unpacked = unpackDx7Voice(packed);
    expect(unpacked.length).toBe(155);
    expect(unpacked[134]).toBe(sample.unpacked155[134]); // algorithm
    expect(unpacked[135]).toBe(sample.unpacked155[135]); // feedback
    expect(unpacked.slice(145, 155)).toEqual(sample.unpacked155.slice(145, 155));

    const voices32 = Array.from({ length: 32 }, (_, i) =>
      packDx7Voice(STARTER_DX7_PATCHES[i % STARTER_DX7_PATCHES.length].unpacked155),
    );
    const bank = buildBankSysex(voices32, 0);
    expect(bank.length).toBe(4104);
    expect(bank[0]).toBe(0xf0);
    expect(bank[3]).toBe(0x09);
    expect(bank[4103]).toBe(0xf7);

    const parsedBank = parseDx7Sysex(bank);
    expect(parsedBank.kind).toBe('bank');
    expect(parsedBank.voices.length).toBe(32);
    expect(parsedBank.voices[0].name).toBe('WARM EPNO');
    expect(parsedBank.voices[1].name).toBe('GLASS RHDS');
    expect(parsedBank.voices[2].name).toBe('FM GRAND');
    expect(parsedBank.voices[3].algorithm).toBe(32);
  });
});
