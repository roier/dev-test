import { createPortal } from 'react-dom';
import BayerDitherCanvas from './BayerDitherCanvas.jsx';

const CRIMSON_INK = [200, 30, 30];
const CRIMSON_PAPER = [253, 242, 242];

/**
 * Floating Crimson Bayer Dither error popup for runtime API/network failures.
 * Portaled to document.body so `position: fixed` always anchors to the true viewport
 * (unaffected by view-transition transforms/filters on mobile).
 */
export default function ErrorToast({ error, onRetry, onDismiss }) {
  const open = Boolean(error);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`bz-error-popup ${open ? 'bz-error-popup--open' : ''}`}
      role="alert"
      aria-live="assertive"
      aria-hidden={!open}
      data-testid="error-popup"
    >
      <div className="bz-inactive bz-inactive--v2 bz-error-popup__card">
        <div className="bz-inactive-v2__strip" aria-hidden="true">
          <BayerDitherCanvas
            className="bz-inactive-dither-strip"
            ink={CRIMSON_INK}
            paper={CRIMSON_PAPER}
            pixelScale={2}
            mouseEffect="none"
          />
        </div>
        <div className="bz-inactive-v2__body">
          <div className="bz-inactive-v2__head">
            <span className="bz-inactive__eyebrow">
              <span>
                {error?.code || 'ERR'} · {error?.title || 'REQUEST FAILED'}
              </span>
            </span>
            <button
              type="button"
              className="bz-inactive-v2__close"
              onClick={onDismiss}
              tabIndex={open ? 0 : -1}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
          <p className="bz-inactive__copy">{error?.message || '\u00A0'}</p>
          {onRetry && (
            <div className="bz-error-popup__actions">
              <button
                type="button"
                className="bz-error-popup__retry"
                onClick={onRetry}
                tabIndex={open ? 0 : -1}
              >
                RETRY
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
