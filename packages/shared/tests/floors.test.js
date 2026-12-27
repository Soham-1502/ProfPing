import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByFloor, cabinLabel } from '../src/floors.js';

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

test('Describes a cabin only from what is recorded', () => {
  assert.equal(cabinLabel({ cabin: 'Room 304', floor: '3rd Floor', wing: 'East' }), 'Room 304 • 3rd Floor (East)');
  assert.equal(cabinLabel({ cabin: 'Lab 1' }), 'Lab 1');
  assert.equal(cabinLabel(null), 'Cabin not set');
});
