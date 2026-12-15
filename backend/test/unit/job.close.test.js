import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { src } from './helpers/ai-mocks.js';

const state = { job: null, closeResult: undefined, writes: [] };

mock.module(src('modules/job/job.model.js'), {
  defaultExport: {
    async getById() { return state.job; },
    async close(id) { state.writes.push(['close', id]); return state.closeResult; },
    async updateStatus(id, status) { state.writes.push(['updateStatus', id, status]); return { ...state.job, status }; },
    async update(id, fields) { state.writes.push(['update', id, fields]); return { ...state.job, ...fields }; },
  },
});

const { default: jobService } = await import(src('modules/job/job.service.js'));

const recruiter = { company_id: 1 };
const rejectsWith = (promise, status) => assert.rejects(promise, (err) => err.status === status);

beforeEach(() => {
  state.job = { id: 7, company_id: 1, status: 'Active' };
  state.closeResult = { id: 7, company_id: 1, status: 'Expired' };
  state.writes.length = 0;
});

describe('jobService.close', () => {
  test('closes a live job', async () => {
    const job = await jobService.close(7, recruiter);

    assert.equal(job.status, 'Expired');
    assert.deepEqual(state.writes, [['close', 7]]);
  });

  test('a job of another company is not found and not touched', async () => {
    await rejectsWith(jobService.close(7, { company_id: 2 }), 404);
    await rejectsWith(jobService.close(7, undefined), 404);
    assert.deepEqual(state.writes, []);
  });

  test('a super admin can close a job of any company', async () => {
    await jobService.close(7, { company_id: null, isSuperAdmin: true });
    assert.deepEqual(state.writes, [['close', 7]]);
  });

  test('an unknown job is not found', async () => {
    state.job = undefined;
    await rejectsWith(jobService.close(99, recruiter), 404);
  });

  test('an already closed job is a conflict', async () => {
    state.job.status = 'Expired';
    await rejectsWith(jobService.close(7, recruiter), 409);
    assert.deepEqual(state.writes, []);
  });

  test('a job the database refuses to close (draft, or closed meanwhile) is a conflict', async () => {
    state.job.status = 'Draft';
    state.closeResult = undefined;
    await rejectsWith(jobService.close(7, recruiter), 409);
  });
});

describe('a closed job stays closed', () => {
  beforeEach(() => { state.job.status = 'Expired'; });

  test('through the status endpoint', async () => {
    await rejectsWith(jobService.updateStatus(7, 'Active', recruiter), 409);
    assert.deepEqual(state.writes, []);
  });

  test('through the general update endpoint', async () => {
    await rejectsWith(jobService.update(7, { status: 'Active' }), 409);
    assert.deepEqual(state.writes, []);
  });

  test('its other fields can still be edited', async () => {
    await jobService.update(7, { job_location: 'Jakarta' });
    assert.deepEqual(state.writes, [['update', 7, { job_location: 'Jakarta' }]]);
  });
});

describe('status changes outside the close action', () => {
  test('publishing a draft still works', async () => {
    state.job.status = 'Draft';
    const job = await jobService.updateStatus(7, 'Active', recruiter);
    assert.equal(job.status, 'Active');
  });

  test('cannot close a job, which would skip the permission check', async () => {
    await rejectsWith(jobService.updateStatus(7, 'Expired', recruiter), 400);
    await rejectsWith(jobService.update(7, { status: 'Expired' }), 400);
    assert.deepEqual(state.writes, []);
  });

  test('cannot change the status of another company\'s job', async () => {
    await rejectsWith(jobService.updateStatus(7, 'Blocked', { company_id: 2 }), 404);
    assert.deepEqual(state.writes, []);
  });
});
