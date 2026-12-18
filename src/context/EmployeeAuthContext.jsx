import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { ref, get } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { fetchEmployeeProfileFromServer } from '../services/driveApiService';

const EmployeeAuthContext = createContext(null);

export function EmployeeAuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(null);
  const [serverOnline, setServerOnline] = useState(true);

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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      loadEmployeeProfile(user);
    });
    return () => unsubscribe();
  }, [loadEmployeeProfile]);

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
      const email = await resolveIdentifierToEmail(identifier);
      const cred = await signInWithEmailAndPassword(auth, email, password);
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
    await firebaseSignOut(auth);
    setEmployee(null);
    setProfileError(null);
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
