import { auth } from './firebase';
import { DEMO_MODE } from './config';
import { demoApi } from './demoStore';

/** fetch() for our API routes: attaches the Firebase ID token, or answers locally in demo mode. */
export async function adminFetch(path, options = {}) {
  if (DEMO_MODE) return demoApi(path, options.body ? JSON.parse(options.body) : null);

  await auth.authStateReady();
  const token = await auth.currentUser?.getIdToken();
  return fetch(path, {
    ...options,
    headers: { ...options.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}
