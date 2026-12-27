/**
 * Pure role-resolution rules, shared by the server session endpoint and its tests.
 */
import { ROLES, INSTITUTION } from './constants.js';

export const STUDENT_DOMAIN = '@student.sfit.ac.in';

export function isStudentEmail(email) {
  return (email || '').toLowerCase().endsWith(STUDENT_DOMAIN);
}

export function isStaffEmail(email) {
  return (email || '').toLowerCase().endsWith(INSTITUTION.EMAIL_DOMAIN);
}

/** RTDB keys cannot contain "." - mirrors the key used under /preapproved_users. */
export function emailKey(email) {
  return (email || '').trim().toLowerCase().replace(/\./g, '_').replace(/@/g, '_at_');
}

/** Restrictive on purpose: the address is later used to build a database key. */
export function isValidStaffEmail(email) {
  return /^[a-z0-9._+-]+@sfit\.ac\.in$/.test(email || '');
}

/**
 * Decides which role a *verified* account gets. Never guesses from the email prefix.
 *
 * @returns {{ role: string, department: string | null } | null} null means access denied
 */
export function decideRole({ email, claims = {}, preapproved = null, principalEmails = [] }) {
  const normalized = (email || '').trim().toLowerCase();

  if (isStudentEmail(normalized)) return { role: ROLES.STUDENT, department: null };
  if (!isStaffEmail(normalized)) return null;

  if (claims.role === ROLES.PRINCIPAL || principalEmails.includes(normalized)) {
    return { role: ROLES.PRINCIPAL, department: null };
  }
  if (preapproved && (preapproved.role === ROLES.HOD || preapproved.role === ROLES.FACULTY)) {
    return { role: preapproved.role, department: preapproved.department || null };
  }
  if (claims.role === ROLES.HOD || claims.role === ROLES.FACULTY) {
    return { role: claims.role, department: claims.department || null };
  }
  return null;
}

/**
 * Fields to change so an existing directory entry matches an assigned staff role.
 * Returns null when the entry is already correct.
 */
export function directoryChanges(entry, { role, department }) {
  if (entry.role === role && entry.department === department) return null;
  const changes = { role, department };
  if (role === ROLES.HOD) changes.designation = 'Professor & HOD';
  return changes;
}
