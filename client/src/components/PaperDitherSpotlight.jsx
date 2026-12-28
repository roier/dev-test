import { memo, useEffect, useRef } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Inverted Bayer 4x4 micro-dot trail on the light paper column.
 * Moving the cursor paints a crisp cobalt dither trail that gently evaporates
 * pixel-by-pixel through the Bayer threshold over ~1.1s.
 * Zero idle CPU: stops its rAF loop automatically once the trail fully fades.
 */
function PaperDitherSpotlight() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const host = canvas.parentElement;
    if (!host) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const pixelScale = 3;
    let width = 0;
    let height = 0;
    let imgData = null;
    let trailBuf = null;
    let rafId = 0;
    let running = false;
    let prevX = -1;
    let prevY = -1;
    let lastStampTime = 0;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(60, Math.floor(rect.width / pixelScale));
      height = Math.max(60, Math.floor(rect.height / pixelScale));
      canvas.width = width;
      canvas.height = height;
      imgData = ctx.createImageData(width, height);
      trailBuf = new Float32Array(width * height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const stamp = (nx, ny) => {
      if (!trailBuf || !width || !height) return;
      const cx = nx * width;
      const cy = ny * height;
      const r = Math.max(10, Math.min(width, height) * 0.11);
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
            const val = Math.pow(1 - d2 / r2, 1.55) * 0.56;
            const idx = rowOff + x;
            if (val > trailBuf[idx]) trailBuf[idx] = val;
          }
        }
      }
    };

    const render = () => {
      if (!imgData || !trailBuf) {
        running = false;
        return;
      }

      const data = imgData.data;
      let anyAlive = false;

      for (let y = 0; y < height; y++) {
        const bayerRow = BAYER_4X4[y & 3];
        const rowOff = y * width;
        for (let x = 0; x < width; x++) {
          const idx = rowOff + x;
          let v = trailBuf[idx];
          const pIdx = idx * 4;

          if (v > 0.012) {
            anyAlive = true;
            v *= 0.945;
            trailBuf[idx] = v;

            const threshold = (bayerRow[x & 3] + 0.5) / 16;
            if (v > threshold) {
              data[pIdx] = 22;
              data[pIdx + 1] = 82;
              data[pIdx + 2] = 240;
              data[pIdx + 3] = 82; // Refined subtle cobalt dots
            } else {
              data[pIdx + 3] = 0;
            }
          } else {
            trailBuf[idx] = 0;
            data[pIdx + 3] = 0;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      if (anyAlive) {
        rafId = requestAnimationFrame(render);
      } else {
        running = false;
      }
    };

    const kick = () => {
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(render);
      }
    };

    const handleMove = (e) => {
      const now = performance.now();
      if (now - lastStampTime < 26) return;

      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

      if (prevX >= 0) {
        const dist = Math.hypot(nx - prevX, ny - prevY);
        // Ignore tiny slow-move micro-jitters so pixels don't pulse in place
        if (dist < 0.014) return;

        const steps = Math.max(1, Math.min(10, Math.ceil(dist * 26)));
        for (let s = 1; s <= steps; s++) {
          const f = s / steps;
          stamp(prevX + (nx - prevX) * f, prevY + (ny - prevY) * f);
        }
      } else {
        stamp(nx, ny);
      }

      lastStampTime = now;
      prevX = nx;
      prevY = ny;
      kick();
    };

    const handleLeave = () => {
      prevX = -1;
      prevY = -1;
    };

    host.addEventListener('pointermove', handleMove, { passive: true });
    host.addEventListener('pointerleave', handleLeave, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      host.removeEventListener('pointermove', handleMove);
      host.removeEventListener('pointerleave', handleLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="vs-paper-spotlight" aria-hidden="true" />;
}

export default memo(PaperDitherSpotlight);
