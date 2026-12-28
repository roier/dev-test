import { useEffect, useRef } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Editorial checkbox with a real-time Bayer 4x4 dither fill/dissolve animation.
 */
export default function DitherCheckbox({ id, checked, onChange, disabled, label }) {
  const canvasRef = useRef(null);
  const prevCheckedRef = useRef(checked);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 9;
    canvas.width = size;
    canvas.height = size;
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    const drawLevel = (level) => {
      for (let y = 0; y < size; y++) {
        const row = BAYER_4X4[y & 3];
        for (let x = 0; x < size; x++) {
          const threshold = (row[x & 3] + 0.5) / 16;
          // Radial bias from center so dither blooms outward when checking
          const dist = Math.hypot((x - 4) / 4.5, (y - 4) / 4.5);
          const local = level * 1.25 - dist * 0.25;
          const isInk = local > threshold;
          const idx = (y * size + x) * 4;
          if (isInk) {
            data[idx] = 22;
            data[idx + 1] = 82;
            data[idx + 2] = 240;
            data[idx + 3] = 255;
          } else {
            data[idx + 3] = 0;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    };

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const from = prevCheckedRef.current ? 1 : 0;
    const to = checked ? 1 : 0;
    prevCheckedRef.current = checked;

    if (prefersReduced || from === to) {
      drawLevel(to);
      return;
    }

    const duration = 260;
    const start = performance.now();
    let rafId = 0;

    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      drawLevel(from + (to - from) * eased);
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [checked]);

  return (
    <label htmlFor={id} className={`bz-check ${checked ? 'bz-check--checked' : ''}`}>
      <input
        id={id}
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        data-testid="remember-checkbox"
      />
      <span className="bz-check__box" aria-hidden="true">
        <canvas ref={canvasRef} className="bz-check__canvas" />
        <svg className="bz-check__tick" viewBox="0 0 12 12" fill="none">
          <path
            d="M2.4 6.2 4.9 8.7 9.6 3.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      </span>
      <span className="bz-check__label">{label}</span>
    </label>
  );
}
