import { useId, useRef, useState } from 'react';
import SmartPumpLogo from './SmartPumpLogo.jsx';
import BayerDitherCanvas from './BayerDitherCanvas.jsx';
import PaperDitherSpotlight from './PaperDitherSpotlight.jsx';
import PasswordDitherOverlay from './PasswordDitherOverlay.jsx';
import DitherCheckbox from './DitherCheckbox.jsx';
import InactiveNotice from './InactiveNotice.jsx';
import { DitherCopyrightGlyph } from './BayerFooter.jsx';
import { login } from '../api/client.js';
import { minDelay } from '../utils/minDelay.js';

const BAYER_LOGO = {
  color: '#1652f0',
  flowAccent: '#0f141e',
  completeColor: '#059669',
};

const LOCAL_DEMO_USERS = {
  active: {
    email: 'henderson.briggs@geeknet.net',
    password: '23derd*334',
  },
  inactive: {
    email: 'boyd.small@endipine.biz',
    password: '_4rhododfj',
  },
};

function isLocalHostname() {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen({ onLoginSuccess }) {
  const uid = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [ditherTrigger, setDitherTrigger] = useState(null);
  const [logoStatus, setLogoStatus] = useState('idle'); // 'idle' | 'loading' | 'complete'
  const [error, setError] = useState('');
  const [inactiveOpen, setInactiveOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });

  const toggleSeqRef = useRef(0);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const showLocalQuickFill = isLocalHostname();

  const fillDemoUser = (kind) => {
    const preset = LOCAL_DEMO_USERS[kind];
    if (!preset || logoStatus === 'loading' || logoStatus === 'complete') return;
    setError('');
    setInactiveOpen(false);
    setFieldErrors({ email: '', password: '' });
    setEmail(preset.email);
    setPassword(preset.password);
  };

  const handleTogglePassword = () => {
    const nextShow = !showPassword;
    setShowPassword(nextShow);
    toggleSeqRef.current += 1;
    setDitherTrigger({ id: toggleSeqRef.current, nextShow });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (logoStatus === 'loading' || logoStatus === 'complete') return;

    const trimmedEmail = email.trim();
    const nextErrors = { email: '', password: '' };

    if (!trimmedEmail) {
      nextErrors.email = 'Enter your account email.';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      if (nextErrors.email) {
        emailRef.current?.focus();
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({ email: '', password: '' });
    setError('');
    setInactiveOpen(false);
    setLogoStatus('loading');

    try {
      const user = await minDelay(login({ email: trimmedEmail, password, rememberMe }), 650);
      onLoginSuccess(user);
    } catch (err) {
      setLogoStatus('idle');
      if (err?.status === 403) {
        setInactiveOpen(true);
      } else {
        setError(err?.message || 'Unable to sign in. Please check your credentials.');
      }
    }
  };

  const isMaskActive = (!showPassword && password.length > 0) || Boolean(ditherTrigger);

  return (
    <main className="ac-login-page">
      <div className="vs-bayer-split">
        <div className="vs-bayer-art">
          <BayerDitherCanvas className="vs-bayer-canvas" mouseEffect="spotlight" />
          <div className="vs-bayer-art__bottom">
            <p className="vs-bayer-headline">
              Fluid precision,
              <br />
              measured in ink.
            </p>
          </div>
        </div>

        <div className="vs-bayer-form-col">
          <PaperDitherSpotlight />

          <section className="ac-card ac-login-card" aria-labelledby={`${uid}-heading`}>
            <div className="ac-logo-stage">
              <SmartPumpLogo
                status={logoStatus}
                width={136}
                color={BAYER_LOGO.color}
                flowAccent={BAYER_LOGO.flowAccent}
                completeColor={BAYER_LOGO.completeColor}
              />
              <h1 id={`${uid}-heading`} className="sr-only">
                SMART PUMP Sign In
              </h1>
            </div>

            <form
              className="ac-form bz-login-form"
              onSubmit={handleSubmit}
              data-testid="login-form"
              noValidate
            >
              <div className="ac-field">
                <label htmlFor={`${uid}-email`} className="ac-label">
                  Username
                </label>
                <div className={`ac-input-wrap ${fieldErrors.email ? 'ac-input-wrap--invalid' : ''}`}>
                  <input
                    ref={emailRef}
                    id={`${uid}-email`}
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="name@company.com"
                    className="ac-input"
                    data-testid="email-input"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? `${uid}-email-tip` : undefined}
                    value={email}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !password) {
                        e.preventDefault();
                        passwordRef.current?.focus();
                      }
                    }}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: '' }));
                    }}
                    disabled={logoStatus === 'loading'}
                  />
                  <span className="bz-input-rule" aria-hidden="true" />
                  <div
                    id={`${uid}-email-tip`}
                    className={`bz-tooltip ${fieldErrors.email ? 'bz-tooltip--visible' : ''}`}
                    role="alert"
                    aria-hidden={!fieldErrors.email}
                  >
                    <span className="bz-tooltip__caret" aria-hidden="true" />
                    <span>{fieldErrors.email || '\u00A0'}</span>
                  </div>
                </div>
              </div>

              <div className="ac-field">
                <div className="ac-label-row">
                  <label htmlFor={`${uid}-password`} className="ac-label">
                    Password
                  </label>
                  <button
                    type="button"
                    tabIndex={-1}
                    className={`ac-inline-toggle ${ditherTrigger ? 'ac-inline-toggle--busy' : ''}`}
                    onClick={handleTogglePassword}
                    aria-pressed={showPassword}
                    data-testid="password-toggle"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <div
                  className={`ac-input-wrap ${fieldErrors.password ? 'ac-input-wrap--invalid' : ''}`}
                >
                  <input
                    ref={passwordRef}
                    id={`${uid}-password`}
                    name="passcode"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    placeholder="Enter your password"
                    className={`ac-input ac-input--password ${
                      isMaskActive ? 'ac-input--masked' : ''
                    }`}
                    data-testid="password-input"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? `${uid}-password-tip` : undefined}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: '' }));
                    }}
                    disabled={logoStatus === 'loading'}
                  />
                  <PasswordDitherOverlay
                    value={password}
                    show={showPassword}
                    trigger={ditherTrigger}
                    onComplete={() => setDitherTrigger(null)}
                  />
                  <span className="bz-input-rule" aria-hidden="true" />
                  <div
                    id={`${uid}-password-tip`}
                    className={`bz-tooltip ${fieldErrors.password ? 'bz-tooltip--visible' : ''}`}
                    role="alert"
                    aria-hidden={!fieldErrors.password}
                  >
                    <span className="bz-tooltip__caret" aria-hidden="true" />
                    <span>{fieldErrors.password || '\u00A0'}</span>
                  </div>
                </div>
              </div>

              <div className="bz-remember-row">
                <DitherCheckbox
                  id={`${uid}-remember`}
                  checked={rememberMe}
                  onChange={setRememberMe}
                  disabled={logoStatus === 'loading'}
                  label="Remember me"
                />
              </div>

              <button
                type="submit"
                className="ac-btn ac-btn--primary ac-btn--full"
                data-testid="login-submit"
                disabled={logoStatus === 'loading' || logoStatus === 'complete'}
                data-loading={logoStatus === 'loading' ? 'true' : undefined}
              >
                {logoStatus === 'loading'
                  ? 'SIGNING IN…'
                  : logoStatus === 'complete'
                    ? 'WELCOME BACK'
                    : 'LOGIN'}
              </button>

              {showLocalQuickFill && (
                <div className="bz-local-fill" aria-label="Local test credentials">
                  <span className="bz-local-fill__label">LOCAL QUICK FILL</span>
                  <div className="bz-local-fill__row">
                    <button
                      type="button"
                      className="bz-local-fill__btn"
                      onClick={() => fillDemoUser('active')}
                      disabled={logoStatus === 'loading' || logoStatus === 'complete'}
                      data-testid="fill-active-user"
                    >
                      <span className="bz-local-dot bz-local-dot--ok" aria-hidden="true" />
                      ACTIVE USER
                    </button>
                    <button
                      type="button"
                      className="bz-local-fill__btn"
                      onClick={() => fillDemoUser('inactive')}
                      disabled={logoStatus === 'loading' || logoStatus === 'complete'}
                      data-testid="fill-inactive-user"
                    >
                      <span className="bz-local-dot bz-local-dot--off" aria-hidden="true" />
                      INACTIVE USER
                    </button>
                  </div>
                </div>
              )}

              {/* Floating 401 alert (anchored below form — zero layout shift) */}
              <div
                className={`bz-floating-notice ${error ? 'bz-floating-notice--open' : ''}`}
                aria-hidden={!error}
              >
                <div
                  className="ac-alert ac-alert--error"
                  role="alert"
                  data-testid={error ? 'login-error' : undefined}
                >
                  <span aria-hidden="true">!</span>
                  <span>{error || '\u00A0'}</span>
                </div>
              </div>

              {/* Floating V2 Crimson Bayer Dither notice for 403 (zero layout shift) */}
              <InactiveNotice open={inactiveOpen} onDismiss={() => setInactiveOpen(false)} />
            </form>
          </section>

          <footer className="bz-login-colophon" aria-label="Portal information">
            <span>Balance &amp; Profile Portal</span>
            <span className="bz-login-colophon__copy">
              <DitherCopyrightGlyph />
              <span>2026</span>
            </span>
          </footer>
        </div>
      </div>
    </main>
  );
}
