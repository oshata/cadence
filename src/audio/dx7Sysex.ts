export interface Dx7Voice {
  index: number;
  name: string;
  algorithm: number; // 1..32
  feedback: number; // 0..7
  unpacked155: Uint8Array;
  singleSysex163: Uint8Array;
}

export interface ParsedDx7Sysex {
  kind: 'single' | 'bank';
  voices: Dx7Voice[];
  rawBankSysex?: Uint8Array;
}

export function dx7Checksum(payload: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < payload.length; i++) {
    sum += payload[i];
  }
  return (0 - sum) & 0x7f;
}

function readVoiceName(unpacked: Uint8Array): string {
  let out = '';
  for (let i = 145; i < 155; i++) {
    const ch = unpacked[i] & 0x7f;
    out += ch >= 32 && ch <= 126 ? String.fromCharCode(ch) : ' ';
  }
  return out.trim() || 'INIT VOICE';
}

export function unpackDx7Voice(packed128: Uint8Array): Uint8Array {
  if (packed128.length !== 128) {
    throw new Error(`Expected 128-byte packed DX7 voice, got ${packed128.length}.`);
  }
  const u = new Uint8Array(155);

  for (let op = 0; op < 6; op++) {
    const pOff = op * 17;
    const uOff = op * 21;
    // R1..R4, L1..L4, BP, LD, RD
    for (let j = 0; j < 11; j++) {
      u[uOff + j] = packed128[pOff + j] & 0x7f;
    }
    const lcRc = packed128[pOff + 11];
    u[uOff + 11] = lcRc & 0x03; // LC
    u[uOff + 12] = (lcRc >> 2) & 0x03; // RC

    const rsDet = packed128[pOff + 12];
    u[uOff + 13] = rsDet & 0x07; // RS
    u[uOff + 20] = (rsDet >> 3) & 0x0f; // DET

    const amsKvs = packed128[pOff + 13];
    u[uOff + 14] = amsKvs & 0x03; // AMS
    u[uOff + 15] = (amsKvs >> 2) & 0x07; // KVS

    u[uOff + 16] = packed128[pOff + 14] & 0x7f; // OL

    const pmFc = packed128[pOff + 15];
    u[uOff + 17] = pmFc & 0x01; // PM
    u[uOff + 18] = (pmFc >> 1) & 0x1f; // FC

    u[uOff + 19] = packed128[pOff + 16] & 0x7f; // FF
  }

  // Global parameters: pitch EG (8 bytes)
  for (let j = 0; j < 8; j++) {
    u[126 + j] = packed128[102 + j] & 0x7f;
  }
  u[134] = packed128[110] & 0x1f; // Algorithm (0..31)
  u[135] = packed128[111] & 0x07; // Feedback (0..7)
  u[136] = (packed128[111] >> 3) & 0x01; // OKS

  u[137] = packed128[112] & 0x7f; // LFS
  u[138] = packed128[113] & 0x7f; // LFD
  u[139] = packed128[114] & 0x7f; // PMD
  u[140] = packed128[115] & 0x7f; // AMD

  const lfoByte = packed128[116];
  u[141] = lfoByte & 0x01; // LSYNC
  u[142] = (lfoByte >> 1) & 0x07; // LWF
  u[143] = (lfoByte >> 4) & 0x07; // LPMS

  u[144] = packed128[117] & 0x7f; // TRNSP
  for (let j = 0; j < 10; j++) {
    u[145 + j] = packed128[118 + j] & 0x7f;
  }

  return u;
}

