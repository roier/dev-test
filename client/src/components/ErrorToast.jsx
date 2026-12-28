import BayerDitherCanvas from './BayerDitherCanvas.jsx';

const CRIMSON_INK = [200, 30, 30];
const CRIMSON_PAPER = [253, 242, 242];

/**
 * Floating bottom-right Crimson Bayer Dither error popup for runtime API/network failures.
 * Shows HTTP/error code, human-readable message, optional Retry button, and dismiss control.
 */
export default function ErrorToast({ error, onRetry, onDismiss }) {
  const open = Boolean(error);

  return (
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
              <span>{error?.code || 'ERR'} · {error?.title || 'REQUEST FAILED'}</span>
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
    </div>
  );
}
