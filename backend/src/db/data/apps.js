// Apps under one Myralix login. Modules point at these via master_modules.app_id.
// Keep `code` stable — the frontend and backend key off it, not the id.
export const APP_IDS = {
  SMART_RECRUITMENT: 1,
  PEOPLE_HUB: 2,
  ATTENDANCE_INTELLIGENCE: 3,
};

// Granted to every new company (seed, register, superadmin create).
export const DEFAULT_APP_CODE = 'smart-recruitment';

export default [
  {
    id: APP_IDS.SMART_RECRUITMENT,
    code: 'smart-recruitment',
    name: 'Smart Recruitment',
    description: 'AI-assisted hiring from sourcing to onboarding.',
    icon: 'Briefcase',
    base_path: '/dashboard',
    status: 'active',
    sort_order: 1,
  },
  {
    id: APP_IDS.PEOPLE_HUB,
    code: 'people-hub',
    name: 'People Hub',
    description: 'Central employee records and HR data management.',
    icon: 'Users',
    base_path: '/people',
    status: 'coming_soon',
    sort_order: 2,
  },
  {
    id: APP_IDS.ATTENDANCE_INTELLIGENCE,
    code: 'attendance-intelligence',
    name: 'Attendance Intelligence',
    description: 'Attendance, leave and workload insights.',
    icon: 'CalendarClock',
    base_path: '/attendance',
    status: 'coming_soon',
    sort_order: 3,
  },
];
