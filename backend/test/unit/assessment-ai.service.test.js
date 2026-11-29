import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenAIMock, createUsageMock, src } from './helpers/ai-mocks.js';

const ai = createOpenAIMock();
const usage = createUsageMock();

mock.module('openai', { defaultExport: ai.FakeOpenAI });
mock.module(src('modules/company-usage/company-usage.service.js'), {
  defaultExport: usage.service,
  namedExports: { estimateCostUsd: () => 0 },
});

const {
  default: assessmentAI,
  VALID_SECTIONS,
  SYNTHESIS_TAGS,
  TAG_TO_NARR_ID,
} = await import(src('modules/assessment/assessment-ai/assessment-ai.service.js'));

const ctx = { company_id: 11 };

async function drain(gen) {
  const out = [];
  for await (const piece of gen) out.push(piece);
  return out;
}

beforeEach(() => {
  ai.reset();
  usage.reset();
});

describe('generateSection', () => {
  test('streams the interpretation and logs usage under a per-section operation', async () => {
    ai.queueStream(['Kandidat ', 'menunjukkan...']);
    const out = await drain(assessmentAI.generateSection(
      { battery: 'A', section: 'disc', scores: { D: 70 }, profile: { job_title: 'Sales Lead' } },
      ctx,
    ));

    assert.deepEqual(out, ['Kandidat ', 'menunjukkan...']);
    assert.deepEqual(usage.state.budgetChecks, [11]);
    assert.equal(usage.state.logs.length, 1);
    assert.equal(usage.state.logs[0].operation, 'assessment_interp_A_disc');
    assert.equal(usage.state.logs[0].request_id, 'chatcmpl-stream');
    assert.deepEqual(usage.state.logs[0].metadata, { battery: 'A', section: 'disc', position: 'Sales Lead' });
  });

  test('builds the prompt from the section label, dictionary and scores', async () => {
    ai.queueStream(['x']);
    await drain(assessmentAI.generateSection(
      { battery: 'A', section: 'disc', scores: { D: 70, I: 40 }, profile: { job_title: 'Sales Lead' } },
      ctx,
    ));
    const prompt = ai.lastPrompt();

    assert.match(prompt, /Gaya Kerja DISC/);
    assert.match(prompt, /Glosarium dimensi/);
    assert.match(prompt, /"D":70,"I":40/);
    assert.match(prompt, /Posisi yang dilamar: Sales Lead/);
    assert.equal(ai.state.calls[0].stream, true);
  });

  test('prefers the applied job title over the candidate resume position', async () => {
    ai.queueStream(['x']);
    await drain(assessmentAI.generateSection(
      { battery: 'B', section: 'tk', scores: {}, profile: { job_title: 'Data Analyst', position: 'Cashier' } },
      ctx,
    ));
    assert.match(ai.lastPrompt(), /Posisi yang dilamar: Data Analyst/);
    assert.doesNotMatch(ai.lastPrompt(), /Cashier/);
  });

  test('cognitive (TK) sections carry no dictionary and say when role context is missing', async () => {
    ai.queueStream(['x']);
    await drain(assessmentAI.generateSection({ battery: 'B', section: 'tk', scores: {} }, ctx));
    assert.doesNotMatch(ai.lastPrompt(), /Glosarium dimensi/);
    assert.match(ai.lastPrompt(), /Konteks peran tidak disebutkan/);
  });

  test('does not call the model when the budget is exhausted', async () => {
    usage.state.budgetError = new Error('budget exceeded');
    await assert.rejects(drain(assessmentAI.generateSection({ battery: 'A', section: 'tk', scores: {} }, ctx)), /budget exceeded/);
    assert.equal(ai.state.calls.length, 0);
  });

  test('does not log when the stream reports no usage', async () => {
    ai.queueStream(['x'], { usage: null });
    await drain(assessmentAI.generateSection({ battery: 'A', section: 'tk', scores: {} }, ctx));
    assert.equal(usage.state.logs.length, 0);
  });
});

describe('generateSynthesis', () => {
  test('asks for all four tagged blocks on batteries A-C', async () => {
    ai.queueStream(['[KONSOL]...[/KONSOL]']);
    await drain(assessmentAI.generateSynthesis(
      { battery: 'C', allScores: { tk: 1 }, sectionInterpretations: { tk: 'Baik' }, profile: { job_title: 'Supervisor' } },
      ctx,
    ));
    const prompt = ai.lastPrompt();

    for (const tag of ['KONSOL', 'STRENGTH', 'DEV', 'FIT']) assert.match(prompt, new RegExp(`\\[${tag}\\]`));
    assert.match(prompt, /Interpretasi per-bagian/);
    assert.match(prompt, /peran "Supervisor"/);
    assert.equal(usage.state.logs[0].operation, 'assessment_synthesis_C');
  });

  test('battery D only asks for KONSOL and STRENGTH', async () => {
    ai.queueStream(['x']);
    await drain(assessmentAI.generateSynthesis({ battery: 'D', allScores: {}, sectionInterpretations: {} }, ctx));
    const prompt = ai.lastPrompt();

    assert.match(prompt, /\[STRENGTH\]/);
    assert.doesNotMatch(prompt, /\[DEV\]/);
    assert.doesNotMatch(prompt, /\[FIT\]/);
    assert.match(prompt, /setelah \[\/STRENGTH\]/);
  });

  test('does not call the model when the budget is exhausted', async () => {
    usage.state.budgetError = new Error('budget exceeded');
    await assert.rejects(drain(assessmentAI.generateSynthesis({ battery: 'A', allScores: {} }, ctx)), /budget exceeded/);
    assert.equal(ai.state.calls.length, 0);
  });
});

describe('exported constants', () => {
  test('every synthesis tag maps to a narrative id', () => {
    for (const tags of Object.values(SYNTHESIS_TAGS)) {
      for (const tag of tags) assert.ok(TAG_TO_NARR_ID[tag], `missing narrative id for ${tag}`);
    }
  });

  test('each battery lists its cognitive section first', () => {
    for (const sections of Object.values(VALID_SECTIONS)) assert.equal(sections[0], 'tk');
  });
});
