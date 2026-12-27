import { describe, expect, it } from 'vitest';
import { STARTER_DX7_PATCHES } from '../../audio/dx7Sysex';
import { detectPedalDoubleTap, isLowestTwoKeysCombo } from '../handsFree';
import {
  JAM_VIBES,
  evaluateImprovNote,
  resolveImprovBarGuide,
} from '../improv';
import {
  buildShareUrl,
  compactRiffNotesForShare,
  decodeShareHash,
  encodeSharePayload,
} from '../shareLinks';
import { SONGS, simplifySongArrangement } from '../songs';

describe('Wave 10: Live Improv & Soloing Playground', () => {
  it('resolves jam vibes with dynamic 3rd & 7th guide tones and evaluates solo notes', () => {
    expect(JAM_VIBES.length).toBe(5);
    const vibe = JAM_VIBES[0]; // Vaporwave Midnight (Dm9)
    const guide = resolveImprovBarGuide(vibe, 0);
    expect(guide.step.symbol).toBe('Dm9');
    expect(guide.guideTonePcs.has(5)).toBe(true); // F (b3)
    expect(guide.guideTonePcs.has(0)).toBe(true); // C (b7)

    expect(evaluateImprovNote(65, guide)).toBe('guide'); // F4
    expect(evaluateImprovNote(62, guide)).toBe('scale'); // D4
    expect(evaluateImprovNote(61, guide)).toBe('outside'); // C#4
  });
});

describe('Wave 10: Vaporwave/JRPG Song Pack & Easy Bass Arrangement', () => {
  it('includes at least 19 built-in songs including Vaporwave/City Pop and JRPG etudes', () => {
    expect(SONGS.length).toBeGreaterThanOrEqual(22);
    expect(SONGS.filter((s) => s.category === 'vaporwave').length).toBeGreaterThanOrEqual(3);
    expect(SONGS.filter((s) => s.category === 'jrpg').length).toBeGreaterThanOrEqual(13);
    expect(SONGS.some((s) => s.id === 'midnight-mall-1989')).toBe(true);
    expect(SONGS.some((s) => s.id === 'melancholy-ruins-nocturne')).toBe(true);
  });

  it('simplifies dense left-hand patterns into 1 bass anchor per bar in Easy mode', () => {
    const dense = SONGS.find((s) => s.id === 'melancholy-ruins-nocturne')!;
    const fullLhCount = dense.notes.filter((n) => n.hand === 'lh').length;
    const easy = simplifySongArrangement(dense, 'easy');
    const easyLhCount = easy.notes.filter((n) => n.hand === 'lh').length;
    const fullRhCount = dense.notes.filter((n) => n.hand === 'rh').length;
    const easyRhCount = easy.notes.filter((n) => n.hand === 'rh').length;

    expect(easyLhCount).toBeLessThan(fullLhCount);
    expect(easyLhCount).toBe(8);
    expect(easyRhCount).toBe(fullRhCount);
  });
});

describe('Wave 10: Hands-Free MIDI Shortcuts', () => {
  it('detects sustain pedal double-taps within window and ignores slow taps', () => {
    const first = detectPedalDoubleTap(null, 1000);
    expect(first.triggered).toBe(false);
    expect(first.nextLastTapMs).toBe(1000);

    const fastSecond = detectPedalDoubleTap(first.nextLastTapMs, 1280);
    expect(fastSecond.triggered).toBe(true);
    expect(fastSecond.nextLastTapMs).toBeNull();

    const slowSecond = detectPedalDoubleTap(1000, 1800);
    expect(slowSecond.triggered).toBe(false);
  });

  it('detects holding the lowest two keys on the active layout', () => {
    expect(isLowestTwoKeysCombo(new Set([48, 49]), 48)).toBe(true);
    expect(isLowestTwoKeysCombo(new Set([48, 50]), 48)).toBe(false);
    expect(isLowestTwoKeysCombo(new Set([48, 49, 52]), 48)).toBe(false);
  });
});

describe('Wave 10: Vaporwave DX7 Starter Patches', () => {
  it('includes 15 starter DX7 patches with 6 new Vaporwave & 80s voices', () => {
    expect(STARTER_DX7_PATCHES.length).toBe(15);
    const names = STARTER_DX7_PATCHES.map((p) => p.name);
    expect(names).toContain('VAPOR EP');
    expect(names).toContain('NEON BRASS');
    expect(names).toContain('MALL BELLS');
    expect(names).toContain('DREAM PAD');
    expect(names).toContain('CYBER BASS');
    expect(names).toContain('DX7 PLUCK');
    for (const p of STARTER_DX7_PATCHES) {
      expect(p.singleSysex163.length).toBe(163);
    }
  });
});

describe('Wave 10: Zero-Backend Shareable Links', () => {
  it('round-trips lead sheet and recorded riff payloads cleanly through URL hashes', () => {
    const lsUrl = buildShareUrl(
      {
        v: 1,
        kind: 'leadsheet',
        title: 'Midnight Chart',
        text: '| Dm9 | G7 | Cmaj9 | A7 |',
        bpm: 92,
        beatsPerBar: 4,
      },
      'https://oshata.github.io/cadence/',
    );
    const hash = lsUrl.slice(lsUrl.indexOf('#'));
    const decodedLs = decodeShareHash(hash);
    expect(decodedLs?.kind).toBe('leadsheet');
    if (decodedLs?.kind === 'leadsheet') {
      expect(decodedLs.text).toBe('| Dm9 | G7 | Cmaj9 | A7 |');
      expect(decodedLs.bpm).toBe(92);
    }

    const riffHash = encodeSharePayload({
      v: 1,
      kind: 'riff',
      title: 'Neon Loop',
      bpm: 100,
      loopBeats: 8,
      notes: compactRiffNotesForShare([
        { id: '1', midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.8, takeId: 1 },
        { id: '2', midi: 64, startBeat: 1, durationBeats: 1, velocity: 0.75, takeId: 1 },
      ]),
    });
    const decodedRiff = decodeShareHash(riffHash);
    expect(decodedRiff?.kind).toBe('riff');
    if (decodedRiff?.kind === 'riff') {
      expect(decodedRiff.notes.length).toBe(2);
      expect(decodedRiff.title).toBe('Neon Loop');
    }

    expect(decodeShareHash('#not-valid')).toBeNull();
  });
});
