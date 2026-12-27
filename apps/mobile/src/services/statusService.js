/**
 * @file statusService.js
 * Faculty status broadcast: writes /status/{uid} and appends to /logs/{uid} atomically.
 */
import { ref, push, update, get, onValue, serverTimestamp } from 'firebase/database';
import { STATUS_KEYS, effectiveStatus } from '@profping/shared';
import { db } from './firebase';
import { DEMO_MODE } from './config';
import { subscribeDemo, mutateDemo, readDemo } from './demoStore';
import { withRefresh } from './refresh';

const cache = {};

export function getCachedFacultyStatus(facultyUid) {
  return effectiveStatus(cache[facultyUid] || (DEMO_MODE ? readDemo().faculty[facultyUid]?.status : null)) || null;
}

/** Throws if the write fails, so the UI never reports a broadcast that did not happen. */
export async function broadcastStatus(facultyUid, state, customMessage = '', revertAt = null) {
  if (!facultyUid) throw new Error('Faculty UID is required to broadcast status');
  if (!Object.values(STATUS_KEYS).includes(state)) throw new Error(`Invalid status key: ${state}`);

  const message = typeof customMessage === 'string' ? customMessage.trim().slice(0, 140) : '';
  const timestamp = Date.now();
  const expiry = revertAt ? { revertAt } : {};

  if (DEMO_MODE) {
    mutateDemo((demo) => {
      if (demo.faculty[facultyUid]) demo.faculty[facultyUid].status = { state, message, updatedAt: timestamp, ...expiry };
      demo.logs[facultyUid] = { ...demo.logs[facultyUid], [`log-${timestamp}`]: { state, message, timestamp, ...expiry } };
    });
  } else {
    const logKey = push(ref(db, `logs/${facultyUid}`)).key;
    await update(ref(db), {
      [`status/${facultyUid}`]: { state, message, updatedAt: serverTimestamp(), ...expiry },
      [`logs/${facultyUid}/${logKey}`]: { state, message, timestamp: serverTimestamp(), ...expiry },
    });
  }

  cache[facultyUid] = { state, message, updatedAt: timestamp, ...expiry };
  return { success: true, state, message, timestamp };
}

export function subscribeToFacultyStatus(facultyUid, onUpdate) {
  if (!facultyUid) return () => {};
  let latest = null;
  const emit = () => latest && onUpdate(effectiveStatus(latest));
  const receive = (value) => {
    if (!value) return;
    latest = value;
    cache[facultyUid] = value;
    emit();
  };
  const stop = DEMO_MODE
    ? subscribeDemo((demo) => demo.faculty[facultyUid]?.status, receive)
    : onValue(ref(db, `status/${facultyUid}`), (snapshot) => receive(snapshot.val()));
  return withRefresh(emit, stop);
}

/** Newest first. */
function toHistory(rawLogs) {
  return Object.entries(rawLogs || {})
    .map(([id, item]) => ({
      id,
      state: item.state,
      message: item.message || '',
      timestamp: item.timestamp,
      location: item.location || '',
      source: item.message === 'Evening Automated Reset' ? 'Auto-Reset' : '1-Tap Broadcast',
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

export async function getFacultyStatusHistory(facultyUid) {
  if (!facultyUid) return [];
  if (DEMO_MODE) return toHistory(readDemo().logs[facultyUid]);
  return toHistory((await get(ref(db, `logs/${facultyUid}`))).val());
}

export function subscribeToFacultyStatusHistory(facultyUid, onUpdate) {
  if (!facultyUid) {
    onUpdate([]);
    return () => {};
  }
  if (DEMO_MODE) return subscribeDemo((demo) => demo.logs[facultyUid], (logs) => onUpdate(toHistory(logs)));
  return onValue(
    ref(db, `logs/${facultyUid}`),
    (snapshot) => onUpdate(toHistory(snapshot.val())),
    (error) => {
      console.warn('History subscription:', error.message);
      onUpdate([]);
    },
  );
}
