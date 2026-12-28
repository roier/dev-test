import { useEffect, useRef, useState } from 'react';
import SmartPumpLogo from './SmartPumpLogo.jsx';
import UserAvatar from './UserAvatar.jsx';
import BayerFooter from './BayerFooter.jsx';
import ErrorToast from './ErrorToast.jsx';
import AddressAutocomplete from './AddressAutocomplete.jsx';
import CountryCodePicker from './CountryCodePicker.jsx';
import EditorDitherCurtain from './EditorDitherCurtain.jsx';
import {
  AnimatedDots,
  DitherColumnDivider,
  DitherDetailIcon,
  DitherSpinner,
} from './DitherIcons.jsx';
import { fetchBalance, logout, updateProfile } from '../api/client.js';
import { minDelay } from '../utils/minDelay.js';
import {
  DIAL_OPTIONS,
  combinePhone,
  dialCodeFromIso,
  parsePhone,
} from '../utils/phoneCountries.js';

const IS_DEV = import.meta.env.DEV;

const SIMULATED_ERRORS = [
  {
    code: '503',
    title: 'SERVICE UNAVAILABLE',
    message: 'Ledger service is temporarily busy. Please retry in a moment.',
  },
  {
    code: '504',
    title: 'GATEWAY TIMEOUT',
    message: 'Balance sync timed out before the server responded. Your session is still active.',
  },
  {
    code: '429',
    title: 'RATE LIMITED',
    message: 'Too many balance refresh requests. Pause a few seconds and try again.',
  },
  {
    code: 'NET',
    title: 'CONNECTION LOST',
    message: 'Unable to reach the SMART PUMP API. Check your network connection.',
  },
];

function DetailIcon({ type }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  };

  switch (type) {
    case 'name':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.8-3.6 5-5.5 8-5.5s6.2 1.9 8 5.5" />
        </svg>
      );
    case 'email':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      );
    case 'phone':
      return (
        <svg {...common}>
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 3.08 5.18 2 2 0 0 1 5.06 3h3a2 2 0 0 1 2 1.72c.12.9.34 1.78.64 2.62a2 2 0 0 1-.45 2.11L9 10.7a16 16 0 0 0 4.3 4.3l1.25-1.25a2 2 0 0 1 2.11-.45c.84.3 1.72.52 2.62.64A2 2 0 0 1 22 16.92z" />
        </svg>
      );
    case 'company':
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="14" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      );
    case 'address':
      return (
        <svg {...common}>
          <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
          <circle cx="12" cy="11" r="2.2" />
        </svg>
      );
    case 'age':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M8 2v4M16 2v4M3 10h18" />
        </svg>
      );
    case 'eye':
    default:
      return (
        <svg {...common}>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
  }
}

const MIN_AGE = 18;
const MAX_AGE = 100;

function clampAge(value) {
  return Math.min(MAX_AGE, Math.max(MIN_AGE, Math.trunc(value)));
}

function buildDraftFromUser(user) {
  const { dialCode, localNumber } = parsePhone(user?.phone ?? '');
  return {
    first: user?.name?.first ?? '',
    last: user?.name?.last ?? '',
    email: user?.email ?? '',
    phoneCode: dialCode,
    phoneLocal: localNumber,
    company: user?.company ?? '',
    address: user?.address ?? '',
    age: user?.age != null ? String(user.age) : '',
    eyeColor: user?.eyeColor ?? '',
  };
}

