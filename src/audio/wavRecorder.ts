function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i) & 0xff);
  }
}

/**
 * Encodes stereo Float32 PCM buffers into a standard 16-bit signed PCM RIFF/WAV file.
 */
export function encodeWavPcm16(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Uint8Array {
  const numFrames = Math.min(left.length, right.length);
  const numChannels = 2;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? Math.round(l * 0x8000) : Math.round(l * 0x7fff), true);
    offset += 2;
    view.setInt16(offset, r < 0 ? Math.round(r * 0x8000) : Math.round(r * 0x7fff), true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function concatFloat32(chunks: readonly Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export interface RecordedTake {
  wavBytes: Uint8Array;
  blobUrl: string;
  durationSec: number;
}

/**
 * Lightweight stereo PCM recorder tapping an existing Web Audio node.
 * Connects only while recording and disconnects cleanly on stop.
 */
export class PracticeAudioRecorder {
  private processor: ScriptProcessorNode | null = null;
  private silentSink: GainNode | null = null;
  private leftChunks: Float32Array[] = [];
  private rightChunks: Float32Array[] = [];
  private sampleRate = 44100;
  private recording = false;

  public isRecording(): boolean {
    return this.recording;
  }

  public start(ctx: AudioContext, sourceNode: AudioNode): void {
    if (this.recording) return;
    if (typeof ctx.createScriptProcessor !== 'function') {
      throw new Error('Audio recording is not supported in this browser.');
    }
    this.sampleRate = ctx.sampleRate || 44100;
    this.leftChunks = [];
    this.rightChunks = [];
    this.recording = true;

    const proc = ctx.createScriptProcessor(2048, 2, 2);
    const silent = ctx.createGain();
    silent.gain.value = 0;

    proc.onaudioprocess = (e: AudioProcessingEvent) => {
      if (!this.recording) return;
      const inBuf = e.inputBuffer;
      const l = inBuf.getChannelData(0);
      const r = inBuf.numberOfChannels > 1 ? inBuf.getChannelData(1) : l;
      this.leftChunks.push(new Float32Array(l));
      this.rightChunks.push(new Float32Array(r));
    };

    sourceNode.connect(proc);
    proc.connect(silent);
    silent.connect(ctx.destination);

    this.processor = proc;
    this.silentSink = silent;
  }

  public stop(sourceNode: AudioNode | null): RecordedTake | null {
    if (!this.recording) return null;
    this.recording = false;

    if (this.processor) {
      this.processor.onaudioprocess = null;
      try {
        sourceNode?.disconnect(this.processor);
      } catch {
        // ignore if already disconnected
      }
      try {
        this.processor.disconnect();
      } catch {
        // ignore
      }
      this.processor = null;
    }
    if (this.silentSink) {
      try {
        this.silentSink.disconnect();
      } catch {
        // ignore
      }
      this.silentSink = null;
    }

    const left = concatFloat32(this.leftChunks);
    const right = concatFloat32(this.rightChunks);
    this.leftChunks = [];
    this.rightChunks = [];

    if (left.length === 0) return null;
    const wavBytes = encodeWavPcm16(left, right, this.sampleRate);
    const blob = new Blob([wavBytes as unknown as BlobPart], { type: 'audio/wav' });
    const blobUrl = URL.createObjectURL(blob);
    return {
      wavBytes,
      blobUrl,
      durationSec: Math.round((left.length / this.sampleRate) * 10) / 10,
    };
  }
}
