/**
 * Server-only helpers for API routes: Firebase Admin, authentication, error handling.
 */
import { NextResponse } from 'next/server';
import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { isStaffEmail, isStudentEmail } from '@profping/shared';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function getAdmin() {
  const databaseURL = process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
  const hasCredentials =
    serviceAccount || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_AUTH_EMULATOR_HOST;

  if (!databaseURL || !hasCredentials) {
    throw new HttpError(503, 'Server is not configured for live mode.');
  }
  const app =
    getApps()[0] ||
    initializeApp({
      databaseURL,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      ...(serviceAccount ? { credential: cert(JSON.parse(serviceAccount)) } : {}),
    });
  return { auth: getAuth(app), db: getDatabase(app) };
}

/** Verifies the Firebase ID token. Identity and role never come from the request body. */
export async function requireUser(request, allowedRoles = null) {
  const token = (request.headers.get('authorization') || '').match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Authentication required.');

  const { auth } = getAdmin();
  let decoded;
  try {
    decoded = await auth.verifyIdToken(token, true);
  } catch {
    throw new HttpError(401, 'Invalid or expired session.');
  }

  const email = (decoded.email || '').toLowerCase();
  if (!decoded.email_verified || !(isStaffEmail(email) || isStudentEmail(email))) {
    throw new HttpError(403, 'A verified institutional account is required.');
  }
  if (allowedRoles && !allowedRoles.includes(decoded.role)) {
    throw new HttpError(403, 'You do not have permission to do this.');
  }
  return { ...decoded, email };
}

export async function readJson(request) {
  try {
    const body = await request.json();
    if (body && typeof body === 'object') return body;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, 'Invalid JSON body.');
}

export function cleanText(value, max = 100) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Wraps a route: known errors are returned, unknown ones are logged but never leaked. */
export function route(handler) {
  return async (request) => {
    try {
      const data = await handler(request);
      return NextResponse.json({ success: true, ...data });
    } catch (error) {
      const known = error instanceof HttpError;
      if (!known) console.error(error);
      return NextResponse.json(
        { success: false, error: known ? error.message : 'Internal server error.' },
        { status: known ? error.status : 500 },
      );
    }
  };
}
