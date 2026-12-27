/**
 * @file hodService.js (Web)
 * Live subscriptions and admin actions for the HOD and Principal portals.
 */
import { ref, onValue, get, set, update } from 'firebase/database';
import { DEFAULT_INSTITUTION_SETTINGS, DEPARTMENTS, STATUS_KEYS, effectiveStatus } from '@profping/shared';
import { db } from './firebase';
import { DEMO_MODE } from './config';
import { adminFetch } from './adminApi';
import { subscribeDemo, setDemoStudentAccess, demoDepartmentSettings } from './demoStore';

const inDepartment = (record, department) =>
  !department || department === 'ALL' || (record.department || '').toUpperCase() === department.toUpperCase();

const onError = (label) => (error) => console.warn(`${label} listener:`, error.message);

/** Live faculty roster joined with status and logs. */
export function subscribeToDepartmentFaculty(department, callback) {
  if (DEMO_MODE) {
    return subscribeDemo((s) => s.faculty.filter((f) => inDepartment(f, department)), callback);
  }

  let faculty = {};
  let statuses = {};
  const logs = {};
  // One log listener per visible faculty member: the rules scope HOD access per person.
  const logListeners = new Map();

  const emit = () =>
    callback(
      Object.entries(faculty)
        .filter(([, f]) => inDepartment(f, department))
        .map(([uid, f]) => ({
          ...f,
          uid,
          status: effectiveStatus(statuses[uid]) || { state: STATUS_KEYS.OFF_CAMPUS, message: '', updatedAt: f.updatedAt || null },
          sampleLogs: Object.values(logs[uid] || {}),
        })),
    );

  const syncLogListeners = () => {
    const wanted = new Set(Object.keys(faculty).filter((uid) => inDepartment(faculty[uid], department)));
    for (const uid of wanted) {
      if (logListeners.has(uid)) continue;
      logListeners.set(
        uid,
        onValue(ref(db, `logs/${uid}`), (snap) => { logs[uid] = snap.val() || {}; emit(); }, onError('logs')),
      );
    }
    for (const [uid, stop] of logListeners) {
      if (!wanted.has(uid)) { stop(); logListeners.delete(uid); }
    }
  };

  const stopFaculty = onValue(ref(db, 'faculty'), (snap) => { faculty = snap.val() || {}; syncLogListeners(); emit(); }, onError('faculty'));
  const stopStatus = onValue(ref(db, 'status'), (snap) => { statuses = snap.val() || {}; emit(); }, onError('status'));

  // Auto-reset times pass without any database change, so re-evaluate periodically.
  const timer = setInterval(emit, 30000);

  return () => {
    clearInterval(timer);
    stopFaculty();
    stopStatus();
    logListeners.forEach((stop) => stop());
  };
}

async function facultyAction(body) {
  const res = await adminFetch('/api/admin/faculty', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Request failed');
  return result;
}

export const addFacultyMember = async (facultyData) =>
  (await facultyAction({ action: 'add_faculty', facultyData })).faculty;

export const updateFacultyMember = async (facultyUid, facultyData) =>
  (await facultyAction({ action: 'update_faculty', facultyUid, facultyData })).faculty;

export const deleteFacultyMember = async (facultyUid) => {
  await facultyAction({ action: 'delete_faculty', facultyUid });
  return true;
};

/** Students in a department, with their access state. */
export function subscribeToStudents(department, callback) {
  if (DEMO_MODE) {
    return subscribeDemo((s) => s.students.filter((x) => inDepartment(x, department)), callback);
  }

  return onValue(
    ref(db, 'users'),
    (snap) => {
      callback(
        Object.entries(snap.val() || {})
          .filter(([, u]) => u.role === 'student' && inDepartment(u, department))
          .map(([uid, u]) => ({
            uid,
            name: u.displayName || u.name || 'Student',
            email: u.email || '',
            department: u.department || '',
            lastSeen: u.lastLoginAt || null,
            is_active: u.is_active !== false,
            revoked: u.is_active === false,
            rollNumber: u.rollNumber || '',
            pid: u.pid || '',
            photoURL: u.photoURL || null,
          })),
      );
    },
    onError('students'),
  );
}

export async function toggleStudentAccess(studentUid, currentActiveStatus) {
  const active = !currentActiveStatus;
  if (DEMO_MODE) {
    setDemoStudentAccess(studentUid, active);
  } else {
    await update(ref(db), {
      [`users/${studentUid}/is_active`]: active,
      [`studentAccess/${studentUid}/revoked`]: !active,
    });
  }
  return active;
}

export async function getDepartmentSettings(department) {
  let saved = null;
  if (DEMO_MODE) {
    saved = demoDepartmentSettings.get(department);
  } else {
    saved = (await get(ref(db, `departments/${department}/settings`))).val();
  }
  return {
    department,
    departmentName: DEPARTMENTS.find((d) => d.id === department)?.name || department,
    hoursStart: DEFAULT_INSTITUTION_SETTINGS.workStart,
    hoursEnd: DEFAULT_INSTITUTION_SETTINGS.workEnd,
    autoResetOffCampus: true,
    allowCustomStatusNotes: true,
    requireIntercomOnDesk: true,
    hodOffice: '',
    hodIntercom: '',
    ...saved,
  };
}

export async function updateDepartmentSettings(department, settings) {
  const payload = { ...settings, department, updatedAt: Date.now() };
  if (DEMO_MODE) demoDepartmentSettings.set(department, payload);
  else await set(ref(db, `departments/${department}/settings`), payload);
  return payload;
}
