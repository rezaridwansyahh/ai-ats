// Default grant: every seeded company gets Smart Recruitment only. People Hub
// and Attendance Intelligence are granted by a superadmin from the admin panel.
import { APP_IDS } from './apps.js';

export function companyAppsFor(companies) {
  const rows = companies.map((c, i) => ({
    id: i + 1,
    company_id: c.id,
    app_id: APP_IDS.SMART_RECRUITMENT,
  }));

  // Dev data: company 1 also has People Hub, so its tile is unlocked after a reseed.
  // Real grants come from the superadmin panel.
  if (companies.some((c) => c.id === 1)) {
    rows.push({ id: rows.length + 1, company_id: 1, app_id: APP_IDS.PEOPLE_HUB });
  }
  return rows;
}