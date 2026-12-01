// Menu ids are unique — they back the primary key on master_menus and are
// referenced by mapping_modules_menus. The sidebar orders menus within a module
// by NAME (permission.model.js checkPermissionsRoleId → ORDER BY mo.name, me.name),
// so id order does not affect sidebar placement — grouping here is purely for readability.
export default [
  // Main module
  { id: 1,  name: 'Dashboard' },
  { id: 2,  name: 'Candidate Pipeline' },
  { id: 3,  name: 'Report Candidate' },

  // Sourcing module
  { id: 4,  name: 'Job Management' },
  { id: 5,  name: 'Source Management' },
  { id: 6,  name: 'Talent Pool' },
  { id: 7,  name: 'Search & Outreach' },

  // Selection module
  { id: 14, name: 'AI Screening' },
  { id: 15, name: 'Interview' },
  { id: 16, name: 'Psych Assessment' },
  { id: 17, name: 'Medical Assessment' },
  { id: 18, name: 'Background Check' },
  { id: 19, name: 'Report' },

  // Offer & Onboard module
  { id: 20, name: 'Offer & Contract' },
  { id: 21, name: 'Onboarding' },

  // Settings module
  { id: 22, name: 'User Management' },
  { id: 23, name: 'Role Management' },
  { id: 24, name: 'Integrations' },
  { id: 25, name: 'Account' },
  { id: 27, name: 'Budget' }, // AI Budget Settings (Task 6.12b)
  { id: 28, name: 'Company' }, // Company profile self-service (PUT /company/me)

  // People Hub / Attendance entry menus. Names must stay unique across apps:
  // the sidebar routes by menu name.
  { id: 29, name: 'People Overview' },
  { id: 30, name: 'Attendance Overview' },

  { id: 31, name: 'Employees' },
  { id: 32, name: 'Workforce Dashboard' },
  { id: 33, name: 'Reminders' },
  { id: 34, name: 'Excel Import' },
  { id: 35, name: 'Document Scan' },
  { id: 36, name: 'People Settings' },
  { id: 37, name: 'AI Credits' },
];