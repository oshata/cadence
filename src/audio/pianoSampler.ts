export const SALAMANDER_BASE_URL = 'https://tonejs.github.io/audio/salamander/';
export const SAMPLE_CACHE_NAME = 'cadence-samples-v1';

export interface SalamanderSampleEntry {
  midi: number;
  file: string;
}

export const SALAMANDER_SAMPLES: readonly SalamanderSampleEntry[] = [
  { midi: 33, file: 'A1.mp3' },
  { midi: 36, file: 'C2.mp3' },
  { midi: 39, file: 'Ds2.mp3' },
  { midi: 42, file: 'Fs2.mp3' },
  { midi: 45, file: 'A2.mp3' },
  { midi: 48, file: 'C3.mp3' },
  { midi: 51, file: 'Ds3.mp3' },
  { midi: 54, file: 'Fs3.mp3' },
  { midi: 57, file: 'A3.mp3' },
  { midi: 60, file: 'C4.mp3' },
  { midi: 63, file: 'Ds4.mp3' },
  { midi: 66, file: 'Fs4.mp3' },
  { midi: 69, file: 'A4.mp3' },
  { midi: 72, file: 'C5.mp3' },
  { midi: 75, file: 'Ds5.mp3' },
  { midi: 78, file: 'Fs5.mp3' },
  { midi: 81, file: 'A5.mp3' },
  { midi: 84, file: 'C6.mp3' },
  { midi: 87, file: 'Ds6.mp3' },
  { midi: 90, file: 'Fs6.mp3' },
  { midi: 93, file: 'A6.mp3' },
  { midi: 96, file: 'C7.mp3' },
];

export type SamplerStatus = 'idle' | 'loading' | 'ready' | 'fallback';

export interface SamplerProgress {
  status: SamplerStatus;
  loaded: number;
  total: number;
}

export function findNearestSample(
  targetMidi: number,
  availableMidis: Iterable<number>,
): { sampleMidi: number; playbackRate: number } | null {
  let bestMidi: number | null = null;
  let bestDist = Infinity;

  for (const candidate of availableMidis) {
    const dist = Math.abs(targetMidi - candidate);
    if (dist < bestDist) {
      bestDist = dist;
      bestMidi = candidate;
    }
  }

  if (bestMidi === null) return null;
  return {
    sampleMidi: bestMidi,
    playbackRate: Math.pow(2, (targetMidi - bestMidi) / 12),
  };
}

class PianoSampler {
  private buffers = new Map<number, AudioBuffer>();
  private status: SamplerStatus = 'idle';
  private loadingPromise: Promise<void> | null = null;
  private listeners = new Set<(p: SamplerProgress) => void>();

  public getProgress(): SamplerProgress {
    return {
      status: this.status,
      loaded: this.buffers.size,
      total: SALAMANDER_SAMPLES.length,
    };
  }

  public subscribe(listener: (p: SamplerProgress) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getProgress();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  public load(ctx: AudioContext): Promise<void> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve();
    }
    if (this.status === 'ready') return Promise.resolve();
    if (this.loadingPromise) return this.loadingPromise;

    this.status = 'loading';
    this.emit();

    // Prioritize core keyboard octaves (C3–C6) first, then outer octaves
    const middle = SALAMANDER_SAMPLES.filter((s) => s.midi >= 48 && s.midi <= 84);
    const outer = SALAMANDER_SAMPLES.filter((s) => s.midi < 48 || s.midi > 84);
    const queue = [...middle, ...outer].filter((s) => !this.buffers.has(s.midi));

    const fetchOne = async (entry: SalamanderSampleEntry): Promise<void> => {
      const url = `${SALAMANDER_BASE_URL}${entry.file}`;
      try {
        let arrayBuf: ArrayBuffer | null = null;

        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(SAMPLE_CACHE_NAME);
            const cached = await cache.match(url);
            if (cached) {
              arrayBuf = await cached.arrayBuffer();
            } else {
              const res = await fetch(url, { mode: 'cors' });
              if (res.ok) {
                const clone = res.clone();
                arrayBuf = await res.arrayBuffer();
                void cache.put(url, clone).catch(() => {});
              }
            }
          } catch {
            // CacheStorage unavailable or blocked; fall back to direct fetch
          }
        }

        if (!arrayBuf) {
          const res = await fetch(url, { mode: 'cors' });
          if (!res.ok) return;
          arrayBuf = await res.arrayBuffer();
        }

        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.buffers.set(entry.midi, decoded);
        this.emit();
      } catch {
        // Silently ignore individual fetch/decode failures so fallback synth stays clean
      }
    };

    const run = async (): Promise<void> => {
      const workers: Promise<void>[] = [];
      let cursor = 0;
      const concurrency = 4;

      const worker = async () => {
        while (cursor < queue.length) {
          const idx = cursor++;
          await fetchOne(queue[idx]);
        }
      };

      for (let i = 0; i < Math.min(concurrency, queue.length); i++) {
        workers.push(worker());
      }
      await Promise.all(workers);

      if (this.buffers.size > 0) {
        this.status = 'ready';
      } else {
        this.status = 'fallback';
        this.loadingPromise = null;
      }
      this.emit();
    };

    this.loadingPromise = run();
    return this.loadingPromise;
  }

  public getSampleForMidi(
    midi: number,
  ): { buffer: AudioBuffer; playbackRate: number } | null {
    if (this.buffers.size === 0) return null;
    const match = findNearestSample(midi, this.buffers.keys());
    if (!match) return null;
    const buffer = this.buffers.get(match.sampleMidi);
    if (!buffer) return null;
    return { buffer, playbackRate: match.playbackRate };
  }
}

export const pianoSampler = new PianoSampler();
