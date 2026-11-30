// Integration test for the internal battery flow — startAttempt/submit on
// assessment-battery-result.service.js, now that core_applicant_assessment
// is repointed through candidate_assessment instead of master_candidate
// directly (migration 030). Real Postgres, node:test.
//
// Uses a SCRATCH master_assessment row rather than a real seeded battery
// (A/B/C/D/Insights/TKI), for two reasons:
//   1. It has no assessment_subtest rows, so submit()'s authoritative-
//      recompute path (composeAuthoritativeResults) returns null early and
//      the precomputed results/summary below are used directly — keeps
//      this test isolated from the real scoring pipeline, which is out of
//      scope here.
//   2. Its id falls outside BATTERY_BY_ASSESSMENT_ID's hardcoded {1-6}
//      map, so completing it does NOT fire the real (fire-and-forget)
//      generateBatteryReport() call to OpenAI that completing a real
//      battery would.
//
// Run with: node --test test/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/config/env.js';
import getDb from '../../src/config/postgres.js';
import assessmentBatteryResultService from '../../src/modules/assessment/assessment-battery-result/assessment-battery-result.service.js';
import assessmentModel from '../../src/modules/assessment/assessment.model.js';

let jobId;
let candidateId;
let assessmentId;

before(async () => {
  const db = getDb();

  const job = await db.query(
    `INSERT INTO core_job (job_title) VALUES ($1) RETURNING id`,
    ['TEST FIXTURE — core_applicant_assessment internal flow']
  );
  jobId = job.rows[0].id;

  const candidate = await db.query(
    `INSERT INTO master_candidate (job_id, name) VALUES ($1, $2) RETURNING id`,
    [jobId, 'TEST FIXTURE candidate']
  );
  candidateId = candidate.rows[0].id;

  const assessment = await db.query(
    `INSERT INTO master_assessment (assessment_code, name, options, is_active)
     VALUES ($1, $2, $3::jsonb, true) RETURNING id`,
    ['test_fixture_battery', 'TEST FIXTURE battery', JSON.stringify({ subtests: ['test_subtest'] })]
  );
  assessmentId = assessment.rows[0].id;
});

after(async () => {
  const db = getDb();
  await db.query(`DELETE FROM core_job WHERE id = $1`, [jobId]); // cascades job_stage/master_candidate/candidate_assessment/core_applicant_assessment
  await db.query(`DELETE FROM master_assessment WHERE id = $1`, [assessmentId]);
  await db.end();
});

test('startAttempt creates the result row and its candidate_assessment parent', async () => {
  const result = await assessmentBatteryResultService.startAttempt({
    candidate_id: candidateId,
    assessment_id: assessmentId,
  });

  assert.equal(result.status, 'in_progress');
  assert.deepEqual(result.results, { by_subtest: {} });
  assert.ok(result.candidate_assessment_id);

  const parent = await assessmentModel.getCandidateAssessmentByCandidateJob(candidateId, jobId);
  assert.ok(parent);
  assert.equal(parent.id, result.candidate_assessment_id);
  assert.equal(parent.assessment_id, assessmentId);
  assert.equal(parent.status, 'pending'); // startAttempt doesn't touch the parent's own status
});

test('startAttempt is idempotent — returns the existing in-progress row, not a new one', async () => {
  const first = await assessmentBatteryResultService.getActiveProgress(candidateId, assessmentId);
  const second = await assessmentBatteryResultService.startAttempt({
    candidate_id: candidateId,
    assessment_id: assessmentId,
  });

  assert.equal(second.id, first.id);

  const count = await getDb().query(
    `SELECT COUNT(*) FROM core_applicant_assessment WHERE candidate_assessment_id = $1`,
    [second.candidate_assessment_id]
  );
  assert.equal(Number(count.rows[0].count), 1);
});

test('submit with precomputed results completes the attempt', async () => {
  const submitted = await assessmentBatteryResultService.submit({
    candidate_id: candidateId,
    assessment_id: assessmentId,
    results: { by_subtest: { test_subtest: { profileId: 'TEST_PROFILE' } }, answers: {} },
    summary: { profile_id: 'TEST_PROFILE' },
  });

  assert.equal(submitted.status, 'completed');
  assert.ok(submitted.completed_at);
  assert.equal(submitted.results.by_subtest.test_subtest.profileId, 'TEST_PROFILE');
});

test('the result stays linked to the same candidate_assessment parent after submit — no duplicate row', async () => {
  const parent = await assessmentModel.getCandidateAssessmentByCandidateJob(candidateId, jobId);
  const count = await getDb().query(
    `SELECT COUNT(*) FROM core_applicant_assessment WHERE candidate_assessment_id = $1`,
    [parent.id]
  );
  assert.equal(Number(count.rows[0].count), 1);
});
