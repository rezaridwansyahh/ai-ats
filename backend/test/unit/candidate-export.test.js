import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { src } from './helpers/ai-mocks.js';

// exportXlsx reads from CandidatePipeline (list + screening rows), jobModel
// and jobStageService; everything else the service imports is stubbed so
// nothing reaches Postgres or SMTP.
const state = { job: null, rows: [], total: 0, stages: [], screening: [], listCalls: [], screeningCalls: [] };

const CandidatePipeline = {
  async getByJobId(job_id, company_id, opts) {
    state.listCalls.push({ job_id, company_id, opts });
    return { pipelines: state.rows, total: state.total };
  },
  async getScreeningExportRows(candidate_ids) {
    state.screeningCalls.push(candidate_ids);
    return state.screening.filter((s) => candidate_ids.includes(s.candidate_id));
  },
};
const jobModel = { async getById() { return state.job; } };
const jobStageService = { async getByJobId(job_id) { return { job_id, stages: state.stages }; } };

mock.module(src('modules/candidate-pipeline/candidate-pipeline.model.js'), { defaultExport: CandidatePipeline });
mock.module(src('modules/job/job.model.js'), { defaultExport: jobModel });
mock.module(src('modules/stages/job-stage/job-stage.service.js'), { defaultExport: jobStageService });
mock.module(src('config/postgres.js'), { defaultExport: () => { throw new Error('no db in unit tests'); } });
mock.module(src('shared/services/candidate-mailer.js'), { namedExports: { sendTemplatedEmail: async () => {} } });
mock.module(src('modules/email-template/email-template.service.js'), {
  defaultExport: {},
  namedExports: { STAGE_SCREENING: 2 },
});
for (const path of [
  'modules/screening/screening.service.js',
  'modules/interview/interview.model.js',
  'modules/assessment/assessment.model.js',
  'modules/background-check/background-check.model.js',
  'modules/offer/offer.model.js',
  'modules/screening/screening.model.js',
]) {
  mock.module(src(path), { defaultExport: {} });
}

const { default: service } = await import(src('modules/candidate-pipeline/candidate-pipeline.service.js'));
const { EXPORT_COLUMNS, EXPORT_MAX_ROWS, exportFilename, calendarDay, pickScreeningStage, screeningSheetName } =
  await import(src('modules/candidate-pipeline/candidate-pipeline.xlsx.js'));

const HEADERS = EXPORT_COLUMNS.map((c) => c.header);

async function readBack(buffer, sheetIndex = 0) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[sheetIndex];
  const header = ws.getRow(1).values.slice(1);
  const rows = [];
  for (let n = 2; n <= ws.rowCount; n++) {
    const record = {};
    header.forEach((h, i) => { record[h] = ws.getRow(n).getCell(i + 1).value ?? null; });
    rows.push(record);
  }
  return { ws, header, rows };
}

const candidate = (overrides = {}) => ({
  id: 1,
  candidate_name: 'Budi Santoso',
  candidate_email: 'budi@example.com',
  candidate_phone: '081234567890',
  last_position: 'Accountant',
  education: 'S1 Akuntansi',
  address: 'Jakarta Selatan',
  date: new Date('2026-11-30T17:30:00Z'), // 1 Dec 00:30 WIB
  match_score: 82,
  exp_years: '5.5', // NUMERIC comes back from pg as a string
  salary_parsed: '12000000',
  salary_raw: 'Rp 12.000.000',
  current_step: 'take',
  ...overrides,
});

