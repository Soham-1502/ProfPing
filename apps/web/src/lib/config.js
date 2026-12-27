/** Demo mode runs entirely in the browser on fictional data. It is also the default when Firebase is not configured. */
export const DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE === 'true' || !process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
