export default [
  { id: 1,  module_id: 1, menu_id: 1  }, // Dashboard
  { id: 2,  module_id: 1, menu_id: 2  }, // Candidate Pipeline
  { id: 3,  module_id: 1, menu_id: 3  }, // Report Candidate

  // Sourcing (module 2)
  { id: 4,  module_id: 2, menu_id: 4  }, // Job Management
  { id: 5,  module_id: 2, menu_id: 5  }, // Source Management
  { id: 6,  module_id: 2, menu_id: 6  }, // Talent Pool
  { id: 7,  module_id: 2, menu_id: 7  }, // Search & Outreach

  // Selection (module 4)
  { id: 14, module_id: 4, menu_id: 14 }, // AI Screening
  { id: 15, module_id: 4, menu_id: 19 }, // Report
  { id: 16, module_id: 4, menu_id: 15 }, // Interview
  { id: 23, module_id: 4, menu_id: 16 }, // Psych Assessment
  { id: 24, module_id: 4, menu_id: 17 }, // Medical Assessment
  { id: 25, module_id: 4, menu_id: 18 }, // Background Check

  // Settings (module 5)
  { id: 17, module_id: 5, menu_id: 22 }, // User Management
  { id: 18, module_id: 5, menu_id: 23 }, // Role Management
  { id: 19, module_id: 5, menu_id: 24 }, // Integrations
  { id: 20, module_id: 5, menu_id: 25 }, // Account
  { id: 22, module_id: 5, menu_id: 27 }, // Budget (Task 6.12b)
  { id: 28, module_id: 5, menu_id: 28 }, // Company

  // Offer & Onboard (module 6)
  { id: 26, module_id: 6, menu_id: 20 }, // Offer & Contract
  { id: 27, module_id: 6, menu_id: 21 }, // Onboarding

  // Appended last: permissions.js numbers permissions by row position, so
  // adding rows anywhere else would renumber every permission after them.
  { id: 29, module_id: 7, menu_id: 29 }, // People Hub → People Overview
  { id: 30, module_id: 8, menu_id: 30 }, // Attendance → Attendance Overview

  { id: 31, module_id: 7, menu_id: 31 }, // People Hub → Employees
  { id: 32, module_id: 7, menu_id: 32 }, // People Hub → Workforce Dashboard
  { id: 33, module_id: 7, menu_id: 33 }, // People Hub → Reminders
  { id: 34, module_id: 7, menu_id: 34 }, // People Hub → Excel Import
  { id: 35, module_id: 7, menu_id: 35 }, // People Hub → Document Scan
  { id: 36, module_id: 7, menu_id: 36 }, // People Hub → People Settings
  { id: 37, module_id: 7, menu_id: 37 }, // People Hub → AI Credits

  { id: 38, module_id: 8, menu_id: 38 }, // Attendance → Attendance Dashboard
  { id: 39, module_id: 8, menu_id: 39 }, // Attendance → Attendance Recap
  { id: 40, module_id: 8, menu_id: 40 }, // Attendance → Leave & Balance
  { id: 41, module_id: 8, menu_id: 41 }, // Attendance → Attendance Machine Import
  { id: 42, module_id: 8, menu_id: 42 }, // Attendance → Click Attendance
  { id: 43, module_id: 8, menu_id: 43 }, // Attendance → Attendance Settings

  { id: 44, module_id: 9, menu_id: 44 }, // Ask HR → Ask HR Chat
  { id: 45, module_id: 9, menu_id: 45 }, // Ask HR → Policy Library
  { id: 46, module_id: 9, menu_id: 46 }, // Ask HR → Policy Upload
  { id: 47, module_id: 9, menu_id: 47 }, // Ask HR → HR Queue
  { id: 48, module_id: 9, menu_id: 48 }, // Ask HR → HR Assistant
  { id: 49, module_id: 9, menu_id: 49 }, // Ask HR → Question Analytics
  { id: 50, module_id: 9, menu_id: 50 }, // Ask HR → Ask HR Settings
];