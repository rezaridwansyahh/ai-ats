import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { src } from './helpers/ai-mocks.js';

// setDecision only talks to the screening model and the pipeline service;
// everything else screening.service imports is stubbed so nothing reaches
// Postgres, OpenAI or SMTP.
const state = { screening: null, addStageCalls: [], rejectCalls: [], decisionWrites: [] };

const screeningModel = {
  async getScreeningById() { return state.screening; },
  async setScreeningDecision(args) {
    state.decisionWrites.push(args);
    return { id: args.screening_id, decision: args.decision };
  },
};

const CandidatePipelineService = {
  async addStage(candidate_id, job_stage_id, decision) {
    state.addStageCalls.push({ candidate_id, job_stage_id, decision });
    return { stage: { job_stage_id: job_stage_id + 1 } };
  },
  async rejectStage(candidate_id, opts) {
    state.rejectCalls.push({ candidate_id, ...opts });
    return { id: 1, decision: { status: 'failed' } };
  },
};

mock.module(src('modules/screening/screening.model.js'), { defaultExport: screeningModel });
mock.module(src('modules/candidate-pipeline/candidate-pipeline.service.js'), { defaultExport: CandidatePipelineService });
mock.module(src('modules/job/job.model.js'), { defaultExport: {} });
mock.module(src('config/postgres.js'), { defaultExport: () => { throw new Error('no db in unit tests'); } });
mock.module(src('modules/automation-setting/automation.model.js'), { defaultExport: {} });
mock.module(src('shared/services/ai.service.js'), { defaultExport: {} });
mock.module(src('shared/services/candidate-mailer.js'), { namedExports: { sendTemplatedEmail: async () => {} } });
mock.module(src('modules/email-template/email-template.service.js'), {
  defaultExport: {},
  namedExports: { STAGE_SCREENING: 2 },
});
mock.module(src('modules/screening/screening-applicationForm.js'), { namedExports: { getApplicationFormTemplate: () => ({}) } });
mock.module(src('modules/application-form/form.services.js'), { defaultExport: {} });

const { default: screeningService } = await import(src('modules/screening/screening.service.js'));

const screeningRow = (overrides = {}) => ({
  screening_id: 10,
  candidate_id: 7,
  company_id: 1,
  latest_stage: 100,
  decision: null,
  ...overrides,
});

describe('screeningService.setDecision', () => {
  beforeEach(() => {
    state.screening = screeningRow();
    state.addStageCalls.length = 0;
    state.rejectCalls.length = 0;
    state.decisionWrites.length = 0;
  });

  test('advance moves the candidate to the next stage and records the decision', async () => {
    const result = await screeningService.setDecision({ screening_id: 10, decision: 'advance', company_id: 1 });

    assert.deepEqual(state.addStageCalls, [{ candidate_id: 7, job_stage_id: 100, decision: 'advance' }]);
    assert.equal(state.decisionWrites[0].decision, 'advance');
    assert.ok(result.updateStage);
  });

  test('reject flags the screening stage as failed without moving the candidate', async () => {
    await screeningService.setDecision({
      screening_id: 10, decision: 'reject', decision_reason: 'missing core skills', company_id: 1,
    });

    assert.equal(state.addStageCalls.length, 0);
    assert.deepEqual(state.rejectCalls, [{
      candidate_id: 7, category: 'Screening & Matching', source: 'screening', reason: 'missing core skills',
    }]);
    assert.equal(state.decisionWrites[0].decision, 'reject');
    assert.equal(state.decisionWrites[0].decision_reason, 'missing core skills');
  });

  test('hold records the decision without touching the pipeline', async () => {
    const result = await screeningService.setDecision({ screening_id: 10, decision: 'hold', company_id: 1 });

    assert.equal(state.addStageCalls.length, 0);
    assert.equal(state.rejectCalls.length, 0);
    assert.equal(state.decisionWrites[0].decision, 'hold');
    assert.equal(result.updateStage, null);
  });

  test('a held candidate can still be advanced', async () => {
    state.screening = screeningRow({ decision: 'hold' });

    await screeningService.setDecision({ screening_id: 10, decision: 'advance', company_id: 1 });

    assert.equal(state.addStageCalls.length, 1);
  });

  for (const final of ['advance', 'reject']) {
    test(`a recorded "${final}" cannot be changed and nothing is written`, async () => {
      state.screening = screeningRow({ decision: final });

      await assert.rejects(
        () => screeningService.setDecision({ screening_id: 10, decision: 'advance', company_id: 1 }),
        (err) => err.status === 409,
      );
      assert.equal(state.addStageCalls.length, 0);
      assert.equal(state.rejectCalls.length, 0);
      assert.equal(state.decisionWrites.length, 0);
    });
  }

  test('rejects an unknown decision before reading anything', async () => {
    await assert.rejects(
      () => screeningService.setDecision({ screening_id: 10, decision: 'maybe' }),
      (err) => err.status === 400,
    );
    assert.equal(state.decisionWrites.length, 0);
  });

  test('blocks a decision on another company\'s screening', async () => {
    await assert.rejects(
      () => screeningService.setDecision({ screening_id: 10, decision: 'reject', company_id: 2 }),
      (err) => err.status === 403,
    );
    assert.equal(state.decisionWrites.length, 0);
  });
});
