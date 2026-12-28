import { useId, useState } from 'react';
import SmartPumpLogo from './SmartPumpLogo.jsx';
import { login } from '../api/client.js';

function WaveFocusLine() {
  return (
    <svg
      className="ac-wave-line"
      viewBox="0 0 240 8"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 4 Q 30 0, 60 4 T 120 4 T 180 4 T 240 4"
        fill="none"
        stroke="#2188f3"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function LoginScreen({ onLoginSuccess }) {
  const uid = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [logoStatus, setLogoStatus] = useState('idle'); // 'idle' | 'loading' | 'complete'
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (logoStatus === 'loading') return;

    setError('');
    setLogoStatus('loading');

    try {
      const user = await login({ email: email.trim(), password });
      setLogoStatus('complete');
      setTimeout(() => {
        onLoginSuccess(user);
      }, 450);
    } catch (err) {
      setLogoStatus('idle');
      setError(err?.message || 'Unable to sign in. Please check your credentials.');
    }
  };

  return (
    <main className="ac-login-page">
      <section className="ac-card ac-login-card" aria-labelledby={`${uid}-heading`}>
        <div className="ac-logo-stage">
          <SmartPumpLogo
            status={logoStatus}
            width={136}
            color="#2188f3"
            flowAccent="#7ac7ff"
            completeColor="#059669"
          />
          <h1 id={`${uid}-heading`} className="sr-only">
            SMART PUMP Sign In
          </h1>
          <span className="ac-status-chip" data-phase={logoStatus}>
            {logoStatus === 'loading'
              ? 'AUTHENTICATING…'
              : logoStatus === 'complete'
                ? 'VERIFIED'
                : 'ACCOUNT ACCESS'}
          </span>
        </div>

        <form
          className="ac-form"
          onSubmit={handleSubmit}
          data-testid="login-form"
          noValidate={false}
        >
          <div className="ac-field">
            <label htmlFor={`${uid}-email`} className="ac-label">
              Username
            </label>
            <div className="ac-input-wrap">
              <input
                id={`${uid}-email`}
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                placeholder="name@company.com"
                className="ac-input"
                data-testid="email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={logoStatus === 'loading'}
              />
              <WaveFocusLine />
            </div>
          </div>

          <div className="ac-field">
            <div className="ac-label-row">
              <label htmlFor={`${uid}-password`} className="ac-label">
                Password
              </label>
              <button
                type="button"
                className="ac-inline-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="ac-input-wrap">
              <input
                id={`${uid}-password`}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                placeholder="Enter your password"
                className="ac-input"
                data-testid="password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={logoStatus === 'loading'}
              />
              <WaveFocusLine />
            </div>
          </div>

          {error && (
            <div className="ac-alert ac-alert--error" role="alert" data-testid="login-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="ac-btn ac-btn--primary ac-btn--full"
            data-testid="login-submit"
            disabled={logoStatus === 'loading'}
          >
            {logoStatus === 'loading'
              ? 'SIGNING IN…'
              : logoStatus === 'complete'
                ? 'WELCOME BACK'
                : 'LOGIN'}
          </button>
        </form>
      </section>
    </main>
  );
}
