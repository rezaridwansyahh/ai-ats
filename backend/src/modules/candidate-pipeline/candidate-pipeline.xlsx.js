import ExcelJS from 'exceljs';

// Job candidates → .xlsx. Pure: takes rows from CandidatePipeline.getByJobId
// (with includeDerived) and returns a workbook, so it can be tested without a
// database.

export const EXPORT_MAX_ROWS = 5000;

// Applied dates are stored as timestamps; Excel dates have no timezone, so
// they are written as the calendar day in the recruiters' timezone (a 23:00
// WIB application would otherwise land on the previous day in UTC).
export const EXPORT_TIMEZONE = 'Asia/Jakarta';

const ASSESSMENT_STEP_LABELS = {
  setup: 'Not sent',
  take: 'In progress',
  decide: 'Ready to decide',
};

const text = (v) => {
  if (v == null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

// pg returns NUMERIC columns as strings.
const num = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// 'YYYY-MM-DD' of `value` in EXPORT_TIMEZONE, or null.
export const calendarDay = (value) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: EXPORT_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
};

const excelDate = (value) => {
  const day = calendarDay(value);
  return day ? new Date(`${day}T00:00:00Z`) : null;
};

export const EXPORT_COLUMNS = [
  { header: 'Name',                          key: 'name',            width: 26, value: (r) => text(r.candidate_name) },
  { header: 'Email',                         key: 'email',           width: 30, value: (r) => text(r.candidate_email) },
  { header: 'Last Position',                 key: 'last_position',   width: 28, value: (r) => text(r.last_position) },
  { header: 'Education',                     key: 'education',       width: 28, value: (r) => text(r.education) },
  { header: 'Address',                       key: 'address',         width: 32, value: (r) => text(r.address) },
  { header: 'Applied Date',                  key: 'applied_date',    width: 14, value: (r) => excelDate(r.date), numFmt: 'yyyy-mm-dd' },
  { header: 'AI Match Score',                key: 'match_score',     width: 15, value: (r) => num(r.match_score) },
  { header: 'Experience (years)',            key: 'exp_years',       width: 18, value: (r) => num(r.exp_years) },
  { header: 'Expected Salary (IDR)',         key: 'salary',          width: 22, value: (r) => num(r.salary_parsed), numFmt: '#,##0' },
  { header: 'Expected Salary (as answered)', key: 'salary_raw',      width: 28, value: (r) => text(r.salary_raw) },
  { header: 'Assessment Step',               key: 'assessment_step', width: 17, value: (r) => ASSESSMENT_STEP_LABELS[r.current_step] ?? null },
];

export function buildCandidateWorkbook(rows) {
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  // Header row stays visible while scrolling.
  const ws = wb.addWorksheet('Candidates', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = EXPORT_COLUMNS.map(({ header, key, width }) => ({ header, key, width }));
  ws.getRow(1).font = { bold: true };

  for (const row of rows) {
    const values = {};
    for (const col of EXPORT_COLUMNS) values[col.key] = col.value(row);
    const added = ws.addRow(values);
    for (const col of EXPORT_COLUMNS) {
      if (col.numFmt) added.getCell(col.key).numFmt = col.numFmt;
    }
  }

  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: EXPORT_COLUMNS.length } };
  return wb;
}

// candidates_<job-title>_<YYYY-MM-DD>.xlsx, ASCII only so it is safe in a
// Content-Disposition header.
export function exportFilename(jobTitle, now = new Date()) {
  const slug = String(jobTitle ?? '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
  return `candidates_${slug || 'job'}_${calendarDay(now)}.xlsx`;
}
