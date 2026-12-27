/**
 * @file directoryService.js
 * Live student directory: /faculty joined with /status.
 */
import { ref, onValue } from 'firebase/database';
import { STATUS_KEYS, effectiveStatus } from '@profping/shared';
import { db } from './firebase';
import { DEMO_MODE } from './config';
import { subscribeDemo, readDemo } from './demoStore';
import { withRefresh } from './refresh';

function join(faculty, statuses) {
  return Object.entries(faculty)
    .filter(([, f]) => f.directoryVisibility !== false)
    .map(([uid, f]) => ({
      ...f,
      uid,
      isHod: f.role === 'hod',
      // Unknown means not available: never tell a student someone is in when we don't know.
      status: effectiveStatus(statuses[uid] || f.status) || { state: STATUS_KEYS.OFF_CAMPUS, message: '', updatedAt: null },
    }))
    .sort((a, b) => Number(b.isHod) - Number(a.isHod) || (a.name || '').localeCompare(b.name || ''));
}

export function subscribeToLiveDirectory(onUpdate) {
  if (DEMO_MODE) {
    const stop = subscribeDemo((demo) => join(demo.faculty, {}), onUpdate);
    return withRefresh(() => onUpdate(join(readDemo().faculty, {})), stop);
  }

  let faculty = {};
  let statuses = {};
  const fail = (error) => console.warn('Directory subscription:', error.message);
  const stopFaculty = onValue(ref(db, 'faculty'), (s) => { faculty = s.val() || {}; onUpdate(join(faculty, statuses)); }, fail);
  const stopStatus = onValue(ref(db, 'status'), (s) => { statuses = s.val() || {}; onUpdate(join(faculty, statuses)); }, fail);
  return withRefresh(() => onUpdate(join(faculty, statuses)), stopFaculty, stopStatus);
}
