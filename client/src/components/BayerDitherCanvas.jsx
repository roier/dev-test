import { memo, useEffect, useRef } from 'react';

const DEFAULT_INK = [22, 82, 240];
const DEFAULT_PAPER = [246, 245, 240];

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Real-time Bayer 4x4 ordered-dithered fluid wave field on Canvas 2D.
 * Supports switchable pointer interaction modes:
 * - 'spotlight': soft light-aperture threshold lift around cursor
 * - 'magnet': gentle architectural parallax & gravity shift (no ripples)
 * - 'brush': wet risograph ink/paper trail that slowly evaporates back into waves
 * - 'scanline': subtle Swiss optical X/Y interference cross-bands
 * - 'none': pure calm ambient waves
 */
function BayerDitherCanvas({
  className = '',
  ink = DEFAULT_INK,
  paper = DEFAULT_PAPER,
  pixelScale = 3,
  mouseEffect = 'spotlight',
}) {
  const canvasRef = useRef(null);
  const effectRef = useRef(mouseEffect);
  effectRef.current = mouseEffect;

  const inkKey = ink.join(',');
  const paperKey = paper.join(',');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let imgData = null;
    let brushBuf = null; // Float32Array for 'brush' mode

    const pointer = {
      x: 0.5,
      y: 0.5,
      tx: 0.5,
      ty: 0.5,
      strength: 0,
      targetStrength: 0,
      prevX: -1,
      prevY: -1,
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = Math.max(1, Math.round(rect.width / pixelScale));
      height = Math.max(1, Math.round(rect.height / pixelScale));
      canvas.width = width;
      canvas.height = height;
      imgData = ctx.createImageData(width, height);
      brushBuf = new Float32Array(width * height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const host = canvas.parentElement || canvas;

    const stampBrush = (nx, ny) => {
      if (!brushBuf || !width || !height) return;
      const cx = nx * width;
      const cy = ny * height;
      const r = Math.max(8, Math.min(width, height) * 0.12);
      const r2 = r * r;
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(width - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(height - 1, Math.ceil(cy + r));

      for (let y = y0; y <= y1; y++) {
        const dy = y - cy;
        const rowOff = y * width;
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const val = Math.pow(1 - d2 / r2, 1.8) * 0.55;
            const idx = rowOff + x;
            if (val > brushBuf[idx]) brushBuf[idx] = val;
          }
        }
      }
    };

    const handlePointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      pointer.tx = nx;
      pointer.ty = ny;
      pointer.targetStrength = 1;

      if (effectRef.current === 'brush') {
        if (pointer.prevX >= 0) {
          const steps = Math.max(1, Math.ceil(Math.hypot(nx - pointer.prevX, ny - pointer.prevY) * 28));
          for (let s = 1; s <= steps; s++) {
            const f = s / steps;
            stampBrush(
              pointer.prevX + (nx - pointer.prevX) * f,
              pointer.prevY + (ny - pointer.prevY) * f
            );
          }
        } else {
          stampBrush(nx, ny);
        }
        pointer.prevX = nx;
        pointer.prevY = ny;
      }
    };

    const handlePointerLeave = () => {
      pointer.targetStrength = 0;
      pointer.prevX = -1;
      pointer.prevY = -1;
    };

    if (!prefersReduced) {
      host.addEventListener('pointermove', handlePointerMove, { passive: true });
      host.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    }

    const renderFrame = (timeMs) => {
      if (!imgData || !width || !height) return;
      const t = timeMs * 0.00018;
      const data = imgData.data;
      const [ir, ig, ib] = ink;
      const [pr, pg, pb] = paper;
      const mode = effectRef.current;

      pointer.x += (pointer.tx - pointer.x) * 0.1;
      pointer.y += (pointer.ty - pointer.y) * 0.1;
      pointer.strength += (pointer.targetStrength - pointer.strength) * 0.06;

      const aspect = width / height;
      const pActive = pointer.strength > 0.003 && mode !== 'none';
      const px = pointer.x;
      const py = pointer.y;
      const pStr = pointer.strength;

      // Global gentle parallax offset for 'magnet' mode
      const magOffsetX = mode === 'magnet' && pActive ? (px - 0.5) * 0.18 * pStr : 0;
      const magOffsetY = mode === 'magnet' && pActive ? (py - 0.5) * 0.18 * pStr : 0;

      // Evaporate brush trail smoothly
      if (brushBuf && mode === 'brush') {
        for (let i = 0; i < brushBuf.length; i++) {
          if (brushBuf[i] > 0.001) {
            brushBuf[i] *= 0.965;
          } else {
            brushBuf[i] = 0;
          }
        }
      }

      for (let y = 0; y < height; y++) {
        const ny = y / height;
        const bayerRow = BAYER_4X4[y & 3];
        const rowOff = y * width;

        // Precompute horizontal scanline factor for 'scanline' mode
        let scanY = 0;
        if (mode === 'scanline' && pActive) {
          const dy = Math.abs(ny - py);
          scanY = Math.exp(-dy * dy * 140) * 0.28 * pStr;
        }

        for (let x = 0; x < width; x++) {
          const nx = x / width;
          const wx = nx - magOffsetX;
          // Keep wave proportions isotropic on wide narrow strips (avoid vertical squash)
          const wy =
            aspect > 2.2
              ? 0.5 + (ny - 0.5) / aspect - magOffsetY
              : ny - magOffsetY;

          // Slow, serene organic fluid-pump wave interference
          const dx = wx - 0.5;
          const dy = wy - 0.52;
          const dist = Math.hypot(dx * 1.1, dy);
          const wave1 = Math.sin(wx * 4.8 + t * 1.3 + Math.cos(wy * 3.5 - t));
          const wave2 = Math.cos(dist * 10.5 - t * 1.9);
          const wave3 = Math.sin((wx + wy) * 4.2 - t * 0.85);
          const radialFade = Math.max(0, 1 - dist * 1.2);

          let lum =
            0.44 + (wave1 * 0.22 + wave2 * 0.24 + wave3 * 0.14) * (0.45 + radialFade * 0.7);

          if (mode === 'spotlight' && pActive) {
            // Soft light aperture that gently thins ink into warm paper under cursor
            const mdx = (nx - px) * aspect;
            const mdy = ny - py;
            const mDist2 = mdx * mdx + mdy * mdy;
            const aperture = Math.exp(-mDist2 * 9.5) * pStr;
            const rim = Math.exp(-Math.pow(Math.sqrt(mDist2) - 0.24, 2) * 85) * pStr;
            lum = lum - aperture * 0.42 + rim * 0.16;
          } else if (mode === 'magnet' && pActive) {
            // Subtle architectural tonal pull toward cursor
            const mdx = (nx - px) * aspect;
            const mdy = ny - py;
            const pull = Math.exp(-(mdx * mdx + mdy * mdy) * 3.2) * pStr;
            lum += pull * 0.18;
          } else if (mode === 'brush' && brushBuf) {
            // Wet halftone ink clearing/painting trail
            const b = brushBuf[rowOff + x];
            if (b > 0.002) {
              lum -= b * 0.85;
            }
          } else if (mode === 'scanline' && pActive) {
            const dxAbs = Math.abs(nx - px);
            const scanX = Math.exp(-dxAbs * dxAbs * 180) * 0.28 * pStr;
            // Subtle brightening along both optical crosshair axes, darker intersection
            lum += scanX + scanY - scanX * scanY * 3.5;
          }

          lum = Math.min(1, Math.max(0, lum));

          const threshold = (bayerRow[x & 3] + 0.5) / 16;
          const isInk = lum > threshold;

          const idx = (rowOff + x) * 4;
          data[idx] = isInk ? ir : pr;
          data[idx + 1] = isInk ? ig : pg;
          data[idx + 2] = isInk ? ib : pb;
          data[idx + 3] = 255;
        }
      }

      ctx.putImageData(imgData, 0, 0);
      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (prefersReduced) {
      renderFrame(2400);
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (!prefersReduced) {
        host.removeEventListener('pointermove', handlePointerMove);
        host.removeEventListener('pointerleave', handlePointerLeave);
      }
    };
  }, [inkKey, paperKey, pixelScale]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

export default memo(BayerDitherCanvas);
