import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../src/config/env.js';
import express from 'express';
import jwt from 'jsonwebtoken';
import getDb from '../src/config/postgres.js';
import router from '../src/modules/candidate-pipeline/candidate-pipeline.route.js';

// Two companies with one job, applicant and candidate each. Requests go
// through the real router, so a route missing its company check fails here.
const db = () => getDb();
const own = {};
const other = {};
let server;
let baseUrl;
let tokens;

async function createCompany(target, label) {
  const insert = async (sql, params) => (await db().query(sql, params)).rows[0].id;
  target.company = await insert(
    `INSERT INTO core_company (name) VALUES ($1) RETURNING id`, [`TEST FIXTURE scope ${label}`]);
  target.job = await insert(
    `INSERT INTO core_job (job_title, company_id, status, created_at)
     VALUES ($1, $2, 'Active', NOW() - INTERVAL '30 days') RETURNING id`,
    [`TEST FIXTURE job ${label}`, target.company]);
  target.emptyJob = await insert(
    `INSERT INTO core_job (job_title, company_id, status, created_at)
     VALUES ($1, $2, 'Active', NOW() - INTERVAL '30 days') RETURNING id`,
    [`TEST FIXTURE empty job ${label}`, target.company]);
  const category = (await db().query(
    `SELECT id FROM recruitment_stage_category WHERE name = 'Screening & Matching'`)).rows[0].id;
  target.stage = await insert(
    `INSERT INTO job_stage (job_id, stage_type_id, name, stage_order) VALUES ($1, $2, 'Stage A', 1) RETURNING id`,
    [target.job, category]);
  target.applicant = await insert(
    `INSERT INTO master_applicant (company_id, name, email, last_position, address)
     VALUES ($1, $2, $3, 'Tester', 'Jakarta') RETURNING id`,
    [target.company, `TEST FIXTURE applicant ${label}`, `scope-${label}@example.test`]);
  target.candidate = await insert(
    `INSERT INTO master_candidate (job_id, applicant_id, name, latest_stage) VALUES ($1, $2, $3, $4) RETURNING id`,
    [target.job, target.applicant, `TEST FIXTURE candidate ${label}`, target.stage]);
}

async function call(token, method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const isJson = res.headers.get('content-type')?.includes('json');
  return { status: res.status, body: isJson ? await res.json() : null };
}

const candidateReads = (t) => ['', '/progress', '/email/preview'].map((s) => `/${t.candidate}${s}`);
const jobReads = (t) => ['', '/counts', '/export'].map((s) => `/job/${t.job}${s}`);
const bulkBody = (t) => ({ candidate_ids: [t.candidate], expected_stage_id: t.stage, decision: {} });
const writes = (t) => [
  ['PUT', `/${t.candidate}`, { latest_stage: t.stage }],
  ['POST', `/${t.candidate}/stages`, { job_stage_id: t.stage, decision: 'advance' }],
  ['POST', `/${t.candidate}/email`],
  ['POST', `/job/${t.job}/advance-bulk`, bulkBody(t)],
  ['POST', `/job/${t.job}/reject-bulk`, bulkBody(t)],
  ['POST', '/', { applicant_id: t.applicant, job_id: t.emptyJob }],
  ['DELETE', `/${t.candidate}`],
];

const snapshot = async (t) => (await db().query(
  `SELECT c.id, c.latest_stage, c.updated_at,
          (SELECT COUNT(*)::int FROM candidate_stages s WHERE s.candidate_id = c.id) AS stage_rows
     FROM master_candidate c JOIN core_job j ON j.id = c.job_id
    WHERE j.company_id = $1 ORDER BY c.id`, [t.company])).rows;

before(async () => {
  await createCompany(own, 'own');
  await createCompany(other, 'other');

  const sign = (payload) => jwt.sign({ user_id: 0, role: [], ...payload }, process.env.JWT_SECRET, { expiresIn: '5m' });
  tokens = {
    recruiter: sign({ company_id: own.company, isSuperAdmin: false }),
    superAdmin: sign({ company_id: null, isSuperAdmin: true }),
    noCompany: sign({ company_id: null, isSuperAdmin: false }),
  };

  const app = express();
  app.use(express.json());
  app.use(router);
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.closeAllConnections();
  server?.close();
  await db().query(`DELETE FROM core_company WHERE id = ANY($1::int[])`, [[own.company, other.company].filter(Boolean)]);
  await db().end();
});

test('a recruiter reads their own candidates and jobs', async () => {
  for (const path of [...candidateReads(own), ...jobReads(own)]) {
    assert.equal((await call(tokens.recruiter, 'GET', path)).status, 200, path);
  }
});

test("another company's candidates and jobs are not found", async () => {
  for (const path of [...candidateReads(other), `/${other.candidate}/stages`, ...jobReads(other)]) {
    assert.equal((await call(tokens.recruiter, 'GET', path)).status, 404, path);
  }
});

test("another company's candidates cannot be changed", async () => {
  const before = await snapshot(other);
  for (const [method, path, body] of writes(other)) {
    assert.equal((await call(tokens.recruiter, method, path, body)).status, 404, `${method} ${path}`);
  }
  assert.deepEqual(await snapshot(other), before);
});

