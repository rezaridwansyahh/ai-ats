import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../src/config/env.js';
import getDb from '../src/config/postgres.js';
import screeningService from '../src/modules/screening/screening.service.js';
import screeningModel from '../src/modules/screening/screening.model.js';

// Thin wrapper over candidate-pipeline's rejectBulk — this covers the
// screening-specific parts (resolving the Screening & Matching stage,
// cross-tenant check, the candidate_screening side effect), not the
// generic eligibility/skip logic already covered by
// candidate-pipeline.rejectBulk.test.js.
let jobId;
let companyId;
let stageA;
let candidateId;

const db = () => getDb();
const screeningRow = async () =>
  (await db().query(`SELECT * FROM candidate_screening WHERE candidate_id = $1`, [candidateId])).rows[0];
const latestStage = async () =>
  (await db().query(`SELECT latest_stage FROM master_candidate WHERE id = $1`, [candidateId])).rows[0].latest_stage;

before(async () => {
  const company = await db().query(`SELECT id FROM core_company LIMIT 1`);
  companyId = company.rows[0].id;

  const job = await db().query(
    `INSERT INTO core_job (job_title, company_id) VALUES ($1, $2) RETURNING id`,
    ['TEST FIXTURE — screening rejectBulk integration test', companyId]
  );
  jobId = job.rows[0].id;

  const category = await db().query(
    `SELECT id FROM recruitment_stage_category WHERE name = 'Screening & Matching'`
  );
  const stage = await db().query(
    `INSERT INTO job_stage (job_id, stage_type_id, name, stage_order) VALUES ($1, $2, 'Stage A', 1) RETURNING id`,
    [jobId, category.rows[0].id]
  );
  stageA = stage.rows[0];

  const candidate = await db().query(
    `INSERT INTO master_candidate (job_id, name, latest_stage) VALUES ($1, $2, $3) RETURNING id`,
    [jobId, 'TEST FIXTURE candidate', stageA.id]
  );
  candidateId = candidate.rows[0].id;

  await screeningModel.ensureScreeningForCandidate(candidateId);
});

after(async () => {
  await db().query(`DELETE FROM core_job WHERE id = $1`, [jobId]);
  await db().end();
});

test('rejects a Screening-stage candidate: pipeline flagged failed, candidate_screening flipped to reject', async () => {
  const result = await screeningService.rejectBulk(jobId, {
    candidate_ids: [candidateId],
    decision_reason: 'not a fit for the role',
    decided_by: null,
  });

  assert.deepEqual(result.rejected, [candidateId]);
  assert.deepEqual(result.skipped, []);
  assert.equal(await latestStage(), stageA.id); // never moved

  const row = await screeningRow();
  assert.equal(row.decision, 'reject');
  assert.equal(row.decision_reason, 'not a fit for the role');
  assert.ok(row.decided_at);
});

test('skips a candidate already rejected at the Screening stage, with zero further writes', async () => {
  const before = await screeningRow();

  const result = await screeningService.rejectBulk(jobId, {
    candidate_ids: [candidateId],
    decision_reason: 'a different reason that should never be written',
  });

  assert.deepEqual(result.rejected, []);
  assert.deepEqual(result.skipped, [{ candidate_id: candidateId, reason: 'rejected at current stage' }]);

  const after = await screeningRow();
  assert.deepEqual(after, before);
});

test('throws 403 on a cross-tenant company_id mismatch', async () => {
  await assert.rejects(
    () => screeningService.rejectBulk(jobId, { candidate_ids: [candidateId], company_id: companyId + 999999 }),
    (err) => {
      assert.equal(err.status, 403);
      return true;
    }
  );
});

test('throws 409 when the job has no Screening & Matching stage configured', async () => {
  const otherCategory = await db().query(
    `SELECT id FROM recruitment_stage_category WHERE name = 'Other'`
  );
  const otherJob = await db().query(
    `INSERT INTO core_job (job_title, company_id) VALUES ($1, $2) RETURNING id`,
    ['TEST FIXTURE — no screening stage', companyId]
  );
  await db().query(
    `INSERT INTO job_stage (job_id, stage_type_id, name, stage_order) VALUES ($1, $2, 'Only Stage', 1)`,
    [otherJob.rows[0].id, otherCategory.rows[0].id]
  );

  try {
    await assert.rejects(
      () => screeningService.rejectBulk(otherJob.rows[0].id, { candidate_ids: [candidateId] }),
      (err) => {
        assert.equal(err.status, 409);
        return true;
      }
    );
  } finally {
    await db().query(`DELETE FROM core_job WHERE id = $1`, [otherJob.rows[0].id]);
  }
});
