import { useEffect, useRef, useState } from 'react';
import { pianoEngine } from '../audio/pianoEngine';

interface VaporwaveVisualizerProps {
  activeNotes: ReadonlySet<number>;
  grooveActive?: boolean;
  visible: boolean;
  onToggleVisible: () => void;
}

export function VaporwaveVisualizer({
  activeNotes,
  grooveActive = false,
  visible,
  onToggleVisible,
}: VaporwaveVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const activeNotesRef = useRef(activeNotes);
  const grooveActiveRef = useRef(grooveActive);
  activeNotesRef.current = activeNotes;
  grooveActiveRef.current = grooveActive;

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const bins = new Uint8Array(new ArrayBuffer(32));
    const smoothLevels = new Float32Array(28);
    let rafId = 0;

    const renderFrame = (staticOnly: boolean) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const cw = rect.width;
      const ch = rect.height;
      ctx.clearRect(0, 0, cw, ch);

      const styles = getComputedStyle(canvas);
      const accent = styles.getPropertyValue('--viz-accent').trim() || '#ff5fd2';
      const secondary = styles.getPropertyValue('--viz-secondary').trim() || '#32e8f0';
      const mint = styles.getPropertyValue('--viz-mint').trim() || '#4df7b4';

      // Subtle Vaporwave horizon baseline
      ctx.strokeStyle = 'rgba(255, 95, 210, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ch - 2);
      ctx.lineTo(cw, ch - 2);
      ctx.stroke();

      const hasAudio = !staticOnly && !paused && pianoEngine.getFrequencyData(bins);
      const barCount = smoothLevels.length;
      const gap = 3;
      const barW = Math.max(4, (cw - gap * (barCount - 1)) / barCount);

      const heldArray = Array.from(activeNotesRef.current);

      for (let i = 0; i < barCount; i++) {
        let target = 0.08;
        if (hasAudio) {
          target = Math.max(target, bins[i % bins.length] / 255);
        }
        // Also glow bars matching currently pressed MIDI notes (works even with synth off)
        for (const midi of heldArray) {
          const idx = Math.max(0, Math.min(barCount - 1, Math.round(((midi - 36) / 48) * (barCount - 1))));
          const dist = Math.abs(idx - i);
          if (dist === 0) target = Math.max(target, 0.85);
          else if (dist === 1) target = Math.max(target, 0.48);
          else if (dist === 2) target = Math.max(target, 0.24);
        }
        if (grooveActiveRef.current && !staticOnly && !paused) {
          target = Math.max(target, 0.14 + (i % 4 === 0 ? 0.1 : 0));
        }

        smoothLevels[i] = staticOnly
          ? target
          : smoothLevels[i] * 0.72 + target * 0.28;

        const barH = Math.max(2, smoothLevels[i] * (ch - 5));
        const x = i * (barW + gap);
        const y = ch - 2 - barH;

        const grad = ctx.createLinearGradient(0, ch, 0, 0);
        grad.addColorStop(0, secondary);
        grad.addColorStop(0.6, accent);
        grad.addColorStop(1, mint);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.35 + smoothLevels[i] * 0.65;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 2);
        ctx.fill();
      }
      ctx.restore();
    };

    if (reducedMotion || paused) {
      renderFrame(true);
      return;
    }

    const tick = () => {
      if (!document.hidden) {
        renderFrame(false);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeNotes, grooveActive, paused, visible]);

  if (!visible) return null;

  return (
    <div className="visualizer-strip" aria-label="Ambient audio visualizer">
      <canvas ref={canvasRef} className="visualizer-canvas" aria-hidden="true" />
      <div className="visualizer-actions">
        <button
          type="button"
          className="mini-icon-btn visualizer-btn"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Resume visualizer motion' : 'Pause visualizer motion'}
          title={paused ? 'Resume visualizer' : 'Pause visualizer'}
        >
          {paused ? '▶' : '❚❚'}
        </button>
        <button
          type="button"
          className="mini-icon-btn visualizer-btn"
          onClick={onToggleVisible}
          aria-label="Hide audio visualizer"
          title="Hide visualizer"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
