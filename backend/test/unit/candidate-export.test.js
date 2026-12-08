import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { src } from './helpers/ai-mocks.js';

// exportXlsx reads from CandidatePipeline.getByJobId and jobModel.getById;
// everything else the service imports is stubbed so nothing reaches
// Postgres or SMTP.
const state = { job: null, rows: [], total: 0, listCalls: [] };

const CandidatePipeline = {
  async getByJobId(job_id, company_id, opts) {
    state.listCalls.push({ job_id, company_id, opts });
    return { pipelines: state.rows, total: state.total };
  },
};
const jobModel = { async getById() { return state.job; } };

mock.module(src('modules/candidate-pipeline/candidate-pipeline.model.js'), { defaultExport: CandidatePipeline });
mock.module(src('modules/job/job.model.js'), { defaultExport: jobModel });
mock.module(src('config/postgres.js'), { defaultExport: () => { throw new Error('no db in unit tests'); } });
mock.module(src('shared/services/candidate-mailer.js'), { namedExports: { sendTemplatedEmail: async () => {} } });
mock.module(src('modules/email-template/email-template.service.js'), {
  defaultExport: {},
  namedExports: { STAGE_SCREENING: 2 },
});
for (const path of [
  'modules/screening/screening.service.js',
  'modules/stages/job-stage/job-stage.service.js',
  'modules/interview/interview.model.js',
  'modules/assessment/assessment.model.js',
  'modules/background-check/background-check.model.js',
  'modules/offer/offer.model.js',
  'modules/screening/screening.model.js',
]) {
  mock.module(src(path), { defaultExport: {} });
}

const { default: service } = await import(src('modules/candidate-pipeline/candidate-pipeline.service.js'));
const { EXPORT_COLUMNS, EXPORT_MAX_ROWS, exportFilename, calendarDay } =
  await import(src('modules/candidate-pipeline/candidate-pipeline.xlsx.js'));

const HEADERS = EXPORT_COLUMNS.map((c) => c.header);

async function readBack(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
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
  candidate_name: 'Budi Santoso',
  candidate_email: 'budi@example.com',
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
    state.listCalls.length = 0;
  });

  test('writes one typed row per candidate under the fixed headers', async () => {
    const { buffer, filename } = await service.exportXlsx(3, {}, 1);
    const { ws, header, rows } = await readBack(buffer);

    assert.deepEqual(header, HEADERS);
    assert.equal(rows.length, 1);
    const [r] = rows;
    assert.equal(r['Name'], 'Budi Santoso');
    assert.equal(r['Email'], 'budi@example.com');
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
      candidate_email: null, education: '  ', date: null,
      match_score: null, exp_years: null, salary_parsed: null, salary_raw: null, current_step: 'unknown',
    })];

    const { rows: [r] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer);

    for (const h of ['Email', 'Education', 'Applied Date', 'AI Match Score', 'Experience (years)',
      'Expected Salary (IDR)', 'Expected Salary (as answered)', 'Assessment Step']) {
      assert.equal(r[h], null, `${h} should be empty`);
    }
  });

  test('maps every assessment step to a readable label', async () => {
    state.rows = ['setup', 'take', 'decide'].map((current_step) => candidate({ current_step }));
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
