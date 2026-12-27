/** A faculty member's own profile, and the HOD's department overview. */
import { ref, onValue, update } from 'firebase/database';
import { DEFAULT_INSTITUTION_SETTINGS, effectiveStatus } from '@profping/shared';
import { db } from './firebase';
import { DEMO_MODE } from './config';
import { subscribeDemo, mutateDemo, readDemo, demoSettings } from './demoStore';
import { withRefresh } from './refresh';

// Everything else is managed by the HOD and rejected by the database rules.
const EDITABLE = ['officeHours', 'intercom', 'photoURL', 'directoryVisibility'];

export function subscribeToOwnProfile(uid, callback) {
  if (!uid) return () => {};
  if (DEMO_MODE) return subscribeDemo((demo) => demo.faculty[uid], (f) => f && callback({ ...f }));
  return onValue(ref(db, `faculty/${uid}`), (s) => s.exists() && callback(s.val()), (e) => console.warn('Profile:', e.message));
}

export async function updateOwnProfile(uid, changes) {
  const allowed = Object.fromEntries(Object.entries(changes).filter(([key]) => EDITABLE.includes(key)));
  if (!uid || !Object.keys(allowed).length) return;
  if (DEMO_MODE) mutateDemo((demo) => Object.assign(demo.faculty[uid] || {}, allowed));
  else await update(ref(db, `faculty/${uid}`), allowed);
}

export async function updateOwnPreferences(uid, preferences) {
  if (!uid || DEMO_MODE) return;
  await update(ref(db, `users/${uid}/preferences`), preferences);
}

/** Calls back with { roster, statuses, logs, settings } for one department. */
export function subscribeToDepartment(department, callback) {
  const rosterOf = (faculty) =>
    Object.entries(faculty)
      .filter(([, f]) => (f.department || '').toUpperCase() === department)
      .map(([uid, f]) => ({ ...f, uid }));

  const current = (statuses) =>
    Object.fromEntries(Object.entries(statuses).map(([uid, status]) => [uid, effectiveStatus(status)]));

  if (DEMO_MODE) {
    const snapshot = (demo) => ({
      roster: rosterOf(demo.faculty).map((f) => ({ ...f, status: effectiveStatus(f.status) })),
      statuses: current(Object.fromEntries(Object.entries(demo.faculty).map(([uid, f]) => [uid, f.status]))),
      logs: { ...demo.logs },
      settings: demoSettings,
    });
    return withRefresh(() => callback(snapshot(readDemo())), subscribeDemo(snapshot, callback));
  }

  const data = { roster: [], statuses: {}, logs: {}, settings: DEFAULT_INSTITUTION_SETTINGS };
  const logListeners = new Map();
  const emit = () => callback({ ...data, statuses: current(data.statuses), logs: { ...data.logs } });
  const fail = (e) => console.warn('Department:', e.message);

  const stops = [
    onValue(ref(db, 'faculty'), (s) => {
      data.roster = rosterOf(s.val() || {});
      // The rules scope HOD log access per person, so listen per faculty member.
      for (const { uid } of data.roster) {
        if (!logListeners.has(uid)) {
          logListeners.set(uid, onValue(ref(db, `logs/${uid}`), (l) => { data.logs[uid] = l.val() || {}; emit(); }, fail));
        }
      }
      emit();
    }, fail),
    onValue(ref(db, 'status'), (s) => { data.statuses = s.val() || {}; emit(); }, fail),
    onValue(ref(db, 'settings/institution'), (s) => { data.settings = { ...DEFAULT_INSTITUTION_SETTINGS, ...s.val() }; emit(); }, fail),
  ];
  return withRefresh(emit, ...stops, () => logListeners.forEach((stop) => stop()));
}