export default function ProfileScreen({ user, onUserUpdated, onLogoutSuccess }) {
  const [showBalance, setShowBalance] = useState(false);
  const [balance, setBalance] = useState(null);
  const [balanceError, setBalanceError] = useState('');
  const [balanceStatus, setBalanceStatus] = useState('idle'); // 'idle' | 'loading' | 'complete'
  const [refreshing, setRefreshing] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => buildDraftFromUser(user));
  const [editError, setEditError] = useState('');
  const [editErrorText, setEditErrorText] = useState('');
  const [editStatus, setEditStatus] = useState('idle'); // 'idle' | 'loading' | 'complete'
  const [saveToast, setSaveToast] = useState('Profile updated');
  const [showToast, setShowToast] = useState(false);
  const [popupError, setPopupError] = useState(null);

  const [loggingOut, setLoggingOut] = useState(false);
  const timersRef = useRef([]);
  const toastTimerRef = useRef(null);
  const errorPopupTimerRef = useRef(null);
  const balanceClickCountRef = useRef(0);
  const simErrorIdxRef = useRef(0);

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (errorPopupTimerRef.current) clearTimeout(errorPopupTimerRef.current);
    };
  }, []);

  const showErrorPopup = (errObj) => {
    setPopupError(errObj);
    if (errorPopupTimerRef.current) clearTimeout(errorPopupTimerRef.current);
    errorPopupTimerRef.current = setTimeout(() => setPopupError(null), 5500);
  };

  const baseline = buildDraftFromUser(user);
  const combinedPhone = combinePhone(draft.phoneCode, draft.phoneLocal);
  const baselinePhone = combinePhone(baseline.phoneCode, baseline.phoneLocal);
  const isDirty =
    draft.first.trim() !== baseline.first.trim() ||
    draft.last.trim() !== baseline.last.trim() ||
    draft.email.trim() !== baseline.email.trim() ||
    combinedPhone !== baselinePhone ||
    draft.company.trim() !== baseline.company.trim() ||
    draft.address.trim() !== baseline.address.trim() ||
    draft.age.trim() !== baseline.age.trim() ||
    draft.eyeColor.trim() !== baseline.eyeColor.trim();

  // Keep draft synced when user updates
  useEffect(() => {
    if (!isEditing) {
      setDraft(buildDraftFromUser(user));
    }
  }, [user, isEditing]);

  // Accessible keyboard shortcuts: B = Balance, E = Edit, Escape = close Edit / error popup
  const shortcutsRef = useRef({});
  shortcutsRef.current = {
    isEditing,
    popupError,
    handleToggleBalance: () => handleToggleBalance(),
    handleToggleEdit: () => handleToggleEdit(),
    closeEdit: () => {
      setEditError('');
      setIsEditing(false);
    },
    dismissPopup: () => setPopupError(null),
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        if (shortcutsRef.current.isEditing) {
          e.preventDefault();
          shortcutsRef.current.closeEdit();
        } else if (shortcutsRef.current.popupError) {
          e.preventDefault();
          shortcutsRef.current.dismissPopup();
        }
        return;
      }

      const tag = e.target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        e.target?.isContentEditable
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        shortcutsRef.current.handleToggleBalance();
      } else if (key === 'e') {
        e.preventDefault();
        shortcutsRef.current.handleToggleEdit();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep the header brand logo calm (no green completion flash on every balance/edit load)
  const headerLogoStatus = loggingOut ? 'loading' : 'idle';

  const loadBalance = async ({ isRefresh = false, forceError = false } = {}) => {
    if (balanceStatus === 'loading') return;
    setBalanceError('');
    setPopupError(null);
    setBalanceStatus('loading');
    if (isRefresh) setRefreshing(true);

    // Local dev jitter (650..1450ms) so loading animations feel organic; deterministic in prod/E2E
    const delayMs = IS_DEV ? 650 + Math.floor(Math.random() * 800) : 720;

    // In local dev, simulate occasional failure (~every 4th refresh) so error UX can be experienced
    balanceClickCountRef.current += 1;
    const shouldSimulateError =
      forceError || (IS_DEV && isRefresh && balanceClickCountRef.current % 4 === 0);

    try {
      if (shouldSimulateError) {
        const sim = SIMULATED_ERRORS[simErrorIdxRef.current % SIMULATED_ERRORS.length];
        simErrorIdxRef.current += 1;
        await minDelay(Promise.reject(sim), delayMs);
      }

      const value = await minDelay(fetchBalance(), delayMs);
      setBalance(value);
      setShowBalance(true);
      setBalanceStatus('idle');
      setRefreshing(false);
    } catch (err) {
      setBalanceStatus('idle');
      setRefreshing(false);
      const errPayload = err?.code
        ? err
        : {
            code: err?.status ? String(err.status) : 'NET',
            title: err?.status === 401 ? 'SESSION EXPIRED' : 'SYNC FAILED',
            message: err?.message || 'Could not load balance. Please try again.',
          };
      setBalanceError(errPayload.message);
      showErrorPopup(errPayload);
      setShowBalance(true);
    }
  };

  const handleToggleBalance = () => {
    if (balanceStatus === 'loading') return;
    if (showBalance) {
      setShowBalance(false);
      return;
    }
    loadBalance({ isRefresh: false });
  };

  const handleToggleEdit = () => {
    if (editStatus === 'loading') return;
    setEditError('');
    if (!isEditing) {
      setDraft(buildDraftFromUser(user));
    }
    setIsEditing((v) => !v);
  };

  const showEditError = (msg) => {
    setEditErrorText(msg);
    setEditError(msg);
  };

  const clearEditError = () => {
    if (editError) setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!isDirty || editStatus === 'loading') return;

    setEditError('');
    if (!draft.first.trim()) {
      showEditError('Enter your first name.');
      return;
    }
    if (!draft.last.trim()) {
      showEditError('Enter your last name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      showEditError('Enter a valid email address.');
      return;
    }
    const trimmedPhone = combinedPhone.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (
      trimmedPhone.length > 0 &&
      (!/^[+\d\s().-]+$/.test(trimmedPhone) || phoneDigits.length < 7 || phoneDigits.length > 15)
    ) {
      showEditError('Enter a valid phone number (7–15 digits).');
      return;
    }
    const parsedAge = Number(draft.age);
    if (!Number.isFinite(parsedAge) || parsedAge < MIN_AGE || parsedAge > MAX_AGE) {
      showEditError(`Age must be a number between ${MIN_AGE} and ${MAX_AGE}.`);
      return;
    }
    if (!draft.eyeColor.trim()) {
      showEditError('Enter your eye color.');
      return;
    }

    setEditStatus('loading');
    try {
      const updatedUser = await minDelay(
        updateProfile({
          name: {
            first: draft.first.trim(),
            last: draft.last.trim(),
          },
          email: draft.email.trim(),
          phone: trimmedPhone,
          company: draft.company.trim(),
          address: draft.address.trim(),
          age: Math.trunc(parsedAge),
          eyeColor: draft.eyeColor.trim(),
        }),
        650
      );

      onUserUpdated(updatedUser);
      setEditStatus('complete');
      setSaveToast('Profile updated');
      setShowToast(true);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setShowToast(false), 3000);

      schedule(() => {
        setIsEditing(false);
        schedule(() => setEditStatus('idle'), 750);
      }, 600);
    } catch (err) {
      setEditStatus('idle');
      const msg = err?.message || 'Unable to save profile changes.';
      showEditError(msg);
      showErrorPopup({
        code: err?.status ? String(err.status) : 'ERR',
        title: err?.status === 409 ? 'EMAIL CONFLICT' : 'SAVE FAILED',
        message: msg,
      });
    }
  };

  const handleSignOut = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await minDelay(logout(), 380);
    } finally {
      setLoggingOut(false);
      onLogoutSuccess();
    }
  };

  const stepAge = (delta) => {
    setDraft((d) => {
      const current = Number(d.age);
      const base = Number.isFinite(current) && d.age !== '' ? current : MIN_AGE;
      return { ...d, age: String(clampAge(base + delta)) };
    });
  };

  const handleAgeKeyDown = (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepAge(e.shiftKey ? 10 : 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepAge(e.shiftKey ? -10 : -1);
    }
  };

  const parsedDraftAge = Number(draft.age);
  const canDecrementAge = !Number.isFinite(parsedDraftAge) || parsedDraftAge > MIN_AGE;
  const canIncrementAge = !Number.isFinite(parsedDraftAge) || parsedDraftAge < MAX_AGE;

  const fullName = `${user?.name?.first || ''} ${user?.name?.last || ''}`.trim();

  const detailItems = [
    { key: 'name', icon: 'name', label: 'Full Name', value: fullName || '—' },
    { key: 'email', icon: 'email', label: 'Email', value: user?.email || '—' },
    { key: 'phone', icon: 'phone', label: 'Phone', value: user?.phone || '—' },
    { key: 'company', icon: 'company', label: 'Company', value: user?.company || '—' },
    { key: 'address', icon: 'address', label: 'Address', value: user?.address || '—' },
    { key: 'age', icon: 'age', label: 'Age', value: user?.age != null ? String(user.age) : '—' },
    { key: 'eyeColor', icon: 'eye', label: 'Eye Color', value: user?.eyeColor || '—' },
  ];

  const logoColor = '#1652f0';
  const flowAccent = '#0f141e';
  const completeColor = '#059669';

  return (
    <div className="ac-profile-shell">
      <header className="ac-topbar">
        <div className="ac-topbar__inner">
          <div className="ac-topbar__brand">
            <SmartPumpLogo
              status="idle"
              animated={false}
              iconOnly
              width={36}
              color={logoColor}
              flowAccent={flowAccent}
              completeColor={completeColor}
            />
            <div className="ac-topbar__titles">
              <span className="ac-topbar__name">SMART PUMP</span>
            </div>
          </div>

          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--sm"
            onClick={handleSignOut}
            disabled={loggingOut}
            data-testid="logout-button"
          >
            {loggingOut ? 'SIGNING OUT…' : 'SIGN OUT'}
          </button>
        </div>
      </header>

      <main className="ac-profile-main">
        {/* Left / Top Identity Card */}
        <section className="ac-card ac-hero" aria-label="Account summary">
          <DitherColumnDivider />
          <UserAvatar user={user} size={96} />

          <h1 className="ac-hero__name">{fullName}</h1>
          {user?.company && <p className="ac-hero__company">{user.company}</p>}
          <p className="ac-hero__sub">{user?.email}</p>

          <div className="ac-action-row">
            <button
              type="button"
              className={`ac-btn ${showBalance ? 'ac-btn--ink' : 'ac-btn--primary'}`}
              onClick={handleToggleBalance}
              aria-pressed={showBalance}
              aria-keyshortcuts="b"
              title="Toggle Balance (B)"
              disabled={balanceStatus === 'loading'}
              data-loading={balanceStatus === 'loading' ? 'true' : undefined}
              data-testid="balance-button"
            >
              <span className="ac-btn-inline">
                <span
                  className={`bz-spinner-slot ${
                    balanceStatus === 'loading' && !refreshing ? 'bz-spinner-slot--in' : ''
                  }`}
                >
                  <DitherSpinner color="#ffffff" size={14} />
                </span>
                <span
                  key={
                    balanceStatus === 'loading' && !refreshing
                      ? 'sync'
                      : showBalance
                        ? 'hide'
                        : 'show'
                  }
                  className="bz-label-swap"
                >
                  {balanceStatus === 'loading' && !refreshing ? (
                    <>
                      SYNC
                      <AnimatedDots />
                    </>
                  ) : showBalance ? (
                    'HIDE BALANCE'
                  ) : (
                    'BALANCE'
                  )}
                </span>
              </span>
            </button>

            <button
              type="button"
              className={`ac-btn ac-btn--soft ${isEditing ? 'ac-btn--soft-on' : ''}`}
              onClick={handleToggleEdit}
              aria-pressed={isEditing}
              aria-keyshortcuts={isEditing ? 'Escape' : 'e'}
              title={isEditing ? 'Close Edit (Esc)' : 'Edit Profile (E)'}
              data-testid="edit-button"
            >
              {isEditing ? 'CLOSE EDIT' : 'EDIT'}
            </button>
          </div>

          {/* Smooth Animated Open & Close BALANCE Panel */}
          <div
            className={`ac-collapse ac-balance-collapse ${
              showBalance ? 'ac-collapse--open' : ''
            }`}
            aria-hidden={!showBalance}
            inert={!showBalance ? '' : undefined}
            data-testid="balance-panel"
          >
            <div className="ac-collapse__inner">
              <div className="ac-balance-box" role="status" aria-live="polite">
                <div className="ac-balance-box__head">
                  <span className="ac-balance-box__label">AVAILABLE BALANCE</span>
                  <button
                    type="button"
                    className="ac-refresh-btn"
                    onClick={() => loadBalance({ isRefresh: true })}
                    disabled={balanceStatus === 'loading'}
                    aria-busy={balanceStatus === 'loading'}
                  >
                    <span
                      key={refreshing ? 'refreshing' : 'refresh'}
                      className="bz-label-swap"
                    >
                      {refreshing ? (
                        <>
                          Refreshing
                          <AnimatedDots />
                        </>
                      ) : (
                        'Refresh'
                      )}
                    </span>
                  </button>
                </div>
                {balanceError ? (
                  <p className="ac-balance-box__err" role="alert">
                    {balanceError}
                  </p>
                ) : (
                  <strong className="ac-balance-box__amount" data-testid="balance-amount">
                    {balance ?? '—'}
                  </strong>
                )}
              </div>
            </div>
          </div>

          <div
            className={`ac-collapse ac-toast-collapse ${showToast ? 'ac-collapse--open' : ''}`}
            aria-hidden={!showToast}
            data-testid="save-toast"
          >
            <div className="ac-collapse__inner ac-toast-collapse__inner">
              <div className="ac-toast" role="status" aria-live="polite">
                {saveToast}
              </div>
            </div>
          </div>
        </section>

        {/* Right / Bottom Details + Animated Edit Drawer */}
        <section className="ac-details-col">
          {/* Smooth Animated Open & Close EDIT Panel */}
          <div
            className={`ac-collapse ac-edit-collapse ${isEditing ? 'ac-collapse--open' : ''}`}
            aria-hidden={!isEditing}
            inert={!isEditing ? '' : undefined}
            data-testid="edit-panel"
          >
            <div className="ac-collapse__inner">
              <form className="ac-card ac-edit-card" onSubmit={handleSaveEdit} noValidate>
                <EditorDitherCurtain isOpen={isEditing} />
                <div className="ac-edit-head">
                  <h2 className="ac-edit-title">Edit Profile Details</h2>
                  <span className="ac-edit-tag">
                    {editStatus === 'loading'
                      ? 'SAVING…'
                      : editStatus === 'complete'
                        ? 'SAVED ✓'
                        : 'INLINE EDITOR'}
                  </span>
                </div>

                <div className="ac-edit-grid" onChange={clearEditError}>
                  <label className="ac-mini">
                    <span>First Name</span>
                    <input
                      name="first"
                      type="text"
                      autoComplete="given-name"
                      required
                      value={draft.first}
                      onChange={(e) => setDraft((d) => ({ ...d, first: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini">
                    <span>Last Name</span>
                    <input
                      name="last"
                      type="text"
                      autoComplete="family-name"
                      required
                      value={draft.last}
                      onChange={(e) => setDraft((d) => ({ ...d, last: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini ac-mini--span2">
                    <span>Email</span>
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      spellCheck={false}
                      value={draft.email}
                      onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                    />
                  </label>

                  <div className="ac-mini ac-mini--mobile-full">
                    <div className="ac-mini__head">
                      <label htmlFor="profile-phone-input">Phone</label>
                    </div>
                    <div className="bz-phone-group">
                      <CountryCodePicker
                        value={draft.phoneCode}
                        onChange={(nextDial) => setDraft((d) => ({ ...d, phoneCode: nextDial }))}
                        disabled={editStatus === 'loading'}
                      />
                      <input
                        id="profile-phone-input"
                        name="phone"
                        type="tel"
                        autoComplete="tel-national"
                        className="bz-phone-group__input"
                        placeholder="(555) 123-4567"
                        value={draft.phoneLocal}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw.trim().startsWith('+')) {
                            const parsed = parsePhone(raw);
                            setDraft((d) => ({
                              ...d,
                              phoneCode: parsed.dialCode,
                              phoneLocal: parsed.localNumber,
                            }));
                          } else {
                            setDraft((d) => ({ ...d, phoneLocal: raw }));
                          }
                        }}
                      />
                    </div>
                  </div>

                  <label className="ac-mini ac-mini--mobile-full">
                    <span>Company</span>
                    <input
                      name="company"
                      type="text"
                      autoComplete="organization"
                      value={draft.company}
                      onChange={(e) => setDraft((d) => ({ ...d, company: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini ac-mini--span2">
                    <span>Address</span>
                    <AddressAutocomplete
                      value={draft.address}
                      onChange={(nextAddress) => setDraft((d) => ({ ...d, address: nextAddress }))}
                      onSelectMeta={({ countryCode }) => {
                        const matchedDial = dialCodeFromIso(countryCode);
                        if (matchedDial) {
                          setDraft((d) => ({ ...d, phoneCode: matchedDial }));
                        }
                      }}
                      disabled={editStatus === 'loading'}
                    />
                  </label>

                  <div className="ac-mini">
                    <div className="ac-mini__head">
                      <label htmlFor="profile-age-input">Age</label>
                    </div>
                    <div className="ac-age-stepper">
                      <input
                        id="profile-age-input"
                        name="age"
                        type="number"
                        inputMode="numeric"
                        min={MIN_AGE}
                        max={MAX_AGE}
                        required
                        className="ac-age-stepper__input"
                        data-testid="age-input"
                        value={draft.age}
                        onKeyDown={handleAgeKeyDown}
                        onChange={(e) => setDraft((d) => ({ ...d, age: e.target.value }))}
                        onBlur={() => {
                          if (draft.age !== '' && Number.isFinite(Number(draft.age))) {
                            setDraft((d) => ({ ...d, age: String(clampAge(Number(d.age))) }));
                          }
                        }}
                      />
                      <div className="ac-age-stepper__controls">
                        <button
                          type="button"
                          className="ac-age-stepper__btn"
                          onClick={(e) => stepAge(e.shiftKey ? 10 : 1)}
                          disabled={!canIncrementAge}
                          aria-label="Increase age (hold Shift for +10)"
                          title="Increase age (+1, Shift+Click +10)"
                          data-testid="age-up"
                        >
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                            <path d="M2.5 7.5 6 4l3.5 3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="ac-age-stepper__btn"
                          onClick={(e) => stepAge(e.shiftKey ? -10 : -1)}
                          disabled={!canDecrementAge}
                          aria-label="Decrease age (hold Shift for -10)"
                          title="Decrease age (-1, Shift+Click -10)"
                          data-testid="age-down"
                        >
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                            <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>

                  <label className="ac-mini">
                    <span>Eye Color</span>
                    <input
                      name="eyeColor"
                      type="text"
                      required
                      value={draft.eyeColor}
                      onChange={(e) => setDraft((d) => ({ ...d, eyeColor: e.target.value }))}
                    />
                  </label>
                </div>

                <div
                  className={`ac-collapse ac-alert-collapse ${
                    editError ? 'ac-collapse--open' : ''
                  }`}
                  aria-hidden={!editError}
                >
                  <div className="ac-collapse__inner">
                    <div className="ac-alert ac-alert--error" role="alert">
                      <span aria-hidden="true">!</span>
                      <span>{editErrorText || '\u00A0'}</span>
                    </div>
                  </div>
                </div>

                <div className="ac-edit-actions">
                  <button
                    type="button"
                    className="ac-btn ac-btn--ghost ac-btn--sm"
                    onClick={() => {
                      setEditError('');
                      setIsEditing(false);
                    }}
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="ac-btn ac-btn--primary ac-btn--sm"
                    disabled={!isDirty || editStatus === 'loading' || editStatus === 'complete'}
                    data-loading={editStatus === 'loading' ? 'true' : undefined}
                    data-testid="edit-save"
                  >
                    <span className="ac-btn-inline">
                      <span
                        className={`bz-spinner-slot ${
                          editStatus === 'loading' ? 'bz-spinner-slot--in' : ''
                        }`}
                      >
                        <DitherSpinner color="#ffffff" size={13} />
                      </span>
                      <span key={editStatus} className="bz-label-swap">
                        {editStatus === 'loading' ? (
                          <>
                            SAVING
                            <AnimatedDots />
                          </>
                        ) : editStatus === 'complete' ? (
                          'SAVED ✓'
                        ) : (
                          'SAVE CHANGES'
                        )}
                      </span>
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* User Details List */}
          <div className="ac-card ac-details-card" data-testid="user-details">
            <div className="ac-details-card__head">
              <h2>Account Details</h2>
              <span>{detailItems.length} FIELDS</span>
            </div>

            <ul className="ac-detail-list">
              {detailItems.map((item) => (
                <li key={item.key} className="ac-detail-row">
                  <span className="ac-detail-icon">
                    <DitherDetailIcon type={item.icon} />
                  </span>
                  <div className="ac-detail-text">
                    <span className="ac-detail-label">{item.label}</span>
                    <span className="ac-detail-value">{item.value}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <BayerFooter
        onSimulateError={IS_DEV ? () => loadBalance({ isRefresh: true, forceError: true }) : undefined}
        simulating={balanceStatus === 'loading'}
      />

      <ErrorToast
        error={popupError}
        onRetry={() => loadBalance({ isRefresh: true })}
        onDismiss={() => setPopupError(null)}
      />
    </div>
  );
}
