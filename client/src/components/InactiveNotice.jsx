import BayerDitherCanvas from './BayerDitherCanvas.jsx';

const CRIMSON_INK = [200, 30, 30];
const CRIMSON_PAPER = [253, 242, 242];

function LockIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

/**
 * Floating V2 Crimson Bayer Dither notice for 403 "Account is inactive".
 * Positioned outside normal form flow so it pops cleanly without shifting
 * the login form (0 CLS).
 */
export default function InactiveNotice({ open, onDismiss }) {
  return (
    <div
      className={`bz-floating-notice ${open ? 'bz-floating-notice--open' : ''}`}
      aria-hidden={!open}
    >
      <div
        className="bz-inactive bz-inactive--v2"
        role="alert"
        data-testid={open ? 'login-error' : undefined}
      >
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
            <div className="bz-inactive__eyebrow">
              <LockIcon />
              <span>403 · ACCOUNT IS INACTIVE</span>
            </div>
            {onDismiss && (
              <button
                type="button"
                className="bz-inactive-v2__close"
                onClick={onDismiss}
                tabIndex={open ? 0 : -1}
                aria-label="Dismiss notice"
              >
                ×
              </button>
            )}
          </div>
          <p className="bz-inactive__copy">
            Sign-in blocked — this account is disabled. Reach out to your administrator to
            reactivate it.
          </p>
        </div>
      </div>
    </div>
  );
}
