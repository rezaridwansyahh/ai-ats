import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenAIMock, createUsageMock, silentLogger, src } from './helpers/ai-mocks.js';

const ai = createOpenAIMock();
const usage = createUsageMock();

// In-memory stand-in for the assessment_battery_result table.
const db = { rows: new Map(), updates: [], getByIdError: null };
const BatteryResultModel = {
  async getById(id) {
    if (db.getByIdError) throw db.getByIdError;
    return db.rows.get(id) ?? null;
  },
  async updateAiReport(id, fields) {
    db.updates.push({ id, fields });
    return { id, ...fields };
  },
};

mock.module('openai', { defaultExport: ai.FakeOpenAI });
mock.module(src('modules/company-usage/company-usage.service.js'), {
  defaultExport: usage.service,
  namedExports: { estimateCostUsd: () => 0 },
});
mock.module(src('modules/assessment/assessment-battery-result/assessment-battery-result.model.js'), {
  defaultExport: BatteryResultModel,
});
mock.module(src('shared/utils/logger.js'), { defaultExport: silentLogger });

const {
  generateBatteryReport,
  resolveAiReportStatus,
  withResolvedAiStatus,
} = await import(src('modules/assessment/assessment-ai/battery-pregen.service.js'));

const ctx = { company_id: 5 };

// A completed Battery D result. Only the summary pillars are filled in, which
// is enough for evidence points ("Pillar overall 82/100 ...") and anchors.
function completedRow(overrides = {}) {
  return {
    id: 1,
    assessment_id: 4, // Battery D
    status: 'completed',
    participant_id: 99,
    job_title: 'Head of Finance',
    candidate_education: 'S2 Akuntansi',
    results: { by_subtest: {} },
    summary: { pillars: { overall: 82, cognitive: 75, personality: 68, work_attitude: 80 } },
    ...overrides,
  };
}

// Battery D needs 5 sections + 2 synthesis blocks. `cite` decides whether a
// paragraph quotes an evidence anchor, which is what validation checks.
function reportPayload(cite = () => true) {
  const para = (key) => (cite(key) ? `Skor 82/100 menunjukkan kapasitas kuat (${key}).` : `Paragraf umum tanpa bukti (${key}).`);
  return {
    sections: Object.fromEntries(['tk', 'sjt', 'pf', 'msdt', 'papil'].map((k) => [k, para(k)])),
    synthesis: { konsol: para('konsol'), strength: para('strength') },
  };
}

const lastUpdate = () => db.updates.at(-1).fields;

beforeEach(() => {
  ai.reset();
  usage.reset();
  db.rows.clear();
  db.updates.length = 0;
  db.getByIdError = null;
});

describe('generateBatteryReport — guards (no model call)', () => {
  test('unknown battery', async () => {
    assert.equal(await generateBatteryReport('Z', 1, { context: ctx }), null);
    assert.equal(ai.state.calls.length, 0);
  });

  test('missing result id', async () => {
    assert.equal(await generateBatteryReport('D', null, { context: ctx }), null);
    assert.equal(ai.state.calls.length, 0);
  });

  test('row not found or failed to load', async () => {
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    db.getByIdError = new Error('db down');
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    assert.equal(ai.state.calls.length, 0);
  });

  test('row belongs to another battery', async () => {
    db.rows.set(1, completedRow({ assessment_id: 1 }));
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    assert.equal(ai.state.calls.length, 0);
    assert.equal(db.updates.length, 0);
  });

  test('assessment not completed yet', async () => {
    db.rows.set(1, completedRow({ status: 'in_progress' }));
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    assert.equal(ai.state.calls.length, 0);
  });

  test('no scores to cite marks the report failed without calling the model', async () => {
    db.rows.set(1, completedRow({ summary: {} }));
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    assert.equal(ai.state.calls.length, 0);
    assert.equal(lastUpdate().ai_report_status, 'failed');
    assert.match(lastUpdate().ai_report_error, /empty evidence_points/);
  });
});

