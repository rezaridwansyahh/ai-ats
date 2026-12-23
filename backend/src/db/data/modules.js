import { APP_IDS } from './apps.js';

// app_id null = shared module, shown in every app (company-wide settings).
export default [
  { id: 1, name: 'Main',            app_id: APP_IDS.SMART_RECRUITMENT },
  { id: 2, name: 'Sourcing',        app_id: APP_IDS.SMART_RECRUITMENT },
  { id: 4, name: 'Selection',       app_id: APP_IDS.SMART_RECRUITMENT },
  { id: 5, name: 'Settings',        app_id: null },
  { id: 6, name: 'Offer & Onboard', app_id: APP_IDS.SMART_RECRUITMENT },
  { id: 7, name: 'People Hub',      app_id: APP_IDS.PEOPLE_HUB },
  { id: 8, name: 'Attendance',      app_id: APP_IDS.ATTENDANCE_INTELLIGENCE },
  { id: 9, name: 'Ask HR',          app_id: APP_IDS.ASK_HR },
];
