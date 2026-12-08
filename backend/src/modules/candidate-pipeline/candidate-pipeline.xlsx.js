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
  // Text, not a number: keeps the leading 0 / +62 exactly as entered.
  { header: 'Phone',                         key: 'phone',           width: 18, value: (r) => text(r.candidate_phone) },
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

// ---- Screening sheet (match + follow-up Q&A) --------------------------------

const SCREENING_CATEGORY = 'Screening & Matching';

const DECISION_LABELS = { advance: 'Advance', hold: 'Hold', reject: 'Reject' };
const QA_STATUS_LABELS = { draft: 'Draft', sent: 'Sent', responded: 'Responded', expired: 'Expired' };

const stringList = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim()) : []);
const joinList = (v) => text(stringList(v).join(', '));

// One line per custom rubric criterion: "Description: 80 - note".
const customCriteria = (v) => {
  if (!Array.isArray(v)) return null;
  const lines = v
    .filter((c) => c && typeof c === 'object' && text(c.description))
    .map((c) => {
      const score = num(c.score);
      const note = text(c.note);
      return `${text(c.description)}: ${score ?? '-'}${note ? ` - ${note}` : ''}`;
    });
  return text(lines.join('\n'));
};

// Follow-up questions are generated per candidate, so pair i is that
// candidate's own i-th question. Submitted answers carry their question text;
// unanswered rows fall back to the question list.
const qaPairs = (r) => {
  const questions = Array.isArray(r.qa_questions) ? r.qa_questions : [];
  const answers = Array.isArray(r.qa_answers) ? r.qa_answers : [];
  const pairs = [];
  for (let i = 0; i < Math.max(questions.length, answers.length); i++) {
    const q = questions[i] || {};
    const a = answers[i];
    const topic = text(a?.topic) ?? text(q.topic);
    const question = text(a?.question) ?? text(q.text);
    const answer = typeof a === 'string' ? text(a) : text(a?.answer);
    pairs.push({
      question: question && topic ? `[${topic}] ${question}` : question,
      answer,
    });
  }
  return pairs;
};

const WRAP = { wrapText: true, vertical: 'top' };

const SCREENING_COLUMNS = [
  { header: 'Name',               key: 'name',              width: 26, value: (r) => text(r.candidate_name) },
  { header: 'Email',              key: 'email',             width: 30, value: (r) => text(r.candidate_email) },
  { header: 'AI Match Score',     key: 'match_score',       width: 15, value: (r) => num(r.overall_score) },
  { header: 'Skills Score',       key: 'skills_score',      width: 13, value: (r) => num(r.skills_score) },
  { header: 'Skills Reason',      key: 'skills_reason',     width: 40, value: (r) => text(r.skills_reason), alignment: WRAP },
  { header: 'Experience Score',   key: 'experience_score',  width: 16, value: (r) => num(r.experience_score) },
  { header: 'Experience Reason',  key: 'experience_reason', width: 40, value: (r) => text(r.experience_reason), alignment: WRAP },
  { header: 'Education Score',    key: 'education_score',   width: 15, value: (r) => num(r.education_score) },
  { header: 'Education Reason',   key: 'education_reason',  width: 40, value: (r) => text(r.education_reason), alignment: WRAP },
  { header: 'Matched Skills',     key: 'matched_skills',    width: 32, value: (r) => joinList(r.matched_skills), alignment: WRAP },
  { header: 'Missing Skills',     key: 'missing_skills',    width: 32, value: (r) => joinList(r.missing_skills), alignment: WRAP },
  { header: 'Custom Criteria',    key: 'custom_criteria',   width: 45, value: (r) => customCriteria(r.custom_criteria_results), alignment: WRAP },
  { header: 'Match Summary',      key: 'match_summary',     width: 50, value: (r) => text(r.summary), alignment: WRAP },
  { header: 'Scored Date',        key: 'scored_at',         width: 13, value: (r) => excelDate(r.scored_at), numFmt: 'yyyy-mm-dd' },
  { header: 'Decision',           key: 'decision',          width: 11, value: (r) => DECISION_LABELS[r.decision] ?? null },
  { header: 'Decision Reason',    key: 'decision_reason',   width: 35, value: (r) => text(r.decision_reason), alignment: WRAP },
  { header: 'QnA Status',         key: 'qa_status',         width: 12, value: (r) => QA_STATUS_LABELS[r.qa_status] ?? 'Not sent' },
  { header: 'QnA Sent Date',      key: 'qa_sent_at',        width: 14, value: (r) => excelDate(r.qa_sent_at), numFmt: 'yyyy-mm-dd' },
  { header: 'QnA Responded Date', key: 'qa_responded_at',   width: 19, value: (r) => excelDate(r.qa_responded_at), numFmt: 'yyyy-mm-dd' },
];

// The stage the screening sheet describes: the job's Screening & Matching
// stage (stage 1 in the standard pipelines), else its first stage.
export function pickScreeningStage(stages) {
  if (!Array.isArray(stages) || stages.length === 0) return null;
  const sorted = [...stages].sort((a, b) => (a.stage_order ?? 0) - (b.stage_order ?? 0));
  return sorted.find((s) => s.category === SCREENING_CATEGORY) ?? sorted[0];
}

// "Stage 1 - AI CV Screening". Excel sheet names cannot contain : \ / ? * [ ]
// (hence " - " rather than ": ") and are capped at 31 characters.
export function screeningSheetName(stage) {
  const label = stage
    ? `Stage ${stage.stage_order ?? 1} - ${text(stage.name) ?? 'Screening'}`
    : 'Stage 1 - Screening';
  return label
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^'+|'+$/g, '')
    .trim()
    .slice(0, 31)
    .trim();
}

// ---- Workbook ---------------------------------------------------------------

function addSheet(wb, name, columns, records) {
  // Header row stays visible while scrolling.
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = columns.map(({ header, key, width }) => ({ header, key, width }));
  ws.getRow(1).font = { bold: true };

  for (const record of records) {
    const values = {};
    for (const col of columns) values[col.key] = col.value(record);
    const added = ws.addRow(values);
    for (const col of columns) {
      if (col.numFmt) added.getCell(col.key).numFmt = col.numFmt;
      if (col.alignment) added.getCell(col.key).alignment = col.alignment;
    }
  }

  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return ws;
}

// rows: CandidatePipeline.getByJobId (with includeDerived).
// screeningRows: CandidatePipeline.getScreeningExportRows for the same
// candidates; joined on id so both sheets list candidates in the same order.
export function buildCandidateWorkbook(rows, { screeningStage = null, screeningRows = [] } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  addSheet(wb, 'Candidates', EXPORT_COLUMNS, rows);

  const byCandidate = new Map(screeningRows.map((s) => [Number(s.candidate_id), s]));
  const records = rows.map((r) => {
    const s = byCandidate.get(Number(r.id)) || {};
    return { ...s, candidate_name: r.candidate_name, candidate_email: r.candidate_email, pairs: qaPairs(s) };
  });
  const maxPairs = records.reduce((m, r) => Math.max(m, r.pairs.length), 0);
  const qaColumns = [];
  for (let i = 0; i < maxPairs; i++) {
    qaColumns.push(
      { header: `Question ${i + 1}`, key: `q${i + 1}`, width: 40, value: (r) => r.pairs[i]?.question ?? null, alignment: WRAP },
      { header: `Answer ${i + 1}`,   key: `a${i + 1}`, width: 45, value: (r) => r.pairs[i]?.answer ?? null, alignment: WRAP },
    );
  }
  addSheet(wb, screeningSheetName(screeningStage), [...SCREENING_COLUMNS, ...qaColumns], records);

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
