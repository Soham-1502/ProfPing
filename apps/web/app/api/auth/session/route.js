import { decideRole, directoryChanges, emailKey, ROLES, STATUS_KEYS } from '@profping/shared';
import { HttpError, getAdmin, requireUser, route } from '../../../../src/server/api';

/** Moves a record provisioned under a placeholder id onto the real Auth uid. */
async function adoptPlaceholder(db, fromUid, toUid) {
  const updates = {};
  for (const root of ['faculty', 'status', 'logs']) {
    const snap = await db.ref(`${root}/${fromUid}`).once('value');
    if (snap.exists()) {
      updates[`${root}/${toUid}`] = root === 'faculty' ? { ...snap.val(), uid: toUid } : snap.val();
      updates[`${root}/${fromUid}`] = null;
    }
  }
  if (Object.keys(updates).length) await db.ref().update(updates);
}

/**
 * Called after sign-in. Assigns the role claim from server-controlled data and
 * provisions the profile. The client must refresh its ID token if `refresh` is true.
 */
export const POST = route(async (request) => {
  const user = await requireUser(request);
  const { auth, db } = getAdmin();
  const { uid, email } = user;

  const preRef = db.ref(`preapproved_users/${emailKey(email)}`);
  const preapproved = (await preRef.once('value')).val();
  const principalEmails = (process.env.PRINCIPAL_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const decision = decideRole({ email, claims: user, preapproved, principalEmails });
  if (!decision) {
    throw new HttpError(403, 'This account is not registered. Ask your HOD or the Principal to add it.');
  }
  const { role, department } = decision;

  const userRef = db.ref(`users/${uid}`);
  const existing = (await userRef.once('value')).val() || {};
  const name = preapproved?.name || existing.name || user.name || email.split('@')[0];
  const isStudent = role === ROLES.STUDENT;

  const profile = {
    ...existing,
    uid,
    email,
    name,
    role,
    // Students choose their own department; staff departments are assigned.
    department: isStudent ? existing.department || null : department,
    is_active: isStudent ? existing.is_active !== false : true,
    lastLoginAt: Date.now(),
  };
  await userRef.set(profile);

  if (isStudent) {
    await db.ref(`studentAccess/${uid}`).update({ name, email, lastSeen: Date.now() });
  }

  if (role === ROLES.HOD || role === ROLES.FACULTY) {
    if (preapproved?.uid && preapproved.uid !== uid) await adoptPlaceholder(db, preapproved.uid, uid);
    if (preapproved) await preRef.update({ uid, claimedAt: preapproved.claimedAt || Date.now() });

    const facultyRef = db.ref(`faculty/${uid}`);
    const entry = (await facultyRef.once('value')).val();
    if (entry) {
      const changes = directoryChanges(entry, { role, department });
      if (changes) await facultyRef.update(changes);
    } else {
      await facultyRef.set({
        uid,
        name,
        email,
        department,
        role,
        designation: role === ROLES.HOD ? 'Professor & HOD' : 'Assistant Professor',
      });
      await db.ref(`status/${uid}`).set({ state: STATUS_KEYS.OFF_CAMPUS, message: '', updatedAt: Date.now() });
    }
  }

  const refresh = user.role !== role || (user.department || null) !== (department || null);
  if (refresh) await auth.setCustomUserClaims(uid, { role, department });

  return { refresh, profile };
});