export function packDx7Voice(unpacked155: Uint8Array): Uint8Array {
  if (unpacked155.length !== 155) {
    throw new Error(`Expected 155-byte unpacked DX7 voice, got ${unpacked155.length}.`);
  }
  const p = new Uint8Array(128);

  for (let op = 0; op < 6; op++) {
    const pOff = op * 17;
    const uOff = op * 21;
    for (let j = 0; j < 11; j++) {
      p[pOff + j] = unpacked155[uOff + j] & 0x7f;
    }
    p[pOff + 11] = ((unpacked155[uOff + 12] & 0x03) << 2) | (unpacked155[uOff + 11] & 0x03);
    p[pOff + 12] = ((unpacked155[uOff + 20] & 0x0f) << 3) | (unpacked155[uOff + 13] & 0x07);
    p[pOff + 13] = ((unpacked155[uOff + 15] & 0x07) << 2) | (unpacked155[uOff + 14] & 0x03);
    p[pOff + 14] = unpacked155[uOff + 16] & 0x7f;
    p[pOff + 15] = ((unpacked155[uOff + 18] & 0x1f) << 1) | (unpacked155[uOff + 17] & 0x01);
    p[pOff + 16] = unpacked155[uOff + 19] & 0x7f;
  }

  for (let j = 0; j < 8; j++) {
    p[102 + j] = unpacked155[126 + j] & 0x7f;
  }
  p[110] = unpacked155[134] & 0x1f;
  p[111] = ((unpacked155[136] & 0x01) << 3) | (unpacked155[135] & 0x07);
  p[112] = unpacked155[137] & 0x7f;
  p[113] = unpacked155[138] & 0x7f;
  p[114] = unpacked155[139] & 0x7f;
  p[115] = unpacked155[140] & 0x7f;
  p[116] =
    ((unpacked155[143] & 0x07) << 4) |
    ((unpacked155[142] & 0x07) << 1) |
    (unpacked155[141] & 0x01);
  p[117] = unpacked155[144] & 0x7f;
  for (let j = 0; j < 10; j++) {
    p[118 + j] = unpacked155[145 + j] & 0x7f;
  }

  return p;
}

export function buildSingleVoiceSysex(unpacked155: Uint8Array, channel = 0): Uint8Array {
  const out = new Uint8Array(163);
  out[0] = 0xf0;
  out[1] = 0x43; // Yamaha ID
  out[2] = channel & 0x0f;
  out[3] = 0x00; // Format 0: 1 voice
  out[4] = 0x01; // Byte count MSB
  out[5] = 0x1b; // Byte count LSB (155 = 0x011B)
  out.set(unpacked155, 6);
  out[161] = dx7Checksum(unpacked155);
  out[162] = 0xf7;
  return out;
}

export function buildBankSysex(packedVoices32: readonly Uint8Array[], channel = 0): Uint8Array {
  if (packedVoices32.length !== 32) {
    throw new Error(`Expected 32 packed voices for DX7 bank, got ${packedVoices32.length}.`);
  }
  const payload = new Uint8Array(4096);
  for (let i = 0; i < 32; i++) {
    payload.set(packedVoices32[i], i * 128);
  }
  const out = new Uint8Array(4104);
  out[0] = 0xf0;
  out[1] = 0x43;
  out[2] = channel & 0x0f;
  out[3] = 0x09; // Format 9: 32-voice bulk bank
  out[4] = 0x20; // 4096 MSB
  out[5] = 0x00; // 4096 LSB
  out.set(payload, 6);
  out[4102] = dx7Checksum(payload);
  out[4103] = 0xf7;
  return out;
}

function makeVoiceFromUnpacked(index: number, unpacked155: Uint8Array): Dx7Voice {
  return {
    index,
    name: readVoiceName(unpacked155),
    algorithm: (unpacked155[134] & 0x1f) + 1,
    feedback: unpacked155[135] & 0x07,
    unpacked155,
    singleSysex163: buildSingleVoiceSysex(unpacked155, 0),
  };
}

export function parseDx7Sysex(bytes: Uint8Array): ParsedDx7Sysex {
  if (bytes.length === 163 && bytes[0] === 0xf0 && bytes[1] === 0x43 && bytes[162] === 0xf7) {
    const unpacked = bytes.slice(6, 161);
    return {
      kind: 'single',
      voices: [makeVoiceFromUnpacked(0, unpacked)],
    };
  }

  if (
    bytes.length === 4104 &&
    bytes[0] === 0xf0 &&
    bytes[1] === 0x43 &&
    bytes[3] === 0x09 &&
    bytes[4103] === 0xf7
  ) {
    const voices: Dx7Voice[] = [];
    for (let i = 0; i < 32; i++) {
      const packed = bytes.slice(6 + i * 128, 6 + (i + 1) * 128);
      voices.push(makeVoiceFromUnpacked(i, unpackDx7Voice(packed)));
    }
    return {
      kind: 'bank',
      voices,
      rawBankSysex: bytes,
    };
  }

  throw new Error(
    `Unsupported SysEx size (${bytes.length} bytes). Expected a 163-byte DX7 single voice or 4,104-byte 32-voice bank.`,
  );
}

