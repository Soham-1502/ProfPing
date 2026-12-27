'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  GoogleAuthProvider,
} from 'firebase/auth';
import { DEMO_USERS } from '@profping/shared';
import { auth } from '../lib/firebase';
import { DEMO_MODE } from '../lib/config';

const DEMO_KEY = 'profping_demo_role';
const AuthContext = createContext(null);

const toSession = (profile) => ({
  user: { uid: profile.uid, email: profile.email, displayName: profile.name },
  role: profile.role,
  department: profile.department,
  profile,
});
const SIGNED_OUT = { user: null, role: null, department: null, profile: null };

/** Asks the server which role this account has, then refreshes the token to pick up the claim. */
async function openSession(firebaseUser) {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await firebaseUser.getIdToken()}` },
  });
  const data = await res.json();
  if (!res.ok) {
    await fbSignOut(auth);
    throw new Error(data.error || 'Sign-in failed.');
  }
  if (data.refresh) await firebaseUser.getIdToken(true);
  return toSession(data.profile);
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(SIGNED_OUT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (DEMO_MODE) {
      const demo = DEMO_USERS[localStorage.getItem(DEMO_KEY)];
      if (demo) setSession(toSession(demo));
      setLoading(false);
      return undefined;
    }
    return onAuthStateChanged(auth, async (currentUser) => {
      try {
        setSession(currentUser ? await openSession(currentUser) : SIGNED_OUT);
      } catch (err) {
        setSession(SIGNED_OUT);
        setError(err.message);
      }
      setLoading(false);
    });
  }, []);

  const finish = useCallback(async (firebaseUser) => {
    const next = await openSession(firebaseUser);
    setSession(next);
    return next;
  }, []);

  const loginDemo = (kind) => {
    const next = toSession(DEMO_USERS[kind]);
    localStorage.setItem(DEMO_KEY, kind);
    setSession(next);
    return next;
  };

  const login = async (email, password) => {
    setError(null);
    const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return finish(credential.user);
  };

  const loginWithGoogleWeb = async () => {
    setError(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const result = await signInWithPopup(auth, provider);
      return await finish(result.user);
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') return null;
      throw err;
    }
  };

  const logout = async () => {
    setError(null);
    localStorage.removeItem(DEMO_KEY);
    setSession(SIGNED_OUT);
    if (!DEMO_MODE) await fbSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ ...session, loading, error, isDemo: DEMO_MODE, login, loginDemo, loginWithGoogleWeb, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
