import { useEffect, useRef, useState } from 'react';
import { fetchCurrentUser } from './api/client.js';
import SmartPumpLogo from './components/SmartPumpLogo.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import ProfileScreen from './components/ProfileScreen.jsx';
import ViewDitherTransition from './components/ViewDitherTransition.jsx';
import './App.css';
import './variants.css';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  // Active view ('login' | 'profile') swapped underneath the Bayer 4x4 dither curtain
  const [activeView, setActiveView] = useState('login');
  const [viewTransition, setViewTransition] = useState(null);
  const transitionSeqRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const currentUser = await fetchCurrentUser();
        if (!cancelled && currentUser) {
          setUser(currentUser);
          setActiveView('profile');
        }
      } catch {
        // 401 or network error: show Login Screen
        if (!cancelled) {
          setUser(null);
          setActiveView('login');
        }
      } finally {
        if (!cancelled) {
          setBooting(false);
        }
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const transitionToView = (nextView, nextUser) => {
    transitionSeqRef.current += 1;
    setViewTransition({
      id: transitionSeqRef.current,
      nextView,
      nextUser,
      dir: nextView === 'profile' ? 'forward' : 'backward',
    });
  };

  if (booting) {
    return (
      <div className="ac-app ac-boot" data-variant="bayer" aria-busy="true">
        <div className="ac-boot__center">
          <SmartPumpLogo
            status="loading"
            width={126}
            color="#1652f0"
            flowAccent="#0f141e"
            completeColor="#059669"
          />
          <span className="ac-boot__label">CHECKING SESSION…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ac-app" data-variant="bayer">
      <div className="ac-view-stage ac-view-stage--entered">
        {activeView === 'profile' && user ? (
          <ProfileScreen
            user={user}
            onUserUpdated={setUser}
            onLogoutSuccess={() => transitionToView('login', null)}
          />
        ) : (
          <LoginScreen onLoginSuccess={(loggedInUser) => transitionToView('profile', loggedInUser)} />
        )}
      </div>

      <ViewDitherTransition
        transition={viewTransition}
        onMidpoint={(tr) => {
          setUser(tr.nextUser);
          setActiveView(tr.nextView);
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'instant' });
          }
        }}
        onComplete={() => setViewTransition(null)}
      />
    </div>
  );
}
