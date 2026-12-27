import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  browserSessionPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { ref, get } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { fetchEmployeeProfileFromServer } from '../services/driveApiService';

const IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 1 hour inactivity auto-logout
const LAST_ACTIVE_STORAGE_KEY = 'vms_emp_last_active_at';

function readLastActiveAt() {
  try {
    const raw =
      sessionStorage.getItem(LAST_ACTIVE_STORAGE_KEY) ||
      localStorage.getItem(LAST_ACTIVE_STORAGE_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

function writeLastActiveAt(ts = Date.now()) {
  try {
    sessionStorage.setItem(LAST_ACTIVE_STORAGE_KEY, String(ts));
    localStorage.setItem(LAST_ACTIVE_STORAGE_KEY, String(ts));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function clearLastActiveAt() {
  try {
    sessionStorage.removeItem(LAST_ACTIVE_STORAGE_KEY);
    localStorage.removeItem(LAST_ACTIVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const EmployeeAuthContext = createContext(null);

export function EmployeeAuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(null);
  const [serverOnline, setServerOnline] = useState(true);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(null);
  const lastActivityWriteRef = useRef(0);

  const loadEmployeeProfile = useCallback(async (user) => {
    if (!user) {
      setEmployee(null);
      setProfileError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setProfileError(null);

    try {
      const me = await fetchEmployeeProfileFromServer();
      setEmployee(me);
      setServerOnline(true);
    } catch (err) {
      // Distinguish between offline backend API vs Firebase authorization error
      if (err?.isNetworkError) {
        setServerOnline(false);
        try {
          const snap = await get(ref(database, `employees/${user.uid}`));
          if (snap.exists()) {
            setEmployee({ uid: user.uid, email: user.email, ...snap.val(), roleDef: null });
          } else {
            setEmployee(null);
          }
        } catch {
          setEmployee(null);
        }
        setProfileError(
          'Google Drive backend server is unreachable on /api. Start it with `npm run server` to upload or manage Drive files.'
        );
      } else {
        setServerOnline(true);
        setEmployee(null);
        setProfileError(err.message || 'Unable to verify your Employee role.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const performAutoLogout = useCallback(async () => {
    clearLastActiveAt();
    setSessionExpiredNotice(
      'Your session expired automatically after 1 hour of inactivity. Please sign in again.'
    );
    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignore signOut errors
    }
    setEmployee(null);
    setProfileError(null);
  }, []);

  useEffect(() => {
    let active = true;
    // Do not save employee credentials persistently across browser closes
    setPersistence(auth, browserSessionPersistence).catch(() => null);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (user) {
        const prevActiveAt = readLastActiveAt();
        if (prevActiveAt && Date.now() - prevActiveAt >= IDLE_TIMEOUT_MS) {
          await performAutoLogout();
          return;
        }
        if (!prevActiveAt) {
          writeLastActiveAt(Date.now());
        }
      }
      setAuthUser(user);
      loadEmployeeProfile(user);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadEmployeeProfile, performAutoLogout]);

  // Monitor user activity & auto-logout after 1 hour of inactivity
  useEffect(() => {
    if (!authUser) return undefined;

    const markActive = () => {
      const now = Date.now();
      const prev = readLastActiveAt();
      if (prev && now - prev >= IDLE_TIMEOUT_MS) {
        performAutoLogout();
        return;
      }
      if (now - lastActivityWriteRef.current >= 10_000) {
        lastActivityWriteRef.current = now;
        writeLastActiveAt(now);
      }
    };

    const checkIdle = () => {
      const last = readLastActiveAt();
      if (last && Date.now() - last >= IDLE_TIMEOUT_MS) {
        performAutoLogout();
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkIdle();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(checkIdle, 30_000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActive));
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
    };
  }, [authUser, performAutoLogout]);

  const resolveIdentifierToEmail = useCallback(async (identifier) => {
    const clean = String(identifier || '').trim();
    if (!clean) {
      throw new Error('Please enter your 9-digit User ID or Official Email.');
    }
    if (clean.includes('@')) {
      return clean.toLowerCase();
    }
    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
    const res = await fetch(`${apiBase}/api/auth/resolve-identifier`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.email) {
      throw new Error(data.error || 'Unable to find active employee for this User ID.');
    }
    return data.email;
  }, []);

  const signIn = useCallback(
    async (identifier, password) => {
      setSessionExpiredNotice(null);
      await setPersistence(auth, browserSessionPersistence);
      const email = await resolveIdentifierToEmail(identifier);
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const now = Date.now();
      lastActivityWriteRef.current = now;
      writeLastActiveAt(now);
      return cred.user;
    },
    [resolveIdentifierToEmail]
  );

  const requestPasswordReset = useCallback(
    async (identifier) => {
      const email = await resolveIdentifierToEmail(identifier);
      await sendPasswordResetEmail(auth, email);
      return {
        email,
        message: `Password reset email sent to ${email}. Check your inbox/spam folder.`,
      };
    },
    [resolveIdentifierToEmail]
  );

  const signOut = useCallback(async () => {
    clearLastActiveAt();
    setSessionExpiredNotice(null);
    await firebaseSignOut(auth);
    setEmployee(null);
    setProfileError(null);
  }, []);

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice(null);
  }, []);

  const reloadProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadEmployeeProfile(auth.currentUser);
    }
  }, [loadEmployeeProfile]);

  return (
    <EmployeeAuthContext.Provider
      value={{
        authUser,
        employee,
        loading,
        profileError,
        serverOnline,
        sessionExpiredNotice,
        clearSessionExpiredNotice,
        signIn,
        signOut,
        requestPasswordReset,
        reloadProfile,
      }}
    >
      {children}
    </EmployeeAuthContext.Provider>
  );
}

export function useEmployeeAuth() {
  const ctx = useContext(EmployeeAuthContext);
  if (!ctx) {
    throw new Error('useEmployeeAuth must be used inside EmployeeAuthProvider');
  }
  return ctx;
}
