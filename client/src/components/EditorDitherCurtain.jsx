import { useEffect, useRef } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Vertical Bayer 4x4 ordered-dither dissolve/materialize curtain for the inline editor.
 * - Opening: sweeps top -> bottom, materializing fields out of paper/cobalt dither
 * - Closing: sweeps bottom -> top, dissolving fields back into paper/cobalt dither
 */
export default function EditorDitherCurtain({ isOpen }) {
  const canvasRef = useRef(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const pixelScale = 3;
    const width = Math.max(48, Math.round(rect.width / pixelScale));
    const height = Math.max(36, Math.round(rect.height / pixelScale));
    canvas.width = width;
    canvas.height = height;

    const img = ctx.createImageData(width, height);
    const d = img.data;

    const duration = isOpen ? 380 : 280;
    const start = performance.now();
    let rafId = 0;

    // Warm paper + subtle cobalt leading fringe
    const paperR = 246, paperG = 245, paperB = 240;
    const inkR = 22, inkG = 82, inkB = 240;

    const frame = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);

      // Opening: wave clears from top (0) to bottom (1)
      // Closing: wave covers from bottom (1) to top (0)
      const front = isOpen ? -0.15 + eased * 1.35 : 1.15 - eased * 1.35;
      const band = 0.34;

      for (let y = 0; y < height; y++) {
        const ny = y / Math.max(1, height - 1);
        const row = BAYER_4X4[y & 3];

        let density;
        if (isOpen) {
          // Above front -> cleared (0); below front -> still veiled (1)
          density = Math.max(0, Math.min(1, (ny - front) / band + 0.5));
        } else {
          // Below front -> veiled (1); above front -> clear (0)
          density = Math.max(0, Math.min(1, (ny - front) / band + 0.5));
        }

        for (let x = 0; x < width; x++) {
          const threshold = (row[x & 3] + 0.5) / 16;
          const idx = (y * width + x) * 4;

          if (density > threshold && density > 0.02) {
            // Thin cobalt pixel fringe right on the active dissolve edge
            const isFringe = density < 0.42 && density > 0.14;
            d[idx] = isFringe ? inkR : paperR;
            d[idx + 1] = isFringe ? inkG : paperG;
            d[idx + 2] = isFringe ? inkB : paperB;
            d[idx + 3] = isFringe ? 195 : 245;
          } else {
            d[idx + 3] = 0;
          }
        }
      }

      ctx.putImageData(img, 0, 0);

      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [isOpen]);

  return <canvas ref={canvasRef} className="bz-edit-dither" aria-hidden="true" />;
}
