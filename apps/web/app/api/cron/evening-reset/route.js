import { createHash, timingSafeEqual } from 'node:crypto';
import { STATUS_KEYS } from '@profping/shared';
import { HttpError, getAdmin, route } from '../../../../src/server/api';

const digest = (value) => createHash('sha256').update(value).digest();

/** Evening reset, run by Vercel Cron, which sends "Authorization: Bearer $CRON_SECRET". */
export const GET = route(async (request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new HttpError(503, 'CRON_SECRET is not configured.');
  const header = request.headers.get('authorization') || '';
  if (!timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
    throw new HttpError(401, 'Unauthorized.');
  }

  const { db } = getAdmin();
  const settings = (await db.ref('settings/institution').once('value')).val();
  if (settings?.resetEnabled === false) return { resetCount: 0, message: 'Reset is disabled.' };

  const statuses = (await db.ref('status').once('value')).val() || {};
  const now = Date.now();
  const entry = { state: STATUS_KEYS.OFF_CAMPUS, message: 'Evening Automated Reset' };
  const updates = { notifyRequests: null };
  let resetCount = 0;

  for (const [uid, current] of Object.entries(statuses)) {
    if (current?.state === STATUS_KEYS.OFF_CAMPUS) continue;
    updates[`status/${uid}`] = { ...entry, updatedAt: now };
    updates[`logs/${uid}/${db.ref(`logs/${uid}`).push().key}`] = { ...entry, timestamp: now };
    resetCount++;
  }
  await db.ref().update(updates);
  return { resetCount, timestamp: now };
});
