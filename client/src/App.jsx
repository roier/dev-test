import { useEffect, useRef, useState } from 'react';
import { fetchCurrentUser } from './api/client.js';
import SmartPumpLogo from './components/SmartPumpLogo.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import ProfileScreen from './components/ProfileScreen.jsx';
import './App.css';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  // Choreographed view transition state ('login' | 'profile')
  const [activeView, setActiveView] = useState('login');
  const [viewPhase, setViewPhase] = useState('entered'); // 'entered' | 'exiting' | 'entering'
  const [transitionDir, setTransitionDir] = useState('forward');
  const timersRef = useRef([]);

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
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const transitionToView = (nextView, nextUser) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setUser(nextUser);
      setActiveView(nextView);
      setViewPhase('entered');
      return;
    }

    setTransitionDir(nextView === 'profile' ? 'forward' : 'backward');
    setViewPhase('exiting');

    const t1 = setTimeout(() => {
      setUser(nextUser);
      setActiveView(nextView);
      setViewPhase('entering');

      const t2 = setTimeout(() => {
        setViewPhase('entered');
      }, 320);
      timersRef.current.push(t2);
    }, 180);
    timersRef.current.push(t1);
  };

  if (booting) {
    return (
      <div className="ac-app ac-boot" aria-busy="true">
        <div className="ac-mesh" aria-hidden="true" />
        <div className="ac-boot__center">
          <SmartPumpLogo
            status="loading"
            width={126}
            color="#2188f3"
            flowAccent="#7ac7ff"
            completeColor="#059669"
          />
          <span className="ac-boot__label">CHECKING SESSION…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ac-app">
      <div className="ac-mesh" aria-hidden="true" />
      <div className={`ac-view-stage ac-view-stage--${viewPhase} ac-view-stage--${transitionDir}`}>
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
    </div>
  );
}
