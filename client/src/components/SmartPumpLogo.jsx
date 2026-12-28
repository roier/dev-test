import { useEffect, useId, useRef } from 'react';
import './SmartPumpLogo.css';

const RING_LEN = 2 * Math.PI * 34; // ~213.63

// Exact horizontal bounds for unified arrow (shaft + arrowhead as one piece)
const IN_X0 = 64;
const IN_W = 60; // 64 -> 124
const OUT_X0 = 117;
const OUT_W = 55; // 117 -> 172

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function setRingSegment(el, visibleLen, drainOffset) {
  if (visibleLen <= 0.6) {
    el.setAttribute('opacity', '0');
    return;
  }
  el.setAttribute('opacity', '1');
  el.setAttribute('stroke-dasharray', `${visibleLen.toFixed(2)} ${RING_LEN.toFixed(2)}`);
  el.setAttribute('stroke-dashoffset', `${(-drainOffset).toFixed(2)}`);
}

function setClipWindow(rectEl, x0, totalW, fillFrac, drainFrac) {
  const start = x0 + drainFrac * totalW;
  const end = x0 + fillFrac * totalW;
  const w = Math.max(0, end - start);
  rectEl.setAttribute('x', start.toFixed(2));
  rectEl.setAttribute('width', w.toFixed(2));
}

/**
 * Animated SMART PUMP SVG logo (Option B):
 * - No black outline, no start dots
 * - Solid cobalt fluid preceded by a Bayer 4x4 dither leading edge
 * - Exact 2-floor (450°) choreography without any white/overlay second-pass stroke
 * - Unified intake & discharge arrows (shaft + head clipped as a single seamless piece)
 */
