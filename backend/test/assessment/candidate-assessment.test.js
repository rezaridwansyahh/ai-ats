import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/config/env.js';
import getDb from '../../src/config/postgres.js';
import assessmentModel from '../../src/modules/assessment/assessment.model.js';

let jobId;
let candidateId;

before(async () => {
  const db = getDb();

  const job = await db.query(
    `INSERT INTO core_job (job_title) VALUES ($1) RETURNING id`,
    ['TEST FIXTURE — candidate assessment']
  );
  jobId = job.rows[0].id;

  const candidate = await db.query(
    `INSERT INTO master_candidate (job_id, name) VALUES ($1, $2) RETURNING id`,
    [jobId, 'TEST FIXTURE candidate']
  );
  candidateId = candidate.rows[0].id;
  
});

after(async () => {
  await getDb().query(`DELETE FROM core_job WHERE id = $1`, [jobId]);
  await getDb().end();
});

test('findOrCreateCandidateAssessment creates a pending parent row', async () => {
  const row = await assessmentModel.findOrCreateCandidateAssessment({
    candidate_id: candidateId,
    job_id: jobId,
    company_id: null,
    assessment_id: null,
  });

  assert.equal(row.candidate_id, candidateId);
  assert.equal(row.job_id, jobId);
  assert.equal(row.assessment_id, null);
  assert.equal(row.status, 'pending');
  assert.equal(row.decision, null);
});

test('setCandidateAssessmentStatus flips status without touching decision fields', async () => {
  const existing = await assessmentModel.getCandidateAssessmentByCandidateJob(candidateId, jobId);
  const updated = await assessmentModel.setCandidateAssessmentStatus(existing.id, 'sent');

  assert.equal(updated.status, 'sent');
  assert.equal(updated.decision, null);
  assert.equal(updated.decided_at, null);
});

test('recordCandidateAssessmentDecision sets decision + status + decided_at', async () => {
  const existing = await assessmentModel.getCandidateAssessmentByCandidateJob(candidateId, jobId);
  const decided = await assessmentModel.recordCandidateAssessmentDecision(existing.id, {
    decision: 'advance',
    decision_reason: 'Scored well',
    decided_by: null,
  });

  assert.equal(decided.status, 'decided');
  assert.equal(decided.decision, 'advance');
  assert.equal(decided.decision_reason, 'Scored well');
  assert.ok(decided.decided_at);
});

// findOrCreateCandidateAssessment's ON CONFLICT clause only touches
// updated_at — calling it again for the same (candidate, job) must find the
// same row and leave the decision already recorded above untouched, not
// reset it back to 'pending'/null.
test('findOrCreateCandidateAssessment is idempotent per (candidate, job) — no duplicate row, no reset', async () => {
  const existing = await assessmentModel.getCandidateAssessmentByCandidateJob(candidateId, jobId);

  const second = await assessmentModel.findOrCreateCandidateAssessment({
    candidate_id: candidateId,
    job_id: jobId,
    company_id: null,
    assessment_id: null,
  });

  assert.equal(second.id, existing.id);
  assert.equal(second.status, 'decided');
  assert.equal(second.decision, 'advance');

  const count = await getDb().query(
    `SELECT COUNT(*) FROM candidate_assessment WHERE candidate_id = $1 AND job_id = $2`,
    [candidateId, jobId]
  );
  assert.equal(Number(count.rows[0].count), 1);
});
