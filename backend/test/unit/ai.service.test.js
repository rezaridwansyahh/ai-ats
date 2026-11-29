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
// Real normalizer hits the skill-alias table; trimming is enough here.
mock.module(src('modules/screening/skill-normalizer.js'), {
  namedExports: {
    normalizeSkills: async (skills) =>
      (Array.isArray(skills) ? skills : []).filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()),
    normalizeSkill: async (s) => s,
    invalidateAliasCache: () => {},
  },
});

const { default: aiService } = await import(src('shared/services/ai.service.js'));

const ctx = { company_id: 7, user_id: 3 };
const job = {
  job_title: 'Backend Engineer',
  job_desc: 'Build APIs',
  qualifications: '3+ years Node.js',
  required_skills: ['Node.js'],
  preferred_skills: ['PostgreSQL'],
  seniority_level: 'Mid',
};
const facets = { skills: ['Node.js'], experience: { years_total: 4, positions: [] } };
const pdf = Buffer.from('%PDF-1.4 fake');

beforeEach(() => {
  ai.reset();
  usage.reset();
});

// Every LLM-backed method must check the company's AI budget first and must
// not call the model when the budget is exhausted.
async function assertBudgetGuard(run) {
  usage.state.budgetError = Object.assign(new Error('budget exceeded'), { status: 402 });
  await assert.rejects(run, /budget exceeded/);
  assert.equal(ai.state.calls.length, 0, 'model must not be called when over budget');
  assert.deepEqual(usage.state.budgetChecks, [ctx.company_id]);
}

function assertUsageLogged(operation) {
  assert.equal(usage.state.logs.length, 1);
  const [entry] = usage.state.logs;
  assert.equal(entry.operation, operation);
  assert.equal(entry.model, 'gpt-4o-mini');
  assert.equal(entry.context.company_id, ctx.company_id);
  assert.equal(entry.request_id, 'chatcmpl-test');
  assert.equal(entry.usage.total_tokens, 160);
}

describe('buildPrompt', () => {
  test('includes provided job fields and the required output tags', () => {
    const prompt = aiService.buildPrompt({ job_title: 'QA Lead', job_location: 'Jakarta', pay_min: 10, pay_max: 20, currency: 'IDR' });
    assert.match(prompt, /Job Title: QA Lead/);
    assert.match(prompt, /Location: Jakarta/);
    assert.match(prompt, /Salary Range: IDR 10 - 20/);
    assert.match(prompt, /\[JOB_DESC\][\s\S]*\[\/QUALIFICATIONS\]/);
    assert.doesNotMatch(prompt, /reference document/);
  });

  test('mentions the attachment only when one is present', () => {
    assert.match(aiService.buildPrompt({ job_title: 'X' }, { withAttachment: true }), /reference document/);
  });
});

describe('generateStream', () => {
  test('yields streamed text and logs usage once the stream ends', async () => {
    ai.queueStream(['[JOB_DESC]Hello', ' world[/JOB_DESC]']);
    const out = [];
    for await (const piece of aiService.generateStream({ job_title: 'Dev' }, null, ctx)) out.push(piece);

    assert.deepEqual(out, ['[JOB_DESC]Hello', ' world[/JOB_DESC]']);
    assert.equal(ai.state.calls[0].stream, true);
    assert.equal(usage.state.logs[0].operation, 'generate_job_desc');
    assert.equal(usage.state.logs[0].request_id, 'chatcmpl-stream');
    assert.deepEqual(usage.state.logs[0].metadata, { job_title: 'Dev' });
  });

  test('attaches an uploaded reference file and deletes it afterwards', async () => {
    ai.queueStream(['ok']);
    for await (const _ of aiService.generateStream({ job_title: 'Dev' }, { buffer: pdf, originalname: 'spec.pdf' }, ctx)) { /* drain */ }

    assert.equal(ai.state.uploads.length, 1);
    assert.equal(ai.state.uploads[0].file.type, 'application/pdf');
    const content = ai.state.calls[0].messages[0].content;
    assert.deepEqual(content[0], { type: 'file', file: { file_id: 'file-1' } });
    assert.deepEqual(ai.state.deletedFiles, ['file-1']);
  });

  test('carries on without the attachment when the upload fails', async () => {
    ai.state.uploadError = new Error('upload down');
    ai.queueStream(['ok']);
    for await (const _ of aiService.generateStream({ job_title: 'Dev' }, { buffer: pdf, originalname: 'a.txt' }, ctx)) { /* drain */ }

    assert.equal(typeof ai.state.calls[0].messages[0].content, 'string');
    assert.deepEqual(ai.state.deletedFiles, []);
  });

  test('is blocked by the budget check', async () => {
    await assertBudgetGuard(async () => {
      for await (const _ of aiService.generateStream({ job_title: 'Dev' }, null, ctx)) { /* drain */ }
    });
  });
});