export default function SmartPumpLogo({
  status = 'idle',
  iconOnly = false,
  animated = true,
  width,
  color = '#1652f0',
  flowAccent = '#7ac7ff',
  completeColor = '#059669',
  glow = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const glowId = `sp-glow-${uid}`;
  const ditherPatId = `sp-bayer-tip-${uid}`;
  const inTipClipId = `sp-in-tip-${uid}`;
  const inSolidClipId = `sp-in-solid-${uid}`;
  const outTipClipId = `sp-out-tip-${uid}`;
  const outSolidClipId = `sp-out-solid-${uid}`;

  const viewBox = iconOnly ? '52 4 134 94' : '0 0 240 200';
  const computedWidth = width ?? (iconOnly ? 48 : 144);

  const isLightOnDark = /^#?fff(fff)?$/i.test(color.trim()) || color.trim().toLowerCase() === 'white';
  const ghostBase = isLightOnDark ? '#ffffff' : '#1652f0';
  const ghostOpacity = isLightOnDark ? 0.24 : 0.14;
  const fluidColor = status === 'complete' ? completeColor : color;

  const inTipRectRef = useRef(null);
  const inSolidRectRef = useRef(null);
  const outTipRectRef = useRef(null);
  const outSolidRectRef = useRef(null);
  const ringTipRef = useRef(null);
  const ringSolidRef = useRef(null);

  useEffect(() => {
    const inTipRect = inTipRectRef.current;
    const inSolidRect = inSolidRectRef.current;
    const outTipRect = outTipRectRef.current;
    const outSolidRect = outSolidRectRef.current;
    const ringTip = ringTipRef.current;
    const ringSolid = ringSolidRef.current;

    if (!inTipRect || !inSolidRect || !outTipRect || !outSolidRect || !ringTip || !ringSolid) {
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyStaticFull = () => {
      setClipWindow(inTipRect, IN_X0, IN_W, 0, 0);
      setClipWindow(inSolidRect, IN_X0, IN_W, 1, 0);
      setClipWindow(outTipRect, OUT_X0, OUT_W, 0, 0);
      setClipWindow(outSolidRect, OUT_X0, OUT_W, 1, 0);
      ringTip.setAttribute('opacity', '0');
      setRingSegment(ringSolid, RING_LEN, 0);
    };

    if (!animated || status === 'complete' || prefersReduced) {
      applyStaticFull();
      return;
    }

    let rafId = 0;
    let progress = status === 'loading' ? 0.1 : 0.0;
    let lastTs = performance.now();
    // Idle: calm ~3.4s cycle; Loading: energized ~1.25s cycle
    const cyclesPerSec = status === 'loading' ? 0.8 : 0.29;

    const renderPhase = (p) => {
      // Exact 2-floor (450°) choreography:
      // 0.00 -> 0.16 : Intake arrow (line + head seamlessly) fills left -> center
      // 0.16 -> 0.52 : Ring fills full 360° clockwise from 9h (top discharge still empty)
      // 0.52 -> 0.64 : Fluid travels 9h -> 12h on floor 2 (silent pressure build, no white overlay)
      // 0.64 -> 0.80 : Top discharge arrow (line + head seamlessly) fills 12h -> right tip
      // 0.78 -> 1.00 : Clean drain in physical order
      const fillIn = clamp01(p / 0.16);
      const fillInTip = clamp01(p / 0.135);
      const drainIn = clamp01((p - 0.78) / 0.1);

      const fillRing = clamp01((p - 0.16) / 0.36);
      const fillRingTip = clamp01((p - 0.14) / 0.34);
      const drainRing = clamp01((p - 0.82) / 0.14);

      const fillOut = clamp01((p - 0.64) / 0.16);
      const fillOutTip = clamp01((p - 0.62) / 0.145);
      const drainOut = clamp01((p - 0.9) / 0.1);

      // Unified Intake Arrow (dither leading edge + solid core)
      setClipWindow(inTipRect, IN_X0, IN_W, fillInTip, drainIn);
      setClipWindow(inSolidRect, IN_X0, IN_W, fillIn, drainIn);

      // Chamber Ring (dither leading edge + solid core, starts at 9h)
      setRingSegment(ringTip, Math.max(0, (fillRingTip - drainRing) * RING_LEN), drainRing * RING_LEN);
      setRingSegment(ringSolid, Math.max(0, (fillRing - drainRing) * RING_LEN), drainRing * RING_LEN);

      // Unified Discharge Arrow (starts ONLY after 450°!)
      setClipWindow(outTipRect, OUT_X0, OUT_W, fillOutTip, drainOut);
      setClipWindow(outSolidRect, OUT_X0, OUT_W, fillOut, drainOut);
    };

    const tick = (now) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      progress = (progress + dt * cyclesPerSec) % 1;
      renderPhase(progress);
      rafId = requestAnimationFrame(tick);
    };

    renderPhase(progress);
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [status, animated]);

  return (
    <span
      className={`sp-logo sp-logo--${status} ${glow ? 'sp-logo--glow' : ''} ${className}`}
      style={{
        '--sp-logo-color': fluidColor,
        '--sp-logo-flow': flowAccent,
        '--sp-logo-complete': completeColor,
        width: `${computedWidth}px`,
      }}
      data-status={status}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        fill="none"
        role="img"
        aria-label={
          status === 'loading'
            ? 'SMART PUMP loading'
            : status === 'complete'
              ? 'SMART PUMP complete'
              : 'SMART PUMP'
        }
        className="sp-logo__svg"
      >
        <defs>
          {/* Bayer checkerboard pattern for the leading dither meniscus */}
          <pattern id={ditherPatId} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill="transparent" />
            <rect x="0" y="0" width="2" height="2" fill={fluidColor} />
            <rect x="2" y="2" width="2" height="2" fill={fluidColor} />
          </pattern>

          {/* Progressive clip masks for unified intake & discharge arrows (line + head as 1 piece) */}
          <clipPath id={inTipClipId}>
            <rect ref={inTipRectRef} x={IN_X0} y="42" width="0" height="24" />
          </clipPath>
          <clipPath id={inSolidClipId}>
            <rect ref={inSolidRectRef} x={IN_X0} y="42" width="0" height="24" />
          </clipPath>
          <clipPath id={outTipClipId}>
            <rect ref={outTipRectRef} x={OUT_X0} y="8" width="0" height="24" />
          </clipPath>
          <clipPath id={outSolidClipId}>
            <rect ref={outSolidRectRef} x={OUT_X0} y="8" width="0" height="24" />
          </clipPath>

          {glow && (
            <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="3.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>

        <g filter={glow ? `url(#${glowId})` : undefined}>
          {/* Subtle pressure wave on loading & complete */}
          <circle
            cx="120"
            cy="54"
            r="34"
            className="sp-logo__pressure-ring"
            stroke={status === 'complete' ? completeColor : fluidColor}
            strokeWidth="2.5"
          />

          {/* 1. Soft ghost channel — group-level opacity composites ring + shafts + arrowheads as ONE flat silhouette (zero alpha overlap!) */}
          <g opacity={ghostOpacity}>
            <circle cx="120" cy="54" r="34" stroke={ghostBase} strokeWidth="7.2" />
            <path d="M68 54 H110" stroke={ghostBase} strokeWidth="7.2" strokeLinecap="round" />
            <path d="M110 47.5 L120.5 54 L110 60.5 Z" fill={ghostBase} />
            <path d="M120 20 H158" stroke={ghostBase} strokeWidth="7.2" strokeLinecap="round" />
            <path d="M158 13.5 L168.5 20 L158 26.5 Z" fill={ghostBase} />
          </g>

          {/* 2. Unified Intake Arrow: Bayer dither leading edge + solid fluid core */}
          <g clipPath={`url(#${inTipClipId})`}>
            <path d="M68 54 H110" stroke={`url(#${ditherPatId})`} strokeWidth="7.2" strokeLinecap="round" />
            <path d="M110 47.5 L120.5 54 L110 60.5 Z" fill={`url(#${ditherPatId})`} />
          </g>
          <g clipPath={`url(#${inSolidClipId})`}>
            <path d="M68 54 H110" stroke={fluidColor} strokeWidth="7.2" strokeLinecap="round" />
            <path d="M110 47.5 L120.5 54 L110 60.5 Z" fill={fluidColor} />
          </g>

          {/* 3. Chamber Ring: Bayer dither leading edge + solid fluid core (starts at 9h) */}
          <circle
            ref={ringTipRef}
            cx="120"
            cy="54"
            r="34"
            stroke={`url(#${ditherPatId})`}
            strokeWidth="7.2"
            strokeLinecap="butt"
            transform="rotate(180 120 54)"
            opacity="0"
          />
          <circle
            ref={ringSolidRef}
            cx="120"
            cy="54"
            r="34"
            stroke={fluidColor}
            strokeWidth="7.2"
            strokeLinecap="round"
            transform="rotate(180 120 54)"
            opacity="0"
          />

          {/* 4. Unified Discharge Arrow: Bayer dither leading edge + solid fluid core (starts after 450°) */}
          <g clipPath={`url(#${outTipClipId})`}>
            <path d="M120 20 H158" stroke={`url(#${ditherPatId})`} strokeWidth="7.2" strokeLinecap="round" />
            <path d="M158 13.5 L168.5 20 L158 26.5 Z" fill={`url(#${ditherPatId})`} />
          </g>
          <g clipPath={`url(#${outSolidClipId})`}>
            <path d="M120 20 H158" stroke={fluidColor} strokeWidth="7.2" strokeLinecap="round" />
            <path d="M158 13.5 L168.5 20 L158 26.5 Z" fill={fluidColor} />
          </g>

          {/* Crisp completion checkmark inside the chamber */}
          <path
            d="M108 55 L116.5 63.5 L133 45.5"
            className="sp-logo__check"
            stroke="var(--sp-logo-complete)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {!iconOnly && (
          <g
            id={`wordmark-${uid}`}
            className="sp-logo__wordmark"
            fill="var(--sp-logo-color)"
            fontFamily="'Space Grotesk', 'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="700"
            textAnchor="middle"
          >
            <text x="120" y="142" fontSize="44" letterSpacing="4.5">
              SMART
            </text>
            <text x="120" y="186" fontSize="44" letterSpacing="4.5">
              PUMP
            </text>
          </g>
        )}
      </svg>
    </span>
  );
}
