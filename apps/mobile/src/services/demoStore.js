/** In-memory backend for demo mode. Changes last until the app restarts. */
import { DEFAULT_INSTITUTION_SETTINGS, createDemoFaculty } from '@profping/shared';

const state = {
  faculty: Object.fromEntries(createDemoFaculty().map((f) => [f.uid, f])),
  logs: {},
  notify: {},
};
for (const f of Object.values(state.faculty)) {
  state.logs[f.uid] = Object.fromEntries(f.sampleLogs.map((log, i) => [`seed-${i}`, { ...log, message: '' }]));
}
const listeners = new Set();

export const demoSettings = DEFAULT_INSTITUTION_SETTINGS;

export function subscribeDemo(select, callback) {
  const listener = () => callback(select(state));
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}

export function mutateDemo(change) {
  change(state);
  listeners.forEach((listener) => listener());
}

export const readDemo = () => state;
