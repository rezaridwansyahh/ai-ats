// Default grant: every seeded company gets Smart Recruitment only. People Hub
// and Attendance Intelligence are granted by a superadmin from the admin panel.
import { APP_IDS } from './apps.js';

export function companyAppsFor(companies) {
  return companies.map((c, i) => ({
    id: i + 1,
    company_id: c.id,
    app_id: APP_IDS.SMART_RECRUITMENT,
  }));
}
