/**
 * Behavioural tests for the Realtime Database rules, run against the Firebase emulator.
 */
import test, { before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import { ref, get, set, push, update, serverTimestamp } from 'firebase/database';

const rules = fs.readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');
let env;

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-profping', database: { rules } });
});
after(() => env.cleanup());

beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await set(ref(ctx.database()), {
      users: {
        fac: { role: 'faculty', department: 'CMPN' },
        stu: { role: 'student', department: 'CMPN' },
        banned: { role: 'student', department: 'CMPN', is_active: false },
      },
      faculty: { fac: { name: 'F', department: 'CMPN' } },
    });
  });
});

const db = (uid, role, department, email = `${uid}@sfit.ac.in`) =>
  env
    .authenticatedContext(uid, { email, email_verified: true, role, ...(department ? { department } : {}) })
    .database();
const faculty = () => db('fac', 'faculty', 'CMPN');
const student = (uid = 'stu') => db(uid, 'student', null, `${uid}@student.sfit.ac.in`);
const status = () => ({ state: 'available', message: 'hi', updatedAt: serverTimestamp() });

test('anonymous visitors can read and write nothing', async () => {
  const anon = env.unauthenticatedContext().database();
  for (const path of ['users', 'faculty', 'status', 'logs', 'studentAccess', 'preapproved_users']) {
    await assertFails(get(ref(anon, path)));
    await assertFails(set(ref(anon, `${path}/x`), { a: 1 }));
  }
});

test('faculty broadcast only their own status, with a valid state', async () => {
  await assertSucceeds(set(ref(faculty(), 'status/fac'), status()));
  await assertFails(set(ref(faculty(), 'status/other'), status()));
  await assertFails(set(ref(faculty(), 'status/fac'), { ...status(), state: 'asleep' }));
  await assertFails(set(ref(student(), 'status/stu'), status()));
  await assertSucceeds(set(ref(faculty(), 'status/fac'), { ...status(), revertAt: Date.now() + 3600000 }));
  await assertFails(set(ref(faculty(), 'status/fac'), { ...status(), revertAt: Date.now() - 3600000 }));
});

test('logs are append-only and department scoped', async () => {
  const entry = push(ref(faculty(), 'logs/fac'));
  const log = { state: 'busy', timestamp: serverTimestamp() };
  await assertSucceeds(set(entry, log));
  await assertFails(set(entry, log));
  await assertSucceeds(get(ref(faculty(), 'logs/fac')));
  await assertSucceeds(get(ref(db('h', 'hod', 'CMPN'), 'logs/fac')));
  await assertFails(get(ref(db('h', 'hod', 'INFT'), 'logs/fac')));
  await assertFails(get(ref(student(), 'logs/fac')));
});

test('nobody can grant themselves a role or provision staff', async () => {
  await assertFails(set(ref(student(), 'users/stu/role'), 'principal'));
  await assertFails(set(ref(student(), 'preapproved_users/me'), { role: 'hod' }));
  await assertFails(set(ref(db('h', 'hod', 'CMPN'), 'preapproved_users/me'), { role: 'hod' }));
  await assertSucceeds(set(ref(student(), 'users/stu/name'), 'New Name'));
});

test('a revoked student cannot read data or restore their own access', async () => {
  await assertSucceeds(get(ref(student(), 'status')));
  await assertFails(get(ref(student('banned'), 'status')));
  await assertFails(set(ref(student('banned'), 'users/banned/is_active'), true));
  await assertFails(set(ref(student('banned'), 'studentAccess/banned/revoked'), false));
});

test('HODs can revoke students in their own department only', async () => {
  const change = { 'users/stu/is_active': false, 'studentAccess/stu/revoked': true };
  await assertFails(update(ref(db('h', 'hod', 'INFT')), change));
  await assertSucceeds(update(ref(db('h', 'hod', 'CMPN')), change));
});

test('notify requests are private to the student', async () => {
  await assertSucceeds(set(ref(student(), 'notifyRequests/stu/fac'), true));
  await assertFails(get(ref(student('other'), 'notifyRequests/stu')));
});

test('a student saves their department to both records in one write', async () => {
  const change = (department) => ({
    'users/stu/department': department,
    'users/stu/hasDeclaredDept': true,
    'studentAccess/stu/department': department,
    'studentAccess/stu/hasDeclaredDept': true,
    'studentAccess/stu/name': 'S',
    'studentAccess/stu/email': 'stu@student.sfit.ac.in',
    'studentAccess/stu/lastSeen': Date.now(),
  });
  await assertSucceeds(update(ref(student()), change('INFT')));
  await assertFails(update(ref(student()), change('NOPE')));
});
