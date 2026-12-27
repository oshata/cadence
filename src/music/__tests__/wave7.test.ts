import { describe, expect, it } from 'vitest';
import { encodeWavPcm16 } from '../../audio/wavRecorder';
import { classifyVelocity } from '../dynamics';
import { computeFlowAccuracy, createEmptyFlowScore, evaluateFlowTiming } from '../flowScoring';
import { parseMidiDraft, parseMidiFile } from '../midiFileParser';
import {
  analyzeSongHarmony,
  computeEasyKeyShift,
  parseKeyLabel,
  transposeSong,
} from '../songAnalysis';
import { SONGS } from '../songs';

describe('Wave-7: Flow Mode timing & accuracy scoring', () => {
  it('rates timing offsets accurately and computes weighted flow accuracy', () => {
    expect(evaluateFlowTiming(0).rating).toBe('perfect');
    expect(evaluateFlowTiming(-75).rating).toBe('perfect');
    expect(evaluateFlowTiming(140).rating).toBe('good');
    expect(evaluateFlowTiming(-220).rating).toBe('early');
    expect(evaluateFlowTiming(240).rating).toBe('late');

    const empty = createEmptyFlowScore(10);
    expect(computeFlowAccuracy(empty)).toBe(100);
    expect(
      computeFlowAccuracy({ perfect: 8, good: 1, offTiming: 1, missed: 0 }),
    ).toBeGreaterThanOrEqual(95);
    expect(
      computeFlowAccuracy({ perfect: 5, good: 0, offTiming: 0, missed: 5 }),
    ).toBe(50);
  });
});

describe('Wave-7: Song Harmony Analyzer & Transposition', () => {
  it('parses keys, computes easy-key shifts, transposes notes cleanly, and analyzes harmony', () => {
    expect(parseKeyLabel('G Major')).toEqual({ rootPc: 7, mode: 'major' });
    expect(parseKeyLabel('E Dorian')).toEqual({ rootPc: 4, mode: 'minor' });
    expect(computeEasyKeyShift('G Major')).toBe(5); // G -> C (+5)
    expect(computeEasyKeyShift('D Minor')).toBe(-5); // D -> A (-5)
    expect(computeEasyKeyShift('C Major')).toBe(0);

    const starlight = SONGS.find((s) => s.id === 'starlight-ballad')!;
    const shifted = transposeSong(starlight, 5);
    expect(shifted.keyLabel).toBe('C Major');
    expect(shifted.notes.length).toBe(starlight.notes.length);
    expect(shifted.notes[0].midi).toBe(starlight.notes[0].midi + 5);

    const analysis = analyzeSongHarmony(shifted);
    expect(analysis.bars.length).toBe(8);
    expect(analysis.leadSheetText).toContain('[Starlight Piano Ballad (FF-Style)]');
    expect(analysis.leadSheetText).toContain('|');

    const airship = SONGS.find((s) => s.id === 'airship-overture')!;
    const airshipAnalysis = analyzeSongHarmony(airship);
    expect(airshipAnalysis.summary).toMatch(/♭VI–♭VII–I/);
  });
});

describe('Wave-7: WAV PCM16 encoder, velocity dynamics & MIDI CC64 sustain', () => {
  it('encodes valid 44-byte RIFF/WAVE PCM16 header and stereo samples', () => {
    const left = new Float32Array([0, 0.5, -0.5, 1]);
    const right = new Float32Array([0, -0.5, 0.5, -1]);
    const wav = encodeWavPcm16(left, right, 48000);
    expect(wav.length).toBe(44 + 4 * 4);
    expect(new TextDecoder().decode(wav.subarray(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(wav.subarray(8, 12))).toBe('WAVE');
    const view = new DataView(wav.buffer);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // Stereo
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint32(40, true)).toBe(16);
  });

  it('classifies MIDI velocities into musical dynamics pp through ff', () => {
    expect(classifyVelocity(0.15).marking).toBe('pp');
    expect(classifyVelocity(0.32).marking).toBe('p');
    expect(classifyVelocity(0.48).marking).toBe('mp');
    expect(classifyVelocity(0.65).marking).toBe('mf');
    expect(classifyVelocity(0.82).marking).toBe('f');
    expect(classifyVelocity(0.95).marking).toBe('ff');
  });

  it('captures MIDI CC64 sustain pedal intervals alongside notes', () => {
    // Format 0, 480 PPQ: CC64 down at beat 0, C4 note 0..2, CC64 up at beat 2
    const track = [
      0x00, 0xb0, 64, 127, // Pedal down at 0
      0x00, 0x90, 60, 100, // C4 on at 0
      0x87, 0x40, 0x80, 60, 0, // C4 off at 960 (2 beats)
      0x00, 0xb0, 64, 0, // Pedal up at 960 (2 beats)
      0x00, 0xff, 0x2f, 0x00,
    ];
    const midi = new Uint8Array([
      0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0,
      0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length,
      ...track,
    ]);
    const parsed = parseMidiFile(midi, 'pedal_test.mid');
    expect(parsed.song.pedalEvents).toEqual([{ startBeat: 0, endBeat: 2 }]);
    const draft = parseMidiDraft(midi, 'pedal_test.mid');
    expect(draft.pedalEvents).toEqual([{ startBeat: 0, endBeat: 2 }]);
  });
});
