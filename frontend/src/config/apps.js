import { Briefcase, Users, CalendarClock, LayoutGrid, MessagesSquare } from 'lucide-react';

// Display metadata keyed by master_apps.code. Name, description, base_path
// and status come from the API; this only adds what the UI needs on top.
export const APP_META = {
  'smart-recruitment': {
    shortName: 'Recruitment',
    icon: Briefcase,
    features: [],
  },
  'people-hub': {
    shortName: 'People Hub',
    icon: Users,
    features: [
      'Employee directory and profiles',
      'Bulk import from spreadsheets',
      'Workforce demographics',
      'Document scanning',
    ],
  },
  'attendance-intelligence': {
    shortName: 'Attendance',
    icon: CalendarClock,
    features: [
      'Daily attendance and recap',
      'Leave requests and approvals',
      'Attendance import',
      'Burnout and workload signals',
    ],
  },
  'ask-hr': {
    shortName: 'Ask HR',
    icon: MessagesSquare,
    features: [
      'Policy questions with cited sources',
      'Policy library and document upload',
      'Escalation queue for HR',
      'HR case assistant',
    ],
  },
};

export const getAppMeta = (code) =>
  APP_META[code] ?? { shortName: code, icon: LayoutGrid, features: [] };