describe('candidatePipelineService.exportXlsx', () => {
  beforeEach(() => {
    state.job = { id: 3, company_id: 1, job_title: 'Senior Accountant (Jakarta)' };
    state.rows = [candidate()];
    state.total = 1;
    state.stages = [];
    state.screening = [];
    state.listCalls.length = 0;
    state.screeningCalls.length = 0;
  });

  test('writes one typed row per candidate under the fixed headers', async () => {
    const { buffer, filename } = await service.exportXlsx(3, {}, 1);
    const { ws, header, rows } = await readBack(buffer);

    assert.deepEqual(header, HEADERS);
    assert.equal(rows.length, 1);
    const [r] = rows;
    assert.equal(r['Name'], 'Budi Santoso');
    assert.equal(r['Email'], 'budi@example.com');
    assert.equal(r['Phone'], '081234567890'); // text, so the leading 0 survives
    assert.equal(r['AI Match Score'], 82);
    assert.equal(r['Experience (years)'], 5.5);
    assert.equal(r['Expected Salary (IDR)'], 12000000);
    assert.equal(r['Expected Salary (as answered)'], 'Rp 12.000.000');
    assert.equal(r['Assessment Step'], 'In progress');

    // Calendar day in Jakarta, not UTC, and stored as a real Excel date.
    assert.ok(r['Applied Date'] instanceof Date);
    assert.equal(r['Applied Date'].toISOString().slice(0, 10), '2026-12-01');

    assert.equal(ws.views[0].state, 'frozen');
    assert.equal(ws.views[0].ySplit, 1);
    assert.match(filename, /^candidates_Senior_Accountant_Jakarta_\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  test('passes the list filters through and asks for every page', async () => {
    const query = {
      search: 'budi', duration_q: '2 years', min_score: '60',
      min_salary: '5000000', max_salary: '15000000', page: '3', pageSize: '6',
    };
    await service.exportXlsx(3, query, 1);

    const { job_id, company_id, opts } = state.listCalls[0];
    assert.equal(job_id, 3);
    assert.equal(company_id, 1);
    assert.equal(opts.search, 'budi');
    assert.equal(opts.duration_q, '2 years');
    assert.equal(opts.min_score, '60');
    assert.equal(opts.min_salary, '5000000');
    assert.equal(opts.max_salary, '15000000');
    assert.equal(opts.includeDerived, true);
    assert.equal(opts.page, undefined);
    assert.equal(opts.pageSize, undefined);
  });

  test('leaves cells empty for missing values instead of writing 0 or "null"', async () => {
    state.rows = [candidate({
      candidate_email: null, candidate_phone: null, education: '  ', date: null,
      match_score: null, exp_years: null, salary_parsed: null, salary_raw: null, current_step: 'unknown',
    })];

    const { rows: [r] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer);

    for (const h of ['Email', 'Phone', 'Education', 'Applied Date', 'AI Match Score', 'Experience (years)',
      'Expected Salary (IDR)', 'Expected Salary (as answered)', 'Assessment Step']) {
      assert.equal(r[h], null, `${h} should be empty`);
    }
  });

  test('maps every assessment step to a readable label', async () => {
    state.rows = ['setup', 'take', 'decide'].map((current_step, i) => candidate({ id: i + 1, current_step }));
    state.total = 3;

    const { rows } = await readBack((await service.exportXlsx(3, {}, 1)).buffer);

    assert.deepEqual(rows.map((r) => r['Assessment Step']), ['Not sent', 'In progress', 'Ready to decide']);
  });

  test('keeps formula-looking text as plain text', async () => {
    state.rows = [candidate({ candidate_name: '=HYPERLINK("http://evil.test","x")' })];

    const { rows: [r] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer);

    assert.equal(r['Name'], '=HYPERLINK("http://evil.test","x")');
  });

  test('exports a header-only sheet when no candidates match', async () => {
    state.rows = [];
    state.total = 0;

    const { header, rows } = await readBack((await service.exportXlsx(3, {}, 1)).buffer);

    assert.deepEqual(header, HEADERS);
    assert.equal(rows.length, 0);
  });

  test('refuses more than the row cap', async () => {
    state.total = EXPORT_MAX_ROWS + 1;

    await assert.rejects(() => service.exportXlsx(3, {}, 1), (err) => err.status === 400);
  });

  test('a job from another company, or no company, is not found and nothing is read', async () => {
    await assert.rejects(() => service.exportXlsx(3, {}, 2), (err) => err.status === 404);
    await assert.rejects(() => service.exportXlsx(3, {}, undefined), (err) => err.status === 404);
    assert.equal(state.listCalls.length, 0);
  });

  test('an unknown job is not found', async () => {
    state.job = undefined;

    await assert.rejects(() => service.exportXlsx(99, {}, 1), (err) => err.status === 404);
  });
});

describe('candidatePipelineService.exportXlsx: screening sheet', () => {
  const STAGES = [
    { id: 7, stage_order: 2, name: 'Assessment', category: 'Assessment' },
    { id: 6, stage_order: 1, name: 'AI CV Screening', category: 'Screening & Matching' },
  ];

  const scored = (overrides = {}) => ({
    candidate_id: 1,
    overall_score: 82, skills_score: '70', skills_reason: 'Has 4 of 5 required skills.',
    experience_score: 90, experience_reason: '5 years in accounting.',
    education_score: 75, education_reason: 'Relevant degree.',
    matched_skills: ['SAP', 'Excel', '', 42], missing_skills: ['IFRS'],
    custom_criteria_results: [
      { description: 'Big 4 background', score: 60, note: 'Mid-size firm only' },
      { description: 'Lives in Jakarta', score: 100, note: '' },
    ],
    summary: 'Strong fit; confirm IFRS in Q&A.',
    scored_at: new Date('2026-12-01T18:00:00Z'), // 2 Dec 01:00 WIB
    decision: 'advance', decision_reason: 'Good fit',
    qa_status: 'responded',
    qa_sent_at: new Date('2026-12-02T02:00:00Z'),
    qa_responded_at: new Date('2026-12-03T02:00:00Z'),
    qa_questions: [{ topic: 'IFRS', text: 'Describe your IFRS work.' }, { topic: 'Notice', text: 'Notice period?' }],
    qa_answers: [
      { topic: 'IFRS', question: 'Describe your IFRS work.', answer: 'Led IFRS 16 adoption.' },
      { topic: 'Notice', question: 'Notice period?', answer: '' },
    ],
    ...overrides,
  });

  beforeEach(() => {
    state.job = { id: 3, company_id: 1, job_title: 'Senior Accountant' };
    state.stages = STAGES;
    state.listCalls.length = 0;
    state.screeningCalls.length = 0;
  });

  test('is named after the job screening stage and comes second', async () => {
    state.rows = [candidate()];
    state.total = 1;
    state.screening = [scored()];

    const { buffer } = await service.exportXlsx(3, {}, 1);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    assert.deepEqual(wb.worksheets.map((w) => w.name), ['Candidates', 'Stage 1 - AI CV Screening']);
  });

  test('writes match, decision and Q&A per candidate in the same order as the first sheet', async () => {
    state.rows = [candidate({ id: 2, candidate_name: 'Sari' }), candidate({ id: 1, candidate_name: 'Budi Santoso' })];
    state.total = 2;
    state.screening = [scored(), scored({
      candidate_id: 2, overall_score: 40, decision: 'reject', qa_status: 'sent', qa_responded_at: null,
      qa_questions: [{ topic: 'Skills', text: 'Which ERP?' }], qa_answers: null,
    })];

    const { header, rows } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, 1);

    assert.deepEqual(state.screeningCalls, [[2, 1]]);
    assert.deepEqual(rows.map((r) => r['Name']), ['Sari', 'Budi Santoso']);
    // Pairs go up to the candidate with the most questions.
    assert.deepEqual(header.slice(-4), ['Question 1', 'Answer 1', 'Question 2', 'Answer 2']);

    const [sari, budi] = rows;
    assert.equal(sari['AI Match Score'], 40);
    assert.equal(sari['Decision'], 'Reject');
    assert.equal(sari['QnA Status'], 'Sent');
    assert.equal(sari['Question 1'], '[Skills] Which ERP?'); // asked, not answered yet
    assert.equal(sari['Answer 1'], null);
    assert.equal(sari['Question 2'], null);

    assert.equal(budi['Email'], 'budi@example.com');
    assert.equal(budi['AI Match Score'], 82);
    assert.equal(budi['Skills Score'], 70);
    assert.equal(budi['Experience Reason'], '5 years in accounting.');
    assert.equal(budi['Matched Skills'], 'SAP, Excel');
    assert.equal(budi['Missing Skills'], 'IFRS');
    assert.equal(budi['Custom Criteria'], 'Big 4 background: 60 - Mid-size firm only\nLives in Jakarta: 100');
    assert.equal(budi['Match Summary'], 'Strong fit; confirm IFRS in Q&A.');
    assert.equal(budi['Scored Date'].toISOString().slice(0, 10), '2026-12-02');
    assert.equal(budi['Decision'], 'Advance');
    assert.equal(budi['Decision Reason'], 'Good fit');
    assert.equal(budi['QnA Status'], 'Responded');
    assert.equal(budi['QnA Responded Date'].toISOString().slice(0, 10), '2026-12-03');
    assert.equal(budi['Question 1'], '[IFRS] Describe your IFRS work.');
    assert.equal(budi['Answer 1'], 'Led IFRS 16 adoption.');
    assert.equal(budi['Question 2'], '[Notice] Notice period?');
    assert.equal(budi['Answer 2'], null);
  });

  test('a candidate with no score, decision or Q&A gets empty cells and "Not sent"', async () => {
    state.rows = [candidate()];
    state.total = 1;
    state.screening = [];

    const { header, rows: [r] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, 1);

    assert.ok(!header.includes('Question 1'));
    assert.equal(r['Name'], 'Budi Santoso');
    for (const h of ['AI Match Score', 'Skills Score', 'Matched Skills', 'Custom Criteria', 'Match Summary',
      'Scored Date', 'Decision', 'QnA Responded Date']) {
      assert.equal(r[h], null, `${h} should be empty`);
    }
    assert.equal(r['QnA Status'], 'Not sent');
  });

  test('is still written, header-only, when no candidates match', async () => {
    state.rows = [];
    state.total = 0;

    const { header, rows } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, 1);

    assert.equal(header[0], 'Name');
    assert.equal(rows.length, 0);
  });
});

describe('screening sheet naming', () => {
  test('picks the Screening & Matching stage, else the first stage', () => {
    const screening = { stage_order: 2, name: 'CV Review', category: 'Screening & Matching' };
    const first = { stage_order: 1, name: 'Intake', category: 'Other' };
    assert.equal(pickScreeningStage([screening, first]), screening);
    assert.equal(pickScreeningStage([{ stage_order: 3, name: 'X', category: 'Interview' }, first]), first);
    assert.equal(pickScreeningStage([]), null);
    assert.equal(pickScreeningStage(undefined), null);
  });

  test('drops characters Excel rejects and keeps to 31 characters', () => {
    assert.equal(screeningSheetName({ stage_order: 1, name: 'AI CV Screening' }), 'Stage 1 - AI CV Screening');
    assert.equal(screeningSheetName({ stage_order: 1, name: 'Screen: CV/Q&A [v2]?' }), 'Stage 1 - Screen CV Q&A v2');
    assert.equal(screeningSheetName({ stage_order: 1, name: 'A very long screening stage name indeed' }).length, 31);
    assert.equal(screeningSheetName(null), 'Stage 1 - Screening');
  });
});

describe('export helpers', () => {
  test('filename is ASCII-only and falls back when the title is empty', () => {
    const now = new Date('2026-12-08T03:00:00Z');
    assert.equal(exportFilename('Staf Gudang / Logistik — Cikarang', now), 'candidates_Staf_Gudang_Logistik_Cikarang_2026-12-08.xlsx');
    assert.equal(exportFilename('', now), 'candidates_job_2026-12-08.xlsx');
    assert.equal(exportFilename(null, now), 'candidates_job_2026-12-08.xlsx');
  });

  test('calendar day uses Jakarta time and ignores bad input', () => {
    assert.equal(calendarDay(new Date('2026-12-07T16:59:00Z')), '2026-12-07'); // 23:59 WIB
    assert.equal(calendarDay(new Date('2026-12-07T17:00:00Z')), '2026-12-08'); // 00:00 WIB
    assert.equal(calendarDay('not a date'), null);
    assert.equal(calendarDay(null), null);
  });
});
