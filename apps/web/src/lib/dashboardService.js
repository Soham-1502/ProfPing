/**
 * @file dashboardService.js
 * Desk-hour analytics for the admin dashboards.
 */
import { calculateDailyDeskHours } from '@profping/shared';
import { DEMO_MODE } from './config';

/**
 * Computes desk hours for all faculty in list using Section 9 algorithm
 */
export function enrichWithDeskHours(facultyList) {
  return facultyList.map((faculty) => {
    const logs = faculty.sampleLogs || [];
    const telemetry = calculateDailyDeskHours(logs, new Date(), {
      // Demo data is a fixed sample day, so show it complete whatever time a visitor arrives.
      currentTimeMs: DEMO_MODE ? new Date().setHours(17, 30, 0, 0) : undefined,
    });
    return {
      ...faculty,
      deskHours: telemetry.deskHours,
      stateDurations: telemetry.stateDurationsHours,
      compliance: telemetry.deskHours >= 3.0 ? 'COMPLIANT' : 'BELOW_TARGET',
    };
  });
}
