import test from 'node:test';
import assert from 'node:assert/strict';
import { decideRole, isValidStaffEmail, emailKey, directoryChanges } from '../src/roles.js';

test('unknown staff are denied, whatever the email prefix says', () => {
  for (const email of ['principal.fake@sfit.ac.in', 'hod.cmpn@sfit.ac.in', 'faculty.x@sfit.ac.in']) {
    assert.equal(decideRole({ email }), null);
  }
});

test('non-institutional addresses are denied even with claims', () => {
  assert.equal(decideRole({ email: 'x@gmail.com', claims: { role: 'principal' } }), null);
  assert.equal(decideRole({ email: 'x@evilsfit.ac.in', claims: { role: 'hod' } }), null);
});

test('student domain can never hold a staff role', () => {
  const result = decideRole({
    email: 'a@student.sfit.ac.in',
    claims: { role: 'principal' },
    preapproved: { role: 'hod', department: 'CMPN' },
  });
  assert.equal(result.role, 'student');
});

test('preapproval, claims and principal allowlist grant roles', () => {
  assert.deepEqual(
    decideRole({ email: 'a@sfit.ac.in', preapproved: { role: 'hod', department: 'ECS' } }),
    { role: 'hod', department: 'ECS' },
  );
  assert.equal(decideRole({ email: 'a@sfit.ac.in', claims: { role: 'faculty' } }).role, 'faculty');
  assert.equal(decideRole({ email: 'p@sfit.ac.in', principalEmails: ['p@sfit.ac.in'] }).role, 'principal');
});

test('a preapproval record cannot mint a principal', () => {
  assert.equal(decideRole({ email: 'a@sfit.ac.in', preapproved: { role: 'principal' } }), null);
});

test('staff email validation rejects path characters', () => {
  assert.ok(isValidStaffEmail('a.b@sfit.ac.in'));
  assert.ok(!isValidStaffEmail('a/b@sfit.ac.in'));
  assert.ok(!isValidStaffEmail('a@student.sfit.ac.in'));
  assert.equal(emailKey('A.B@sfit.ac.in'), 'a_b_at_sfit_ac_in');
});

test('Promotion to HOD updates the directory entry once', () => {
  const entry = { role: 'faculty', department: 'CMPN', designation: 'Assistant Professor' };
  const hod = { role: 'hod', department: 'CMPN' };
  assert.deepEqual(directoryChanges(entry, hod), { ...hod, designation: 'Professor & HOD' });
  assert.equal(directoryChanges({ ...entry, role: 'hod' }, hod), null);
});
