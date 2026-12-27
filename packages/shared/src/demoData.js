/**
 * Fictional sample data for demo mode. No real people, no network calls.
 */
import { STATUS_KEYS } from './constants.js';

const at = (hours, minutes = 0) => new Date().setHours(hours, minutes, 0, 0);
const ago = (minutes) => Date.now() - minutes * 60 * 1000;

const faculty = (uid, name, department, designation, cabin, state, message, minutesAgo, logs, extra = {}) => ({
  uid,
  name,
  department,
  designation,
  role: designation.includes('HOD') ? 'hod' : 'faculty',
  isHod: designation.includes('HOD'),
  email: `${uid}@sfit.ac.in`,
  cabin,
  floor: { 2: '2nd Floor', 3: '3rd Floor', 4: '4th Floor' }[cabin.match(/\d/)?.[0]],
  wing: 'Academic Wing',
  intercom: 'Ext. 3010',
  officeHours: '10:00 AM - 12:00 PM',
  status: { state, message, updatedAt: ago(minutesAgo) },
  sampleLogs: logs.map(([h, m, s]) => ({ timestamp: at(h, m), state: s })),
  ...extra,
});

const { AVAILABLE, BUSY, IN_LECTURE, OFF_CAMPUS } = STATUS_KEYS;

export function createDemoFaculty() {
  return [
    faculty('demo.hod.cmpn', 'Dr. Meera Iyer', 'CMPN', 'Professor & HOD', 'Room 301', AVAILABLE, 'Walk-ins welcome', 6,
      [[8, 30, AVAILABLE], [11, 0, BUSY], [12, 0, AVAILABLE]]),
    faculty('demo.faculty.cmpn', 'Prof. Arjun Nair', 'CMPN', 'Assistant Professor', 'Room 304', IN_LECTURE, 'Operating Systems (TE CMPN A)', 20,
      [[9, 0, AVAILABLE], [10, 30, IN_LECTURE]]),
    faculty('demo.faculty.cmpn2', 'Dr. Farah Sheikh', 'CMPN', 'Associate Professor', 'Lab 306', BUSY, 'Project reviews', 40,
      [[9, 30, AVAILABLE], [13, 0, BUSY]]),
    faculty('demo.hod.inft', 'Dr. Daniel Pinto', 'INFT', 'Professor & HOD', 'Room 408', BUSY, 'Accreditation review', 30,
      [[8, 30, AVAILABLE], [10, 0, BUSY]]),
    faculty('demo.faculty.ecs', 'Prof. Kavya Menon', 'ECS', 'Assistant Professor', 'Room 312', AVAILABLE, 'In cabin', 12,
      [[9, 0, AVAILABLE], [11, 0, IN_LECTURE], [12, 30, AVAILABLE]]),
    faculty('demo.faculty.extc', 'Dr. Rohan Desai', 'EXTC', 'Professor', 'Room 215', OFF_CAMPUS, 'University meeting', 180,
      [[8, 30, OFF_CAMPUS]]),
  ];
}

export function createDemoStudents() {
  return [
    { uid: 'demo-student-1', name: 'Asha Verma', email: 'demo.student1@student.sfit.ac.in', department: 'CMPN', rollNumber: '21', pid: '100021', is_active: true, revoked: false, lastSeen: ago(5), photoURL: null },
    { uid: 'demo-student-2', name: 'Neil Fernandes', email: 'demo.student2@student.sfit.ac.in', department: 'CMPN', rollNumber: '34', pid: '100034', is_active: true, revoked: false, lastSeen: ago(90), photoURL: null },
    { uid: 'demo-student-3', name: 'Ira Kulkarni', email: 'demo.student3@student.sfit.ac.in', department: 'INFT', rollNumber: '12', pid: '100012', is_active: false, revoked: true, lastSeen: ago(1500), photoURL: null },
  ];
}

export const DEMO_USERS = Object.freeze({
  principal: { uid: 'demo.principal', name: 'Dr. Sunita Rao', email: 'demo.principal@sfit.ac.in', role: 'principal', department: null },
  hod: { uid: 'demo.hod.cmpn', name: 'Dr. Meera Iyer', email: 'demo.hod.cmpn@sfit.ac.in', role: 'hod', department: 'CMPN', designation: 'Professor & HOD' },
  faculty: { uid: 'demo.faculty.cmpn', name: 'Prof. Arjun Nair', email: 'demo.faculty.cmpn@sfit.ac.in', role: 'faculty', department: 'CMPN', designation: 'Assistant Professor' },
  student: { uid: 'demo-student-1', name: 'Asha Verma', email: 'demo.student1@student.sfit.ac.in', role: 'student', department: 'CMPN', hasDeclaredDept: true, rollNumber: '21', pid: '100021' },
});
