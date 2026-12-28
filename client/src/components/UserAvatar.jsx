import { useEffect, useState } from 'react';

function getInitials(user) {
  const first = user?.name?.first?.[0] || '';
  const last = user?.name?.last?.[0] || '';
  const initials = `${first}${last}`.toUpperCase();
  return initials || (user?.email?.[0] || 'U').toUpperCase();
}

export default function UserAvatar({ user, size = 96 }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [user?.picture]);

  const fullName = `${user?.name?.first || ''} ${user?.name?.last || ''}`.trim() || 'User';
  const initials = getInitials(user);
  const showImage = Boolean(user?.picture) && !imgFailed;

  return (
    <div
      className="ac-avatar-frame"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {showImage ? (
        <img
          src={user.picture}
          alt={fullName}
          className="ac-avatar-img"
          width={size}
          height={size}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <svg
          width={size}
          height={size}
          viewBox="0 0 96 96"
          fill="none"
          role="img"
          aria-label={fullName}
          className="ac-avatar-fallback"
        >
          <rect width="96" height="96" rx="48" fill="#eef5ff" />
          <circle cx="48" cy="36" r="15.5" fill="#2188f3" />
          <path
            d="M20 88 C20 67.5 32.5 57 48 57 C63.5 57 76 67.5 76 88 Z"
            fill="#2188f3"
          />
          <text
            x="48"
            y="41"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="'Space Grotesk', sans-serif"
            fontWeight="700"
            fontSize="13"
            letterSpacing="1"
          >
            {initials}
          </text>
        </svg>
      )}
    </div>
  );
}