test('an applicant and a job from different companies cannot be linked', async () => {
  const foreignApplicant = await call(tokens.recruiter, 'POST', '/', { applicant_id: other.applicant, job_id: own.job });
  const foreignJob = await call(tokens.recruiter, 'POST', '/', { applicant_id: own.applicant, job_id: other.job });

  assert.deepEqual([foreignApplicant.status, foreignJob.status], [404, 404]);
});

test('lists contain only the company of the recruiter', async () => {
  const list = await call(tokens.recruiter, 'GET', '/');
  const summary = await call(tokens.recruiter, 'GET', '/summary');
  const filtered = await call(tokens.recruiter, 'GET', `/summary?category=${encodeURIComponent('Screening & Matching')}`);
  const idle = await call(tokens.recruiter, 'GET', '/no-applicants');
  const foreignApplicant = await call(tokens.recruiter, 'GET', `/applicant/${other.applicant}`);
  const ownApplicant = await call(tokens.recruiter, 'GET', `/applicant/${own.applicant}`);

  assert.deepEqual(list.body.pipelines.map((c) => c.id), [own.candidate]);
  assert.deepEqual(summary.body.summary.map((j) => j.job_id), [own.job, own.emptyJob]);
  assert.deepEqual(filtered.body.summary.map((j) => j.job_id), [own.job]);
  assert.deepEqual(idle.body.jobs.map((j) => j.job_id), [own.emptyJob]);
  assert.deepEqual(foreignApplicant.body.pipelines, []);
  assert.deepEqual(ownApplicant.body.pipelines.map((c) => c.id), [own.candidate]);
});

test('a super admin without a company reads every company', async () => {
  for (const target of [own, other]) {
    for (const path of [...candidateReads(target), ...jobReads(target)]) {
      assert.equal((await call(tokens.superAdmin, 'GET', path)).status, 200, path);
    }
    const job = await call(tokens.superAdmin, 'GET', `/job/${target.job}`);
    assert.deepEqual(job.body.pipelines.map((c) => c.id), [target.candidate]);
    const applicant = await call(tokens.superAdmin, 'GET', `/applicant/${target.applicant}`);
    assert.deepEqual(applicant.body.pipelines.map((c) => c.id), [target.candidate]);
  }

  const includesAll = (rows, key, ids) => ids.every((id) => rows.some((r) => r[key] === id));
  const list = await call(tokens.superAdmin, 'GET', '/');
  const summary = await call(tokens.superAdmin, 'GET', '/summary');
  const filtered = await call(tokens.superAdmin, 'GET', `/summary?category=${encodeURIComponent('Screening & Matching')}`);
  const idle = await call(tokens.superAdmin, 'GET', '/no-applicants');
  assert.ok(includesAll(list.body.pipelines, 'id', [own.candidate, other.candidate]));
  assert.ok(includesAll(summary.body.summary, 'job_id', [own.job, other.job]));
  assert.ok(includesAll(filtered.body.summary, 'job_id', [own.job, other.job]));
  assert.ok(includesAll(idle.body.jobs, 'job_id', [own.emptyJob, other.emptyJob]));
  assert.equal((await call(tokens.superAdmin, 'GET', '/time-to-hire')).status, 200);
});

test('a super admin without a company cannot write', async () => {
  const before = await snapshot(other);
  for (const [method, path, body] of writes(other)) {
    assert.equal((await call(tokens.superAdmin, method, path, body)).status, 403, `${method} ${path}`);
  }
  assert.deepEqual(await snapshot(other), before);
});

test('a regular user without a company is refused', async () => {
  for (const path of ['/', '/summary', `/${own.candidate}`, `/job/${own.job}`]) {
    assert.equal((await call(tokens.noCompany, 'GET', path)).status, 403, path);
  }
});

test('malformed and unknown IDs are not found', async () => {
  for (const path of ['/abc', '/0', '/99999999999', '/job/abc', '/job/99999999999']) {
    assert.equal((await call(tokens.recruiter, 'GET', path)).status, 404, path);
  }
});

test('progress shows one screening stage, with the score for this job', async () => {
  await db().query(
    `INSERT INTO candidate_job_score (applicant_id, job_id, overall_score) VALUES ($1, $2, 81), ($1, $3, 12)`,
    [own.applicant, own.job, own.emptyJob]);

  const { body } = await call(tokens.recruiter, 'GET', `/${own.candidate}/progress`);

  assert.equal(body.stages.length, 1);
  assert.equal(body.stages[0].process.match.result.score_data.overall_score, 81);
});

test('a recruiter can still change their own candidates', async () => {
  const update = await call(tokens.recruiter, 'PUT', `/${own.candidate}`, { latest_stage: own.stage });
  const advance = await call(tokens.recruiter, 'POST', `/${own.candidate}/stages`, { job_stage_id: own.stage, decision: 'advance' });
  const remove = await call(tokens.recruiter, 'DELETE', `/${own.candidate}`);

  assert.deepEqual([update.status, advance.status, remove.status], [200, 201, 200]);
});