interface OpSpec {
  rates: [number, number, number, number];
  levels: [number, number, number, number];
  ol: number;
  fc: number;
  ff?: number;
  det?: number;
  kvs?: number;
  rs?: number;
}

function craftVoice(
  index: number,
  name: string,
  algorithm1To32: number,
  feedback: number,
  ops: [OpSpec, OpSpec, OpSpec, OpSpec, OpSpec, OpSpec], // OP6..OP1
): Dx7Voice {
  const u = new Uint8Array(155);
  ops.forEach((op, opIdx) => {
    const off = opIdx * 21;
    u[off + 0] = op.rates[0];
    u[off + 1] = op.rates[1];
    u[off + 2] = op.rates[2];
    u[off + 3] = op.rates[3];
    u[off + 4] = op.levels[0];
    u[off + 5] = op.levels[1];
    u[off + 6] = op.levels[2];
    u[off + 7] = op.levels[3];
    u[off + 8] = 50; // BP
    u[off + 13] = op.rs ?? 2;
    u[off + 15] = op.kvs ?? 2;
    u[off + 16] = op.ol;
    u[off + 17] = 0; // Ratio mode
    u[off + 18] = op.fc;
    u[off + 19] = op.ff ?? 0;
    u[off + 20] = op.det ?? 7; // Center detune = 7
  });

  // Neutral pitch EG
  u[126] = 99;
  u[127] = 99;
  u[128] = 99;
  u[129] = 99;
  u[130] = 50;
  u[131] = 50;
  u[132] = 50;
  u[133] = 50;

  u[134] = (algorithm1To32 - 1) & 0x1f;
  u[135] = feedback & 0x07;
  u[136] = 1; // OKS
  u[137] = 35; // LFS
  u[138] = 0; // LFD
  u[139] = 0; // PMD
  u[140] = 0; // AMD
  u[141] = 1; // LSYNC
  u[142] = 0; // LWF triangle
  u[143] = 3; // LPMS
  u[144] = 24; // Transpose C3

  const padded = name.toUpperCase().padEnd(10, ' ').slice(0, 10);
  for (let i = 0; i < 10; i++) {
    u[145 + i] = padded.charCodeAt(i) & 0x7f;
  }

  return makeVoiceFromUnpacked(index, u);
}

const SILENT_OP: OpSpec = { rates: [99, 99, 99, 99], levels: [0, 0, 0, 0], ol: 0, fc: 1 };

