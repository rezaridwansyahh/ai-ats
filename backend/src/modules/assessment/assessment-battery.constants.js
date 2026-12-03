// Maps core_job.assessment_battery (the battery_type enum: A/B/C/D/I/T) to
// the corresponding master_assessment.id — these ids are fixed by seed data
// (src/db/seeds/seed.js inserts each master_assessment row with an explicit
// id), not derived dynamically from assessment_code.
export const ASSESSMENT_ID_BY_BATTERY = { A: 1, B: 2, C: 3, D: 4, I: 5, T: 6 };
