/** Demo mode runs on fictional in-memory data. It is also the default when Firebase is not configured. */
export const DEMO_MODE =
  process.env.EXPO_PUBLIC_DEMO_MODE === 'true' || !process.env.EXPO_PUBLIC_FIREBASE_API_KEY;

/** Base URL of the deployed web app, which hosts /api/auth/session. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