export const STARTER_DX7_PATCHES: readonly Dx7Voice[] = [
  craftVoice(0, 'WARM EPNO', 5, 4, [
    { rates: [99, 62, 35, 56], levels: [99, 72, 0, 0], ol: 58, fc: 14, det: 8 },
    { rates: [95, 58, 32, 54], levels: [99, 64, 0, 0], ol: 90, fc: 1, det: 6 },
    { rates: [99, 55, 28, 52], levels: [99, 60, 0, 0], ol: 66, fc: 1, det: 9 },
    { rates: [95, 52, 26, 52], levels: [99, 62, 0, 0], ol: 96, fc: 1, det: 7 },
    { rates: [98, 48, 22, 50], levels: [99, 68, 0, 0], ol: 72, fc: 1, det: 8 },
    { rates: [96, 46, 20, 50], levels: [99, 66, 0, 0], ol: 99, fc: 1, det: 7 },
  ]),
  craftVoice(1, 'GLASS RHDS', 5, 3, [
    { rates: [99, 70, 40, 58], levels: [99, 54, 0, 0], ol: 68, fc: 14, det: 8 },
    { rates: [96, 55, 30, 54], levels: [99, 68, 0, 0], ol: 86, fc: 1, det: 6 },
    { rates: [99, 72, 42, 60], levels: [99, 58, 0, 0], ol: 54, fc: 7, det: 9 },
    { rates: [96, 50, 26, 54], levels: [99, 72, 0, 0], ol: 95, fc: 1, det: 7 },
    { rates: [98, 60, 32, 56], levels: [99, 64, 0, 0], ol: 62, fc: 2, det: 8 },
    { rates: [96, 48, 25, 52], levels: [99, 74, 0, 0], ol: 99, fc: 1, det: 7 },
  ]),
  craftVoice(2, 'FM GRAND', 1, 6, [
    { rates: [99, 60, 40, 62], levels: [99, 55, 0, 0], ol: 64, fc: 1, det: 7 },
    { rates: [98, 52, 34, 60], levels: [99, 62, 0, 0], ol: 78, fc: 1, det: 8 },
    { rates: [98, 58, 38, 60], levels: [99, 66, 0, 0], ol: 92, fc: 1, det: 7 },
    { rates: [99, 64, 42, 62], levels: [99, 52, 0, 0], ol: 68, fc: 3, det: 6 },
    { rates: [99, 50, 34, 58], levels: [99, 64, 0, 0], ol: 80, fc: 1, det: 8 },
    { rates: [97, 46, 30, 58], levels: [99, 70, 0, 0], ol: 99, fc: 1, det: 7 },
  ]),
  craftVoice(3, 'JAZZ ORGAN', 32, 3, [
    { rates: [99, 99, 99, 88], levels: [99, 99, 99, 0], ol: 74, fc: 4 },
    { rates: [99, 99, 99, 88], levels: [99, 99, 99, 0], ol: 78, fc: 3 },
    { rates: [99, 99, 99, 88], levels: [99, 99, 99, 0], ol: 86, fc: 2 },
    { rates: [99, 99, 99, 88], levels: [99, 99, 99, 0], ol: 96, fc: 1 },
    { rates: [99, 78, 55, 88], levels: [99, 40, 0, 0], ol: 76, fc: 3 },
    { rates: [99, 99, 99, 88], levels: [99, 99, 99, 0], ol: 84, fc: 1, ff: 50 },
  ]),
  craftVoice(4, 'VELVET PAD', 5, 5, [
    { rates: [42, 35, 30, 38], levels: [99, 86, 82, 0], ol: 62, fc: 1, det: 10 },
    { rates: [36, 32, 28, 36], levels: [99, 88, 86, 0], ol: 92, fc: 1, det: 4 },
    { rates: [44, 34, 28, 38], levels: [99, 84, 80, 0], ol: 58, fc: 2, det: 11 },
    { rates: [38, 30, 26, 34], levels: [99, 90, 88, 0], ol: 94, fc: 1, det: 3 },
    { rates: [40, 32, 28, 36], levels: [99, 82, 78, 0], ol: 60, fc: 1, det: 9 },
    { rates: [35, 28, 24, 32], levels: [99, 92, 90, 0], ol: 98, fc: 1, det: 6 },
  ]),
  craftVoice(5, 'SOLID BASS', 16, 6, [
    SILENT_OP,
    SILENT_OP,
    { rates: [99, 64, 48, 70], levels: [99, 54, 0, 0], ol: 78, fc: 2 },
    { rates: [99, 68, 46, 70], levels: [99, 62, 0, 0], ol: 82, fc: 1 },
    { rates: [99, 72, 50, 72], levels: [99, 48, 0, 0], ol: 86, fc: 0, ff: 50 },
    { rates: [99, 56, 40, 68], levels: [99, 72, 20, 0], ol: 99, fc: 0, ff: 50 },
  ]),
  craftVoice(6, 'CRYS BELL', 5, 4, [
    { rates: [99, 56, 30, 44], levels: [99, 52, 0, 0], ol: 74, fc: 7, det: 9 },
    { rates: [99, 48, 28, 42], levels: [99, 58, 0, 0], ol: 94, fc: 2, det: 6 },
    { rates: [99, 64, 34, 48], levels: [99, 44, 0, 0], ol: 66, fc: 11, det: 8 },
    { rates: [99, 44, 24, 40], levels: [99, 66, 0, 0], ol: 96, fc: 1, det: 7 },
    { rates: [99, 52, 28, 44], levels: [99, 48, 0, 0], ol: 62, fc: 3, det: 10 },
    { rates: [99, 40, 22, 38], levels: [99, 70, 0, 0], ol: 99, fc: 1, det: 5 },
  ]),
  craftVoice(7, 'CELT HARP', 1, 5, [
    { rates: [99, 66, 38, 52], levels: [99, 42, 0, 0], ol: 68, fc: 2, det: 8 },
    { rates: [99, 58, 34, 48], levels: [99, 54, 0, 0], ol: 82, fc: 1, det: 6 },
    { rates: [98, 46, 26, 44], levels: [99, 60, 0, 0], ol: 94, fc: 1, det: 7 },
    { rates: [99, 72, 42, 54], levels: [99, 36, 0, 0], ol: 64, fc: 3, det: 9 },
    { rates: [99, 54, 30, 46], levels: [99, 52, 0, 0], ol: 76, fc: 1, det: 8 },
    { rates: [97, 42, 24, 42], levels: [99, 64, 0, 0], ol: 99, fc: 1, det: 7 },
  ]),
  craftVoice(8, 'CHRONO PAD', 5, 3, [
    { rates: [34, 28, 22, 30], levels: [99, 88, 84, 0], ol: 58, fc: 1, det: 11 },
    { rates: [28, 24, 20, 28], levels: [99, 92, 90, 0], ol: 94, fc: 1, det: 3 },
    { rates: [36, 28, 22, 30], levels: [99, 84, 80, 0], ol: 54, fc: 2, det: 12 },
    { rates: [30, 24, 20, 26], levels: [99, 90, 88, 0], ol: 92, fc: 1, det: 4 },
    { rates: [32, 26, 22, 28], levels: [99, 86, 82, 0], ol: 60, fc: 1, det: 9 },
    { rates: [26, 22, 18, 26], levels: [99, 94, 92, 0], ol: 98, fc: 1, det: 6 },
  ]),
  craftVoice(9, 'VAPOR EP', 5, 4, [
    { rates: [99, 64, 34, 52], levels: [99, 62, 0, 0], ol: 66, fc: 14, det: 10 },
    { rates: [96, 52, 28, 48], levels: [99, 72, 0, 0], ol: 92, fc: 1, det: 4 },
    { rates: [99, 58, 30, 50], levels: [99, 60, 0, 0], ol: 58, fc: 1, det: 11 },
    { rates: [96, 48, 26, 48], levels: [99, 74, 0, 0], ol: 96, fc: 1, det: 3 },
    { rates: [98, 54, 28, 50], levels: [99, 66, 0, 0], ol: 64, fc: 2, det: 9 },
    { rates: [95, 44, 22, 46], levels: [99, 76, 0, 0], ol: 99, fc: 1, det: 7 },
  ]),
  craftVoice(10, 'NEON BRASS', 22, 7, [
    { rates: [68, 54, 42, 60], levels: [99, 86, 80, 0], ol: 84, fc: 1, det: 9 },
    { rates: [76, 60, 48, 62], levels: [99, 90, 86, 0], ol: 90, fc: 1, det: 5 },
    { rates: [72, 58, 46, 62], levels: [99, 88, 84, 0], ol: 86, fc: 2, det: 10 },
    { rates: [78, 60, 48, 64], levels: [99, 92, 88, 0], ol: 94, fc: 1, det: 6 },
    { rates: [66, 52, 42, 58], levels: [99, 84, 78, 0], ol: 76, fc: 1, det: 8 },
    { rates: [80, 62, 50, 64], levels: [99, 94, 90, 0], ol: 99, fc: 1, det: 7 },
  ]),
  craftVoice(11, 'MALL BELLS', 5, 3, [
    { rates: [99, 60, 32, 42], levels: [99, 48, 0, 0], ol: 72, fc: 11, det: 9 },
    { rates: [99, 46, 26, 40], levels: [99, 60, 0, 0], ol: 92, fc: 2, det: 5 },
    { rates: [99, 66, 36, 46], levels: [99, 44, 0, 0], ol: 62, fc: 7, det: 10 },
    { rates: [99, 42, 24, 38], levels: [99, 68, 0, 0], ol: 96, fc: 1, det: 7 },
    { rates: [99, 54, 30, 44], levels: [99, 50, 0, 0], ol: 58, fc: 4, det: 8 },
    { rates: [99, 38, 22, 36], levels: [99, 72, 0, 0], ol: 99, fc: 1, det: 6 },
  ]),
  craftVoice(12, 'DREAM PAD', 5, 5, [
    { rates: [26, 22, 18, 24], levels: [99, 90, 86, 0], ol: 58, fc: 2, det: 12 },
    { rates: [22, 20, 16, 22], levels: [99, 94, 92, 0], ol: 94, fc: 1, det: 2 },
    { rates: [28, 22, 18, 24], levels: [99, 88, 84, 0], ol: 54, fc: 1, det: 11 },
    { rates: [24, 20, 16, 22], levels: [99, 92, 90, 0], ol: 94, fc: 1, det: 3 },
    { rates: [28, 24, 20, 26], levels: [99, 86, 82, 0], ol: 60, fc: 3, det: 10 },
    { rates: [20, 18, 15, 20], levels: [99, 96, 94, 0], ol: 98, fc: 1, det: 6 },
  ]),
  craftVoice(13, 'CYBER BASS', 16, 7, [
    SILENT_OP,
    SILENT_OP,
    { rates: [99, 68, 50, 74], levels: [99, 48, 0, 0], ol: 84, fc: 3 },
    { rates: [99, 72, 48, 74], levels: [99, 58, 0, 0], ol: 86, fc: 1 },
    { rates: [99, 76, 52, 76], levels: [99, 44, 0, 0], ol: 88, fc: 0, ff: 50 },
    { rates: [99, 58, 42, 70], levels: [99, 74, 24, 0], ol: 99, fc: 0, ff: 50 },
  ]),
  craftVoice(14, 'DX7 PLUCK', 1, 6, [
    { rates: [99, 74, 48, 66], levels: [99, 32, 0, 0], ol: 74, fc: 2, det: 8 },
    { rates: [99, 68, 44, 62], levels: [99, 42, 0, 0], ol: 84, fc: 1, det: 6 },
    { rates: [99, 60, 38, 58], levels: [99, 52, 0, 0], ol: 94, fc: 1, det: 7 },
    { rates: [99, 78, 52, 68], levels: [99, 28, 0, 0], ol: 70, fc: 3, det: 9 },
    { rates: [99, 64, 42, 60], levels: [99, 44, 0, 0], ol: 78, fc: 1, det: 8 },
    { rates: [99, 54, 34, 56], levels: [99, 58, 0, 0], ol: 99, fc: 1, det: 7 },
  ]),
];

