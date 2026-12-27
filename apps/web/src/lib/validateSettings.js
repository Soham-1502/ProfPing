const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export function validateSettings({ workStart, workEnd, deskTargetHours, resetTime = '17:01', resetEnabled } = {}) {
  if (![workStart, workEnd, resetTime].every((t) => TIME.test(t || ''))) {
    return { error: 'Times must use the HH:MM 24-hour format.' };
  }
  const windowHours = (minutes(workEnd) - minutes(workStart)) / 60;
  if (windowHours <= 0) return { error: 'Working hours start must be before the end.' };
  const target = Number(deskTargetHours);
  if (!Number.isFinite(target) || target <= 0 || target > windowHours) {
    return { error: `Desk-hour target must be between 0 and ${windowHours.toFixed(1)} hours.` };
  }
  return {
    settings: { workStart, workEnd, deskTargetHours: target, resetTime, resetEnabled: resetEnabled !== false, updatedAt: Date.now() },
  };
}
