import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { src } from './helpers/ai-mocks.js';

// exportXlsx reads from CandidatePipeline (list + screening rows), jobModel
// and formService; everything else the service imports is stubbed so nothing
// reaches Postgres or SMTP.
const state = {
  job: null, rows: [], total: 0, screening: [], jobForm: null,
  listCalls: [], screeningCalls: [], formCalls: [],
};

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
const formService = {
  async getCombinedForm(company_id, job_id) {
    state.formCalls.push({ company_id, job_id });
    return { company_id, job_id, schema: state.jobForm ?? { sections: [] } };
  },
};

mock.module(src('modules/candidate-pipeline/candidate-pipeline.model.js'), { defaultExport: CandidatePipeline });
mock.module(src('modules/job/job.model.js'), { defaultExport: jobModel });
mock.module(src('modules/application-form/form.services.js'), { defaultExport: formService });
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
const { EXPORT_COLUMNS, EXPORT_MAX_ROWS, SHEET_NAMES, exportFilename, calendarDay, applicationFormFields } =
  await import(src('modules/candidate-pipeline/candidate-pipeline.xlsx.js'));

const SHEET = { candidates: 0, matching: 1, qna: 2, form: 3 };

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
    state.screening = [];
    state.jobForm = null;
    state.listCalls.length = 0;
    state.screeningCalls.length = 0;
    state.formCalls.length = 0;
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

describe('candidatePipelineService.exportXlsx: AI Screening sheets', () => {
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
    application_form: null,
    application_form_schema: null,
    ...overrides,
  });

  beforeEach(() => {
    state.job = { id: 3, company_id: 1, job_title: 'Senior Accountant' };
    state.jobForm = null;
    state.listCalls.length = 0;
    state.screeningCalls.length = 0;
    state.formCalls.length = 0;
  });

  test('come after Candidates as AI Matching, QnA and Application Form', async () => {
    state.rows = [candidate()];
    state.total = 1;
    state.screening = [scored()];

    const { buffer } = await service.exportXlsx(3, {}, 1);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    assert.deepEqual(wb.worksheets.map((w) => w.name), [
      'Candidates', 'AI Matching', 'AI Screening - QnA', 'AI Screening - Application Form',
    ]);
    for (const name of Object.values(SHEET_NAMES)) assert.ok(name.length <= 31, `${name} is too long for Excel`);
    assert.deepEqual(state.formCalls, [{ company_id: 1, job_id: 3 }]);
  });

  test('AI Matching: match and decision per candidate, in the Candidates order', async () => {
    state.rows = [candidate({ id: 2, candidate_name: 'Sari' }), candidate({ id: 1, candidate_name: 'Budi Santoso' })];
    state.total = 2;
    state.screening = [scored(), scored({ candidate_id: 2, overall_score: 40, decision: 'reject' })];

    const { header, rows } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, SHEET.matching);

    assert.deepEqual(state.screeningCalls, [[2, 1]]);
    assert.deepEqual(rows.map((r) => r['Name']), ['Sari', 'Budi Santoso']);
    assert.ok(!header.includes('QnA Status'), 'QnA lives on its own sheet');

    const [sari, budi] = rows;
    assert.equal(sari['AI Match Score'], 40);
    assert.equal(sari['Decision'], 'Reject');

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
  });

  test('AI Screening - QnA: status, dates and each candidate\'s own question/answer pairs', async () => {
    state.rows = [candidate({ id: 2, candidate_name: 'Sari' }), candidate({ id: 1, candidate_name: 'Budi Santoso' })];
    state.total = 2;
    state.screening = [scored(), scored({
      candidate_id: 2, qa_status: 'sent', qa_responded_at: null,
      qa_questions: [{ topic: 'Skills', text: 'Which ERP?' }], qa_answers: null,
    })];

    const { header, rows } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, SHEET.qna);

    // Pairs go up to the candidate with the most questions.
    assert.deepEqual(header, [
      'Name', 'Email', 'QnA Status', 'QnA Sent Date', 'QnA Responded Date',
      'Question 1', 'Answer 1', 'Question 2', 'Answer 2',
    ]);

    const [sari, budi] = rows;
    assert.equal(sari['QnA Status'], 'Sent');
    assert.equal(sari['Question 1'], '[Skills] Which ERP?'); // asked, not answered yet
    assert.equal(sari['Answer 1'], null);
    assert.equal(sari['Question 2'], null);

    assert.equal(budi['QnA Status'], 'Responded');
    assert.equal(budi['QnA Responded Date'].toISOString().slice(0, 10), '2026-12-03');
    assert.equal(budi['Question 1'], '[IFRS] Describe your IFRS work.');
    assert.equal(budi['Answer 1'], 'Led IFRS 16 adoption.');
    assert.equal(budi['Question 2'], '[Notice] Notice period?');
    assert.equal(budi['Answer 2'], null);
  });

  test('a candidate with no score, decision or Q&A gets empty cells, "Not sent" and "Not submitted"', async () => {
    state.rows = [candidate()];
    state.total = 1;
    state.screening = [];

    const buffer = (await service.exportXlsx(3, {}, 1)).buffer;
    const { rows: [m] } = await readBack(buffer, SHEET.matching);
    const { header: qnaHeader, rows: [q] } = await readBack(buffer, SHEET.qna);
    const { rows: [f] } = await readBack(buffer, SHEET.form);

    assert.equal(m['Name'], 'Budi Santoso');
    for (const h of ['AI Match Score', 'Skills Score', 'Matched Skills', 'Custom Criteria', 'Match Summary',
      'Scored Date', 'Decision']) {
      assert.equal(m[h], null, `${h} should be empty`);
    }
    assert.ok(!qnaHeader.includes('Question 1'));
    assert.equal(q['QnA Status'], 'Not sent');
    assert.equal(q['QnA Responded Date'], null);
    assert.equal(f['Form Status'], 'Not submitted');
  });

  test('every AI Screening sheet is still written, header-only, when no candidates match', async () => {
    state.rows = [];
    state.total = 0;

    const buffer = (await service.exportXlsx(3, {}, 1)).buffer;
    for (const index of [SHEET.matching, SHEET.qna, SHEET.form]) {
      const { header, rows } = await readBack(buffer, index);
      assert.deepEqual(header.slice(0, 2), ['Name', 'Email']);
      assert.equal(rows.length, 0);
    }
  });
});

