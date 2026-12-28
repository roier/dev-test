import { useEffect, useRef } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * 18px Bayer 4x4 animated micro-dither strip for the footer top edge.
 */
function BayerMicroStrip() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let w = 0;
    const h = 9;
    let img = null;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(80, Math.floor(rect.width / 2));
      canvas.width = w;
      canvas.height = h;
      img = ctx.createImageData(w, h);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (ts) => {
      if (!img || !w) return;
      const d = img.data;
      const t = ts * 0.0006;

      for (let y = 0; y < h; y++) {
        const row = BAYER_4X4[y & 3];
        for (let x = 0; x < w; x++) {
          const nx = x / w;
          const v = 0.5 + 0.36 * Math.sin(nx * 10 + t) * Math.cos(nx * 4 - t * 0.7);
          const ink = v > (row[x & 3] + 0.5) / 16;
          const i = (y * w + x) * 4;
          d[i] = ink ? 22 : 246;
          d[i + 1] = ink ? 82 : 245;
          d[i + 2] = ink ? 240 : 240;
          d[i + 3] = 255;
        }
      }

      ctx.putImageData(img, 0, 0);
      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    if (prefersReduced) {
      draw(1200);
    } else {
      rafId = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="bz-footer__strip" aria-hidden="true" />;
}

/**
 * Crisp 16x16 single-color pixel SMART PUMP mark rendered at 24x24:
 * - 1 single color (#1652f0)
 * - Clean hollow interior (no inner light dots)
 * - Top tangential discharge arrow exiting directly from the top circle pixels (y=3)
 */
function DitherMiniLogo() {
  const c = '#1652f0';

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 16 16"
      fill="none"
      shapeRendering="crispEdges"
      className="bz-footer__logo-svg"
      aria-hidden="true"
    >
      {/* Top tangential discharge arrow exiting directly from top circle row (y=3) */}
      <rect x="6" y="3" width="9" height="1" fill={c} />
      <rect x="13" y="2" width="1" height="1" fill={c} />
      <rect x="13" y="4" width="1" height="1" fill={c} />

      {/* Clean hollow circular pump chamber (completely empty inside) */}
      <rect x="4" y="4" width="2" height="1" fill={c} />
      <rect x="10" y="4" width="2" height="1" fill={c} />
      <rect x="3" y="5" width="1" height="2" fill={c} />
      <rect x="12" y="5" width="1" height="7" fill={c} />
      <rect x="3" y="10" width="1" height="2" fill={c} />
      <rect x="4" y="12" width="2" height="1" fill={c} />
      <rect x="10" y="12" width="2" height="1" fill={c} />
      <rect x="6" y="13" width="4" height="1" fill={c} />

      {/* Horizontal intake arrow entering from left into center (y=8) */}
      <rect x="1" y="8" width="8" height="1" fill={c} />
      <rect x="7" y="7" width="1" height="1" fill={c} />
      <rect x="7" y="9" width="1" height="1" fill={c} />
    </svg>
  );
}

/**
 * 1-bit pixel / dithered copyright © glyph (11x11 crisp bitmap grid).
 */
export function DitherCopyrightGlyph() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 11 11"
      fill="none"
      shapeRendering="crispEdges"
      className="bz-dither-copy"
      aria-label="Copyright"
      role="img"
    >
      {/* Dithered outer circle (checkerboard corners + crisp ink cardinal edges) */}
      <rect x="3" y="0" width="5" height="1" fill="#0f141e" />
      <rect x="3" y="10" width="5" height="1" fill="#0f141e" />
      <rect x="0" y="3" width="1" height="5" fill="#0f141e" />
      <rect x="10" y="3" width="1" height="5" fill="#0f141e" />

      {/* Cobalt dithered corner pixels */}
      <rect x="1" y="1" width="1" height="1" fill="#1652f0" />
      <rect x="2" y="1" width="1" height="1" fill="#0f141e" />
      <rect x="1" y="2" width="1" height="1" fill="#0f141e" />
      <rect x="8" y="1" width="1" height="1" fill="#0f141e" />
      <rect x="9" y="1" width="1" height="1" fill="#1652f0" />
      <rect x="9" y="2" width="1" height="1" fill="#0f141e" />
      <rect x="1" y="8" width="1" height="1" fill="#0f141e" />
      <rect x="1" y="9" width="1" height="1" fill="#1652f0" />
      <rect x="2" y="9" width="1" height="1" fill="#0f141e" />
      <rect x="9" y="8" width="1" height="1" fill="#0f141e" />
      <rect x="8" y="9" width="1" height="1" fill="#0f141e" />
      <rect x="9" y="9" width="1" height="1" fill="#1652f0" />

      {/* Inner pixel-dithered 'C' in cobalt ink */}
      <rect x="4" y="3" width="3" height="1" fill="#1652f0" />
      <rect x="3" y="4" width="1" height="3" fill="#1652f0" />
      <rect x="4" y="7" width="3" height="1" fill="#1652f0" />
      <rect x="7" y="4" width="1" height="1" fill="#0f141e" />
      <rect x="7" y="6" width="1" height="1" fill="#0f141e" />
    </svg>
  );
}

export default function BayerFooter({ onSimulateError, simulating = false }) {
  return (
    <footer className="bz-footer" aria-label="Site footer">
      <BayerMicroStrip />
      <div className="bz-footer__inner">
        <div className="bz-footer__brand">
          <DitherMiniLogo />
          <span className="bz-footer__name">SMART PUMP</span>
        </div>

        <div className="bz-footer__meta">
          {onSimulateError && (
            <button
              type="button"
              className="bz-footer__sim-err"
              onClick={onSimulateError}
              disabled={simulating}
              title="Local dev: simulate API error popup"
            >
              DEV SIM ERR
            </button>
          )}
          <span className="bz-footer__copy">
            <DitherCopyrightGlyph />
            <span>2026</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
