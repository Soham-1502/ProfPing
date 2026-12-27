import AsyncStorage from '@react-native-async-storage/async-storage';

// One list per account, so people sharing a phone do not see each other's stars.
const keyFor = (userUid) => `@profping_starred_faculty_v2_${userUid}`;

/**
 * Loads a student's starred faculty UIDs from local persistent storage.
 * @param {string} userUid The signed-in student
 * @returns {Promise<Set<string>>}
 */
export async function getStarredFacultyUids(userUid) {
  if (!userUid) return new Set();
  try {
    const raw = await AsyncStorage.getItem(keyFor(userUid));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (e) {
    return new Set();
  }
}

/**
 * Toggles a faculty UID in the student's starred list and persists the result.
 * @param {string} userUid The signed-in student
 * @param {string} facultyUid
 * @returns {Promise<Set<string>>} Updated Set of starred UIDs
 */
export async function toggleStarredFacultyUid(userUid, facultyUid) {
  if (!userUid) return new Set();
  try {
    const current = await getStarredFacultyUids(userUid);
    if (current.has(facultyUid)) {
      current.delete(facultyUid);
    } else {
      current.add(facultyUid);
    }
    await AsyncStorage.setItem(keyFor(userUid), JSON.stringify(Array.from(current)));
    return new Set(current);
  } catch (e) {
    return new Set();
  }
}
