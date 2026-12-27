/**
 * "Notify when free" requests. This records the request only; delivering a push
 * notification needs a server-side sender, which is not built yet.
 */
import { ref, get, set, remove, onValue } from 'firebase/database';
import { db } from './firebase';
import { DEMO_MODE } from './config';
import { subscribeDemo, mutateDemo, readDemo } from './demoStore';

export function subscribeToStudentNotifyRequests(studentUid, callback) {
  if (!studentUid) {
    callback(new Set());
    return () => {};
  }
  const emit = (requests) => callback(new Set(Object.keys(requests || {})));
  if (DEMO_MODE) return subscribeDemo((demo) => demo.notify[studentUid], emit);
  return onValue(ref(db, `notifyRequests/${studentUid}`), (s) => emit(s.val()), () => emit(null));
}

/** Returns true if a request now exists. */
export async function toggleNotifyWhenFree(facultyUid, studentUid) {
  if (!facultyUid || !studentUid) return false;
  if (DEMO_MODE) {
    const isSet = !readDemo().notify[studentUid]?.[facultyUid];
    mutateDemo((demo) => {
      const mine = { ...demo.notify[studentUid] };
      if (isSet) mine[facultyUid] = true;
      else delete mine[facultyUid];
      demo.notify[studentUid] = mine;
    });
    return isSet;
  }
  try {
    const target = ref(db, `notifyRequests/${studentUid}/${facultyUid}`);
    if ((await get(target)).exists()) {
      await remove(target);
      return false;
    }
    await set(target, true);
    return true;
  } catch (err) {
    console.warn('Notify request:', err.message);
    return false;
  }
}
