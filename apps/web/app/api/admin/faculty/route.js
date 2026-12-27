import { randomUUID } from 'node:crypto';
import { DEPARTMENTS, ROLES, STATUS_KEYS, emailKey, isValidStaffEmail } from '@profping/shared';
import { HttpError, cleanText, getAdmin, readJson, requireUser, route } from '../../../../src/server/api';

const FIELDS = ['facultyId', 'designation', 'cabin', 'floor', 'wing', 'intercom', 'officeHours'];

/**
 * Faculty provisioning. HODs are limited to their own department; the department
 * is taken from the verified token, never from the request.
 */
export const POST = route(async (request) => {
  const caller = await requireUser(request, [ROLES.HOD, ROLES.PRINCIPAL]);
  const { action, facultyUid, facultyData = {} } = await readJson(request);
  const { auth, db } = getAdmin();
  const isHod = caller.role === ROLES.HOD;

  let existing = null;
  if (action === 'update_faculty' || action === 'delete_faculty') {
    if (!/^[A-Za-z0-9_-]+$/.test(facultyUid || '')) throw new HttpError(400, 'Invalid faculty id.');
    existing = (await db.ref(`faculty/${facultyUid}`).once('value')).val();
    if (!existing) throw new HttpError(404, 'Faculty member not found.');
    if (isHod && (existing.department !== caller.department || existing.role === ROLES.HOD)) {
      throw new HttpError(403, 'You can only manage faculty in your own department.');
    }
  } else if (action !== 'add_faculty') {
    throw new HttpError(400, 'Unsupported action.');
  }

  if (action === 'delete_faculty') {
    const updates = {
      [`faculty/${facultyUid}`]: null,
      [`status/${facultyUid}`]: null,
      // Keeps the lock-out in place until their ID token expires. Logs are preserved.
      [`users/${facultyUid}`]: { uid: facultyUid, is_active: false },
    };
    if (existing.email) updates[`preapproved_users/${emailKey(existing.email)}`] = null;
    await db.ref().update(updates);
    try {
      await auth.setCustomUserClaims(facultyUid, null);
      await auth.revokeRefreshTokens(facultyUid);
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }
    return { message: 'Faculty member removed. Historical logs were preserved.', deletedUid: facultyUid };
  }

  const name = cleanText(facultyData.name ?? existing?.name);
  // The email is the identity link, so it cannot be changed after creation.
  const email = existing?.email || cleanText(facultyData.email).toLowerCase();
  const department = isHod
    ? caller.department
    : cleanText(facultyData.department ?? existing?.department).toUpperCase();

  if (!name) throw new HttpError(400, 'Faculty name is required.');
  if (!isValidStaffEmail(email)) throw new HttpError(400, 'A valid @sfit.ac.in email is required.');
  if (!DEPARTMENTS.some((d) => d.id === department)) throw new HttpError(400, 'Unknown department.');

  const record = {
    ...existing,
    name,
    email,
    department,
    role: existing?.role || ROLES.FACULTY,
    updatedAt: Date.now(),
  };
  for (const field of FIELDS) {
    if (facultyData[field] !== undefined) record[field] = cleanText(facultyData[field]);
  }
  if (!record.cabin) throw new HttpError(400, 'Cabin room is required.');

  const preRef = db.ref(`preapproved_users/${emailKey(email)}`);
  let uid = facultyUid;
  const updates = {};

  if (action === 'add_faculty') {
    const [pre, directory] = await Promise.all([
      preRef.once('value'),
      db.ref('faculty').orderByChild('email').equalTo(email).once('value'),
    ]);
    // Never overwrite an existing person: that would let an HOD demote or move them.
    if (pre.exists() || directory.exists()) throw new HttpError(409, 'That email is already registered.');

    let account = null;
    try {
      account = await auth.getUserByEmail(email);
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
    }
    if (account?.customClaims?.role) throw new HttpError(409, 'That account already has a staff role.');

    uid = account?.uid || `pending-${randomUUID()}`;
    record.createdAt = Date.now();
    updates[`status/${uid}`] = { state: STATUS_KEYS.OFF_CAMPUS, message: '', updatedAt: Date.now() };
  }

  record.uid = uid;
  updates[`faculty/${uid}`] = record;
  updates[`preapproved_users/${emailKey(email)}`] = { uid, name, email, department, role: record.role };
  await db.ref().update(updates);

  return {
    message: action === 'add_faculty' ? `Added ${name} to ${department}.` : `Updated ${name}.`,
    faculty: record,
  };
});