describe('candidatePipelineService.exportXlsx: Application Form sheet', () => {
  // Company form + the job's own question, as getCombinedForm returns it and
  // as it is frozen onto each Q&A when sent.
  const JOB_FORM = {
    sections: [
      {
        key: 'personal', label: 'Personal Information', fields: [
          { key: 'full_name', label: 'Full Name', type: 'text' },
          { key: 'date_of_birth', label: 'Date of Birth', type: 'date' },
          { key: 'national_id', label: 'KTP / National ID', type: 'text' },
        ],
      },
      {
        key: 'position', label: 'Additional Questions for This Role', fields: [
          { key: 'tools', label: 'Tools Used', type: 'multiselect', options: ['SAP', 'Excel', 'Accurate'] },
        ],
      },
    ],
  };

  const withForm = (candidate_id, application_form, schema = JOB_FORM) => ({
    candidate_id, qa_status: 'responded', application_form, application_form_schema: schema,
  });

  beforeEach(() => {
    state.job = { id: 3, company_id: 1, job_title: 'Senior Accountant' };
    state.jobForm = JOB_FORM;
    state.listCalls.length = 0;
    state.screeningCalls.length = 0;
    state.formCalls.length = 0;
  });

  test('one column per field of the job form, answers written as given', async () => {
    state.rows = [candidate({ id: 1, candidate_name: 'Budi Santoso' }), candidate({ id: 2, candidate_name: 'Sari' })];
    state.total = 2;
    state.screening = [
      withForm(1, {
        full_name: 'Budi Santoso', date_of_birth: '1994-07-31', national_id: '3174012345678901',
        tools: ['SAP', 'Excel'],
      }),
      // Sent the Q&A but has not replied: no form yet.
      { candidate_id: 2, qa_status: 'sent', application_form: null, application_form_schema: JOB_FORM },
    ];

    const { header, rows: [budi, sari] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, SHEET.form);

    assert.deepEqual(header, [
      'Name', 'Email', 'Form Status', 'Full Name', 'Date of Birth', 'KTP / National ID', 'Tools Used',
    ]);

    assert.equal(budi['Form Status'], 'Submitted');
    assert.equal(budi['Full Name'], 'Budi Santoso');
    // 16 digits: as a number Excel would round the last one to 0.
    assert.equal(budi['KTP / National ID'], '3174012345678901');
    assert.ok(budi['Date of Birth'] instanceof Date);
    assert.equal(budi['Date of Birth'].toISOString().slice(0, 10), '1994-07-31'); // no timezone shift
    assert.equal(budi['Tools Used'], 'SAP, Excel');

    assert.equal(sari['Form Status'], 'Not submitted');
    for (const h of ['Full Name', 'Date of Birth', 'KTP / National ID', 'Tools Used']) {
      assert.equal(sari[h], null, `${h} should be empty`);
    }
  });

  test('shows the job form fields even before anyone has been sent the Q&A', async () => {
    state.rows = [candidate()];
    state.total = 1;
    state.screening = [];

    const { header, rows: [r] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, SHEET.form);

    assert.deepEqual(header.slice(3), ['Full Name', 'Date of Birth', 'KTP / National ID', 'Tools Used']);
    assert.equal(r['Form Status'], 'Not submitted');
  });

  test('keeps answers to a field later removed from the job form', async () => {
    // The job form no longer asks for NPWP, but Budi was sent the older form.
    const oldForm = {
      sections: [{
        key: 'personal', label: 'Personal Information', fields: [
          { key: 'full_name', label: 'Full Name', type: 'text' },
          { key: 'npwp', label: 'NPWP', type: 'text' },
        ],
      }],
    };
    state.rows = [candidate()];
    state.total = 1;
    state.screening = [withForm(1, { full_name: 'Budi Santoso', npwp: '012345678901000' }, oldForm)];

    const { header, rows: [r] } = await readBack((await service.exportXlsx(3, {}, 1)).buffer, SHEET.form);

    // Current form first, then the field that only the old snapshot has.
    assert.deepEqual(header.slice(3), ['Full Name', 'Date of Birth', 'KTP / National ID', 'Tools Used', 'NPWP']);
    assert.equal(r['NPWP'], '012345678901000'); // leading zero kept
    assert.equal(r['KTP / National ID'], null);
  });
});

describe('applicationFormFields', () => {
  test('tells apart fields that share a label by their section', () => {
    const schema = {
      sections: [
        { key: 'experience', label: 'Work Experience', fields: [{ key: 'last_position', label: 'Position' }] },
        { key: 'position', label: 'Role Questions', fields: [{ key: 'desired_position', label: 'Position' }] },
      ],
    };

    assert.deepEqual(applicationFormFields(schema).map((f) => f.header), [
      'Position (Work Experience)', 'Position (Role Questions)',
    ]);
  });

  test('lists each field key once and ignores malformed schemas', () => {
    const a = { sections: [{ label: 'A', fields: [{ key: 'x', label: 'X' }, { label: 'no key' }, null] }] };
    const b = { sections: [{ label: 'B', fields: [{ key: 'x', label: 'X again' }, { key: 'y', label: 'Y' }] }] };

    assert.deepEqual(applicationFormFields(a, [b, null, { sections: 'nope' }]).map((f) => f.key), ['x', 'y']);
    assert.deepEqual(applicationFormFields(null), []);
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
