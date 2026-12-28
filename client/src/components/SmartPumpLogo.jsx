import { useId } from 'react';
import './SmartPumpLogo.css';

/**
 * Animated SMART PUMP SVG logo with 3-phase stateful loader choreography:
 * - 'idle': calm subtle ambient flow along the pump circuit
 * - 'loading': energized intake -> circulating chamber -> discharge dash-flow + pressure ring pulse
 * - 'complete': smooth deceleration + crisp completion ring surge & checkmark lock-in
 *
 * @param {object} props
 * @param {'idle' | 'loading' | 'complete'} [props.status='idle']
 * @param {boolean} [props.iconOnly=false]
 * @param {number} [props.width]
 * @param {string} [props.color='#2188f3']
 * @param {string} [props.flowAccent='#7cc4ff']
 * @param {string} [props.completeColor='#10b981']
 * @param {boolean} [props.glow=false]
 * @param {string} [props.className='']
 */
export default function SmartPumpLogo({
  status = 'idle',
  iconOnly = false,
  width,
  color = '#2188f3',
  flowAccent = '#8bd0ff',
  completeColor = '#10b981',
  glow = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const glowId = `sp-glow-${uid}`;
  const viewBox = iconOnly ? '54 6 128 92' : '0 0 240 200';
  const computedWidth = width ?? (iconOnly ? 48 : 144);

  return (
    <span
      className={`sp-logo sp-logo--${status} ${glow ? 'sp-logo--glow' : ''} ${className}`}
      style={{
        '--sp-logo-color': color,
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
          {/* Expanding hydraulic pressure wave during loading & completion surge */}
          <circle
            cx="120"
            cy="54"
            r="34"
            className="sp-logo__pressure-ring"
            stroke="var(--sp-logo-flow)"
            strokeWidth="3"
          />

          {/* Circular centrifugal pump chamber */}
          <g
            id={`pump-ring-${uid}`}
            className="sp-logo__ring"
            stroke="var(--sp-logo-color)"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="120" cy="54" r="34" className="sp-logo__ring-base" />
            {/* Animated fluid highlight sweeping clockwise around the chamber */}
            <circle
              cx="120"
              cy="54"
              r="34"
              className="sp-logo__ring-flow"
              stroke="var(--sp-logo-flow)"
              strokeWidth="4.2"
              transform="rotate(-90 120 54)"
            />
            {/* Completion ring lock-in arc */}
            <circle
              cx="120"
              cy="54"
              r="34"
              className="sp-logo__ring-complete"
              stroke="var(--sp-logo-complete)"
              strokeWidth="6.8"
              transform="rotate(-90 120 54)"
            />
          </g>

          {/* Horizontal intake arrow entering from left to center */}
          <g
            id={`intake-arrow-${uid}`}
            className="sp-logo__intake"
            stroke="var(--sp-logo-color)"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M68 54 H116" />
            <path
              d="M68 54 H116"
              className="sp-logo__intake-flow"
              stroke="var(--sp-logo-flow)"
              strokeWidth="3.8"
            />
            <path
              d="M110 47.5 L120.5 54 L110 60.5 Z"
              fill="var(--sp-logo-color)"
              strokeWidth="3"
              className="sp-logo__intake-head"
            />
          </g>

          {/* Top tangential discharge arrow exiting right */}
          <g
            id={`discharge-arrow-${uid}`}
            className="sp-logo__discharge"
            stroke="var(--sp-logo-color)"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M120 20 H164" />
            <path
              d="M120 20 H164"
              className="sp-logo__discharge-flow"
              stroke="var(--sp-logo-flow)"
              strokeWidth="3.8"
            />
            <path
              d="M158 13.5 L168.5 20 L158 26.5 Z"
              fill="var(--sp-logo-color)"
              strokeWidth="3"
              className="sp-logo__discharge-head"
            />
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
