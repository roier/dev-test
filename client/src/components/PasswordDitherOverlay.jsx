import { useEffect, useRef, useState } from 'react';

const MASK_CHAR = '▪';
const GLITCH_GLYPHS = ['░', '▒', '▓', '▪', '▫', '╳', '╱', '╲', '◆', '◇'];

function randomGlyph() {
  return GLITCH_GLYPHS[Math.floor(Math.random() * GLITCH_GLYPHS.length)];
}

/**
 * Per-character custom password mask & dither/glitch scramble transition.
 * - Hidden idle: renders crisp custom `▪` glyphs.
 * - Toggling Show / Hide: scrambles each character individually through
 *   random Bayer/dither block glyphs before resolving into the target state.
 */
export default function PasswordDitherOverlay({ value, show, trigger, onComplete }) {
  const [cells, setCells] = useState([]);
  const [animating, setAnimating] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!trigger) return;

    const chars = Array.from(value || '');
    const reveal = trigger.nextShow;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || chars.length === 0) {
      setAnimating(false);
      setCells([]);
      onCompleteRef.current?.();
      return;
    }

    setAnimating(true);

    // Give each character a randomized glitch window so it feels organic, not a linear swipe
    const schedule = chars.map((ch, idx) => {
      const startDelay = Math.random() * 90 + (idx % 3) * 14;
      const glitchDuration = 160 + Math.random() * 140;
      return {
        ch,
        startAt: startDelay,
        endAt: startDelay + glitchDuration,
        lastSwap: 0,
        glyph: randomGlyph(),
      };
    });

    const totalDuration = Math.max(...schedule.map((s) => s.endAt)) + 30;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now) => {
      const elapsed = now - startTime;
      const nextCells = schedule.map((item) => {
        if (elapsed < item.startAt) {
          return {
            char: reveal ? MASK_CHAR : item.ch,
            state: reveal ? 'masked' : 'plain',
          };
        }
        if (elapsed < item.endAt) {
          if (now - item.lastSwap > 38) {
            item.glyph = randomGlyph();
            item.lastSwap = now;
          }
          return {
            char: item.glyph,
            state: 'glitch',
          };
        }
        return {
          char: reveal ? item.ch : MASK_CHAR,
          state: reveal ? 'plain' : 'masked',
        };
      });

      setCells(nextCells);

      if (elapsed < totalDuration) {
        rafId = requestAnimationFrame(tick);
      } else {
        setAnimating(false);
        setCells([]);
        onCompleteRef.current?.();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [trigger]);

  // When revealed and not animating, let the native input text render directly
  if (show && !animating) {
    return null;
  }

  // Empty password: let the native placeholder show cleanly
  if (!value && !animating) {
    return null;
  }

  const displayCells = animating
    ? cells
    : Array.from(value || '').map(() => ({ char: MASK_CHAR, state: 'masked' }));

  return (
    <div className="bz-pw-mask" aria-hidden="true">
      {displayCells.map((cell, i) => (
        <span key={i} className={`bz-pw-char bz-pw-char--${cell.state}`}>
          {cell.char}
        </span>
      ))}
    </div>
  );
}
