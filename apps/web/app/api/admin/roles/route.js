import { DEPARTMENTS, ROLES, directoryChanges, emailKey, isValidStaffEmail } from '@profping/shared';
import { HttpError, cleanText, getAdmin, readJson, requireUser, route } from '../../../../src/server/api';

async function findAuthUser(auth, email) {
  try {
    return await auth.getUserByEmail(email);
  } catch (err) {
    if (err.code === 'auth/user-not-found') return null;
    throw err;
  }
}

/** HODs from pre-approvals plus any provisioned directly by the admin script. */
async function listHods(db) {
  const [pre, users] = await Promise.all([db.ref('preapproved_users').once('value'), db.ref('users').once('value')]);
  const byEmail = new Map();
  Object.values(users.val() || {})
    .filter((u) => u.role === ROLES.HOD && u.email)
    .forEach((u) => byEmail.set(u.email, { uid: u.uid, name: u.name, email: u.email, department: u.department, role: ROLES.HOD, status: 'Active' }));
  Object.entries(pre.val() || {})
    .filter(([, p]) => p.role === ROLES.HOD && !byEmail.has(p.email))
    .forEach(([key, p]) => byEmail.set(p.email, { uid: `pending:${key}`, name: p.name, email: p.email, department: p.department, role: ROLES.HOD, status: 'Pending' }));
  return [...byEmail.values()];
}

export const GET = route(async (request) => {
  await requireUser(request, [ROLES.PRINCIPAL]);
  return { hods: await listHods(getAdmin().db) };
});

export const POST = route(async (request) => {
  const caller = await requireUser(request, [ROLES.PRINCIPAL]);
  const { action, targetUid, name: rawName, email: rawEmail, department: rawDept } = await readJson(request);
  const { auth, db } = getAdmin();
  const hods = await listHods(db);

  if (action === 'add_hod') {
    const name = cleanText(rawName);
    const email = cleanText(rawEmail).toLowerCase();
    const department = cleanText(rawDept).toUpperCase();

    if (!name) throw new HttpError(400, 'Full name is required.');
    if (!isValidStaffEmail(email)) throw new HttpError(400, 'A valid @sfit.ac.in email is required.');
    if (!DEPARTMENTS.some((d) => d.id === department)) throw new HttpError(400, 'Unknown department.');
    if (email === caller.email) throw new HttpError(400, 'The Principal cannot be assigned as an HOD.');
    const current = hods.find((h) => h.department === department);
    if (current) {
      throw new HttpError(400, `${department} already has an HOD (${current.name}). Remove them first.`);
    }

    const record = { name, email, department, role: ROLES.HOD, createdAt: Date.now() };
    const account = await findAuthUser(auth, email);
    if (account?.customClaims?.role === ROLES.PRINCIPAL) throw new HttpError(400, 'That account is a Principal.');

    // Promoting someone already in the directory: update that entry and keep its id.
    const matches = (await db.ref('faculty').orderByChild('email').equalTo(email).once('value')).val() || {};
    const [facultyUid, entry] = Object.entries(matches)[0] || [];
    const updates = {
      [`preapproved_users/${emailKey(email)}`]: facultyUid ? { ...record, uid: facultyUid } : record,
    };
    const changes = entry && directoryChanges(entry, record);
    for (const [field, value] of Object.entries(changes || {})) updates[`faculty/${facultyUid}/${field}`] = value;
    await db.ref().update(updates);
    if (account) await auth.setCustomUserClaims(account.uid, { role: ROLES.HOD, department });
    return { message: `${name} is pre-approved as HOD of ${department}.`, hod: record };
  }

  if (action === 'delete_hod') {
    const target = hods.find((h) => h.uid === targetUid);
    if (!target) throw new HttpError(404, 'HOD not found.');

    const preRef = db.ref(`preapproved_users/${emailKey(target.email)}`);
    const directoryUid = (await preRef.once('value')).val()?.uid;
    await preRef.remove();
    const account = await findAuthUser(auth, target.email);
    // An entry created before first sign-in lives under a placeholder id.
    if (directoryUid && directoryUid !== account?.uid) {
      await db.ref().update({ [`faculty/${directoryUid}`]: null, [`status/${directoryUid}`]: null });
    }
    if (account) {
      await auth.setCustomUserClaims(account.uid, null);
      await auth.revokeRefreshTokens(account.uid);
      // is_active:false locks them out immediately, before their ID token expires. Logs are kept.
      await db.ref().update({
        [`users/${account.uid}`]: { uid: account.uid, email: target.email, is_active: false },
        [`faculty/${account.uid}`]: null,
        [`status/${account.uid}`]: null,
      });
    }
    return { message: `Removed ${target.name} as HOD of ${target.department}.`, deletedUid: targetUid };
  }

  throw new HttpError(400, 'Unsupported action.');
});
