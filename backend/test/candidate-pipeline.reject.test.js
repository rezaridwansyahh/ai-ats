import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../src/config/env.js';
import getDb from '../src/config/postgres.js';
import candidatePipelineService from '../src/modules/candidate-pipeline/candidate-pipeline.service.js';

// Stage A is "Screening & Matching", stage B is "Other" — a category with no
// addStage side-effect, so advancing doesn't need interview/offer fixtures.
let jobId;
let stageA;
let stageB;
let candidateId;

const db = () => getDb();
const latestStage = async () =>
  (await db().query(`SELECT latest_stage FROM master_candidate WHERE id = $1`, [candidateId])).rows[0].latest_stage;
const stageRows = async () =>
  (await db().query(`SELECT * FROM candidate_stages WHERE candidate_id = $1 ORDER BY id`, [candidateId])).rows;
const progressStatus = async () => {
  const { stages } = await candidatePipelineService.getProgress(candidateId);
  return Object.fromEntries(stages.map((s) => [s.stage_id, s.stage_status]));
};

before(async () => {
  const job = await db().query(
    `INSERT INTO core_job (job_title) VALUES ($1) RETURNING id`,
    ['TEST FIXTURE — reject stage integration test']
  );
  jobId = job.rows[0].id;

  const categories = await db().query(
    `SELECT id, name FROM recruitment_stage_category WHERE name IN ('Screening & Matching', 'Other')`
  );
  const categoryId = (name) => categories.rows.find((c) => c.name === name).id;

  const stages = await db().query(
    `INSERT INTO job_stage (job_id, stage_type_id, name, stage_order)
     VALUES ($1, $2, 'Stage A', 1), ($1, $3, 'Stage B', 2)
     RETURNING id, stage_order`,
    [jobId, categoryId('Screening & Matching'), categoryId('Other')]
  );
  stageA = stages.rows.find((s) => s.stage_order === 1);
  stageB = stages.rows.find((s) => s.stage_order === 2);

  // Placed straight into stage A, like a new applicant: no candidate_stages row yet.
  const candidate = await db().query(
    `INSERT INTO master_candidate (job_id, name, latest_stage) VALUES ($1, $2, $3) RETURNING id`,
    [jobId, 'TEST FIXTURE candidate', stageA.id]
  );
  candidateId = candidate.rows[0].id;
});

after(async () => {
  // Cascades through job_stage -> master_candidate -> candidate_stages.
  await db().query(`DELETE FROM core_job WHERE id = $1`, [jobId]);
  await db().end();
});

test('rejecting from a category the candidate is not in writes nothing', async () => {
  const row = await candidatePipelineService.rejectStage(candidateId, { category: 'Interview', source: 'interview' });

  assert.equal(row, null);
  assert.deepEqual(await stageRows(), []);
});

test('reject flags the current stage as failed and keeps the candidate on it', async () => {
  const row = await candidatePipelineService.rejectStage(candidateId, {
    category: 'Screening & Matching', source: 'screening', reason: 'missing core skills',
  });

  assert.equal(row.job_stage_id, stageA.id);
  assert.equal(row.decision.status, 'failed');
  assert.equal(row.decision.rejection.source, 'screening');
  assert.equal(row.decision.rejection.reason, 'missing core skills');
  assert.equal(await latestStage(), stageA.id);
  assert.equal((await stageRows()).length, 1);
});

test('progress shows the rejected stage', async () => {
  assert.deepEqual(await progressStatus(), { [stageA.id]: 'rejected', [stageB.id]: 'locked' });
});

test('a rejected candidate cannot be advanced one by one', async () => {
  await assert.rejects(
    () => candidatePipelineService.addStage(candidateId, stageA.id, 'advance'),
    (err) => err.status === 409,
  );
  assert.equal(await latestStage(), stageA.id);
});

test('bulk advance skips a rejected candidate with zero writes', async () => {
  const result = await candidatePipelineService.advanceBulk(jobId, [candidateId], stageA.id, 'advance');

  assert.deepEqual(result.advanced, []);
  assert.deepEqual(result.skipped, [{ candidate_id: candidateId, reason: 'rejected at current stage' }]);
  assert.equal(await latestStage(), stageA.id);
  assert.equal((await stageRows()).length, 1);
});

test('clearing the rejection lets the candidate advance again', async () => {
  assert.equal(await candidatePipelineService.clearRejection(candidateId, 'Screening & Matching'), 1);
  assert.equal(await candidatePipelineService.clearRejection(candidateId, 'Screening & Matching'), 0);

  const result = await candidatePipelineService.advanceBulk(jobId, [candidateId], stageA.id, 'advance');

  assert.deepEqual(result.advanced, [candidateId]);
  assert.equal(await latestStage(), stageB.id);
  assert.deepEqual(await progressStatus(), { [stageA.id]: 'completed', [stageB.id]: 'current' });
});

test('rejecting at a reached stage updates its arrival row and keeps the arrival decision', async () => {
  const row = await candidatePipelineService.rejectStage(candidateId, { category: 'Other', source: 'manual' });

  const rows = await stageRows();
  assert.equal(rows.length, 2); // no extra row inserted
  assert.equal(row.id, rows[1].id);
  assert.equal(row.decision.decision, 'advance');
  assert.equal(row.decision.status, 'failed');
  assert.deepEqual(await progressStatus(), { [stageA.id]: 'completed', [stageB.id]: 'rejected' });
});
