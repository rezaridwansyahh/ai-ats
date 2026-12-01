import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { src } from './helpers/ai-mocks.js';

const state = { record: null, calls: [] };

const ExternalAssessment = {
  async getById() { return state.record; },
  async recordDecision(id, { decision }) {
    state.calls.push(['recordDecision', decision]);
    return { ...state.record, decision, status: 'decided' };
  },
};

const candidatePipelineService = {
  rejectError: null,
  async getById() { return { latest_stage: 300 }; },
  async addStage(candidate_id, job_stage_id, decision) {
    state.calls.push(['addStage', candidate_id, job_stage_id, decision]);
  },
  async rejectStage(candidate_id, opts) {
    state.calls.push(['rejectStage', candidate_id, opts.category]);
    if (this.rejectError) throw this.rejectError;
    return { id: 1 };
  },
};

mock.module(src('modules/assessment/external/external.model.js'), { defaultExport: ExternalAssessment });
mock.module(src('modules/candidate-pipeline/candidate-pipeline.service.js'), { defaultExport: candidatePipelineService });
mock.module(src('shared/services/candidate-mailer.js'), {
  namedExports: { sendTemplatedEmail: async () => {}, sendPlainEmail: async () => {} },
});
mock.module(src('modules/email-template/email-template.service.js'), {
  defaultExport: {},
  namedExports: { STAGE_ASSESSMENT: 4 },
});

const { default: externalService } = await import(src('modules/assessment/external/external.service.js'));

describe('externalAssessmentService.recordDecision', () => {
  beforeEach(() => {
    state.record = { id: 5, candidate_id: 7, decision: null };
    state.calls.length = 0;
    candidatePipelineService.rejectError = null;
  });

  test('reject flags the Assessment stage before locking the decision, and does not advance', async () => {
    await externalService.recordDecision(5, { decision: 'reject' });

    assert.deepEqual(state.calls, [
      ['rejectStage', 7, 'Assessment'],
      ['recordDecision', 'reject'],
    ]);
  });

  test('a failed pipeline update leaves the decision unrecorded so it can be retried', async () => {
    candidatePipelineService.rejectError = new Error('db down');

    await assert.rejects(() => externalService.recordDecision(5, { decision: 'reject' }), /db down/);
    assert.ok(!state.calls.some(([name]) => name === 'recordDecision'));
  });

  test('advance moves the pipeline and never flags a rejection', async () => {
    await externalService.recordDecision(5, { decision: 'advance' });

    assert.deepEqual(state.calls, [
      ['recordDecision', 'advance'],
      ['addStage', 7, 300, 'advance'],
    ]);
  });

  test('hold touches neither the rejection flag nor the stage', async () => {
    await externalService.recordDecision(5, { decision: 'hold' });

    assert.deepEqual(state.calls, [['recordDecision', 'hold']]);
  });

  test('a locked reject cannot be changed', async () => {
    state.record.decision = 'reject';

    await assert.rejects(
      () => externalService.recordDecision(5, { decision: 'advance' }),
      (err) => err.status === 409,
    );
    assert.equal(state.calls.length, 0);
  });
});
