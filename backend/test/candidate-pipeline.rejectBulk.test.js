import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../src/config/env.js';
import getDb from '../src/config/postgres.js';
import candidatePipelineService from '../src/modules/candidate-pipeline/candidate-pipeline.service.js';
import interviewModel from '../src/modules/interview/interview.model.js';
import backgroundCheckModel from '../src/modules/background-check/background-check.model.js';
import offerModel from '../src/modules/offer/offer.model.js';

// One job, one stage per side-effect category, one candidate per stage —
// each candidate starts with its domain row already created (via the same
// bulk "ensure"/"create" methods advanceBulk uses), so rejectBulk's job is
// purely to flip them, not to create them.
let jobId;
let companyId;
let stageInterview;
let stageBg;
let stageOffer;
let candInterviewId;
let candBgId;
let candOfferId;

const db = () => getDb();
const stageRows = async (candidateId) =>
  (await db().query(`SELECT * FROM candidate_stages WHERE candidate_id = $1 ORDER BY id`, [candidateId])).rows;
const latestStage = async (candidateId) =>
  (await db().query(`SELECT latest_stage FROM master_candidate WHERE id = $1`, [candidateId])).rows[0].latest_stage;

before(async () => {
  const company = await db().query(`SELECT id FROM core_company LIMIT 1`);
  companyId = company.rows[0].id;

  const job = await db().query(
    `INSERT INTO core_job (job_title, company_id) VALUES ($1, $2) RETURNING id`,
    ['TEST FIXTURE — rejectBulk integration test', companyId]
  );
  jobId = job.rows[0].id;

  const categories = await db().query(
    `SELECT id, name FROM recruitment_stage_category WHERE name IN ('Interview', 'Background Check', 'Offering & Contract')`
  );
  const categoryId = (name) => categories.rows.find((c) => c.name === name).id;

  const stages = await db().query(
    `INSERT INTO job_stage (job_id, stage_type_id, name, stage_order)
     VALUES ($1, $2, 'Interview', 1), ($1, $3, 'Background Check', 2), ($1, $4, 'Offering & Contract', 3)
     RETURNING id, name`,
    [jobId, categoryId('Interview'), categoryId('Background Check'), categoryId('Offering & Contract')]
  );
  stageInterview = stages.rows.find((s) => s.name === 'Interview');
  stageBg = stages.rows.find((s) => s.name === 'Background Check');
  stageOffer = stages.rows.find((s) => s.name === 'Offering & Contract');

  const candidates = await db().query(
    `INSERT INTO master_candidate (job_id, name, latest_stage)
     VALUES ($1, 'TEST candidate — interview', $2),
            ($1, 'TEST candidate — bg check', $3),
            ($1, 'TEST candidate — offer', $4)
     RETURNING id, latest_stage`,
    [jobId, stageInterview.id, stageBg.id, stageOffer.id]
  );
  candInterviewId = candidates.rows.find((c) => c.latest_stage === stageInterview.id).id;
  candBgId = candidates.rows.find((c) => c.latest_stage === stageBg.id).id;
  candOfferId = candidates.rows.find((c) => c.latest_stage === stageOffer.id).id;

  // Pre-create each domain row, same bulk methods advanceBulk uses to
  // create them on the way in — rejectBulk should only flip them.
  await interviewModel.ensureInterviewsForCandidatesBulk([candInterviewId], jobId, companyId);
  await backgroundCheckModel.ensureBgChecksForCandidatesBulk([candBgId], jobId, companyId);
  await offerModel.createOffersBulk([candOfferId], jobId, companyId, 'Engineer', null);
});

after(async () => {
  // Cascades through job_stage -> master_candidate -> candidate_stages /
  // candidate_interview / candidate_bg / candidate_offer.
  await db().query(`DELETE FROM core_job WHERE id = $1`, [jobId]);
  await db().end();
});