describe('generateJobSkills', () => {
  test('returns normalized required and preferred skills', async () => {
    ai.queueJson({ required_skills: [' Node.js ', 'SQL'], preferred_skills: ['Docker', 42] });
    const result = await aiService.generateJobSkills('desc', 'quals', ctx);

    assert.deepEqual(result, { required_skills: ['Node.js', 'SQL'], preferred_skills: ['Docker'] });
    assert.deepEqual(ai.state.calls[0].response_format, { type: 'json_object' });
    assertUsageLogged('generate_job_skills');
  });

  test('requires a description or qualifications before calling the model', async () => {
    await assert.rejects(aiService.generateJobSkills('  ', '', ctx), /job_desc or qualifications is required/);
    assert.equal(ai.state.calls.length, 0);
  });

  test('rejects a non-JSON reply', async () => {
    ai.queueJson('not json');
    await assert.rejects(aiService.generateJobSkills('desc', '', ctx), /non-JSON/);
  });

  test('is blocked by the budget check', async () => {
    await assertBudgetGuard(() => aiService.generateJobSkills('desc', '', ctx));
  });
});

describe('extractFacets', () => {
  test('sanitizes the model output into the facet shape', async () => {
    ai.queueJson({
      phone: ' 0812 ',
      job_position: { current: 'Engineer', category: 'Backend', duration: 2, location: 'Bandung' },
      skills: ['Go', ''],
      education: [{ school: 'ITB', degree: 'S1', year: '2019', tier: 'elite' }, null],
      experience: { years_total: 99, positions: [{ title: 'Dev', company: 'Acme', years: -3 }] },
    });
    const facetsOut = await aiService.extractFacets('CV text', ctx);

    assert.equal(facetsOut.phone, '0812');
    assert.deepEqual(facetsOut.job_position, { current: 'Engineer', category: 'Backend', duration: '', location: 'Bandung' });
    assert.deepEqual(facetsOut.skills, ['Go']);
    assert.deepEqual(facetsOut.education, [{ school: 'ITB', degree: 'S1', year: 2019, tier: 'other', description: '' }]);
    assert.equal(facetsOut.experience.years_total, 60, 'years are clamped to 0-60');
    assert.equal(facetsOut.experience.positions[0].years, 0);
    assertUsageLogged('extract_facets');
  });

  test('truncates long CVs before sending them', async () => {
    ai.queueJson({});
    await aiService.extractFacets('x'.repeat(20000), ctx);
    assert.ok(ai.lastPrompt().length < 12000);
  });

  test('requires CV text', async () => {
    await assert.rejects(aiService.extractFacets('', ctx), /cvText is required/);
    assert.equal(ai.state.calls.length, 0);
  });

  test('rejects a non-JSON reply', async () => {
    ai.queueJson('{oops');
    await assert.rejects(aiService.extractFacets('cv', ctx), /non-JSON/);
  });

  test('is blocked by the budget check', async () => {
    await assertBudgetGuard(() => aiService.extractFacets('cv', ctx));
  });
});

