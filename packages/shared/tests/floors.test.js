import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByFloor } from '../src/floors.js';

test('Groups by floor in numeric order and sorts cabins', () => {
  const result = groupByFloor([
    { uid: 'a', cabin: 'Room 412', floor: '4th Floor' },
    { uid: 'b', cabin: 'Room 310', floor: '3rd Floor' },
    { uid: 'c', cabin: 'Room 302', floor: '3rd Floor' },
    { uid: 'd', cabin: '', floor: '3rd Floor' },
    { uid: 'e', cabin: 'Lab 1' },
  ]);
  assert.deepEqual(
    result.map((f) => [f.floor, f.people.map((p) => p.uid)]),
    [['3rd Floor', ['c', 'b']], ['4th Floor', ['a']], ['Floor not set', ['e']]],
  );
});
