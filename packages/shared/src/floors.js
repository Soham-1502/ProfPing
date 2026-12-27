/** Groups directory entries by floor, for the cabin map. Entries without a cabin are left out. */
export function groupByFloor(faculty) {
  const floors = new Map();
  for (const person of faculty) {
    if (!person.cabin) continue;
    const floor = person.floor?.trim() || 'Floor not set';
    if (!floors.has(floor)) floors.set(floor, []);
    floors.get(floor).push(person);
  }
  const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true });
  return [...floors]
    .sort(([a], [b]) => byText(a, b))
    .map(([floor, people]) => ({ floor, people: [...people].sort((a, b) => byText(a.cabin, b.cabin)) }));
}
