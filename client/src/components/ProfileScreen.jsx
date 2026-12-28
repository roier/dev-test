import { useEffect, useRef, useState } from 'react';
import SmartPumpLogo from './SmartPumpLogo.jsx';
import UserAvatar from './UserAvatar.jsx';
import { fetchBalance, logout, updateProfile } from '../api/client.js';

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

function buildDraftFromUser(user) {
  return {
    first: user?.name?.first ?? '',
    last: user?.name?.last ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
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

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => buildDraftFromUser(user));
  const [editError, setEditError] = useState('');
  const [editStatus, setEditStatus] = useState('idle'); // 'idle' | 'loading' | 'complete'
  const [saveToast, setSaveToast] = useState('');

  const [loggingOut, setLoggingOut] = useState(false);
  const timersRef = useRef([]);

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  // Keep draft synced when user updates
  useEffect(() => {
    if (!isEditing) {
      setDraft(buildDraftFromUser(user));
    }
  }, [user, isEditing]);

  const headerLogoStatus =
    loggingOut
      ? 'loading'
      : balanceStatus !== 'idle'
        ? balanceStatus
        : editStatus !== 'idle'
          ? editStatus
          : 'idle';

  const loadBalance = async () => {
    if (balanceStatus === 'loading') return;
    setBalanceError('');
    setBalanceStatus('loading');
    try {
      const value = await fetchBalance();
      setBalance(value);
      setShowBalance(true);
      setBalanceStatus('complete');
      schedule(() => setBalanceStatus('idle'), 700);
    } catch (err) {
      setBalanceStatus('idle');
      setBalanceError(err?.message || 'Could not load balance');
      setShowBalance(true);
    }
  };

  const handleToggleBalance = () => {
    if (balanceStatus === 'loading') return;
    if (showBalance) {
      setShowBalance(false);
      return;
    }
    loadBalance();
  };

  const handleToggleEdit = () => {
    if (editStatus === 'loading') return;
    setEditError('');
    if (!isEditing) {
      setDraft(buildDraftFromUser(user));
    }
    setIsEditing((v) => !v);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (editStatus === 'loading') return;

    setEditError('');
    const parsedAge = Number(draft.age);
    if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      setEditError('Age must be a number between 1 and 120.');
      return;
    }

    setEditStatus('loading');
    try {
      const updatedUser = await updateProfile({
        name: {
          first: draft.first.trim(),
          last: draft.last.trim(),
        },
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        company: draft.company.trim(),
        address: draft.address.trim(),
        age: Math.trunc(parsedAge),
        eyeColor: draft.eyeColor.trim(),
      });

      onUserUpdated(updatedUser);
      setEditStatus('complete');
      setSaveToast('Profile updated');

      schedule(() => {
        setIsEditing(false);
        schedule(() => setEditStatus('idle'), 650);
      }, 360);

      schedule(() => setSaveToast(''), 2800);
    } catch (err) {
      setEditStatus('idle');
      setEditError(err?.message || 'Unable to save profile changes.');
    }
  };

  const handleSignOut = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      onLogoutSuccess();
    }
  };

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

  return (
    <div className="ac-profile-shell">
      <header className="ac-topbar">
        <div className="ac-topbar__inner">
          <div className="ac-topbar__brand">
            <SmartPumpLogo
              status={headerLogoStatus}
              iconOnly
              width={34}
              color="#2188f3"
              flowAccent="#7ac7ff"
              completeColor="#059669"
            />
            <div className="ac-topbar__titles">
              <span className="ac-topbar__name">SMART PUMP</span>
              <span className="ac-topbar__status">
                <span className="ac-status-dot" aria-hidden="true" />
                {user?.isActive ? 'ACTIVE ACCOUNT' : 'INACTIVE'}
              </span>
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
          <UserAvatar user={user} size={96} />

          <h1 className="ac-hero__name">{fullName}</h1>
          <p className="ac-hero__sub">
            {user?.company ? `${user.company} · ` : ''}
            {user?.email}
          </p>

          <div className="ac-action-row">
            <button
              type="button"
              className={`ac-btn ${showBalance ? 'ac-btn--ink' : 'ac-btn--primary'}`}
              onClick={handleToggleBalance}
              aria-pressed={showBalance}
              disabled={balanceStatus === 'loading'}
              data-testid="balance-button"
            >
              {balanceStatus === 'loading' ? (
                <span className="ac-btn-inline">
                  <SmartPumpLogo
                    status="loading"
                    iconOnly
                    width={18}
                    color="#ffffff"
                    flowAccent="#bae6fd"
                  />
                  <span>SYNC…</span>
                </span>
              ) : showBalance ? (
                'HIDE BALANCE'
              ) : (
                'BALANCE'
              )}
            </button>

            <button
              type="button"
              className={`ac-btn ac-btn--soft ${isEditing ? 'ac-btn--soft-on' : ''}`}
              onClick={handleToggleEdit}
              aria-pressed={isEditing}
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
                    onClick={loadBalance}
                    disabled={balanceStatus === 'loading'}
                  >
                    Refresh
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

          {saveToast && (
            <div className="ac-toast" role="status" aria-live="polite">
              {saveToast}
            </div>
          )}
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
              <form className="ac-card ac-edit-card" onSubmit={handleSaveEdit}>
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

                <div className="ac-edit-grid">
                  <label className="ac-mini">
                    <span>First Name</span>
                    <input
                      name="first"
                      type="text"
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
                      required
                      spellCheck={false}
                      value={draft.email}
                      onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini">
                    <span>Phone</span>
                    <input
                      name="phone"
                      type="tel"
                      value={draft.phone}
                      onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini">
                    <span>Company</span>
                    <input
                      name="company"
                      type="text"
                      value={draft.company}
                      onChange={(e) => setDraft((d) => ({ ...d, company: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini ac-mini--span2">
                    <span>Address</span>
                    <input
                      name="address"
                      type="text"
                      value={draft.address}
                      onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                    />
                  </label>

                  <label className="ac-mini">
                    <span>Age</span>
                    <input
                      name="age"
                      type="number"
                      min="1"
                      max="120"
                      required
                      value={draft.age}
                      onChange={(e) => setDraft((d) => ({ ...d, age: e.target.value }))}
                    />
                  </label>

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

                {editError && (
                  <div className="ac-alert ac-alert--error" role="alert">
                    {editError}
                  </div>
                )}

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
                    disabled={editStatus === 'loading'}
                    data-testid="edit-save"
                  >
                    {editStatus === 'loading' ? (
                      <span className="ac-btn-inline">
                        <SmartPumpLogo
                          status="loading"
                          iconOnly
                          width={16}
                          color="#ffffff"
                          flowAccent="#bae6fd"
                        />
                        <span>SAVING…</span>
                      </span>
                    ) : editStatus === 'complete' ? (
                      'SAVED ✓'
                    ) : (
                      'SAVE CHANGES'
                    )}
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
                    <DetailIcon type={item.icon} />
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
    </div>
  );
}
