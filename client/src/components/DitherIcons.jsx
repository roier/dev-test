import { memo, useEffect, useRef } from 'react';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Compact 4x4 Bayer dither matrix spinner for inline button loading states.
 */
export function DitherSpinner({ color = 'currentColor', size = 14 }) {
  const cells = [
    { x: 0, y: 0, d: 0 },
    { x: 4, y: 0, d: 8 },
    { x: 8, y: 0, d: 2 },
    { x: 12, y: 0, d: 10 },
    { x: 0, y: 4, d: 12 },
    { x: 4, y: 4, d: 4 },
    { x: 8, y: 4, d: 14 },
    { x: 12, y: 4, d: 6 },
    { x: 0, y: 8, d: 3 },
    { x: 4, y: 8, d: 11 },
    { x: 8, y: 8, d: 1 },
    { x: 12, y: 8, d: 9 },
    { x: 0, y: 12, d: 15 },
    { x: 4, y: 12, d: 7 },
    { x: 8, y: 12, d: 13 },
    { x: 12, y: 12, d: 5 },
  ];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      shapeRendering="crispEdges"
      className="bz-dither-spinner"
      aria-hidden="true"
    >
      {cells.map((c, i) => (
        <rect
          key={i}
          x={c.x}
          y={c.y}
          width="3"
          height="3"
          fill={color}
          className="bz-dither-spinner__cell"
          style={{ animationDelay: `${(c.d / 16) * 0.72}s` }}
        />
      ))}
    </svg>
  );
}

/**
 * Animated 3-dot ellipsis for active loading/refreshing states.
 */
export function AnimatedDots() {
  return (
    <span className="bz-dots" aria-hidden="true">
      <span className="bz-dots__dot">.</span>
      <span className="bz-dots__dot">.</span>
      <span className="bz-dots__dot">.</span>
    </span>
  );
}

/**
 * Crisp 1px-wide vertical hairline divider matching the rest of the editorial rules
 * (rgba(15, 20, 30, 0.16)). Solid at rest; smoothly grows/shrinks (~1.1s) by
 * materializing or dissolving pixels through a Bayer 4x4 dither leading edge.
 */
