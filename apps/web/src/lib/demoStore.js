/**
 * In-memory backend for demo mode. Changes last until the page is reloaded.
 */
import {
  DEFAULT_INSTITUTION_SETTINGS,
  STATUS_KEYS,
  createDemoFaculty,
  createDemoStudents,
} from '@profping/shared';
import { validateSettings } from './validateSettings';

const state = {
  faculty: createDemoFaculty(),
  students: createDemoStudents(),
  settings: { ...DEFAULT_INSTITUTION_SETTINGS },
  departments: {},
};
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(state));

export function subscribeDemo(select, callback) {
  const listener = (s) => callback(select(s));
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

export function setDemoStudentAccess(uid, active) {
  state.students = state.students.map((s) => (s.uid === uid ? { ...s, is_active: active, revoked: !active } : s));
  emit();
}

export const demoDepartmentSettings = {
  get: (dept) => state.departments[dept] || null,
  set: (dept, value) => { state.departments[dept] = value; },
};

const reply = (body, status = 200) =>
  new Response(JSON.stringify({ success: status < 400, ...body }), { status });
const fail = (error, status = 400) => reply({ error }, status);
const hods = () =>
  state.faculty.filter((f) => f.role === 'hod').map(({ uid, name, email, department }) => ({ uid, name, email, department, role: 'hod', status: 'Active' }));

/** Mimics the /api/admin/* routes so components need no demo branches. */
export function demoApi(path, body) {
  if (path.endsWith('/settings')) {
    if (!body) return reply({ settings: state.settings });
    const { settings, error } = validateSettings(body);
    if (error) return fail(error);
    state.settings = settings;
    return reply({ settings });
  }

  if (path.endsWith('/roles')) {
    if (!body) return reply({ hods: hods() });
    if (body.action === 'delete_hod') {
      state.faculty = state.faculty.filter((f) => f.uid !== body.targetUid);
      emit();
      return reply({ message: 'HOD removed (demo).' });
    }
    if (hods().some((h) => h.department === body.department)) return fail(`${body.department} already has an HOD.`);
    const hod = { role: 'hod', department: body.department, designation: 'Professor & HOD' };
    state.faculty = state.faculty.some((f) => f.email === body.email)
      ? state.faculty.map((f) => (f.email === body.email ? { ...f, ...hod } : f))
      : [...state.faculty, newFaculty({ name: body.name, email: body.email, ...hod })];
    emit();
    return reply({ message: `${body.name} added as HOD of ${body.department} (demo).` });
  }

  const { action, facultyUid, facultyData = {} } = body;
  if (action === 'delete_faculty') {
    state.faculty = state.faculty.filter((f) => f.uid !== facultyUid);
    emit();
    return reply({ message: 'Faculty member removed (demo).' });
  }
  let faculty;
  if (action === 'update_faculty') {
    state.faculty = state.faculty.map((f) => {
      if (f.uid !== facultyUid) return f;
      faculty = { ...f, ...facultyData, uid: f.uid, email: f.email };
      return faculty;
    });
  } else {
    faculty = newFaculty({ ...facultyData, role: 'faculty' });
    state.faculty = [...state.faculty, faculty];
  }
  emit();
  return reply({ faculty });
}

function newFaculty(data) {
  return {
    ...data,
    uid: `demo-new-${Date.now()}`,
    status: { state: STATUS_KEYS.OFF_CAMPUS, message: '', updatedAt: Date.now() },
    sampleLogs: [],
  };
}