test('rejects an Interview-stage candidate: pipeline flagged failed, candidate_interview flipped to rejected', async () => {
  const result = await candidatePipelineService.rejectBulk(jobId, [candInterviewId], stageInterview.id, {
    reject_reason: 'skill_gap_core_competency',
    reject_note: 'missed system design round',
  });

  assert.deepEqual(result.rejected, [candInterviewId]);
  assert.deepEqual(result.skipped, []);
  assert.equal(result.currentStage.id, stageInterview.id);

  assert.equal(await latestStage(candInterviewId), stageInterview.id); // never moved

  const rows = await stageRows(candInterviewId);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].decision.status, 'failed');
  assert.equal(rows[0].decision.rejection.reject_reason, 'skill_gap_core_competency');
  assert.equal(rows[0].decision.rejection.reject_note, 'missed system design round');

  const interview = await db().query(
    `SELECT decision, reject_reason, reject_note, status, decided_at FROM candidate_interview WHERE candidate_id = $1`,
    [candInterviewId]
  );
  assert.equal(interview.rows[0].decision, 'rejected');
  assert.equal(interview.rows[0].reject_reason, 'skill_gap_core_competency');
  assert.equal(interview.rows[0].reject_note, 'missed system design round');
  assert.equal(interview.rows[0].status, 'done');
  assert.ok(interview.rows[0].decided_at);
});

test('rejects a Background-Check-stage candidate: candidate_bg verdict flipped to fail', async () => {
  const result = await candidatePipelineService.rejectBulk(jobId, [candBgId], stageBg.id, {
    verdict_note: { gap: 'undisclosed prior employment' },
  });

  assert.deepEqual(result.rejected, [candBgId]);

  const bg = await db().query(
    `SELECT verdict, verdict_note, status, decided_at FROM candidate_bg WHERE candidate_id = $1`,
    [candBgId]
  );
  assert.equal(bg.rows[0].verdict, 'fail');
  assert.deepEqual(bg.rows[0].verdict_note, { gap: 'undisclosed prior employment' });
  assert.equal(bg.rows[0].status, 'done');
  assert.ok(bg.rows[0].decided_at);
});

test('rejects an Offering-stage candidate: candidate_offer flipped to rejected', async () => {
  const result = await candidatePipelineService.rejectBulk(jobId, [candOfferId], stageOffer.id, {});

  assert.deepEqual(result.rejected, [candOfferId]);

  const offer = await db().query(
    `SELECT offer_status, rejected_at FROM candidate_offer WHERE candidate_id = $1`,
    [candOfferId]
  );
  assert.equal(offer.rows[0].offer_status, 'rejected');
  assert.ok(offer.rows[0].rejected_at);
});

test('skips a candidate whose stage changed since selection, with zero writes', async () => {
  // candInterviewId is still parked at stageInterview — passing stageBg.id
  // is stale/wrong on purpose.
  const result = await candidatePipelineService.rejectBulk(jobId, [candInterviewId], stageBg.id, {});

  assert.deepEqual(result.rejected, []);
  assert.deepEqual(result.skipped, [{ candidate_id: candInterviewId, reason: 'stage changed since selection' }]);
  assert.equal((await stageRows(candInterviewId)).length, 1); // no duplicate row
});

test('skips a candidate already rejected at their current stage, with zero writes', async () => {
  const result = await candidatePipelineService.rejectBulk(jobId, [candInterviewId], stageInterview.id, {
    reject_reason: 'other',
  });

  assert.deepEqual(result.rejected, []);
  assert.deepEqual(result.skipped, [{ candidate_id: candInterviewId, reason: 'rejected at current stage' }]);
  assert.equal((await stageRows(candInterviewId)).length, 1); // still just the one row from the first test
});

test('throws 409 when expected_stage_id is not part of the job\'s stage list', async () => {
  await assert.rejects(
    () => candidatePipelineService.rejectBulk(jobId, [candBgId], 999999999, {}),
    (err) => {
      assert.equal(err.status, 409);
      return true;
    }
  );
});

test('throws 404 when a candidate does not belong to the job', async () => {
  await assert.rejects(
    () => candidatePipelineService.rejectBulk(jobId, [999999999], stageOffer.id, {}),
    (err) => {
      assert.equal(err.status, 404);
      return true;
    }
  );
});