export const DitherColumnDivider = memo(function DitherColumnDivider() {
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

    const w = 1; // Exact 1px wide hairline
    let canvasH = 40;
    let img = null;
    let rafId = 0;

    let currentH = 0;
    let animFrom = 0;
    let animTo = 0;
    let animStart = 0;
    let animDuration = 1100;
    let isAnimating = false;

    const easeInOutCubic = (t) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const ensureHeight = (nextH) => {
      if (nextH === canvasH && img) return;
      canvasH = nextH;
      canvas.width = w;
      canvas.height = nextH;
      canvas.style.height = `${nextH}px`;
      img = ctx.createImageData(w, nextH);
    };

    const draw = (now) => {
      if (!img || !canvasH) return;
      const d = img.data;

      // Exact same ink hairline color as .ac-detail-row borders (rgba(15, 20, 30, 0.16) => alpha ~46)
      const r = 15;
      const g = 20;
      const b = 30;
      const a = 46;

      let activeH = animTo;

      if (isAnimating && !prefersReduced) {
        const elapsed = now - animStart;
        const p = Math.min(1, elapsed / animDuration);
        const eased = easeInOutCubic(p);
        activeH = animFrom + (animTo - animFrom) * eased;
        currentH = activeH;

        if (p >= 1) {
          isAnimating = false;
          currentH = animTo;
          if (canvasH !== animTo) {
            ensureHeight(animTo);
          }
        }
      }

      // Generous 56px Bayer 4x4 dither dissolve zone at the moving tip
      const featherPx = isAnimating ? 56 : 0;

      for (let y = 0; y < canvasH; y++) {
        const idx = y * 4;

        if (!isAnimating) {
          if (y < activeH) {
            d[idx] = r;
            d[idx + 1] = g;
            d[idx + 2] = b;
            d[idx + 3] = a;
          } else {
            d[idx + 3] = 0;
          }
          continue;
        }

        const distFromTip = activeH - y;
        if (distFromTip >= featherPx) {
          // Solid hairline above the active dither tip
          d[idx] = r;
          d[idx + 1] = g;
          d[idx + 2] = b;
          d[idx + 3] = a;
        } else if (distFromTip > 0) {
          // Bayer 4x4 dithered leading edge (3px vertical cell cadence for clear visual texture)
          const density = distFromTip / featherPx;
          const cellY = Math.floor(y / 3);
          const threshold = (BAYER_4X4[cellY & 3][(cellY >> 2) & 3] + 0.5) / 16;

          if (density > threshold) {
            d[idx] = r;
            d[idx + 1] = g;
            d[idx + 2] = b;
            d[idx + 3] = a;
          } else {
            d[idx + 3] = 0;
          }
        } else {
          d[idx + 3] = 0;
        }
      }

      ctx.putImageData(img, 0, 0);

      if (isAnimating) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      const targetH = Math.max(16, Math.round(rect.height - 8));

      if (currentH === 0 || prefersReduced) {
        currentH = targetH;
        animFrom = targetH;
        animTo = targetH;
        isAnimating = false;
        ensureHeight(targetH);
        draw(performance.now());
        return;
      }

      if (Math.abs(targetH - animTo) <= 2) return;

      const now = performance.now();
      animFrom = currentH;
      animTo = targetH;
      animStart = now;
      animDuration = targetH > currentH ? 1150 : 1000;
      isAnimating = true;

      // Keep canvas tall enough for both old and new heights so shrinking dissolves cleanly
      ensureHeight(Math.max(Math.ceil(currentH), targetH));
      cancelAnimationFrame(rafId);
      draw(now);
      rafId = requestAnimationFrame(draw);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(host);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="bz-col-divider" aria-hidden="true" />;
});

/**
 * Bespoke 16x16 crisp pixel-dither icons rendered at 24x24 (exact 3x physical pixels on 2x Retina).
 * Includes connected Phone spine, lower-weighted Address pin, taller 2-row Age calendar,
 * and hover-blinking Eye icon.
 */
export function DitherDetailIcon({ type }) {
  const cobalt = '#1652f0';
  const ink = '#0f141e';
  const shade = 'rgba(22, 82, 240, 0.36)';

  const svgProps = {
    width: 24,
    height: 24,
    viewBox: '0 0 16 16',
    fill: 'none',
    shapeRendering: 'crispEdges',
    className: type === 'eye' ? 'bz-detail-svg bz-eye-icon' : 'bz-detail-svg',
    'aria-hidden': 'true',
  };

  switch (type) {
    case 'name':
      return (
        <svg {...svgProps}>
          <rect x="6" y="2" width="4" height="1" fill={cobalt} />
          <rect x="5" y="3" width="1" height="3" fill={cobalt} />
          <rect x="10" y="3" width="1" height="3" fill={cobalt} />
          <rect x="6" y="6" width="4" height="1" fill={cobalt} />
          <rect x="6" y="3" width="1" height="1" fill={shade} />
          <rect x="8" y="3" width="1" height="1" fill={shade} />
          <rect x="7" y="4" width="1" height="1" fill={shade} />
          <rect x="9" y="4" width="1" height="1" fill={shade} />
          <rect x="6" y="5" width="1" height="1" fill={shade} />
          <rect x="8" y="5" width="1" height="1" fill={shade} />
          <rect x="4" y="9" width="8" height="1" fill={cobalt} />
          <rect x="3" y="10" width="1" height="4" fill={cobalt} />
          <rect x="12" y="10" width="1" height="4" fill={cobalt} />
          <rect x="3" y="13" width="10" height="1" fill={ink} />
          <rect x="5" y="10" width="1" height="1" fill={shade} />
          <rect x="7" y="10" width="1" height="1" fill={shade} />
          <rect x="9" y="10" width="1" height="1" fill={shade} />
          <rect x="6" y="11" width="1" height="1" fill={shade} />
          <rect x="8" y="11" width="1" height="1" fill={shade} />
          <rect x="10" y="11" width="1" height="1" fill={shade} />
          <rect x="5" y="12" width="1" height="1" fill={shade} />
          <rect x="7" y="12" width="1" height="1" fill={shade} />
          <rect x="9" y="12" width="1" height="1" fill={shade} />
        </svg>
      );

    case 'email':
      return (
        <svg {...svgProps}>
          <rect x="2" y="3" width="12" height="1" fill={cobalt} />
          <rect x="2" y="12" width="12" height="1" fill={ink} />
          <rect x="2" y="4" width="1" height="8" fill={cobalt} />
          <rect x="13" y="4" width="1" height="8" fill={cobalt} />
          <rect x="3" y="5" width="1" height="1" fill={cobalt} />
          <rect x="4" y="6" width="1" height="1" fill={cobalt} />
          <rect x="5" y="7" width="1" height="1" fill={cobalt} />
          <rect x="6" y="8" width="4" height="1" fill={cobalt} />
          <rect x="10" y="7" width="1" height="1" fill={cobalt} />
          <rect x="11" y="6" width="1" height="1" fill={cobalt} />
          <rect x="12" y="5" width="1" height="1" fill={cobalt} />
          <rect x="4" y="4" width="1" height="1" fill={shade} />
          <rect x="6" y="4" width="1" height="1" fill={shade} />
          <rect x="8" y="4" width="1" height="1" fill={shade} />
          <rect x="10" y="4" width="1" height="1" fill={shade} />
          <rect x="5" y="5" width="1" height="1" fill={shade} />
          <rect x="7" y="5" width="1" height="1" fill={shade} />
          <rect x="9" y="5" width="1" height="1" fill={shade} />
          <rect x="6" y="6" width="1" height="1" fill={shade} />
          <rect x="8" y="6" width="1" height="1" fill={shade} />
        </svg>
      );

    case 'phone':
      return (
        <svg {...svgProps}>
          {/* Top earpiece */}
          <rect x="3" y="2" width="3" height="1" fill={cobalt} />
          <rect x="2" y="3" width="1" height="4" fill={cobalt} />
          <rect x="6" y="3" width="1" height="3" fill={cobalt} />
          <rect x="5" y="6" width="1" height="1" fill={cobalt} />
          {/* Continuous connected handset bridge */}
          <rect x="3" y="7" width="1" height="2" fill={cobalt} />
          <rect x="5" y="7" width="1" height="1" fill={cobalt} />
          <rect x="6" y="8" width="1" height="1" fill={cobalt} />
          <rect x="4" y="9" width="1" height="2" fill={cobalt} />
          <rect x="7" y="9" width="1" height="1" fill={cobalt} />
          <rect x="8" y="10" width="2" height="1" fill={cobalt} />
          <rect x="5" y="11" width="2" height="1" fill={cobalt} />
          <rect x="7" y="12" width="2" height="1" fill={cobalt} />
          {/* Bottom mouthpiece */}
          <rect x="10" y="9" width="3" height="1" fill={cobalt} />
          <rect x="13" y="10" width="1" height="3" fill={cobalt} />
          <rect x="9" y="13" width="4" height="1" fill={ink} />
          {/* Dither fill inside handset */}
          <rect x="3" y="3" width="1" height="1" fill={shade} />
          <rect x="5" y="3" width="1" height="1" fill={shade} />
          <rect x="4" y="4" width="1" height="1" fill={shade} />
          <rect x="3" y="5" width="1" height="1" fill={shade} />
          <rect x="4" y="7" width="1" height="1" fill={shade} />
          <rect x="5" y="9" width="1" height="1" fill={shade} />
          <rect x="7" y="11" width="1" height="1" fill={shade} />
          <rect x="10" y="11" width="1" height="1" fill={shade} />
          <rect x="12" y="11" width="1" height="1" fill={shade} />
          <rect x="11" y="12" width="1" height="1" fill={shade} />
        </svg>
      );

    case 'company':
      return (
        <svg {...svgProps}>
          <rect x="6" y="2" width="4" height="1" fill={ink} />
          <rect x="5" y="3" width="1" height="2" fill={ink} />
          <rect x="10" y="3" width="1" height="2" fill={ink} />
          <rect x="2" y="5" width="12" height="1" fill={cobalt} />
          <rect x="2" y="13" width="12" height="1" fill={ink} />
          <rect x="2" y="6" width="1" height="7" fill={cobalt} />
          <rect x="13" y="6" width="1" height="7" fill={cobalt} />
          <rect x="3" y="8" width="10" height="1" fill={cobalt} />
          <rect x="7" y="8" width="2" height="2" fill={ink} />
          <rect x="4" y="6" width="1" height="1" fill={shade} />
          <rect x="6" y="6" width="1" height="1" fill={shade} />
          <rect x="8" y="6" width="1" height="1" fill={shade} />
          <rect x="10" y="6" width="1" height="1" fill={shade} />
          <rect x="5" y="10" width="1" height="1" fill={shade} />
          <rect x="9" y="10" width="1" height="1" fill={shade} />
          <rect x="4" y="11" width="1" height="1" fill={shade} />
          <rect x="6" y="11" width="1" height="1" fill={shade} />
          <rect x="8" y="11" width="1" height="1" fill={shade} />
          <rect x="10" y="11" width="1" height="1" fill={shade} />
        </svg>
      );

    case 'address':
      return (
        <svg {...svgProps} viewBox="0 0 15 15">
          {/* Option C (Esbelto): symmetric 15x15 pin with rounded crown, sleek taper & true 1px sharp tip */}
          <rect x="6" y="1" width="3" height="1" fill={cobalt} />
          <rect x="4" y="2" width="2" height="1" fill={cobalt} />
          <rect x="9" y="2" width="2" height="1" fill={cobalt} />
          <rect x="3" y="3" width="1" height="4" fill={cobalt} />
          <rect x="11" y="3" width="1" height="4" fill={cobalt} />
          <rect x="4" y="7" width="1" height="2" fill={cobalt} />
          <rect x="10" y="7" width="1" height="2" fill={cobalt} />
          <rect x="5" y="9" width="1" height="2" fill={cobalt} />
          <rect x="9" y="9" width="1" height="2" fill={cobalt} />
          <rect x="6" y="11" width="1" height="2" fill={cobalt} />
          <rect x="8" y="11" width="1" height="2" fill={cobalt} />
          <rect x="7" y="13" width="1" height="1" fill={ink} />
          {/* Center hollow ring + subtle Bayer dither */}
          <rect x="6" y="4" width="3" height="1" fill={ink} />
          <rect x="6" y="6" width="3" height="1" fill={ink} />
          <rect x="6" y="5" width="1" height="1" fill={ink} />
          <rect x="8" y="5" width="1" height="1" fill={ink} />
          <rect x="5" y="8" width="1" height="1" fill={shade} />
          <rect x="9" y="8" width="1" height="1" fill={shade} />
          <rect x="7" y="10" width="1" height="1" fill={shade} />
        </svg>
      );

    case 'age':
      return (
        <svg {...svgProps}>
          {/* Calendar tabs */}
          <rect x="4" y="1" width="2" height="2" fill={ink} />
          <rect x="10" y="1" width="2" height="2" fill={ink} />
          {/* Frame — 1px taller (y=3..14) so 2 full rows of 2x2 inner cells fit cleanly */}
          <rect x="2" y="3" width="12" height="1" fill={cobalt} />
          <rect x="2" y="6" width="12" height="1" fill={cobalt} />
          <rect x="2" y="14" width="12" height="1" fill={ink} />
          <rect x="2" y="4" width="1" height="10" fill={cobalt} />
          <rect x="13" y="4" width="1" height="10" fill={cobalt} />
          {/* Header dither */}
          <rect x="4" y="4" width="1" height="1" fill={shade} />
          <rect x="6" y="4" width="1" height="1" fill={shade} />
          <rect x="8" y="4" width="1" height="1" fill={shade} />
          <rect x="10" y="4" width="1" height="1" fill={shade} />
          {/* Row 1 of 2x2 squares (y=8..9) */}
          <rect x="4" y="8" width="2" height="2" fill={cobalt} />
          <rect x="7" y="8" width="2" height="2" fill={shade} />
          <rect x="10" y="8" width="2" height="2" fill={cobalt} />
          {/* Row 2 of 2x2 squares (y=11..12) */}
          <rect x="4" y="11" width="2" height="2" fill={shade} />
          <rect x="7" y="11" width="2" height="2" fill={ink} />
          <rect x="10" y="11" width="2" height="2" fill={shade} />
        </svg>
      );

    case 'eye':
    default:
      return (
        <svg {...svgProps}>
          <g className="bz-eye-open">
            <rect x="5" y="3" width="6" height="1" fill={cobalt} />
            <rect x="3" y="4" width="2" height="1" fill={cobalt} />
            <rect x="11" y="4" width="2" height="1" fill={cobalt} />
            <rect x="2" y="5" width="1" height="2" fill={cobalt} />
            <rect x="13" y="5" width="1" height="2" fill={cobalt} />
            <rect x="1" y="7" width="1" height="2" fill={ink} />
            <rect x="14" y="7" width="1" height="2" fill={ink} />
            <rect x="2" y="9" width="1" height="2" fill={cobalt} />
            <rect x="13" y="9" width="1" height="2" fill={cobalt} />
            <rect x="3" y="11" width="2" height="1" fill={cobalt} />
            <rect x="11" y="11" width="2" height="1" fill={cobalt} />
            <rect x="5" y="12" width="6" height="1" fill={cobalt} />
            <rect x="6" y="6" width="4" height="4" fill={shade} />
            <rect x="7" y="6" width="2" height="1" fill={cobalt} />
            <rect x="7" y="9" width="2" height="1" fill={cobalt} />
            <rect x="6" y="7" width="1" height="2" fill={cobalt} />
            <rect x="9" y="7" width="1" height="2" fill={cobalt} />
            <rect x="7" y="7" width="2" height="2" fill={ink} />
          </g>
          {/* Closed eyelid line revealed during hover blink */}
          <g className="bz-eye-closed">
            <rect x="1" y="8" width="14" height="1" fill={ink} />
            <rect x="3" y="9" width="10" height="1" fill={cobalt} />
            <rect x="5" y="10" width="1" height="1" fill={shade} />
            <rect x="10" y="10" width="1" height="1" fill={shade} />
          </g>
        </svg>
      );
  }
}
