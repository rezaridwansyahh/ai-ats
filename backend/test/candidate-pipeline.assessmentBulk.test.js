import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../src/config/env.js';
import getDb from '../src/config/postgres.js';
import candidatePipelineService from '../src/modules/candidate-pipeline/candidate-pipeline.service.js';

// Stage A ("Screening & Matching") has no side effect, so the candidate can
// start there cleanly; Stage B ("Assessment") is where advanceBulk/rejectBulk's
// new side effects fire.
let jobId;
let companyId;
let stageA;
let stageB;
let candidateId;

const db = () => getDb();
const latestStage = async () =>
  (await db().query(`SELECT latest_stage FROM master_candidate WHERE id = $1`, [candidateId])).rows[0].latest_stage;
const stageRows = async () =>
  (await db().query(`SELECT * FROM candidate_stages WHERE candidate_id = $1 ORDER BY id`, [candidateId])).rows;
const assessmentRow = async () =>
  (await db().query(`SELECT * FROM candidate_assessment WHERE candidate_id = $1 AND job_id = $2`, [candidateId, jobId])).rows[0];

before(async () => {
  const company = await db().query(`SELECT id FROM core_company LIMIT 1`);
  companyId = company.rows[0].id;

  const job = await db().query(
    `INSERT INTO core_job (job_title, company_id) VALUES ($1, $2) RETURNING id`,
    ['TEST FIXTURE — assessment bulk integration test', companyId]
  );
  jobId = job.rows[0].id;

  const categories = await db().query(
    `SELECT id, name FROM recruitment_stage_category WHERE name IN ('Screening & Matching', 'Assessment')`
  );
  const categoryId = (name) => categories.rows.find((c) => c.name === name).id;

  const stages = await db().query(
    `INSERT INTO job_stage (job_id, stage_type_id, name, stage_order)
     VALUES ($1, $2, 'Stage A', 1), ($1, $3, 'Stage B', 2)
     RETURNING id, stage_order`,
    [jobId, categoryId('Screening & Matching'), categoryId('Assessment')]
  );
  stageA = stages.rows.find((s) => s.stage_order === 1);
  stageB = stages.rows.find((s) => s.stage_order === 2);

  const candidate = await db().query(
    `INSERT INTO master_candidate (job_id, name, latest_stage) VALUES ($1, $2, $3) RETURNING id`,
    [jobId, 'TEST FIXTURE candidate', stageA.id]
  );
  candidateId = candidate.rows[0].id;
});

after(async () => {
  // Cascades through job_stage -> master_candidate -> candidate_stages / candidate_assessment.
  await db().query(`DELETE FROM core_job WHERE id = $1`, [jobId]);
  await db().end();
});

test('advanceBulk into the Assessment stage creates a pending candidate_assessment row', async () => {
  const result = await candidatePipelineService.advanceBulk(jobId, [candidateId], stageA.id, 'advance');

  assert.deepEqual(result.advanced, [candidateId]);
  assert.deepEqual(result.skipped, []);
  assert.equal(result.nextStage.id, stageB.id);
  assert.equal(await latestStage(), stageB.id);

  const row = await assessmentRow();
  assert.ok(row, 'expected a candidate_assessment row to be created');
  assert.equal(row.company_id, companyId);
  assert.equal(row.status, 'pending');
  assert.equal(row.decision, null);
  assert.equal(row.assessment_id, null);
});

test('advanceBulk into the Assessment stage again is idempotent — still one row', async () => {
  // Re-running against the same candidate/job/stage shouldn't create a
  // second candidate_assessment row (UNIQUE candidate_id, job_id + ON CONFLICT).
  await db().query(
    `UPDATE master_candidate SET latest_stage = $1 WHERE id = $2`,
    [stageA.id, candidateId]
  );
  await candidatePipelineService.advanceBulk(jobId, [candidateId], stageA.id, 'advance');

  const rows = await db().query(
    `SELECT id FROM candidate_assessment WHERE candidate_id = $1 AND job_id = $2`,
    [candidateId, jobId]
  );
  assert.equal(rows.rows.length, 1);
});

test('rejectBulk at the Assessment stage flags the pipeline stage and flips candidate_assessment to reject', async () => {
  const result = await candidatePipelineService.rejectBulk(jobId, [candidateId], stageB.id, {
    decision_reason: 'did not meet the score threshold',
  });

  assert.deepEqual(result.rejected, [candidateId]);
  assert.deepEqual(result.skipped, []);
  assert.equal(await latestStage(), stageB.id); // never moved

  const rows = await stageRows();
  assert.equal(rows[rows.length - 1].decision.status, 'failed');
  assert.equal(rows[rows.length - 1].decision.rejection.decision_reason, 'did not meet the score threshold');

  const row = await assessmentRow();
  assert.equal(row.decision, 'reject');
  assert.equal(row.decision_reason, 'did not meet the score threshold');
  assert.equal(row.status, 'decided');
  assert.ok(row.decided_at);
});

test('rejectBulk skips a candidate already rejected at the Assessment stage, with zero further writes', async () => {
  const before = await assessmentRow();

  const result = await candidatePipelineService.rejectBulk(jobId, [candidateId], stageB.id, {
    decision_reason: 'a different reason that should never be written',
  });

  assert.deepEqual(result.rejected, []);
  assert.deepEqual(result.skipped, [{ candidate_id: candidateId, reason: 'rejected at current stage' }]);

  const after = await assessmentRow();
  assert.deepEqual(after, before); // side effect never fired
});
