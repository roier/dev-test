import { useEffect, useRef } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Full-viewport Bayer 4x4 ordered-dither curtain transition between views
 * (Login <-> Profile). Swaps the underlying view cleanly at the midpoint
 * while the cobalt/paper Bayer wave covers the screen.
 */
export default function ViewDitherTransition({ transition, onMidpoint, onComplete }) {
  const canvasRef = useRef(null);
  const onMidpointRef = useRef(onMidpoint);
  const onCompleteRef = useRef(onComplete);

  onMidpointRef.current = onMidpoint;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!transition) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onMidpointRef.current?.(transition);
      onCompleteRef.current?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      onMidpointRef.current?.(transition);
      onCompleteRef.current?.();
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onMidpointRef.current?.(transition);
      onCompleteRef.current?.();
      return;
    }

    const pixelScale = 4;
    const width = Math.max(80, Math.round(window.innerWidth / pixelScale));
    const height = Math.max(60, Math.round(window.innerHeight / pixelScale));
    canvas.width = width;
    canvas.height = height;

    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    const forward = transition.dir !== 'backward';
    const duration = 540;
    const start = performance.now();
    let swapped = false;
    let rafId = 0;

    // Bayer Zine palette: cobalt ink fringe + warm paper solid core
    const inkR = 22, inkG = 82, inkB = 240;
    const paperR = 246, paperG = 245, paperB = 240;

    const frame = (now) => {
      const p = Math.min(1, (now - start) / duration);
      // Smooth cubic ease-in-out
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

      if (!swapped && p >= 0.48) {
        swapped = true;
        onMidpointRef.current?.(transition);
      }

      // Broad curtain sweeps completely across [-0.55 .. 1.55]
      const center = forward ? -0.55 + eased * 2.1 : 1.55 - eased * 2.1;
      const halfWidth = 0.62;

      for (let y = 0; y < height; y++) {
        const ny = y / height;
        const bayerRow = BAYER_4X4[y & 3];
        // Slight diagonal editorial shear
        const shear = (ny - 0.5) * 0.14;

        for (let x = 0; x < width; x++) {
          const nx = x / width + shear;
          const dist = Math.abs(nx - center);

          const raw = Math.max(0, 1 - dist / halfWidth);
          // Flat-topped opaque core with smooth Bayer-dithered leading & trailing edges
          const density = Math.min(1, raw * 1.65);
          const curved = density * density * (3 - 2 * density);

          const threshold = (bayerRow[x & 3] + 0.5) / 16;
          const idx = (y * width + x) * 4;

          if (curved > threshold) {
            const isCobaltFringe = curved < 0.78;
            data[idx] = isCobaltFringe ? inkR : paperR;
            data[idx + 1] = isCobaltFringe ? inkG : paperG;
            data[idx + 2] = isCobaltFringe ? inkB : paperB;
            data[idx + 3] = 255;
          } else {
            data[idx + 3] = 0;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        onCompleteRef.current?.();
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [transition]);

  if (!transition) return null;

  return <canvas ref={canvasRef} className="bz-view-dither" aria-hidden="true" />;
}
