/**
 * @file dashboardService.js
 * Desk-hour analytics for the admin dashboards.
 */
import { DEFAULT_INSTITUTION_SETTINGS, calculateDailyDeskHours } from '@profping/shared';
import { DEMO_MODE } from './config';

/**
 * Computes desk hours for all faculty in list using Section 9 algorithm
 */
export function enrichWithDeskHours(facultyList, settings = DEFAULT_INSTITUTION_SETTINGS) {
  return facultyList.map((faculty) => {
    const logs = faculty.sampleLogs || [];
    const [endHour, endMinute] = settings.workEnd.split(':').map(Number);
    const telemetry = calculateDailyDeskHours(logs, new Date(), {
      settings,
      // Demo data is a fixed sample day, so show it complete whatever time a visitor arrives.
      currentTimeMs: DEMO_MODE ? new Date().setHours(endHour, endMinute, 0, 0) : undefined,
    });
    return {
      ...faculty,
      deskHours: telemetry.deskHours,
      stateDurations: telemetry.stateDurationsHours,
      compliance: telemetry.deskHours >= settings.deskTargetHours ? 'COMPLIANT' : 'BELOW_TARGET',
    };
  });
}
