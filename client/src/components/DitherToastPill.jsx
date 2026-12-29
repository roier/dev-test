import { useEffect, useRef, useState } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const PAPER = [246, 245, 240]; // #f6f5f0
const EMERALD = [16, 185, 129]; // #10b981
const EMERALD_SOFT = [167, 243, 208]; // #a7f3d0

/**
 * Editorial "Profile updated" pill that materializes and dissolves through a
 * real-time Bayer 4x4 ordered-dither curtain (matching Bayer Zine).
 * - Enter: opens slot & dissolves paper/emerald Bayer pixels outward to reveal the pill.
 * - Exit: dissolves the pill back into Bayer pixels FIRST, then smoothly retracts the slot.
 */
export default function DitherToastPill({ open, message = 'Profile updated' }) {
  const [slotOpen, setSlotOpen] = useState(open);
  const [contentVisible, setContentVisible] = useState(open);
  const [curtainActive, setCurtainActive] = useState(false);

  const canvasRef = useRef(null);
  const rafRef = useRef(0);
  const timerRef = useRef(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    // Skip animation on initial mount when closed
    if (!mountedRef.current) {
      mountedRef.current = true;
      if (!open) return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (timerRef.current) clearTimeout(timerRef.current);
    cancelAnimationFrame(rafRef.current);

    if (prefersReduced) {
      setSlotOpen(open);
      setContentVisible(open);
      setCurtainActive(false);
      return;
    }

    const runCurtain = (entering) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const pixelScale = 2;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(48, Math.floor((rect.width || 160) / pixelScale));
      const h = Math.max(12, Math.floor((rect.height || 30) / pixelScale));
      canvas.width = w;
      canvas.height = h;
      const img = ctx.createImageData(w, h);
      const data = img.data;

      const duration = entering ? 420 : 380;
      const start = performance.now();

      setCurtainActive(true);
      if (entering) {
        setContentVisible(true);
      }

      const frame = (now) => {
        const p = Math.min(1, (now - start) / duration);
        // Smooth ease-in-out
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

        // Entering: curtain coverage drops 1 -> 0 (center blooms outward)
        // Exiting:  curtain coverage rises 0 -> 1 (edges dissolve inward to paper)
        for (let y = 0; y < h; y++) {
          const row = BAYER_4X4[y & 3];
          const ny = (y / Math.max(1, h - 1)) * 2 - 1;
          for (let x = 0; x < w; x++) {
            const nx = (x / Math.max(1, w - 1)) * 2 - 1;
            const radial = Math.min(1, Math.hypot(nx * 0.85, ny * 0.65));
            const threshold = (row[x & 3] + 0.5) / 16;

            // Spatial wave so pixels dissolve organically from center <-> edges
            const cover = entering
              ? Math.max(0, Math.min(1, (1 - eased) * 1.35 + radial * 0.35 - 0.15))
              : Math.max(0, Math.min(1, eased * 1.35 + (1 - radial) * 0.25 - 0.15));

            const idx = (y * w + x) * 4;
            if (cover > threshold) {
              // Leading edge sparkles in soft emerald dither, solid behind it is warm paper
              const edgeBand = cover - threshold;
              let color = PAPER;
              if (edgeBand < 0.18) {
                color = EMERALD;
              } else if (edgeBand < 0.3) {
                color = EMERALD_SOFT;
              }
              data[idx] = color[0];
              data[idx + 1] = color[1];
              data[idx + 2] = color[2];
              data[idx + 3] = 255;
            } else {
              data[idx + 3] = 0;
            }
          }
        }

        ctx.putImageData(img, 0, 0);

        if (p < 1) {
          rafRef.current = requestAnimationFrame(frame);
        } else {
          if (entering) {
            ctx.clearRect(0, 0, w, h);
            setCurtainActive(false);
          } else {
            // Pill is now fully dissolved into paper — hide content & collapse slot cleanly
            setContentVisible(false);
            setSlotOpen(false);
            timerRef.current = setTimeout(() => {
              ctx.clearRect(0, 0, w, h);
              setCurtainActive(false);
            }, 340);
          }
        }
      };

      rafRef.current = requestAnimationFrame(frame);
    };

    if (open) {
      setSlotOpen(true);
      // Start Bayer dither materialize right as the slot opens
      timerRef.current = setTimeout(() => runCurtain(true), 40);
    } else {
      // Dissolve pill pixels first, then smoothly retract the slot
      runCurtain(false);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      cancelAnimationFrame(rafRef.current);
    };
  }, [open]);

  return (
    <div
      className={`ac-collapse ac-toast-collapse ${slotOpen ? 'ac-collapse--open' : ''}`}
      aria-hidden={!open}
      data-testid="save-toast"
    >
      <div className="ac-collapse__inner ac-toast-collapse__inner">
        <div
          className={`bz-dither-toast ${contentVisible ? 'bz-dither-toast--visible' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className="bz-dither-toast__text">{message}</span>
          <canvas
            ref={canvasRef}
            className={`bz-dither-toast__curtain ${
              curtainActive ? 'bz-dither-toast__curtain--active' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