describe('restructureJobPosition', () => {
  test('returns empty fields for blank input without calling the model', async () => {
    const result = await aiService.restructureJobPosition('   ', ctx);
    assert.deepEqual(result, { current: '', category: '', duration: '', location: '' });
    assert.equal(ai.state.calls.length, 0);
    assert.equal(usage.state.budgetChecks.length, 0);
  });

  test('trims the structured fields', async () => {
    ai.queueJson({ current: ' Frontend Dev ', category: 'Frontend', duration: '1 yr', location: null });
    const result = await aiService.restructureJobPosition('Frontend Dev · 1 yr', ctx);
    assert.deepEqual(result, { current: 'Frontend Dev', category: 'Frontend', duration: '1 yr', location: '' });
    assertUsageLogged('restructure_job_position');
  });

  test('rejects a non-JSON reply', async () => {
    ai.queueJson('nope');
    await assert.rejects(aiService.restructureJobPosition('Dev', ctx), /non-JSON/);
  });
});

describe('extractFacetsFromFile', () => {
  test('uploads the file, parses facets and deletes the upload', async () => {
    ai.queueJson({ email: ' a@b.com ', skills: ['React'], experience: { years_total: 3 } });
    const result = await aiService.extractFacetsFromFile(pdf, 'cv.docx', ctx);

    assert.equal(ai.state.uploads[0].file.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    assert.equal(result.email, 'a@b.com');
    assert.deepEqual(result.skills, ['React']);
    assert.equal(result.experience.years_total, 3);
    assert.deepEqual(ai.state.deletedFiles, ['file-1']);
    assertUsageLogged('extract_facets_file');
  });

  test('still deletes the upload when the completion fails', async () => {
    ai.queue(new Error('model down'));
    await assert.rejects(aiService.extractFacetsFromFile(pdf, 'cv.pdf', ctx), /model down/);
    assert.deepEqual(ai.state.deletedFiles, ['file-1']);
  });

  test('wraps upload failures', async () => {
    ai.state.uploadError = new Error('quota');
    await assert.rejects(aiService.extractFacetsFromFile(pdf, 'cv.pdf', ctx), /file upload failed — quota/);
    assert.equal(ai.state.calls.length, 0);
  });

  test('requires a non-empty buffer', async () => {
    await assert.rejects(aiService.extractFacetsFromFile(Buffer.alloc(0), 'cv.pdf', ctx), /fileBuffer is required/);
  });
});

describe('scoreApplicantAgainstJob', () => {
  test('clamps scores and filters skill lists', async () => {
    ai.queueJson({
      overall_score: 150, position_score: '80', skills_score: 'n/a', education_score: 70.6, experience_score: -5,
      matched_skills: ['Node.js', 1, ' '], missing_skills: ['PostgreSQL'], summary: 'Solid.',
    });
    const result = await aiService.scoreApplicantAgainstJob(job, facets, ctx);

    assert.deepEqual(result, {
      overall_score: 100, position_score: 80, skills_score: null, education_score: 71, experience_score: 0,
      matched_skills: ['Node.js'], missing_skills: ['PostgreSQL'], summary: 'Solid.',
    });
    assert.match(ai.lastPrompt(), /Backend Engineer/);
    assertUsageLogged('score_applicant');
  });

  test('defaults overall_score to 0 when missing', async () => {
    ai.queueJson({});
    assert.equal((await aiService.scoreApplicantAgainstJob(job, facets, ctx)).overall_score, 0);
  });

  test('validates job and facets', async () => {
    await assert.rejects(aiService.scoreApplicantAgainstJob(null, facets, ctx), /job is required/);
    await assert.rejects(aiService.scoreApplicantAgainstJob(job, null, ctx), /facets are required/);
    assert.equal(ai.state.calls.length, 0);
  });

  test('is blocked by the budget check', async () => {
    await assertBudgetGuard(() => aiService.scoreApplicantAgainstJob(job, facets, ctx));
  });
});

describe('scoreWithRubric', () => {
  const rubric = { custom_criteria: [{ description: 'Fintech experience', weight: 30 }] };

  test('returns per-criterion scores and never leaks rubric weights to the model', async () => {
    ai.queueJson({
      skills_score: 90, skills_reason: 'Strong', experience_score: 60, education_score: 'x',
      custom_criteria_results: [{ description: 'Fintech experience', score: 120, note: 'Yes' }, 'junk'],
      matched_skills: ['Node.js'], summary: 'Good',
    });
    const result = await aiService.scoreWithRubric(job, facets, rubric, ctx);

    assert.equal(result.skills_score, 90);
    assert.equal(result.education_score, 0);
    assert.equal(result.experience_reason, '');
    assert.deepEqual(result.custom_criteria_results, [{ description: 'Fintech experience', score: 100, note: 'Yes' }]);
    assert.match(ai.lastPrompt(), /"Fintech experience"/);
    assert.doesNotMatch(ai.lastPrompt(), /weight/i);
    assertUsageLogged('score_with_rubric');
  });

  test('validates inputs', async () => {
    await assert.rejects(aiService.scoreWithRubric(job, facets, null, ctx), /rubric is required/);
    assert.equal(ai.state.calls.length, 0);
  });

  test('rejects a non-JSON reply', async () => {
    ai.queueJson('bad');
    await assert.rejects(aiService.scoreWithRubric(job, facets, rubric, ctx), /non-JSON/);
  });
});

describe('generateFollowupQuestions', () => {
  test('caps the number of questions and drops empty ones', async () => {
    ai.queueJson({ questions: [
      { topic: ' Depth ', text: ' Q1? ' }, { text: '' }, { topic: 'B', text: 'Q2?' }, { topic: 'C', text: 'Q3?' },
    ] });
    const { questions } = await aiService.generateFollowupQuestions(job, facets, { numQuestions: 2, language: 'id' }, ctx);

    assert.deepEqual(questions, [{ topic: 'Depth', text: 'Q1?' }, { topic: 'B', text: 'Q2?' }]);
    assert.match(ai.lastPrompt(), /exactly 2/);
    assert.match(ai.lastPrompt(), /Bahasa Indonesia only/);
    assertUsageLogged('generate_followup_qa');
  });

  test('clamps the requested count to 2-6', async () => {
    ai.queueJson({ questions: [{ text: 'Q?' }] });
    await aiService.generateFollowupQuestions(job, facets, { numQuestions: 50 }, ctx);
    assert.match(ai.lastPrompt(), /exactly 6/);
  });

  test('fails when the model returns no usable questions', async () => {
    ai.queueJson({ questions: [{ text: '  ' }] });
    await assert.rejects(aiService.generateFollowupQuestions(job, facets, {}, ctx), /no questions/);
  });
});

describe('generateInterviewQuestions', () => {
  test('numbers questions and keeps only known competency codes', async () => {
    ai.queueJson({ questions: [
      { competency: 'HRD-03', text: 'Tell me about a hard bug.', follow_up: ' What did you learn? ' },
      { competency: 'HRD-99', text: 'Another?', follow_up: '' },
    ] });
    const { questions } = await aiService.generateInterviewQuestions(job, { numQuestions: 3 }, ctx);

    assert.deepEqual(questions, [
      { id: 1, competency: 'HRD-03', source: 'jd_generated', text: 'Tell me about a hard bug.', follow_up: 'What did you learn?' },
      { id: 2, competency: null, source: 'jd_generated', text: 'Another?', follow_up: null },
    ]);
    assertUsageLogged('generate_interview_questions');
  });

  test('fails when the model returns no questions', async () => {
    ai.queueJson({ questions: [] });
    await assert.rejects(aiService.generateInterviewQuestions(job, {}, ctx), /no questions/);
  });
});

describe('generateRubricAnchors', () => {
  const items = [{ competency_code: 'HRD-01', competency_name: 'Leadership', weight: 20 }];

  test('returns the anchors from the model', async () => {
    const anchors = [{ competency_code: 'HRD-01', anchor_1: 'Poor', anchor_7: 'Great' }];
    ai.queueJson({ anchors });
    assert.deepEqual(await aiService.generateRubricAnchors(job, items, ctx), anchors);
    assert.match(ai.lastPrompt(), /Leadership/);
    assertUsageLogged('generate_rubric_anchors');
  });

  test('fails when no anchors come back', async () => {
    ai.queueJson({ anchors: [] });
    await assert.rejects(aiService.generateRubricAnchors(job, items, ctx), /no anchors/);
  });
});

describe('extractCvForTalentPool', () => {
  test('maps the reply into a talent-pool record with defaults', async () => {
    ai.queueJson({
      name: ' Siti Rahma ', email: '', phone: ' 0813 ', last_position: '  ', education_summary: 'S1 UI',
      facets: { skills: ['Excel'], education: [{ school: 'UI', year: 'n/a', tier: 'mid' }], experience: { years_total: 2 } },
    });
    const result = await aiService.extractCvForTalentPool(pdf, 'cv.pdf', ctx);

    assert.equal(result.name, 'Siti Rahma');
    assert.equal(result.email, null);
    assert.equal(result.phone, '0813');
    assert.equal(result.last_position, 'Not specified');
    assert.equal(result.address, 'Not specified');
    assert.deepEqual(result.facets.skills, ['Excel']);
    assert.deepEqual(result.facets.education[0], { school: 'UI', degree: '', year: null, tier: 'mid', description: '' });
    assert.deepEqual(ai.state.deletedFiles, ['file-1']);
    assertUsageLogged('extract_cv_talent_pool');
  });

  test('rejects a non-JSON reply but still cleans up the upload', async () => {
    ai.queueJson('garbage');
    await assert.rejects(aiService.extractCvForTalentPool(pdf, 'cv.pdf', ctx), /non-JSON/);
    assert.deepEqual(ai.state.deletedFiles, ['file-1']);
  });

  test('is blocked by the budget check', async () => {
    await assertBudgetGuard(() => aiService.extractCvForTalentPool(pdf, 'cv.pdf', ctx));
    assert.equal(ai.state.uploads.length, 0);
  });
});

describe('extractBgClaims', () => {
  test('keeps only claims with known lanes and text', async () => {
    ai.queueJson({ claims: [
      { claim_text: ' UI · S1 · 2018 ', claim_detail: ' IPK 3.6 ', lane_type: 'edu' },
      { claim_text: 'Acme · Dev', claim_detail: '', lane_type: 'emp' },
      { claim_text: 'Mystery', lane_type: 'astrology' },
      { claim_text: '', lane_type: 'cert' },
    ] });
    const { claims } = await aiService.extractBgClaims({ name: 'X' }, 'Dev', ctx);

    assert.deepEqual(claims, [
      { claim_text: 'UI · S1 · 2018', claim_detail: 'IPK 3.6', lane_type: 'edu' },
      { claim_text: 'Acme · Dev', claim_detail: null, lane_type: 'emp' },
    ]);
    assertUsageLogged('extract_bg_claims');
  });

  test('fails when nothing valid comes back', async () => {
    ai.queueJson({ claims: [{ claim_text: 'x', lane_type: 'nope' }] });
    await assert.rejects(aiService.extractBgClaims({ a: 1 }, 'Dev', ctx), /no valid claims/);
  });

  test('requires candidate information', async () => {
    await assert.rejects(aiService.extractBgClaims(null, 'Dev', ctx), /information is required/);
    assert.equal(ai.state.calls.length, 0);
  });
});

describe('usage logging', () => {
  test('skips logging when the response carries no usage', async () => {
    ai.queueJson({ required_skills: [] }, { usage: null });
    await aiService.generateJobSkills('desc', '', ctx);
    assert.equal(usage.state.logs.length, 0);
  });
});