const DX7_CARRIERS: Readonly<Record<number, number[]>> = {
  1: [1, 3], 2: [1, 3], 3: [1, 4], 4: [1, 4], 5: [1, 3, 5], 6: [1, 3, 5],
  7: [1, 3], 8: [1, 3], 9: [1, 3], 10: [1, 4], 11: [1, 4], 12: [1, 3],
  13: [1, 3], 14: [1, 3], 15: [1, 3], 16: [1], 17: [1], 18: [1],
  19: [1, 4, 5], 20: [1, 2, 4], 21: [1, 2, 4, 5], 22: [1, 3, 4, 5],
  23: [1, 2, 4, 5], 24: [1, 2, 3, 4, 5], 25: [1, 2, 3, 4, 5], 26: [1, 2, 4],
  27: [1, 2, 4], 28: [1, 3, 6], 29: [1, 2, 3, 5], 30: [1, 2, 3, 5],
  31: [1, 2, 3, 4, 5], 32: [1, 2, 3, 4, 5, 6],
};

export function getDx7AlgorithmInfo(alg1To32: number): { carriers: number[]; summary: string } {
  const clamped = Math.max(1, Math.min(32, Math.round(alg1To32)));
  const carriers = DX7_CARRIERS[clamped] ?? [1];
  const label = carriers.map((c) => `OP${c}`).join(', ');
  const summary =
    clamped === 32
      ? 'Additive organ mode — all 6 operators sound independently.'
      : clamped === 5 || clamped === 6
        ? 'Classic E.Piano layout — 3 parallel modulator→carrier pairs.'
        : clamped === 16 || clamped === 17 || clamped === 18
          ? 'Single carrier shaped by multiple parallel modulators (great for punchy bass/leads).'
          : `${carriers.length} carrier${carriers.length === 1 ? '' : 's'} outputting audio.`;
  return { carriers, summary: `Carriers: ${label}. ${summary}` };
}

