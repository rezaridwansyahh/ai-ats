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
  { id: 29, name: 'People Overview' },      // ai_lab: Beranda
  { id: 30, name: 'Attendance Overview' },  // ai_lab: Beranda

  // People Hub
  { id: 31, name: 'Employees' },            // ai_lab: Karyawan
  { id: 32, name: 'Workforce Dashboard' },  // ai_lab: Dashboard
  { id: 33, name: 'Reminders' },            // ai_lab: Pengingat
  { id: 34, name: 'Excel Import' },         // ai_lab: Impor Excel
  { id: 35, name: 'Document Scan' },        // ai_lab: Scan dokumen
  { id: 36, name: 'People Settings' },      // ai_lab: Pengaturan
  { id: 37, name: 'AI Credits' },           // ai_lab: Kredit AI

  // Attendance
  { id: 38, name: 'Attendance Dashboard' },       // ai_lab: Dashboard
  { id: 39, name: 'Attendance Recap' },           // ai_lab: Rekap karyawan
  { id: 40, name: 'Leave & Balance' },            // ai_lab: Cuti & saldo
  { id: 41, name: 'Impor mesin absensi' },  // ai_lab: Impor mesin absensi
  { id: 42, name: 'Absen klik (PWA)' },           // ai_lab: Absen klik (PWA)
  { id: 43, name: 'Attendance Settings' },        // ai_lab: Pengaturan

  // Ask HR
  { id: 44, name: 'Ask HR Chat' },        // M2-01
  { id: 45, name: 'Policy Library' },     // M2-02
  { id: 46, name: 'Policy Upload' },      // M2-03
  { id: 47, name: 'HR Queue' },           // M2-04
  { id: 48, name: 'HR Assistant' },       // M2-05
  { id: 49, name: 'Question Analytics' }, // M2-06
  { id: 50, name: 'Ask HR Settings' },    // M2-07
];