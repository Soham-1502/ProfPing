import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithCredential,
  GoogleAuthProvider,
  signOut as fbSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { ref, update, onValue } from 'firebase/database';
import { DEMO_USERS } from '@profping/shared';
import { auth, db } from '../services/firebase';
import { DEMO_MODE, API_URL } from '../services/config';

const AuthContext = createContext(null);

const SIGNED_OUT = { user: null, role: null, department: null, profile: null };

const toSession = (profile, firebaseUser = null) => ({
  user: {
    uid: profile.uid,
    email: profile.email,
    displayName: profile.name,
    photoURL: profile.photoURL || firebaseUser?.photoURL || null,
  },
  role: profile.role,
  department: profile.department || null,
  profile,
});

/** The server decides the role; the client only picks up the refreshed claim. */
async function openSession(firebaseUser) {
  if (!API_URL) throw new Error('EXPO_PUBLIC_API_URL is not configured.');
  const res = await fetch(`${API_URL}/api/auth/session`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await firebaseUser.getIdToken()}` },
  });
  const data = await res.json();
  if (!res.ok) {
    await fbSignOut(auth);
    throw new Error(data.error || 'Sign-in failed.');
  }
  if (data.refresh) await firebaseUser.getIdToken(true);
  return toSession(data.profile, firebaseUser);
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(SIGNED_OUT);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [accessRevoked, setAccessRevoked] = useState(false);
  const { user, role, department, profile } = session;

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    return onAuthStateChanged(auth, async (currentUser) => {
      try {
        setSession(currentUser ? await openSession(currentUser) : SIGNED_OUT);
      } catch (err) {
        console.warn('Session restore:', err.message);
        setSession(SIGNED_OUT);
      }
      setLoading(false);
    });
  }, []);

  // Live kill switch: the HOD can revoke a student while the app is open.
  useEffect(() => {
    if (DEMO_MODE || !user?.uid) return undefined;
    return onValue(ref(db, `users/${user.uid}/is_active`), (s) => setAccessRevoked(s.val() === false));
  }, [user?.uid]);

  const finish = useCallback(async (firebaseUser) => {
    const next = await openSession(firebaseUser);
    setSession(next);
    return next;
  }, []);

  const loginDemo = (kind) => {
    const next = toSession(DEMO_USERS[kind]);
    setSession(next);
    return next;
  };

  const login = async (email, password) => {
    const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return finish(credential.user);
  };

  const loginWithGoogle = async ({ idToken, accessToken }) => {
    const credential = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken || null, accessToken));
    return finish(credential.user);
  };

  const logout = async () => {
    setSession(SIGNED_OUT);
    setAccessRevoked(false);
    if (!DEMO_MODE) await fbSignOut(auth);
  };

  const applyProfile = (changes) =>
    setSession((prev) => toSession({ ...prev.profile, ...changes }));

  /** Writes a student's own record. Only fields the database rules allow. */
  const saveStudent = async (fields) => {
    if (DEMO_MODE || !user?.uid) return;
    const { name: _name, displayName, ...shared } = fields;
    const record = {
      ...shared,
      name: displayName || profile?.name || 'Student',
      email: user.email,
      lastSeen: Date.now(),
    };
    // One write, so the profile and the HOD's student list cannot end up disagreeing.
    const changes = {};
    for (const [key, value] of Object.entries(fields)) changes[`users/${user.uid}/${key}`] = value;
    for (const [key, value] of Object.entries(record)) changes[`studentAccess/${user.uid}/${key}`] = value;
    await update(ref(db), changes);
  };

  const updateStudentDepartment = async (newDept) => {
    await saveStudent({ department: newDept, hasDeclaredDept: true });
    applyProfile({ department: newDept, hasDeclaredDept: true });
  };

  const updateStudentProfile = async ({ name, department: newDept, rollNumber, pid, photoURL }) => {
    if (!user?.uid) throw new Error('User is not authenticated');
    const cleanName = (name || '').trim();
    if (!cleanName) throw new Error('Name cannot be empty');
    const cleanPid = (pid || '').trim();
    if (cleanPid && !/^\d{6}$/.test(cleanPid)) throw new Error('PID must be exactly 6 numeric digits');
    if (photoURL && !photoURL.startsWith('https://')) throw new Error('Photo URL must start with https://');

    const changes = {
      name: cleanName,
      displayName: cleanName,
      department: (newDept || department || 'CMPN').toUpperCase(),
      rollNumber: (rollNumber || '').trim(),
      pid: cleanPid,
      hasDeclaredDept: true,
      ...(photoURL !== undefined ? { photoURL: photoURL || null } : {}),
    };
    await saveStudent(changes);
    applyProfile(changes);
    return changes;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        department,
        profile,
        loading,
        accessRevoked,
        dismissRevocationAndLogout: logout,
        needsDepartmentSelection: role === 'student' && !(profile?.hasDeclaredDept && department),
        declareStudentDepartment: updateStudentDepartment,
        updateStudentDepartment,
        updateStudentProfile,
        login,
        loginDemo,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