export interface Dx7OperatorParams {
  r1: number;
  r2: number;
  r3: number;
  r4: number;
  l1: number;
  l2: number;
  l3: number;
  l4: number;
  ol: number;
  fc: number;
  ff: number;
  kvs: number;
  det: number;
}

export function readDx7Operator(unpacked155: Uint8Array, opIndexZeroBased: number): Dx7OperatorParams {
  const off = Math.max(0, Math.min(5, opIndexZeroBased)) * 21;
  return {
    r1: unpacked155[off + 0],
    r2: unpacked155[off + 1],
    r3: unpacked155[off + 2],
    r4: unpacked155[off + 3],
    l1: unpacked155[off + 4],
    l2: unpacked155[off + 5],
    l3: unpacked155[off + 6],
    l4: unpacked155[off + 7],
    ol: unpacked155[off + 16],
    fc: unpacked155[off + 18],
    ff: unpacked155[off + 19],
    kvs: unpacked155[off + 15],
    det: unpacked155[off + 20],
  };
}

export function mutateDx7Voice(
  voice: Dx7Voice,
  patch: {
    name?: string;
    algorithm?: number;
    feedback?: number;
    operatorIndex?: number;
    operatorPatch?: Partial<Pick<Dx7OperatorParams, 'r1' | 'r2' | 'r4' | 'ol' | 'fc' | 'kvs'>>;
  },
): Dx7Voice {
  const u = new Uint8Array(voice.unpacked155);

  if (patch.algorithm !== undefined) {
    u[134] = Math.max(0, Math.min(31, Math.round(patch.algorithm) - 1)) & 0x1f;
  }
  if (patch.feedback !== undefined) {
    u[135] = Math.max(0, Math.min(7, Math.round(patch.feedback))) & 0x07;
  }
  if (patch.name !== undefined) {
    const padded = patch.name.toUpperCase().padEnd(10, ' ').slice(0, 10);
    for (let i = 0; i < 10; i++) {
      const code = padded.charCodeAt(i);
      u[145 + i] = code >= 32 && code <= 126 ? code : 32;
    }
  }
  if (patch.operatorIndex !== undefined && patch.operatorPatch) {
    const off = Math.max(0, Math.min(5, patch.operatorIndex)) * 21;
    const op = patch.operatorPatch;
    if (op.r1 !== undefined) u[off + 0] = Math.max(0, Math.min(99, Math.round(op.r1)));
    if (op.r2 !== undefined) u[off + 1] = Math.max(0, Math.min(99, Math.round(op.r2)));
    if (op.r4 !== undefined) u[off + 3] = Math.max(0, Math.min(99, Math.round(op.r4)));
    if (op.kvs !== undefined) u[off + 15] = Math.max(0, Math.min(7, Math.round(op.kvs)));
    if (op.ol !== undefined) u[off + 16] = Math.max(0, Math.min(99, Math.round(op.ol)));
    if (op.fc !== undefined) u[off + 18] = Math.max(0, Math.min(31, Math.round(op.fc)));
  }

  return makeVoiceFromUnpacked(voice.index, u);
}