describe('generateBatteryReport — model output', () => {
  test('a fully cited report is saved as completed', async () => {
    db.rows.set(1, completedRow());
    ai.queueJson(reportPayload());
    const saved = await generateBatteryReport('D', 1, { context: ctx });

    assert.equal(ai.state.calls.length, 1);
    assert.equal(db.updates[0].fields.ai_report_status, 'generating', 'status flips before the model call');
    assert.equal(saved.ai_report_status, 'completed');
    assert.equal(saved.ai_report_error, '');
    assert.ok(saved.ai_report_generated_at instanceof Date);
    assert.match(saved.narrative_report, /konsol/);
    assert.equal(saved.development_areas, null, 'battery D has no dev block');

    const call = ai.state.calls[0];
    assert.deepEqual(call.response_format, { type: 'json_object' });
    assert.equal(typeof call.seed, 'number');
    assert.match(ai.lastPrompt(), /Posisi yang dilamar: Head of Finance/);
    assert.match(ai.lastPrompt(), /Pillar overall 82\/100/);
    assert.equal(usage.state.logs[0].operation, 'pregen_battery_d');
    assert.equal(usage.state.logs[0].metadata.retry, false);
  });

  test('the seed is stable for the same participant and battery', async () => {
    db.rows.set(1, completedRow());
    ai.queueJson(reportPayload());
    ai.queueJson(reportPayload());
    await generateBatteryReport('D', 1, { context: ctx });
    await generateBatteryReport('D', 1, { context: ctx });
    assert.equal(ai.state.calls[0].seed, ai.state.calls[1].seed);
  });

  test('a poorly cited report is retried with a stricter prompt and accepted if the retry passes', async () => {
    db.rows.set(1, completedRow());
    ai.queueJson(reportPayload(() => false));
    ai.queueJson(reportPayload());
    const saved = await generateBatteryReport('D', 1, { context: ctx });

    assert.equal(ai.state.calls.length, 2);
    assert.match(ai.lastPrompt(), /PENGINGAT KRITIS/);
    assert.equal(usage.state.logs[1].metadata.retry, true);
    assert.equal(saved.ai_report_status, 'completed');
  });

  test('a report that stays under the citation threshold is saved as failed', async () => {
    db.rows.set(1, completedRow());
    // 4 of 7 paragraphs cited = 57%, below the 75% bar, on both attempts.
    const weak = () => reportPayload((k) => ['tk', 'sjt', 'pf', 'msdt'].includes(k));
    ai.queueJson(weak());
    ai.queueJson(weak());
    const saved = await generateBatteryReport('D', 1, { context: ctx });

    assert.equal(saved.ai_report_status, 'failed');
    assert.equal(saved.ai_report_generated_at, null);
    assert.match(saved.ai_report_error, /Below acceptance threshold \(4\/7\)/);
  });

  test('minor citation gaps are accepted with a warning', async () => {
    db.rows.set(1, completedRow());
    // 6 of 7 cited = 86%, above the bar, so no retry.
    ai.queueJson(reportPayload((k) => k !== 'papil'));
    const saved = await generateBatteryReport('D', 1, { context: ctx });

    assert.equal(ai.state.calls.length, 1);
    assert.equal(saved.ai_report_status, 'completed');
    assert.match(saved.ai_report_error, /Accepted with warnings \(6\/7\).*sections\.papil/);
  });

  test('a non-JSON reply marks the report failed and never throws', async () => {
    db.rows.set(1, completedRow());
    ai.queueJson('this is not json');
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    assert.equal(lastUpdate().ai_report_status, 'failed');
    assert.match(lastUpdate().ai_report_error, /OpenAI call failed: LLM returned non-JSON/);
  });

  test('an API error marks the report failed', async () => {
    db.rows.set(1, completedRow());
    ai.queue(new Error('rate limited'));
    assert.equal(await generateBatteryReport('D', 1, { context: ctx }), null);
    assert.match(lastUpdate().ai_report_error, /rate limited/);
  });
});

describe('resolveAiReportStatus', () => {
  test('uses the stored status when present', () => {
    assert.equal(resolveAiReportStatus({ ai_report_status: 'generating', status: 'completed' }), 'generating');
  });

  test('treats completed rows from before the feature as not generated', () => {
    assert.equal(resolveAiReportStatus({ ai_report_status: null, status: 'completed' }), 'not_generated');
  });

  test('returns null for unfinished or missing rows', () => {
    assert.equal(resolveAiReportStatus({ status: 'in_progress' }), null);
    assert.equal(resolveAiReportStatus(null), null);
  });

  test('withResolvedAiStatus handles single rows and arrays without mutating them', () => {
    const row = { status: 'completed', ai_report_status: null };
    assert.equal(withResolvedAiStatus(row).ai_report_status, 'not_generated');
    assert.equal(row.ai_report_status, null);
    assert.deepEqual(withResolvedAiStatus([row]).map((r) => r.ai_report_status), ['not_generated']);
  });
});
